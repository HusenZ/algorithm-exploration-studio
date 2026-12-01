"""Execution storage.

The service depends only on the `ExecutionRepository` protocol. This milestone
ships a bounded in-memory implementation: executions are deterministic and
cheap to recompute, so durable storage would add weight without adding value
yet. A SQLite implementation can satisfy the same protocol later (a trace is
already JSON-serialisable via `Trace.model_dump_json()`).
"""

from __future__ import annotations

import threading
from collections import OrderedDict
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

from app.engine import Trace


@dataclass(frozen=True)
class ExecutionRecord:
    id: str
    created_at: datetime
    trace: Trace


class ExecutionRepository(Protocol):
    def add(self, record: ExecutionRecord) -> None: ...

    def get(self, execution_id: str) -> ExecutionRecord | None: ...

    def list_recent(self, limit: int) -> list[ExecutionRecord]: ...

    def __len__(self) -> int: ...


class InMemoryExecutionRepository:
    """Thread-safe store holding at most `capacity` records; the oldest are evicted first.

    FastAPI runs sync endpoints in a thread pool, so every access takes the lock.
    """

    def __init__(self, capacity: int) -> None:
        if capacity < 1:
            raise ValueError("capacity must be at least 1")
        self._capacity = capacity
        self._records: OrderedDict[str, ExecutionRecord] = OrderedDict()
        self._lock = threading.Lock()

    def add(self, record: ExecutionRecord) -> None:
        with self._lock:
            self._records[record.id] = record
            self._records.move_to_end(record.id)
            while len(self._records) > self._capacity:
                self._records.popitem(last=False)

    def get(self, execution_id: str) -> ExecutionRecord | None:
        with self._lock:
            return self._records.get(execution_id)

    def list_recent(self, limit: int) -> list[ExecutionRecord]:
        with self._lock:
            newest_first = reversed(self._records.values())
            return [record for record, _ in zip(newest_first, range(limit))]

    def __len__(self) -> int:
        with self._lock:
            return len(self._records)
