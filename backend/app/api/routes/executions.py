from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Query, Response

from app.api.dependencies import ExecutionServiceDep
from app.api.schemas import (
    CreateExecutionRequest,
    ErrorResponse,
    ExecutionList,
    ExecutionSummary,
    StepResponse,
    TraceResponse,
)

router = APIRouter(prefix="/api/executions", tags=["executions"])

MAX_LIST_LIMIT = 100
NOT_FOUND = {404: {"model": ErrorResponse, "description": "Unknown execution id or step"}}
INVALID = {422: {"model": ErrorResponse, "description": "Malformed request or input the algorithm cannot run"}}


@router.post(
    "",
    status_code=201,
    response_model=ExecutionSummary,
    responses=INVALID,
    summary="Run an algorithm on the given input and store its trace",
)
def create_execution(body: CreateExecutionRequest, response: Response, service: ExecutionServiceDep) -> ExecutionSummary:
    record = service.create(body.algorithm, body.input, body.target)
    response.headers["Location"] = f"/api/executions/{record.id}"
    return ExecutionSummary.from_record(record)


@router.get("", response_model=ExecutionList, responses=INVALID, summary="List recent executions, newest first")
def list_executions(
    service: ExecutionServiceDep,
    limit: Annotated[int, Query(ge=1, le=MAX_LIST_LIMIT)] = 20,
) -> ExecutionList:
    return ExecutionList(executions=[ExecutionSummary.from_record(r) for r in service.list_recent(limit)])


@router.get("/{execution_id}", response_model=ExecutionSummary, responses=NOT_FOUND, summary="Execution metadata and result")
def get_execution(execution_id: str, service: ExecutionServiceDep) -> ExecutionSummary:
    return ExecutionSummary.from_record(service.get(execution_id))


@router.get("/{execution_id}/trace", response_model=TraceResponse, responses=NOT_FOUND, summary="Full replayable trace")
def get_trace(execution_id: str, service: ExecutionServiceDep) -> TraceResponse:
    return TraceResponse.from_record(service.get(execution_id))


@router.get(
    "/{execution_id}/steps/{step}",
    response_model=StepResponse,
    responses=NOT_FOUND,
    summary="One event plus the array state after it, rebuilt by server-side replay",
)
def get_step(execution_id: str, step: int, service: ExecutionServiceDep) -> StepResponse:
    record, event, state = service.step(execution_id, step)
    return StepResponse(
        execution_id=record.id,
        step=step,
        total_steps=len(record.trace.events),
        event=event,
        state=state,
    )
