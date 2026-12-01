"""Map domain and validation errors to one JSON error envelope.

Every error response has the shape::

    {"error": {"code": "...", "message": "...", "field": "..." | null, "details": [...]}}

so the frontend can show the message next to the right form control.
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.api.schemas import ErrorBody, ErrorDetail, ErrorResponse
from app.engine import InputValidationError, UnknownAlgorithmError
from app.services.execution_service import ExecutionNotFoundError, StepOutOfRangeError

_LOCATION_ROOTS = {"body", "query", "path", "header"}


def _respond(status: int, body: ErrorBody) -> JSONResponse:
    return JSONResponse(status_code=status, content=ErrorResponse(error=body).model_dump())


def _describe_location(loc: Sequence[Any]) -> tuple[str | None, str]:
    """('body', 'input', 1) -> field 'input', path 'input[1]'."""
    parts = [p for p in loc if p not in _LOCATION_ROOTS]
    if not parts:
        return None, ""
    path = str(parts[0])
    for part in parts[1:]:
        path += f"[{part}]" if isinstance(part, int) else f".{part}"
    return str(parts[0]), path


def _validation_details(exc: RequestValidationError) -> list[ErrorDetail]:
    details = []
    for err in exc.errors():
        if err.get("type") == "json_invalid":
            details.append(ErrorDetail(field=None, message="Request body is not valid JSON"))
            continue
        field, path = _describe_location(err.get("loc", ()))
        message = f"{path}: {err['msg']}" if path else str(err["msg"])
        details.append(ErrorDetail(field=field, message=message))
    return details


def register_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def _request_validation(_: Request, exc: RequestValidationError) -> JSONResponse:
        details = _validation_details(exc)
        first = details[0] if details else ErrorDetail(message="Invalid request")
        return _respond(422, ErrorBody(code="invalid_request", message=first.message, field=first.field, details=details))

    @app.exception_handler(InputValidationError)
    async def _input_validation(_: Request, exc: InputValidationError) -> JSONResponse:
        return _respond(422, ErrorBody(code="invalid_input", message=exc.message, field=exc.field))

    @app.exception_handler(UnknownAlgorithmError)
    async def _unknown_algorithm(_: Request, exc: UnknownAlgorithmError) -> JSONResponse:
        return _respond(422, ErrorBody(code="unknown_algorithm", message=str(exc), field="algorithm"))

    @app.exception_handler(ExecutionNotFoundError)
    async def _not_found(_: Request, exc: ExecutionNotFoundError) -> JSONResponse:
        return _respond(404, ErrorBody(code="not_found", message=str(exc)))

    @app.exception_handler(StepOutOfRangeError)
    async def _step_out_of_range(_: Request, exc: StepOutOfRangeError) -> JSONResponse:
        return _respond(404, ErrorBody(code="step_not_found", message=str(exc), field="step"))
