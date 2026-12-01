"""Application service: runs executions and serves stored traces.

Transport-agnostic on purpose. The REST routes call it today; a WebSocket
endpoint can call the same `create` with an `EventSink` to stream events live,
or walk a stored trace with `step`.
"""

from __future__ import annotations

from collections.abc import Callable, Sequence
from datetime import UTC, datetime
from uuid import uuid4

from app.engine import AlgorithmId, EventSink, TraceEvent, execute, state_at
from app.storage.repository import ExecutionRecord, ExecutionRepository


class ExecutionNotFoundError(LookupError):
    def __init__(self, execution_id: str) -> None:
        super().__init__(f"No execution with id {execution_id!r}")
        self.execution_id = execution_id


class StepOutOfRangeError(LookupError):
    def __init__(self, step: int, total: int) -> None:
        valid = f"0..{total - 1}" if total else "none"
        super().__init__(f"Step {step} does not exist; this execution has {total} steps (valid: {valid})")
        self.step = step
        self.total = total


def _utc_now() -> datetime:
    return datetime.now(UTC)


def _new_id() -> str:
    return uuid4().hex


class ExecutionService:
    def __init__(
        self,
        repository: ExecutionRepository,
        *,
        clock: Callable[[], datetime] = _utc_now,
        id_factory: Callable[[], str] = _new_id,
    ) -> None:
        self._repository = repository
        self._clock = clock
        self._id_factory = id_factory

    def create(
        self,
        algorithm: AlgorithmId | str,
        data: Sequence[int],
        target: int | None = None,
        *,
        sink: EventSink | None = None,
    ) -> ExecutionRecord:
        """Run the algorithm and store the trace. Invalid input raises before anything is stored."""
        trace = execute(algorithm, data, target, sink=sink)
        record = ExecutionRecord(id=self._id_factory(), created_at=self._clock(), trace=trace)
        self._repository.add(record)
        return record

    def get(self, execution_id: str) -> ExecutionRecord:
        record = self._repository.get(execution_id)
        if record is None:
            raise ExecutionNotFoundError(execution_id)
        return record

    def list_recent(self, limit: int) -> list[ExecutionRecord]:
        return self._repository.list_recent(limit)

    def step(self, execution_id: str, step: int) -> tuple[ExecutionRecord, TraceEvent, list[int]]:
        """The event at `step` and the array state after it, rebuilt by replaying deltas."""
        record = self.get(execution_id)
        events = record.trace.events
        if not 0 <= step < len(events):
            raise StepOutOfRangeError(step, len(events))
        return record, events[step], state_at(record.trace.initial_state, events, step)

    @property
    def stored_count(self) -> int:
        return len(self._repository)
