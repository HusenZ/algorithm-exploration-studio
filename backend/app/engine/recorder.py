"""The trace recorder: the only way an algorithm reads or changes its array.

Algorithms never hold the array themselves. They call `compare`, `swap` and
`write` on a `TraceRecorder`, which performs the operation and emits the
matching event in the same call. Because there is no other path to the data,
the recorded trace cannot drift from what the algorithm actually did.

Descriptions follow one rule:

* Mechanical events (compare, swap, write) describe themselves. The recorder
  builds the text from the real values it just read or wrote; an algorithm may
  only append its interpretation (`explain` / `note`).
* Semantic events (select, partition, found, not_found, complete) carry the
  algorithm's own description, because only the algorithm knows why it chose a
  key, a midpoint or a range.
"""

from __future__ import annotations

from collections.abc import Callable, Iterable, Mapping, Sequence
from typing import NamedTuple

from app.engine.events import (
    AlgorithmId,
    EventMetadata,
    EventType,
    Mutation,
    Trace,
    TraceEvent,
    TraceStats,
    VariableValue,
)

#: Receives each event as soon as it is recorded. This is the hook a future
#: WebSocket transport can use to stream a live execution.
EventSink = Callable[[TraceEvent], None]

Variables = Mapping[str, VariableValue] | None


class Value(NamedTuple):
    """A comparison operand that lives outside the working array.

    Examples: the key in insertion sort, the search target, or a slot in merge
    sort's buffer. A plain ``int`` operand means "the element at that index".
    """

    label: str
    value: int


Operand = int | Value


class RecorderError(RuntimeError):
    """An algorithm used the recorder incorrectly (a bug in the algorithm)."""


_RELATION = {-1: "<", 0: "=", 1: ">"}


def _phrase(note: str | None, action: str) -> str:
    """Prefix an action with the algorithm's note, or capitalise it if there is none."""
    if note:
        return f"{note}: {action}"
    return action[:1].upper() + action[1:]


