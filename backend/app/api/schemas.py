"""Request and response bodies for the REST API.

The engine's own models (`TraceEvent`, `TraceStats`, `Mutation`) are reused
as-is so the wire format and the replay logic share one definition.
"""

from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, StrictInt

from app.engine import (
    MAX_INPUT_LENGTH,
    MAX_VALUE,
    MIN_VALUE,
    AlgorithmId,
    AlgorithmKind,
    AlgorithmSpec,
    TraceEvent,
    TraceStats,
    get_spec,
)
from app.storage.repository import ExecutionRecord

# --------------------------------------------------------------------- errors


class ErrorDetail(BaseModel):
    field: str | None = None
    message: str


class ErrorBody(BaseModel):
    code: str = Field(description="Machine-readable error kind, e.g. invalid_input, invalid_request, not_found.")
    message: str
    field: str | None = Field(default=None, description="Request field the error is about, when there is one.")
    details: list[ErrorDetail] = Field(default_factory=list)


class ErrorResponse(BaseModel):
    error: ErrorBody


# ----------------------------------------------------------------- algorithms


class ComplexityInfo(BaseModel):
    best: str
    average: str
    worst: str
    space: str


class AlgorithmInfo(BaseModel):
    id: AlgorithmId
    name: str
    kind: AlgorithmKind
    summary: str
    complexity: ComplexityInfo
    requires_target: bool
    requires_sorted_input: bool

    @classmethod
    def from_spec(cls, spec: AlgorithmSpec) -> AlgorithmInfo:
        c = spec.complexity
        return cls(
            id=spec.id,
            name=spec.name,
            kind=spec.kind,
            summary=spec.summary,
            complexity=ComplexityInfo(best=c.best, average=c.average, worst=c.worst, space=c.space),
            requires_target=spec.requires_target,
            requires_sorted_input=spec.requires_sorted_input,
        )


class InputLimits(BaseModel):
    max_length: int = MAX_INPUT_LENGTH
    min_value: int = MIN_VALUE
    max_value: int = MAX_VALUE


class AlgorithmCatalog(BaseModel):
    algorithms: list[AlgorithmInfo]
    limits: InputLimits


# ----------------------------------------------------------------- executions


class CreateExecutionRequest(BaseModel):
    """Shape and type checks only; the engine enforces limits and per-algorithm rules."""

    model_config = ConfigDict(extra="forbid")

    algorithm: AlgorithmId
    input: list[StrictInt] = Field(description="Integers to sort or search. May be empty.")
    target: StrictInt | None = Field(default=None, description="Required for searches; must be omitted for sorts.")


class ExecutionResult(BaseModel):
    final_state: list[int]
    found_index: int | None = Field(description="Index of the target for searches; null if absent or for sorts.")


class ExecutionSummary(BaseModel):
    id: str
    algorithm: AlgorithmId
    algorithm_name: str
    kind: AlgorithmKind
    created_at: datetime
    input: list[int]
    target: int | None
    result: ExecutionResult
    stats: TraceStats

    @classmethod
    def from_record(cls, record: ExecutionRecord) -> ExecutionSummary:
        trace = record.trace
        spec = get_spec(trace.algorithm)
        return cls(
            id=record.id,
            algorithm=trace.algorithm,
            algorithm_name=spec.name,
            kind=spec.kind,
            created_at=record.created_at,
            input=trace.initial_state,
            target=trace.target,
            result=ExecutionResult(final_state=trace.final_state, found_index=trace.found_index),
            stats=trace.stats,
        )


class ExecutionList(BaseModel):
    executions: list[ExecutionSummary]


class TraceResponse(BaseModel):
    """Everything needed to replay an execution: the input plus the ordered events.

    `final_state` and `found_index` are the engine's reported result, so a
    client can replay the events and verify it reproduces them.
    """

    execution_id: str
    algorithm: AlgorithmId
    initial_state: list[int]
    target: int | None
    events: list[TraceEvent]
    final_state: list[int]
    found_index: int | None
    stats: TraceStats

    @classmethod
    def from_record(cls, record: ExecutionRecord) -> TraceResponse:
        trace = record.trace
        return cls(
            execution_id=record.id,
            algorithm=trace.algorithm,
            initial_state=trace.initial_state,
            target=trace.target,
            events=trace.events,
            final_state=trace.final_state,
            found_index=trace.found_index,
            stats=trace.stats,
        )


class StepResponse(BaseModel):
    execution_id: str
    step: int
    total_steps: int
    event: TraceEvent
    state: list[int] = Field(description="Array after this event, reconstructed on the server by replay.")


class HealthResponse(BaseModel):
    status: str
    version: str
    stored_executions: int
