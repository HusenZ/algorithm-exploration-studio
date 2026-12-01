"""Bubble sort with early exit.

Each pass walks the unsorted prefix, swapping adjacent out-of-order pairs, so
the largest remaining value "bubbles" to the end. After pass p the last p
positions are final (`sorted_from`). A pass with no swaps proves the array is
sorted, so the algorithm stops early: best case O(n), worst case O(n^2).
"""

from __future__ import annotations

from app.engine.recorder import TraceRecorder


def _explain(outcome: int) -> str:
    return "out of order, swap" if outcome > 0 else "in order, no swap"


def bubble_sort(rec: TraceRecorder) -> None:
    n = len(rec)
    passes = 0
    stopped_early = False

    for pass_index in range(n - 1):
        passes += 1
        boundary = n - 1 - pass_index  # a[boundary + 1:] is already in final position
        swapped = False
        for j in range(boundary):
            variables = {"pass": passes, "j": j, "sorted_from": boundary + 1}
            if rec.compare(j, j + 1, explain=_explain, variables=variables) > 0:
                rec.swap(j, j + 1, variables=variables)
                swapped = True
        if not swapped:
            stopped_early = boundary > 1  # a final 1-comparison pass is not "early"
            break

    if n < 2:
        description = f"Array has {n} element{'s' if n != 1 else ''}; it is already sorted"
    elif stopped_early:
        description = (
            f"Sorted {n} elements in {passes} pass{'es' if passes != 1 else ''}: "
            f"pass {passes} made no swaps, so the remaining prefix is already in order"
        )
    else:
        description = f"Sorted {n} elements in {passes} pass{'es' if passes != 1 else ''}"

    rec.complete(description=description, indices=range(n), variables={"passes": passes})
