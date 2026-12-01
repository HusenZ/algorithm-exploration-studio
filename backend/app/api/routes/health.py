from __future__ import annotations

from fastapi import APIRouter

from app import __version__
from app.api.dependencies import ExecutionServiceDep
from app.api.schemas import HealthResponse

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health", response_model=HealthResponse, summary="Liveness check")
def health(service: ExecutionServiceDep) -> HealthResponse:
    return HealthResponse(status="ok", version=__version__, stored_executions=service.stored_count)
