"""Event-level guarantees: exact sequences for small inputs, and invariants for all traces."""

from __future__ import annotations

import pytest

from app.engine import (
    AlgorithmId,
    EventType,
    RecorderError,
    Trace,
    TraceCursor,
    TraceEvent,
    TraceRecorder,
    Value,
    execute,
)
from tests.conftest import ALL_ALGORITHMS, SEARCHES, inputs_for

C, S, W = EventType.COMPARE, EventType.SWAP, EventType.WRITE
SEL, P = EventType.SELECT, EventType.PARTITION
F, NF, END = EventType.FOUND, EventType.NOT_FOUND, EventType.COMPLETE


def kinds(trace: Trace) -> list[EventType]:
    return [e.event_type for e in trace.events]


# --- exact sequences ------------------------------------------------------------


def test_bubble_sort_sequence() -> None:
    trace = execute(AlgorithmId.BUBBLE_SORT, [3, 1, 2])
    assert kinds(trace) == [C, S, C, S, C, END]
    assert [e.indices for e in trace.events[:5]] == [[0, 1], [0, 1], [1, 2], [1, 2], [0, 1]]


def test_insertion_sort_sequence() -> None:
    trace = execute(AlgorithmId.INSERTION_SORT, [2, 1])
    assert kinds(trace) == [SEL, C, W, W, END]
    shift, insert = trace.events[2], trace.events[3]
    assert (shift.mutations[0].index, shift.mutations[0].new) == (1, 2)
    assert (insert.mutations[0].index, insert.mutations[0].new) == (0, 1)


def test_insertion_sort_key_already_in_place_needs_no_write() -> None:
    trace = execute(AlgorithmId.INSERTION_SORT, [1, 2])
    assert kinds(trace) == [SEL, C, END]
    assert "key stays at a[1]" in trace.events[1].description


def test_merge_sort_sequence() -> None:
    trace = execute(AlgorithmId.MERGE_SORT, [2, 1])
    assert kinds(trace) == [P, SEL, C, W, W, END]
    assert trace.events[1].variables["left"] == [2]
    assert trace.events[1].variables["right"] == [1]
    assert "take right[0]" in trace.events[2].description


def test_linear_search_found_sequence() -> None:
    trace = execute(AlgorithmId.LINEAR_SEARCH, [4, 7, 7], 7)
    assert kinds(trace) == [C, C, F, END]
    assert trace.events[2].indices == [1]


def test_linear_search_not_found_sequence() -> None:
    trace = execute(AlgorithmId.LINEAR_SEARCH, [4, 7], 5)
    assert kinds(trace) == [C, C, NF, END]


def test_binary_search_found_sequence() -> None:
    trace = execute(AlgorithmId.BINARY_SEARCH, [1, 3, 5], 5)
    assert kinds(trace) == [P, SEL, C, P, SEL, C, F, END]
    assert [e.indices for e in trace.events if e.event_type is P] == [[0, 1, 2], [2]]
    assert [e.variables["mid"] for e in trace.events if e.event_type is SEL] == [1, 2]


def test_binary_search_not_found_sequence() -> None:
    trace = execute(AlgorithmId.BINARY_SEARCH, [1, 3], 4)
    assert kinds(trace) == [P, SEL, C, P, SEL, C, NF, END]
    assert trace.events[-2].variables == {"lo": 2, "hi": 1, "target": 4}


# --- invariants over many traces ------------------------------------------------


def _all_traces() -> list[Trace]:
    return [execute(algorithm, data, target) for algorithm in ALL_ALGORITHMS for data, target in inputs_for(algorithm)]


TRACES = _all_traces()


@pytest.mark.parametrize("trace", TRACES)
def test_trace_structure_invariants(trace: Trace) -> None:
    n = len(trace.initial_state)
    assert [e.step_id for e in trace.events] == list(range(len(trace.events)))
    assert all(e.algorithm == trace.algorithm for e in trace.events)
    assert kinds(trace).count(END) == 1 and trace.events[-1].event_type is END
    assert trace.stats.steps == len(trace.events)

    for event in trace.events:
        assert event.description.strip()
        assert all(0 <= i < n for i in event.indices)
        if event.event_type is S:
            assert len(event.mutations) == 2
        elif event.event_type is W:
            assert len(event.mutations) == 1
        else:
            assert event.mutations == []

    if trace.algorithm in SEARCHES:
        outcomes = [k for k in kinds(trace) if k in (F, NF)]
        assert len(outcomes) == 1
        assert trace.events[-2].event_type in (F, NF)


