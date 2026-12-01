"""Repository and service behaviour, independent of HTTP."""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime

import pytest

from app.engine import AlgorithmId, InputValidationError, execute
from app.services.execution_service import ExecutionNotFoundError, ExecutionService, StepOutOfRangeError
from app.storage.repository import ExecutionRecord, InMemoryExecutionRepository


def _record(n: int) -> ExecutionRecord:
    return ExecutionRecord(id=f"id-{n}", created_at=datetime(2026, 1, 1, tzinfo=UTC), trace=execute("bubble_sort", [n]))


def test_repository_rejects_non_positive_capacity() -> None:
    with pytest.raises(ValueError):
        InMemoryExecutionRepository(0)


def test_repository_lists_newest_first_and_evicts_oldest() -> None:
    repo = InMemoryExecutionRepository(3)
    for n in range(5):
        repo.add(_record(n))
    assert len(repo) == 3
    assert [r.id for r in repo.list_recent(10)] == ["id-4", "id-3", "id-2"]
    assert [r.id for r in repo.list_recent(1)] == ["id-4"]
    assert repo.get("id-0") is None
    assert repo.get("id-2") is not None


def test_repository_is_safe_under_concurrent_writes() -> None:
    repo = InMemoryExecutionRepository(100)
    with ThreadPoolExecutor(max_workers=8) as pool:
        list(pool.map(lambda n: repo.add(_record(n)), range(500)))
    assert len(repo) == 100
    assert len({r.id for r in repo.list_recent(100)}) == 100


def test_service_uses_injected_clock_and_ids() -> None:
    ids = iter(["a", "b"])
    moment = datetime(2026, 12, 1, 9, 30, tzinfo=UTC)
    service = ExecutionService(InMemoryExecutionRepository(10), clock=lambda: moment, id_factory=lambda: next(ids))
    record = service.create(AlgorithmId.MERGE_SORT, [2, 1])
    assert (record.id, record.created_at) == ("a", moment)
    assert service.get("a").trace.final_state == [1, 2]
    assert service.stored_count == 1


def test_service_does_not_store_invalid_executions() -> None:
    service = ExecutionService(InMemoryExecutionRepository(10))
    with pytest.raises(InputValidationError):
        service.create(AlgorithmId.BINARY_SEARCH, [3, 2, 1], 2)
    assert service.stored_count == 0


def test_service_step_errors() -> None:
    service = ExecutionService(InMemoryExecutionRepository(10), id_factory=lambda: "x")
    service.create(AlgorithmId.LINEAR_SEARCH, [1, 2], 2)
    with pytest.raises(ExecutionNotFoundError):
        service.step("missing", 0)
    with pytest.raises(StepOutOfRangeError):
        service.step("x", 4)
    _, event, state = service.step("x", 0)
    assert event.step_id == 0
    assert state == [1, 2]


def test_service_streams_events_to_a_sink() -> None:
    received = []
    service = ExecutionService(InMemoryExecutionRepository(10))
    record = service.create(AlgorithmId.BUBBLE_SORT, [3, 2, 1], sink=received.append)
    assert received == record.trace.events
