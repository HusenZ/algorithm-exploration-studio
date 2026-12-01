"""HTTP API tests: endpoints, status codes, error envelope, and trace fidelity over the wire."""

from __future__ import annotations

from collections.abc import Iterator
from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.config import Settings
from app.engine import AlgorithmId, Trace, replay, state_at
from app.main import create_app
from tests.conftest import ALL_ALGORITHMS, SORTS, inputs_for

EVENT_FIELDS = {"step_id", "algorithm", "event_type", "description", "indices", "mutations", "variables", "metadata"}


@pytest.fixture
def client() -> Iterator[TestClient]:
    with TestClient(create_app(Settings(max_stored_executions=50))) as c:
        yield c


def create(client: TestClient, algorithm: str, data: list[Any], target: Any = None, **extra: Any) -> Any:
    body: dict[str, Any] = {"algorithm": algorithm, "input": data, **extra}
    if target is not None:
        body["target"] = target
    return client.post("/api/executions", json=body)


def trace_model(payload: dict[str, Any]) -> Trace:
    """Rebuild the engine's Trace from the API payload so the engine's replay can check it."""
    return Trace.model_validate({k: v for k, v in payload.items() if k != "execution_id"})


# --- metadata endpoints ---------------------------------------------------------


def test_health(client: TestClient) -> None:
    body = client.get("/api/health").json()
    assert body["status"] == "ok"
    assert body["stored_executions"] == 0


def test_catalog_lists_every_algorithm_with_its_rules(client: TestClient) -> None:
    body = client.get("/api/algorithms").json()
    by_id = {a["id"]: a for a in body["algorithms"]}
    assert list(by_id) == [a.value for a in AlgorithmId]
    assert by_id["binary_search"]["requires_target"] is True
    assert by_id["binary_search"]["requires_sorted_input"] is True
    assert by_id["linear_search"]["requires_sorted_input"] is False
    assert by_id["merge_sort"]["kind"] == "sort"
    assert by_id["merge_sort"]["requires_target"] is False
    assert by_id["merge_sort"]["complexity"]["worst"] == "O(n log n)"
    assert body["limits"] == {"max_length": 50, "min_value": -999, "max_value": 999}


def test_openapi_schema_documents_the_endpoints(client: TestClient) -> None:
    paths = client.get("/openapi.json").json()["paths"]
    assert {"/api/executions", "/api/executions/{execution_id}/trace", "/api/executions/{execution_id}/steps/{step}"} <= set(paths)


# --- creating and reading executions -------------------------------------------


@pytest.mark.parametrize("algorithm", SORTS)
def test_create_sort_execution(client: TestClient, algorithm: AlgorithmId) -> None:
    response = create(client, algorithm, [5, 3, 8, 1, 3])
    assert response.status_code == 201
    body = response.json()
    assert response.headers["location"] == f"/api/executions/{body['id']}"
    assert body["algorithm"] == algorithm
    assert body["kind"] == "sort"
    assert body["input"] == [5, 3, 8, 1, 3]
    assert body["target"] is None
    assert body["result"] == {"final_state": [1, 3, 3, 5, 8], "found_index": None}
    assert body["stats"]["steps"] > 0


@pytest.mark.parametrize(
    ("algorithm", "data", "target", "expected"),
    [
        ("linear_search", [4, 9, 2, 9], 9, 1),
        ("linear_search", [4, 9, 2], 7, None),
        ("binary_search", [1, 3, 5, 7, 9], 7, 3),
        ("binary_search", [1, 3, 5, 7, 9], 4, None),
    ],
)
def test_create_search_execution(
    client: TestClient, algorithm: str, data: list[int], target: int, expected: int | None
) -> None:
    response = create(client, algorithm, data, target)
    assert response.status_code == 201
    body = response.json()
    assert body["kind"] == "search"
    assert body["target"] == target
    assert body["result"] == {"final_state": data, "found_index": expected}