@pytest.mark.parametrize("trace", TRACES)
def test_metadata_counters_are_cumulative_and_match_stats(trace: Trace) -> None:
    previous = (0, 0, 0)
    for event in trace.events:
        m = event.metadata
        current = (m.comparisons, m.swaps, m.writes)
        delta = tuple(c - p for c, p in zip(current, previous))
        expected = {C: (1, 0, 0), S: (0, 1, 0), W: (0, 0, 1)}.get(event.event_type, (0, 0, 0))
        assert delta == expected, event
        previous = current
    assert previous == (trace.stats.comparisons, trace.stats.swaps, trace.stats.writes)


@pytest.mark.parametrize("trace", TRACES)
def test_descriptions_quote_the_reconstructed_state(trace: Trace) -> None:
    """Every mechanical description must match the values replay reconstructs at that step."""
    cursor = TraceCursor(trace.initial_state, trace.events)
    while not cursor.at_end:
        before = cursor.state
        event = cursor.step_forward()
        if event.event_type is C:
            for i in event.indices:
                assert f"a[{i}]={before[i]}" in event.description
            if trace.target is not None:
                assert f"target={trace.target}" in event.description
        elif event.event_type is S:
            i, j = event.indices
            assert f"a[{i}]={before[i]} and a[{j}]={before[j]}" in event.description
        elif event.event_type is W:
            m = event.mutations[0]
            assert m.old == before[m.index]
            assert f"write {m.new} to a[{m.index}] (was {m.old})" in event.description


@pytest.mark.parametrize("algorithm", ALL_ALGORITHMS)
def test_execution_is_deterministic(algorithm: AlgorithmId) -> None:
    for data, target in inputs_for(algorithm, seed=3, count=15):
        first = execute(algorithm, data, target)
        second = execute(algorithm, data, target)
        assert first.model_dump() == second.model_dump()


def test_sink_receives_every_event_in_order() -> None:
    received: list[TraceEvent] = []
    trace = execute(AlgorithmId.MERGE_SORT, [5, 2, 4, 1], sink=received.append)
    assert received == trace.events


# --- recorder misuse is caught ------------------------------------------------


def _recorder(data: list[int] | None = None, target: int | None = None) -> TraceRecorder:
    return TraceRecorder(AlgorithmId.BUBBLE_SORT, data if data is not None else [3, 1, 2], target=target)


def test_events_after_complete_are_rejected() -> None:
    rec = _recorder()
    rec.complete(description="done")
    with pytest.raises(RecorderError):
        rec.compare(0, 1)


def test_finish_requires_complete_event() -> None:
    rec = _recorder()
    rec.compare(0, 1)
    with pytest.raises(RecorderError):
        rec.finish()


def test_search_finish_requires_an_outcome() -> None:
    rec = _recorder(target=1)
    rec.complete(description="done")
    with pytest.raises(RecorderError):
        rec.finish()


def test_outcome_can_only_be_recorded_once() -> None:
    rec = _recorder(target=1)
    rec.found(1, description="found")
    with pytest.raises(RecorderError):
        rec.not_found(description="not found")


@pytest.mark.parametrize("index", [-1, 3, True])
def test_out_of_range_indices_are_rejected(index: int) -> None:
    rec = _recorder()
    with pytest.raises(IndexError):
        rec[index]
    with pytest.raises(IndexError):
        rec.write(index, 5)


def test_swap_with_itself_and_non_integer_writes_are_rejected() -> None:
    rec = _recorder()
    with pytest.raises(RecorderError):
        rec.swap(1, 1)
    with pytest.raises(RecorderError):
        rec.write(0, 2.5)  # type: ignore[arg-type]


def test_compare_with_value_operand_highlights_only_array_positions() -> None:
    rec = _recorder()
    assert rec.compare(0, Value("key", 3)) == 0
    assert rec.compare(Value("x", 1), Value("y", 2)) == -1
    rec.complete(description="done")
    events = rec.finish().events
    assert events[0].indices == [0]
    assert events[1].indices == []
    assert events[1].description == "Compare x=1 with y=2: 1 < 2"
