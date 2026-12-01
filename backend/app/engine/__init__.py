"""Algorithm execution engine: runs algorithms and records replayable event traces.

This package has no knowledge of HTTP, storage or presentation.
"""

from app.engine.events import AlgorithmId, EventType, Mutation, Trace, TraceEvent, TraceStats
from app.engine.executor import execute
from app.engine.recorder import EventSink, RecorderError, TraceRecorder, Value
from app.engine.registry import AlgorithmKind, AlgorithmSpec, UnknownAlgorithmError, get_spec, list_specs
from app.engine.replay import ReplayError, ReplayResult, TraceCursor, replay, state_at
from app.engine.validation import MAX_INPUT_LENGTH, MAX_VALUE, MIN_VALUE, InputValidationError

__all__ = [
    "MAX_INPUT_LENGTH",
    "MAX_VALUE",
    "MIN_VALUE",
    "AlgorithmId",
    "AlgorithmKind",
    "AlgorithmSpec",
    "EventSink",
    "EventType",
    "InputValidationError",
    "Mutation",
    "RecorderError",
    "ReplayError",
    "ReplayResult",
    "Trace",
    "TraceCursor",
    "TraceEvent",
    "TraceRecorder",
    "TraceStats",
    "UnknownAlgorithmError",
    "Value",
    "execute",
    "get_spec",
    "list_specs",
    "replay",
    "state_at",
]
