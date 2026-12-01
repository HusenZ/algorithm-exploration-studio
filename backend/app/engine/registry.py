"""Catalog of supported algorithms: metadata plus how to run each one."""

from __future__ import annotations

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from enum import StrEnum
from types import MappingProxyType

from app.engine.algorithms import binary_search, bubble_sort, insertion_sort, linear_search, merge_sort
from app.engine.events import AlgorithmId
from app.engine.recorder import TraceRecorder

Runner = Callable[[TraceRecorder, int | None], None]


class AlgorithmKind(StrEnum):
    SORT = "sort"
    SEARCH = "search"


@dataclass(frozen=True)
class Complexity:
    best: str
    average: str
    worst: str
    space: str


@dataclass(frozen=True)
class AlgorithmSpec:
    id: AlgorithmId
    name: str
    kind: AlgorithmKind
    summary: str
    complexity: Complexity
    requires_sorted_input: bool
    runner: Runner

    @property
    def requires_target(self) -> bool:
        return self.kind is AlgorithmKind.SEARCH


class UnknownAlgorithmError(LookupError):
    def __init__(self, algorithm: str) -> None:
        supported = ", ".join(a.value for a in AlgorithmId)
        super().__init__(f"Unknown algorithm {algorithm!r}. Supported: {supported}")
        self.algorithm = algorithm


def _sorter(fn: Callable[[TraceRecorder], None]) -> Runner:
    def run(rec: TraceRecorder, _target: int | None) -> None:
        fn(rec)

    return run


def _searcher(fn: Callable[[TraceRecorder, int], None]) -> Runner:
    def run(rec: TraceRecorder, target: int | None) -> None:
        if target is None:  # guaranteed by input validation; guard against direct misuse
            raise ValueError("search algorithms require a target")
        fn(rec, target)

    return run


_SPECS: tuple[AlgorithmSpec, ...] = (
    AlgorithmSpec(
        id=AlgorithmId.BUBBLE_SORT,
        name="Bubble Sort",
        kind=AlgorithmKind.SORT,
        summary="Repeatedly swaps adjacent out-of-order pairs; stops early after a pass with no swaps.",
        complexity=Complexity(best="O(n)", average="O(n²)", worst="O(n²)", space="O(1)"),
        requires_sorted_input=False,
        runner=_sorter(bubble_sort),
    ),
    AlgorithmSpec(
        id=AlgorithmId.INSERTION_SORT,
        name="Insertion Sort",
        kind=AlgorithmKind.SORT,
        summary="Grows a sorted prefix by shifting larger elements right and inserting each key into the gap.",
        complexity=Complexity(best="O(n)", average="O(n²)", worst="O(n²)", space="O(1)"),
        requires_sorted_input=False,
        runner=_sorter(insertion_sort),
    ),
    AlgorithmSpec(
        id=AlgorithmId.MERGE_SORT,
        name="Merge Sort",
        kind=AlgorithmKind.SORT,
        summary="Recursively splits the array in half, then merges sorted halves through auxiliary buffers.",
        complexity=Complexity(best="O(n log n)", average="O(n log n)", worst="O(n log n)", space="O(n)"),
        requires_sorted_input=False,
        runner=_sorter(merge_sort),
    ),
    AlgorithmSpec(
        id=AlgorithmId.LINEAR_SEARCH,
        name="Linear Search",
        kind=AlgorithmKind.SEARCH,
        summary="Checks every element from left to right and returns the first match.",
        complexity=Complexity(best="O(1)", average="O(n)", worst="O(n)", space="O(1)"),
        requires_sorted_input=False,
        runner=_searcher(linear_search),
    ),
    AlgorithmSpec(
        id=AlgorithmId.BINARY_SEARCH,
        name="Binary Search",
        kind=AlgorithmKind.SEARCH,
        summary="Halves the search range of an ascending array by comparing the target with the midpoint.",
        complexity=Complexity(best="O(1)", average="O(log n)", worst="O(log n)", space="O(1)"),
        requires_sorted_input=True,
        runner=_searcher(binary_search),
    ),
)

REGISTRY: Mapping[AlgorithmId, AlgorithmSpec] = MappingProxyType({spec.id: spec for spec in _SPECS})


def get_spec(algorithm: AlgorithmId | str) -> AlgorithmSpec:
    try:
        return REGISTRY[AlgorithmId(algorithm)]
    except ValueError:
        raise UnknownAlgorithmError(str(algorithm)) from None


def list_specs() -> list[AlgorithmSpec]:
    return list(_SPECS)
