"""Input rules enforced by the engine before any algorithm runs."""

from __future__ import annotations

import pytest

from app.engine import (
    MAX_INPUT_LENGTH,
    AlgorithmId,
    InputValidationError,
    UnknownAlgorithmError,
    execute,
)
from tests.conftest import SEARCHES, SORTS


@pytest.mark.parametrize("algorithm", SEARCHES)
def test_search_without_target_is_rejected(algorithm: AlgorithmId) -> None:
    with pytest.raises(InputValidationError) as exc:
        execute(algorithm, [1, 2, 3])
    assert exc.value.field == "target"


@pytest.mark.parametrize("algorithm", SORTS)
def test_sort_with_target_is_rejected(algorithm: AlgorithmId) -> None:
    with pytest.raises(InputValidationError) as exc:
        execute(algorithm, [1, 2, 3], target=2)
    assert exc.value.field == "target"


def test_binary_search_rejects_unsorted_input_and_names_the_violation() -> None:
    with pytest.raises(InputValidationError) as exc:
        execute(AlgorithmId.BINARY_SEARCH, [1, 5, 3, 7], target=3)
    assert exc.value.field == "input"
    assert "a[1]=5 > a[2]=3" in exc.value.message


def test_binary_search_accepts_sorted_input_with_duplicates() -> None:
    execute(AlgorithmId.BINARY_SEARCH, [1, 1, 2, 2, 2], target=2)


def test_input_longer_than_limit_is_rejected() -> None:
    with pytest.raises(InputValidationError) as exc:
        execute(AlgorithmId.BUBBLE_SORT, list(range(MAX_INPUT_LENGTH + 1)))
    assert exc.value.field == "input"
    execute(AlgorithmId.BUBBLE_SORT, list(range(MAX_INPUT_LENGTH)))  # exactly at the limit is fine


@pytest.mark.parametrize("bad", [1000, -1000])
def test_values_outside_range_are_rejected(bad: int) -> None:
    with pytest.raises(InputValidationError) as exc:
        execute(AlgorithmId.MERGE_SORT, [1, bad, 2])
    assert "index 1" in exc.value.message


@pytest.mark.parametrize("bad", [1.5, "3", True, None])
def test_non_integer_values_are_rejected(bad: object) -> None:
    with pytest.raises(InputValidationError) as exc:
        execute(AlgorithmId.INSERTION_SORT, [1, bad, 2])  # type: ignore[list-item]
    assert exc.value.field == "input"


@pytest.mark.parametrize("bad", [1000, 2.5, True])
def test_invalid_target_is_rejected(bad: object) -> None:
    with pytest.raises(InputValidationError) as exc:
        execute(AlgorithmId.LINEAR_SEARCH, [1, 2], target=bad)  # type: ignore[arg-type]
    assert exc.value.field == "target"


def test_unknown_algorithm_is_rejected() -> None:
    with pytest.raises(UnknownAlgorithmError) as exc:
        execute("quick_sort", [3, 1, 2])
    assert "bubble_sort" in str(exc.value)  # lists the supported ids


def test_algorithm_id_may_be_given_as_a_string() -> None:
    assert execute("merge_sort", [2, 1]).final_state == [1, 2]
