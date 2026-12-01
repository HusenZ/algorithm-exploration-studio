from __future__ import annotations

from typing import Annotated

from fastapi import Depends, Request

from app.services.execution_service import ExecutionService


def get_execution_service(request: Request) -> ExecutionService:
    service: ExecutionService = request.app.state.execution_service
    return service


ExecutionServiceDep = Annotated[ExecutionService, Depends(get_execution_service)]
