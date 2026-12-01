"""Correctness and cost characteristics of the three sorting algorithms."""

from __future__ import annotations

import math

import pytest

from app.engine import AlgorithmId, EventType, execute
from tests.conftest import SORTS, random_arrays

EDGE_CASES = {
    "empty": [],
    "single": [7],
    "two_sorted": [1, 2],
    "two_reversed": [2, 1],
    "already_sorted": [1, 2, 3, 4, 5, 6],
    "reverse_sorted": [6, 5, 4, 3, 2, 1],
    "duplicates": [3, 1, 3, 2, 1, 3],
    "all_equal": [4, 4, 4, 4],
    "negatives_and_bounds": [-3, 10, -999, 0, 999, -1],
    "max_length_reversed": list(range(50, 0, -1)),
}


@pytest.mark.parametrize("algorithm", SORTS)
@pytest.mark.parametrize("data", EDGE_CASES.values(), ids=EDGE_CASES.keys())
def test_sorts_edge_cases(algorithm: AlgorithmId, data: list[int]) -> None:
    trace = execute(algorithm, data)
    assert trace.final_state == sorted(data)
    assert trace.initial_state == data
    assert trace.found_index is None
    assert trace.target is None


@pytest.mark.parametrize("algorithm", SORTS)
def test_sorts_random_inputs(algorithm: AlgorithmId) -> None:
    for data in random_arrays(seed=1234, count=150):
        assert execute(algorithm, data).final_state == sorted(data), data


@pytest.mark.parametrize("algorithm", SORTS)
def test_caller_input_is_not_mutated(algorithm: AlgorithmId) -> None:
    data = [5, 3, 9, 1]
    execute(algorithm, data)
    assert data == [5, 3, 9, 1]


@pytest.mark.parametrize("algorithm", SORTS)
@pytest.mark.parametrize("data", [[], [42]], ids=["empty", "single"])
def test_trivial_inputs_produce_only_a_complete_event(algorithm: AlgorithmId, data: list[int]) -> None:
    trace = execute(algorithm, data)
    assert [e.event_type for e in trace.events] == [EventType.COMPLETE]
    assert "already sorted" in trace.events[0].description


# --- bubble sort ---------------------------------------------------------------


def test_bubble_sort_stops_after_one_pass_on_sorted_input() -> None:
    data = list(range(10))
    trace = execute(AlgorithmId.BUBBLE_SORT, data)
    assert trace.stats.comparisons == len(data) - 1
    assert trace.stats.swaps == 0
    complete = trace.events[-1]
    assert complete.variables["passes"] == 1
    assert "made no swaps" in complete.description


def test_bubble_sort_reverse_input_is_worst_case() -> None:
    n = 12
    trace = execute(AlgorithmId.BUBBLE_SORT, list(range(n, 0, -1)))
    expected = n * (n - 1) // 2
    assert trace.stats.comparisons == expected
    assert trace.stats.swaps == expected
    assert trace.stats.writes == 0


def test_bubble_sort_never_swaps_equal_elements() -> None:
    trace = execute(AlgorithmId.BUBBLE_SORT, [2, 2, 1, 1])
    for event in trace.events:
        if event.event_type is EventType.SWAP:
            assert event.mutations[0].old != event.mutations[1].old


# --- insertion sort -----------------------------------------------------------


def test_insertion_sort_sorted_input_is_linear_with_no_writes() -> None:
    data = list(range(10))
    trace = execute(AlgorithmId.INSERTION_SORT, data)
    assert trace.stats.comparisons == len(data) - 1
    assert trace.stats.writes == 0
    assert trace.stats.swaps == 0


def test_insertion_sort_reverse_input_is_worst_case() -> None:
    n = 12
    trace = execute(AlgorithmId.INSERTION_SORT, list(range(n, 0, -1)))
    pairs = n * (n - 1) // 2
    assert trace.stats.comparisons == pairs
    # every comparison shifts one element, plus one insert per key
    assert trace.stats.writes == pairs + (n - 1)
    assert trace.stats.swaps == 0


def test_insertion_sort_selects_each_key_once() -> None:
    data = [4, 1, 3, 2]
    trace = execute(AlgorithmId.INSERTION_SORT, data)
    selects = [e for e in trace.events if e.event_type is EventType.SELECT]
    assert [e.indices for e in selects] == [[1], [2], [3]]
    assert [e.variables["key"] for e in selects] == [1, 3, 2]


# --- merge sort ---------------------------------------------------------------


def test_merge_sort_comparisons_are_bounded_by_n_log_n() -> None:
    for data in random_arrays(seed=99, count=80):
        n = len(data)
        trace = execute(AlgorithmId.MERGE_SORT, data)
        bound = n * math.ceil(math.log2(n)) if n > 1 else 0
        assert trace.stats.comparisons <= bound, data


def test_merge_sort_rewrites_every_position_of_each_merged_range() -> None:
    for data in random_arrays(seed=5, count=40):
        trace = execute(AlgorithmId.MERGE_SORT, data)
        merged_sizes = sum(len(e.indices) for e in trace.events if e.event_type is EventType.PARTITION)
        assert trace.stats.writes == merged_sizes
        assert trace.stats.swaps == 0


def test_merge_sort_partitions_split_ranges_at_midpoint() -> None:
    trace = execute(AlgorithmId.MERGE_SORT, [8, 7, 6, 5, 4])
    splits = [(e.variables["lo"], e.variables["mid"], e.variables["hi"])
              for e in trace.events if e.event_type is EventType.PARTITION]
    assert splits == [(0, 2, 4), (0, 1, 2), (0, 0, 1), (3, 3, 4)]


def test_merge_sort_takes_from_left_run_on_ties() -> None:
    """Stability is invisible in the final array of plain integers, so check the trace itself."""
    trace = execute(AlgorithmId.MERGE_SORT, [2, 1, 2, 1])
    events = trace.events
    ties = [
        i
        for i, e in enumerate(events)
        if e.event_type is EventType.COMPARE and e.variables["left"][e.variables["i"]] == e.variables["right"][e.variables["j"]]
    ]
    assert ties, "input should produce at least one tied comparison"
    for i in ties:
        assert "take left" in events[i].description
        assert events[i + 1].event_type is EventType.WRITE
        assert events[i + 1].description.startswith("Take left[")
