"""Correctness and cost characteristics of linear and binary search."""

from __future__ import annotations

import math

import pytest

from app.engine import AlgorithmId, EventType, execute
from tests.conftest import search_cases

LINEAR_CASES = [
    pytest.param([4, 2, 7], 7, 2, id="last"),
    pytest.param([4, 2, 7], 4, 0, id="first"),
    pytest.param([5, 3, 5, 3], 3, 1, id="duplicates_first_occurrence"),
    pytest.param([1, 2, 3], 9, None, id="missing"),
    pytest.param([], 1, None, id="empty"),
    pytest.param([8], 8, 0, id="single_hit"),
    pytest.param([8], 1, None, id="single_miss"),
    pytest.param([-5, -999, 999], -999, 1, id="negative"),
]

BINARY_CASES = [
    pytest.param([1, 3, 5, 7, 9], 7, 3, id="right_half"),
    pytest.param([1, 3, 5, 7, 9], 1, 0, id="first"),
    pytest.param([1, 3, 5, 7, 9], 9, 4, id="last"),
    pytest.param([1, 3, 5, 7, 9], 5, 2, id="exact_mid"),
    pytest.param([1, 3, 5, 7, 9], 4, None, id="missing_inside"),
    pytest.param([1, 3, 5, 7, 9], 0, None, id="below_all"),
    pytest.param([1, 3, 5, 7, 9], 10, None, id="above_all"),
    pytest.param([], 3, None, id="empty"),
    pytest.param([2], 2, 0, id="single_hit"),
    pytest.param([2], 3, None, id="single_miss"),
]


@pytest.mark.parametrize(("data", "target", "expected"), LINEAR_CASES)
def test_linear_search(data: list[int], target: int, expected: int | None) -> None:
    trace = execute(AlgorithmId.LINEAR_SEARCH, data, target)
    assert trace.found_index == expected
    assert trace.final_state == data  # searching never modifies the array


@pytest.mark.parametrize(("data", "target", "expected"), BINARY_CASES)
def test_binary_search(data: list[int], target: int, expected: int | None) -> None:
    trace = execute(AlgorithmId.BINARY_SEARCH, data, target)
    assert trace.found_index == expected
    assert trace.final_state == data


def test_binary_search_with_duplicates_returns_a_matching_index() -> None:
    data = [1, 2, 2, 2, 2, 3, 4]
    trace = execute(AlgorithmId.BINARY_SEARCH, data, 2)
    assert trace.found_index is not None
    assert data[trace.found_index] == 2


def test_linear_search_random_inputs_match_list_index() -> None:
    for data, target in search_cases(seed=21, count=200, sorted_input=False):
        trace = execute(AlgorithmId.LINEAR_SEARCH, data, target)
        expected = data.index(target) if target in data else None
        assert trace.found_index == expected, (data, target)
        # cost: comparisons up to and including the match, or all of them
        assert trace.stats.comparisons == (expected + 1 if expected is not None else len(data))


def test_binary_search_random_inputs_are_correct_and_logarithmic() -> None:
    for data, target in search_cases(seed=22, count=200, sorted_input=True):
        trace = execute(AlgorithmId.BINARY_SEARCH, data, target)
        if target in data:
            assert trace.found_index is not None, (data, target)
            assert data[trace.found_index] == target
        else:
            assert trace.found_index is None, (data, target)
        max_rounds = math.floor(math.log2(len(data))) + 1 if data else 0
        assert trace.stats.comparisons <= max_rounds, (data, target)


def test_binary_search_partitions_shrink_every_round() -> None:
    data = list(range(0, 64, 2))[:31]
    trace = execute(AlgorithmId.BINARY_SEARCH, data, 61)  # absent, forces the longest path
    sizes = [len(e.indices) for e in trace.events if e.event_type is EventType.PARTITION]
    assert sizes == sorted(sizes, reverse=True)
    assert all(later < earlier for earlier, later in zip(sizes, sizes[1:]))
    assert trace.found_index is None


@pytest.mark.parametrize("algorithm", [AlgorithmId.LINEAR_SEARCH, AlgorithmId.BINARY_SEARCH])
def test_empty_array_search_reports_not_found_without_comparisons(algorithm: AlgorithmId) -> None:
    trace = execute(algorithm, [], 5)
    assert [e.event_type for e in trace.events] == [EventType.NOT_FOUND, EventType.COMPLETE]
    assert trace.stats.comparisons == 0
    assert "empty" in trace.events[0].description
