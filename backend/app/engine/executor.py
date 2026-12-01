"""Single entry point for running an algorithm and getting its trace."""

from __future__ import annotations

from collections.abc import Sequence

from app.engine.events import AlgorithmId, Trace
from app.engine.recorder import EventSink, TraceRecorder
from app.engine.registry import get_spec
from app.engine.validation import validate_input


def execute(
    algorithm: AlgorithmId | str,
    data: Sequence[int],
    target: int | None = None,
    *,
    sink: EventSink | None = None,
) -> Trace:
    """Validate the input, run the algorithm and return its complete trace.

    Raises `UnknownAlgorithmError` or `InputValidationError` for bad requests.
    The caller's `data` is never modified. Passing a `sink` streams each event
    as it is recorded, in addition to returning the full trace.
    """
    spec = get_spec(algorithm)
    validate_input(spec, data, target)
    recorder = TraceRecorder(spec.id, data, target=target, sink=sink)
    spec.runner(recorder, target)
    return recorder.finish()
