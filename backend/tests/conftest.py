from __future__ import annotations

import random

from app.engine import MAX_INPUT_LENGTH, MAX_VALUE, MIN_VALUE, AlgorithmId

SORTS = (AlgorithmId.BUBBLE_SORT, AlgorithmId.INSERTION_SORT, AlgorithmId.MERGE_SORT)
SEARCHES = (AlgorithmId.LINEAR_SEARCH, AlgorithmId.BINARY_SEARCH)
ALL_ALGORITHMS = SORTS + SEARCHES


def random_arrays(seed: int, count: int) -> list[list[int]]:
    """Deterministic random arrays covering empty to max length.

    Every third array draws from a narrow value range so duplicates are common.
    """
    rng = random.Random(seed)
    arrays = []
    for n in range(count):
        length = rng.randint(0, MAX_INPUT_LENGTH)
        lo, hi = (-5, 5) if n % 3 == 0 else (MIN_VALUE, MAX_VALUE)
        arrays.append([rng.randint(lo, hi) for _ in range(length)])
    return arrays


def search_cases(seed: int, count: int, *, sorted_input: bool) -> list[tuple[list[int], int]]:
    """(array, target) pairs where about half the targets are present in the array."""
    rng = random.Random(seed)
    cases = []
    for data in random_arrays(seed, count):
        if sorted_input:
            data = sorted(data)
        if data and rng.random() < 0.5:
            target = rng.choice(data)
        else:
            target = rng.randint(MIN_VALUE, MAX_VALUE)
        cases.append((data, target))
    return cases


def inputs_for(algorithm: AlgorithmId, seed: int = 7, count: int = 60) -> list[tuple[list[int], int | None]]:
    """Valid (data, target) inputs for any algorithm."""
    if algorithm in SORTS:
        return [(data, None) for data in random_arrays(seed, count)]
    return search_cases(seed, count, sorted_input=algorithm is AlgorithmId.BINARY_SEARCH)