class TraceRecorder:
    def __init__(
        self,
        algorithm: AlgorithmId,
        data: Sequence[int],
        *,
        target: int | None = None,
        sink: EventSink | None = None,
    ) -> None:
        self.algorithm = algorithm
        self.target = target
        self._initial = list(data)
        self._array = list(data)
        self._events: list[TraceEvent] = []
        self._sink = sink
        self._comparisons = 0
        self._swaps = 0
        self._writes = 0
        self._found_index: int | None = None
        self._outcome_recorded = False
        self._completed = False

    # ------------------------------------------------------------------ reads
    # Reads are free: they do not emit events. Only comparisons and changes do.

    def __len__(self) -> int:
        return len(self._array)

    def __getitem__(self, index: int) -> int:
        return self._array[self._check_index(index)]

    def snapshot(self, start: int, stop: int) -> list[int]:
        """Copy of ``a[start:stop]``, for algorithms that buffer values (merge sort)."""
        if not 0 <= start <= stop <= len(self._array):
            raise IndexError(f"invalid slice [{start}:{stop}] for array of length {len(self)}")
        return self._array[start:stop]

    # ------------------------------------------------------- mechanical events

    def compare(
        self,
        lhs: Operand,
        rhs: Operand,
        *,
        explain: Callable[[int], str] | None = None,
        variables: Variables = None,
    ) -> int:
        """Compare two operands and return -1, 0 or 1 (lhs <, =, > rhs)."""
        left_label, left = self._resolve(lhs)
        right_label, right = self._resolve(rhs)
        result = (left > right) - (left < right)
        self._comparisons += 1

        description = (
            f"Compare {left_label}={left} with {right_label}={right}: "
            f"{left} {_RELATION[result]} {right}"
        )
        if explain is not None:
            description += f" → {explain(result)}"
        indices = [op for op in (lhs, rhs) if not isinstance(op, Value)]
        self._emit(EventType.COMPARE, description, indices=indices, variables=variables)
        return result

    def swap(self, i: int, j: int, *, note: str | None = None, variables: Variables = None) -> None:
        self._check_index(i)
        self._check_index(j)
        if i == j:
            raise RecorderError(f"swap needs two distinct indices, got {i} twice")
        a, b = self._array[i], self._array[j]
        self._array[i], self._array[j] = b, a
        self._swaps += 1
        self._emit(
            EventType.SWAP,
            _phrase(note, f"swap a[{i}]={a} and a[{j}]={b}"),
            indices=[i, j],
            mutations=[Mutation(index=i, old=a, new=b), Mutation(index=j, old=b, new=a)],
            variables=variables,
        )

    def write(self, index: int, value: int, *, note: str | None = None, variables: Variables = None) -> None:
        self._check_index(index)
        if isinstance(value, bool) or not isinstance(value, int):
            raise RecorderError(f"can only write integers, got {value!r}")
        old = self._array[index]
        self._array[index] = value
        self._writes += 1
        self._emit(
            EventType.WRITE,
            _phrase(note, f"write {value} to a[{index}] (was {old})"),
            indices=[index],
            mutations=[Mutation(index=index, old=old, new=value)],
            variables=variables,
        )

    # --------------------------------------------------------- semantic events

    def select(self, indices: Iterable[int], *, description: str, variables: Variables = None) -> None:
        checked = [self._check_index(i) for i in indices]
        self._emit(EventType.SELECT, description, indices=checked, variables=variables)

    def partition(self, lo: int, hi: int, *, description: str, variables: Variables = None) -> None:
        """Mark ``a[lo..hi]`` (inclusive) as the range the algorithm is now working on."""
        if not 0 <= lo <= hi < len(self._array):
            raise RecorderError(f"invalid range a[{lo}..{hi}] for array of length {len(self)}")
        self._emit(EventType.PARTITION, description, indices=list(range(lo, hi + 1)), variables=variables)

    def found(self, index: int, *, description: str, variables: Variables = None) -> None:
        self._claim_outcome()
        self._found_index = self._check_index(index)
        self._emit(EventType.FOUND, description, indices=[index], variables=variables)

    def not_found(self, *, description: str, variables: Variables = None) -> None:
        self._claim_outcome()
        self._emit(EventType.NOT_FOUND, description, variables=variables)

    def complete(self, *, description: str, indices: Iterable[int] = (), variables: Variables = None) -> None:
        checked = [self._check_index(i) for i in indices]
        self._emit(EventType.COMPLETE, description, indices=checked, variables=variables)
        self._completed = True

    # ----------------------------------------------------------------- result

    def finish(self) -> Trace:
        if not self._completed:
            raise RecorderError("algorithm returned without emitting a complete event")
        if self.target is not None and not self._outcome_recorded:
            raise RecorderError("search returned without emitting found or not_found")
        return Trace(
            algorithm=self.algorithm,
            initial_state=list(self._initial),
            target=self.target,
            events=list(self._events),
            final_state=list(self._array),
            found_index=self._found_index,
            stats=TraceStats(
                steps=len(self._events),
                comparisons=self._comparisons,
                swaps=self._swaps,
                writes=self._writes,
            ),
        )

    # -------------------------------------------------------------- internals

    def _check_index(self, index: int) -> int:
        # Reject negative indices explicitly: Python would silently wrap them.
        if isinstance(index, bool) or not isinstance(index, int) or not 0 <= index < len(self._array):
            raise IndexError(f"index {index!r} out of range for array of length {len(self._array)}")
        return index

    def _resolve(self, operand: Operand) -> tuple[str, int]:
        if isinstance(operand, Value):
            return operand.label, operand.value
        return f"a[{operand}]", self[operand]

    def _claim_outcome(self) -> None:
        if self._outcome_recorded:
            raise RecorderError("search outcome (found / not_found) was already recorded")
        self._outcome_recorded = True

    def _emit(
        self,
        event_type: EventType,
        description: str,
        *,
        indices: Sequence[int] = (),
        mutations: Sequence[Mutation] = (),
        variables: Variables = None,
    ) -> None:
        if self._completed:
            raise RecorderError(f"cannot record {event_type} after the trace is complete")
        event = TraceEvent(
            step_id=len(self._events),
            algorithm=self.algorithm,
            event_type=event_type,
            description=description,
            indices=list(indices),
            mutations=list(mutations),
            variables=dict(variables or {}),
            metadata=EventMetadata(
                comparisons=self._comparisons,
                swaps=self._swaps,
                writes=self._writes,
            ),
        )
        self._events.append(event)
        if self._sink is not None:
            self._sink(event)
