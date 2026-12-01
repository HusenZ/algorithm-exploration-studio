"""Runtime settings, read from environment variables with local-friendly defaults."""

from __future__ import annotations

import os
from dataclasses import dataclass

DEFAULT_CORS_ORIGINS: tuple[str, ...] = ("http://localhost:5173", "http://127.0.0.1:5173")
DEFAULT_MAX_STORED_EXECUTIONS = 200


@dataclass(frozen=True)
class Settings:
    #: Browser origins allowed to call the API directly (the Vite dev server by default).
    cors_origins: tuple[str, ...] = DEFAULT_CORS_ORIGINS
    #: The in-memory store keeps at most this many executions, evicting the oldest.
    max_stored_executions: int = DEFAULT_MAX_STORED_EXECUTIONS

    @classmethod
    def from_env(cls) -> Settings:
        origins = os.environ.get("STUDIO_CORS_ORIGINS")
        capacity = os.environ.get("STUDIO_MAX_EXECUTIONS")
        return cls(
            cors_origins=(
                tuple(o.strip() for o in origins.split(",") if o.strip()) if origins else DEFAULT_CORS_ORIGINS
            ),
            max_stored_executions=int(capacity) if capacity else DEFAULT_MAX_STORED_EXECUTIONS,
        )
