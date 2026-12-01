"""Replay guarantees: the events alone reconstruct every step and the final result."""

from __future__ import annotations

import random

import pytest

from app.engine import (
    AlgorithmId,
    EventType,
    Mutation,
    ReplayError,
    Trace,
    TraceCursor,
    execute,
    replay,
    state_at,
)
from tests.conftest import ALL_ALGORITHMS, SORTS, inputs_for


def expected_result(algorithm: AlgorithmId, data: list[int], target: int | None) -> tuple[list[int], int | None]:
    """Ground truth computed without the engine."""
    if algorithm in SORTS:
        return sorted(data), None
    assert target is not None
    return list(data), (data.index(target) if target in data else None)


@pytest.mark.parametrize("algorithm", ALL_ALGORITHMS)
def test_replay_reconstructs_the_correct_final_result(algorithm: AlgorithmId) -> None:
    for data, target in inputs_for(algorithm, seed=11, count=120):
        trace = execute(algorithm, data, target)
        result = replay(trace)
        expected_state, expected_index = expected_result(algorithm, data, target)

        assert result.final_state == expected_state
        assert result.final_state == trace.final_state
        assert result.found_index == trace.found_index
        if algorithm is AlgorithmId.BINARY_SEARCH and expected_index is not None:
            # duplicates may yield any matching index
            assert result.found_index is not None and data[result.found_index] == target
        else:
            assert result.found_index == expected_index


@pytest.mark.parametrize("algorithm", ALL_ALGORITHMS)
def test_stepping_backward_retraces_every_forward_state(algorithm: AlgorithmId) -> None:
    for data, target in inputs_for(algorithm, seed=12, count=30):
        trace = execute(algorithm, data, target)
        cursor = TraceCursor(trace.initial_state, trace.events)

        forward_states = [cursor.state]
        while not cursor.at_end:
            cursor.step_forward()
            forward_states.append(cursor.state)
        assert cursor.state == trace.final_state

        backward_states = [cursor.state]
        while not cursor.at_start:
            cursor.step_backward()
            backward_states.append(cursor.state)

        assert backward_states == forward_states[::-1]
        assert cursor.state == data


@pytest.mark.parametrize("algorithm", SORTS)
def test_random_seeks_match_fresh_replays(algorithm: AlgorithmId) -> None:
    rng = random.Random(13)
    data = [rng.randint(-50, 50) for _ in range(25)]
    trace = execute(algorithm, data)
    cursor = TraceCursor(trace.initial_state, trace.events)
    last = len(trace.events) - 1
    for _ in range(200):
        step = rng.randint(-1, last)
        assert cursor.seek(step) == state_at(trace.initial_state, trace.events, step)


def test_state_at_boundaries() -> None:
    trace = execute(AlgorithmId.BUBBLE_SORT, [2, 1])
    assert state_at(trace.initial_state, trace.events, -1) == [2, 1]
    assert state_at(trace.initial_state, trace.events, len(trace.events) - 1) == [1, 2]
    with pytest.raises(IndexError):
        state_at(trace.initial_state, trace.events, len(trace.events))
    with pytest.raises(IndexError):
        state_at(trace.initial_state, trace.events, -2)


def test_cursor_refuses_to_move_past_either_end() -> None:
    trace = execute(AlgorithmId.LINEAR_SEARCH, [1], 1)
    cursor = TraceCursor(trace.initial_state, trace.events)
    with pytest.raises(IndexError):
        cursor.step_backward()
    cursor.seek(len(trace.events) - 1)
    with pytest.raises(IndexError):
        cursor.step_forward()


def _tamper(trace: Trace, step: int, mutation: Mutation) -> Trace:
    events = list(trace.events)
    events[step] = events[step].model_copy(update={"mutations": [mutation, *events[step].mutations[1:]]})
    return trace.model_copy(update={"events": events})


def test_replay_detects_a_corrupted_trace() -> None:
    trace = execute(AlgorithmId.INSERTION_SORT, [3, 2, 1])
    step = next(e.step_id for e in trace.events if e.event_type is EventType.WRITE)
    real = trace.events[step].mutations[0]
    corrupted = _tamper(trace, step, Mutation(index=real.index, old=real.old + 1, new=real.new))
    with pytest.raises(ReplayError, match=f"step {step}"):
        replay(corrupted)


@pytest.mark.parametrize("algorithm", ALL_ALGORITHMS)
def test_trace_stores_deltas_not_snapshots(algorithm: AlgorithmId) -> None:
    """Total stored mutations equal the number of element changes; nothing else carries array state."""
    for data, target in inputs_for(algorithm, seed=14, count=20):
        trace = execute(algorithm, data, target)
        total_mutations = sum(len(e.mutations) for e in trace.events)
        assert total_mutations == 2 * trace.stats.swaps + trace.stats.writes


@pytest.mark.parametrize("algorithm", ALL_ALGORITHMS)
def test_trace_survives_json_round_trip(algorithm: AlgorithmId) -> None:
    data, target = inputs_for(algorithm, seed=15, count=1)[0]
    trace = execute(algorithm, data, target)
    restored = Trace.model_validate_json(trace.model_dump_json())
    assert restored == trace
    assert replay(restored).final_state == trace.final_state
