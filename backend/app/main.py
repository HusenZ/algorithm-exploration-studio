"""FastAPI application factory.

Run locally with::

    uvicorn app.main:app --reload --port 8000
"""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app import __version__
from app.api.errors import register_error_handlers
from app.api.routes import algorithms, executions, health
from app.config import Settings
from app.services.execution_service import ExecutionService
from app.storage.repository import ExecutionRepository, InMemoryExecutionRepository


def create_app(settings: Settings | None = None, *, repository: ExecutionRepository | None = None) -> FastAPI:
    settings = settings or Settings.from_env()
    app = FastAPI(
        title="Algorithm Exploration & Debugging Studio API",
        version=__version__,
        description="Runs algorithms on user input and serves replayable, event-level execution traces.",
    )
    app.state.settings = settings
    app.state.execution_service = ExecutionService(
        repository if repository is not None else InMemoryExecutionRepository(settings.max_stored_executions)
    )

    # Worst-case traces (O(n^2) events at n=50) are several hundred KB of JSON
    # and compress well.
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.cors_origins),
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
        expose_headers=["Location"],
    )

    register_error_handlers(app)
    app.include_router(health.router)
    app.include_router(algorithms.router)
    app.include_router(executions.router)
    return app


app = create_app()
