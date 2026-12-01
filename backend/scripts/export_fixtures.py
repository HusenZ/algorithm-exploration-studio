"""Export real engine output as test fixtures for the frontend.

The frontend's tests replay these traces, so they exercise exactly the data the
API serves rather than hand-written mocks. A backend test fails when this file
is out of date with the engine.

Run from backend/:

    .venv/bin/python -m scripts.export_fixtures
"""

from __future__ import annotations

import json
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from app.api.schemas import AlgorithmCatalog, AlgorithmInfo, InputLimits, TraceResponse
from app.engine import execute, list_specs
from app.storage.repository import ExecutionRecord

FIXTURE_PATH = Path(__file__).resolve().parents[2] / "frontend" / "src" / "test" / "fixtures" / "engine-output.json"

# name: (algorithm, input, target)
CASES: dict[str, tuple[str, list[int], int | None]] = {
    "bubble_basic": ("bubble_sort", [5, 1, 4, 2, 8], None),
    "bubble_empty": ("bubble_sort", [], None),
    "insertion_reversed": ("insertion_sort", [4, 3, 2, 1], None),
    "merge_mixed": ("merge_sort", [5, 2, 4, 7, 1, 3, 2, 6], None),
    "linear_found": ("linear_search", [7, 3, 9, 3], 3),
    "linear_missing": ("linear_search", [7, 3, 9], 4),
    "binary_found": ("binary_search", [1, 3, 5, 7, 9, 11, 13], 9),
    "binary_missing": ("binary_search", [1, 3, 5, 7], 4),
}

_EPOCH = datetime(2026, 1, 1, tzinfo=UTC)


def build_fixtures() -> dict[str, Any]:
    traces = {}
    for name, (algorithm, data, target) in CASES.items():
        record = ExecutionRecord(id=f"fixture-{name}", created_at=_EPOCH, trace=execute(algorithm, data, target))
        traces[name] = TraceResponse.from_record(record).model_dump(mode="json")
    catalog = AlgorithmCatalog(algorithms=[AlgorithmInfo.from_spec(s) for s in list_specs()], limits=InputLimits())
    return {"catalog": catalog.model_dump(mode="json"), "traces": traces}


def render() -> str:
    return json.dumps(build_fixtures(), indent=1, ensure_ascii=False) + "\n"


def main() -> None:
    FIXTURE_PATH.parent.mkdir(parents=True, exist_ok=True)
    FIXTURE_PATH.write_text(render(), encoding="utf-8")
    print(f"Wrote {len(CASES)} traces and the catalog to {FIXTURE_PATH}")


if __name__ == "__main__":
    main()