@pytest.mark.parametrize(("algorithm", "target"), [("bubble_sort", None), ("linear_search", 3), ("binary_search", 3)])
def test_empty_input_is_accepted(client: TestClient, algorithm: str, target: int | None) -> None:
    response = create(client, algorithm, [], target)
    assert response.status_code == 201
    assert response.json()["result"] == {"final_state": [], "found_index": None}


def test_get_execution_returns_the_created_summary(client: TestClient) -> None:
    created = create(client, "merge_sort", [3, 1, 2]).json()
    fetched = client.get(f"/api/executions/{created['id']}")
    assert fetched.status_code == 200
    assert fetched.json() == created


def test_list_executions_is_newest_first_and_honours_limit(client: TestClient) -> None:
    ids = [create(client, "bubble_sort", [n, 0]).json()["id"] for n in range(5)]
    listed = client.get("/api/executions").json()["executions"]
    assert [e["id"] for e in listed] == ids[::-1]
    limited = client.get("/api/executions", params={"limit": 2}).json()["executions"]
    assert [e["id"] for e in limited] == ids[:-3:-1]


@pytest.mark.parametrize("limit", [0, 101, "x"])
def test_list_limit_is_validated(client: TestClient, limit: Any) -> None:
    response = client.get("/api/executions", params={"limit": limit})
    assert response.status_code == 422
    assert response.json()["error"]["field"] == "limit"


# --- traces and steps -----------------------------------------------------------


@pytest.mark.parametrize("algorithm", ALL_ALGORITHMS)
def test_trace_over_http_replays_to_the_reported_result(client: TestClient, algorithm: AlgorithmId) -> None:
    for data, target in inputs_for(algorithm, seed=31, count=10):
        summary = create(client, algorithm, data, target).json()
        payload = client.get(f"/api/executions/{summary['id']}/trace").json()

        assert payload["execution_id"] == summary["id"]
        assert len(payload["events"]) == summary["stats"]["steps"]
        assert set(payload["events"][0]) == EVENT_FIELDS

        result = replay(trace_model(payload))
        assert result.final_state == summary["result"]["final_state"]
        assert result.found_index == summary["result"]["found_index"]


def test_step_endpoint_returns_event_and_replayed_state(client: TestClient) -> None:
    data = [9, 4, 7, 1, 8, 2]
    summary = create(client, "insertion_sort", data).json()
    trace = trace_model(client.get(f"/api/executions/{summary['id']}/trace").json())

    for step in range(len(trace.events)):
        body = client.get(f"/api/executions/{summary['id']}/steps/{step}").json()
        assert body["step"] == step
        assert body["total_steps"] == len(trace.events)
        assert body["event"] == trace.events[step].model_dump(mode="json")
        assert body["state"] == state_at(trace.initial_state, trace.events, step)


@pytest.mark.parametrize("step", ["-1", "999"])
def test_step_out_of_range_is_404(client: TestClient, step: str) -> None:
    summary = create(client, "bubble_sort", [2, 1]).json()
    response = client.get(f"/api/executions/{summary['id']}/steps/{step}")
    assert response.status_code == 404
    error = response.json()["error"]
    assert error["code"] == "step_not_found"
    assert "valid: 0..2" in error["message"]


@pytest.mark.parametrize("path", ["/api/executions/unknown", "/api/executions/unknown/trace", "/api/executions/unknown/steps/0"])
def test_unknown_execution_is_404_with_error_envelope(client: TestClient, path: str) -> None:
    response = client.get(path)
    assert response.status_code == 404
    assert response.json() == {
        "error": {"code": "not_found", "message": "No execution with id 'unknown'", "field": None, "details": []}
    }


def test_large_traces_are_gzip_compressed(client: TestClient) -> None:
    summary = create(client, "bubble_sort", list(range(50, 0, -1))).json()
    response = client.get(f"/api/executions/{summary['id']}/trace", headers={"Accept-Encoding": "gzip"})
    assert response.status_code == 200
    assert response.headers["content-encoding"] == "gzip"
    assert len(response.json()["events"]) == summary["stats"]["steps"]


# --- validation -------------------------------------------------------------------

