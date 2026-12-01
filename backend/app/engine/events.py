"""Typed schema for execution traces.

An execution trace is the algorithm's input plus an ordered list of events.
Events never carry a copy of the array. Every state change is recorded as a
`Mutation` holding the index, the old value and the new value. That makes a
trace:

* compact: storage grows with the number of changes, not steps x array size;
* replayable forward: apply each `new` value starting from the input;
* replayable backward: restore each `old` value, so stepping back needs no
  snapshots;
* self-checking: replay verifies every `old` value against the reconstructed
  state, so a corrupted or inconsistent trace is detected rather than shown.
"""

from __future__ import annotations

from enum import StrEnum

from pydantic import BaseModel, ConfigDict, Field


class AlgorithmId(StrEnum):
    BUBBLE_SORT = "bubble_sort"
    INSERTION_SORT = "insertion_sort"
    MERGE_SORT = "merge_sort"
    LINEAR_SEARCH = "linear_search"
    BINARY_SEARCH = "binary_search"


class EventType(StrEnum):
    COMPARE = "compare"  # two values were compared; no state change
    SWAP = "swap"  # two positions exchanged values (two mutations)
    WRITE = "write"  # one position was overwritten (one mutation)
    SELECT = "select"  # the algorithm chose element(s) to work on next
    PARTITION = "partition"  # the algorithm split or narrowed its working range
    FOUND = "found"  # the search target was located
    NOT_FOUND = "not_found"  # the search finished without locating the target
    COMPLETE = "complete"  # final event of every trace


#: Event types that change the array. Every other event leaves it untouched.
MUTATING_EVENT_TYPES: frozenset[EventType] = frozenset({EventType.SWAP, EventType.WRITE})

#: Values allowed in an event's `variables` map (loop counters, keys, buffers).
VariableValue = int | str | bool | None | list[int]


class Mutation(BaseModel):
    """A single-position change to the working array."""

    model_config = ConfigDict(frozen=True)

    index: int = Field(ge=0)
    old: int
    new: int


class EventMetadata(BaseModel):
    """Running operation counters, as of (and including) this event."""

    model_config = ConfigDict(frozen=True)

    comparisons: int = Field(ge=0)
    swaps: int = Field(ge=0)
    writes: int = Field(ge=0)


class TraceEvent(BaseModel):
    """One observable step of an algorithm's execution."""

    model_config = ConfigDict(frozen=True)

    step_id: int = Field(ge=0, description="Zero-based position of this event in the trace.")
    algorithm: AlgorithmId
    event_type: EventType
    description: str = Field(
        min_length=1,
        description="Human-readable explanation built from the actual values at this step.",
    )
    indices: list[int] = Field(
        default_factory=list,
        description="Positions in the working array this event is about (for highlighting).",
    )
    mutations: list[Mutation] = Field(
        default_factory=list,
        description="State changes applied by this event, in order. Empty for non-mutating events.",
    )
    variables: dict[str, VariableValue] = Field(
        default_factory=dict,
        description="Algorithm-local variables at this step (loop indices, key, bounds, buffers).",
    )
    metadata: EventMetadata


class TraceStats(BaseModel):
    model_config = ConfigDict(frozen=True)

    steps: int = Field(ge=0)
    comparisons: int = Field(ge=0)
    swaps: int = Field(ge=0)
    writes: int = Field(ge=0)


class Trace(BaseModel):
    """A complete, replayable record of one execution.

    `final_state` and `found_index` are what the engine observed when the
    algorithm finished. They are redundant with `initial_state` + `events` by
    design: tests (and clients) can replay the events and check that they
    reproduce exactly this result.
    """

    model_config = ConfigDict(frozen=True)

    algorithm: AlgorithmId
    initial_state: list[int]
    target: int | None = None
    events: list[TraceEvent]
    final_state: list[int]
    found_index: int | None = None
    stats: TraceStats
