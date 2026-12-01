"""Rebuild execution state from a trace, forward or backward.

Only `initial_state` and `events` are used. The engine's own reported result
(`Trace.final_state`, `Trace.found_index`) is never read here, so comparing
`replay(trace)` against it is an independent check of the trace.

Step convention: "state at step k" is the array after events[0..k] have been
applied. Step -1 is the initial input, before any event.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass

from app.engine.events import EventType, Trace, TraceEvent


class ReplayError(ValueError):
    """The trace is inconsistent with the state it is being applied to."""


def apply_event(state: list[int], event: TraceEvent) -> None:
    """Apply an event's mutations to `state` in place (step forward)."""
    for m in event.mutations:
        _check(state, m.index, m.old, event, "apply")
        state[m.index] = m.new


def revert_event(state: list[int], event: TraceEvent) -> None:
    """Undo an event's mutations on `state` in place (step backward)."""
    for m in reversed(event.mutations):
        _check(state, m.index, m.new, event, "revert")
        state[m.index] = m.old


def _check(state: list[int], index: int, expected: int, event: TraceEvent, action: str) -> None:
    if index >= len(state):
        raise ReplayError(f"step {event.step_id}: cannot {action}, index {index} is out of range")
    if state[index] != expected:
        raise ReplayError(
            f"step {event.step_id}: cannot {action}, a[{index}] is {state[index]} but the trace expects {expected}"
        )


class TraceCursor:
    """Walks a trace in both directions using only per-event deltas.

    `position` is the step whose effects are currently applied (-1 means none).
    No snapshots are stored: moving backward reverts the `old` values.
    """

    def __init__(self, initial_state: Sequence[int], events: Sequence[TraceEvent]) -> None:
        self._state = list(initial_state)
        self._events = events
        self.position = -1

    @property
    def state(self) -> list[int]:
        return list(self._state)

    @property
    def at_start(self) -> bool:
        return self.position == -1

    @property
    def at_end(self) -> bool:
        return self.position == len(self._events) - 1

    def step_forward(self) -> TraceEvent:
        if self.at_end:
            raise IndexError("already at the last step")
        event = self._events[self.position + 1]
        apply_event(self._state, event)
        self.position += 1
        return event

    def step_backward(self) -> TraceEvent:
        if self.at_start:
            raise IndexError("already before the first step")
        event = self._events[self.position]
        revert_event(self._state, event)
        self.position -= 1
        return event

    def seek(self, step: int) -> list[int]:
        if not -1 <= step < len(self._events):
            raise IndexError(f"step {step} is out of range [-1, {len(self._events) - 1}]")
        while self.position < step:
            self.step_forward()
        while self.position > step:
            self.step_backward()
        return self.state


def state_at(initial_state: Sequence[int], events: Sequence[TraceEvent], step: int) -> list[int]:
    return TraceCursor(initial_state, events).seek(step)


@dataclass(frozen=True)
class ReplayResult:
    final_state: list[int]
    found_index: int | None


def replay(trace: Trace) -> ReplayResult:
    """Reconstruct the final result from the input and events alone."""
    state = list(trace.initial_state)
    found_index: int | None = None
    for event in trace.events:
        apply_event(state, event)
        if event.event_type is EventType.FOUND:
            found_index = event.indices[0]
    return ReplayResult(final_state=state, found_index=found_index)