INVALID_REQUESTS = [
    # (body, expected code, expected field, text expected in message)
    pytest.param({"algorithm": "quick_sort", "input": [1]}, "invalid_request", "algorithm", "bubble_sort", id="unknown_algorithm"),
    pytest.param({"input": [1]}, "invalid_request", "algorithm", "Field required", id="missing_algorithm"),
    pytest.param({"algorithm": "bubble_sort"}, "invalid_request", "input", "Field required", id="missing_input"),
    pytest.param({"algorithm": "bubble_sort", "input": "1,2"}, "invalid_request", "input", "list", id="input_not_a_list"),
    pytest.param({"algorithm": "bubble_sort", "input": [1, "2"]}, "invalid_request", "input", "input[1]", id="string_element"),
    pytest.param({"algorithm": "bubble_sort", "input": [1, 2.5]}, "invalid_request", "input", "input[1]", id="float_element"),
    pytest.param({"algorithm": "bubble_sort", "input": [True]}, "invalid_request", "input", "input[0]", id="bool_element"),
    pytest.param({"algorithm": "bubble_sort", "input": [], "extra": 1}, "invalid_request", "extra", "not permitted", id="extra_field"),
    pytest.param({"algorithm": "linear_search", "input": [1], "target": "1"}, "invalid_request", "target", "integer", id="string_target"),
    pytest.param({"algorithm": "linear_search", "input": [1, 2]}, "invalid_input", "target", "needs a search target", id="missing_target"),
    pytest.param({"algorithm": "merge_sort", "input": [1], "target": 1}, "invalid_input", "target", "does not take", id="sort_with_target"),
    pytest.param({"algorithm": "binary_search", "input": [3, 1, 2], "target": 1}, "invalid_input", "input", "a[0]=3 > a[1]=1", id="unsorted_binary"),
    pytest.param({"algorithm": "bubble_sort", "input": list(range(51))}, "invalid_input", "input", "maximum is 50", id="too_long"),
    pytest.param({"algorithm": "bubble_sort", "input": [1, 1000]}, "invalid_input", "input", "index 1", id="value_out_of_range"),
    pytest.param({"algorithm": "linear_search", "input": [1], "target": -1000}, "invalid_input", "target", "outside", id="target_out_of_range"),
]


@pytest.mark.parametrize(("body", "code", "field", "fragment"), INVALID_REQUESTS)
def test_invalid_requests_are_rejected_with_a_specific_error(
    client: TestClient, body: dict[str, Any], code: str, field: str, fragment: str
) -> None:
    response = client.post("/api/executions", json=body)
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == code
    assert error["field"] == field
    assert fragment in error["message"]


def test_malformed_json_is_rejected(client: TestClient) -> None:
    response = client.post("/api/executions", content="{not json", headers={"Content-Type": "application/json"})
    assert response.status_code == 422
    error = response.json()["error"]
    assert error["code"] == "invalid_request"
    assert error["message"] == "Request body is not valid JSON"
    assert error["field"] is None


def test_rejected_requests_are_not_stored(client: TestClient) -> None:
    create(client, "binary_search", [2, 1], 1)
    create(client, "linear_search", [1])
    assert client.get("/api/executions").json()["executions"] == []
    assert client.get("/api/health").json()["stored_executions"] == 0


# --- infrastructure ---------------------------------------------------------------


def test_store_evicts_the_oldest_execution_when_full() -> None:
    with TestClient(create_app(Settings(max_stored_executions=2))) as client:
        first, second, third = (create(client, "bubble_sort", [n, 0]).json()["id"] for n in range(3))
        assert client.get(f"/api/executions/{first}").status_code == 404
        assert [e["id"] for e in client.get("/api/executions").json()["executions"]] == [third, second]


def test_cors_allows_the_vite_dev_server(client: TestClient) -> None:
    response = client.options(
        "/api/executions",
        headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"},
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_cors_rejects_unknown_origins(client: TestClient) -> None:
    response = client.options(
        "/api/executions",
        headers={"Origin": "http://evil.example", "Access-Control-Request-Method": "POST"},
    )
    assert "access-control-allow-origin" not in response.headers
