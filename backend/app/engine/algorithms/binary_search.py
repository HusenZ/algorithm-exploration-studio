"""Iterative binary search over an ascending array.

Each round records the live range a[lo..hi] (`partition`), the midpoint
(`select`) and the comparison with the target. With duplicate values it
returns the first match it lands on, which is the classic algorithm's
behaviour (not necessarily the leftmost occurrence).

The engine validates that the input is sorted before calling this function.
"""

from __future__ import annotations

from app.engine.recorder import TraceRecorder, Value


def _explain(outcome: int, lo: int, mid: int, hi: int) -> str:
    if outcome == 0:
        return "match"
    if outcome < 0:
        return f"a[{mid}] is smaller than the target, discard a[{lo}..{mid}] and set lo = {mid + 1}"
    return f"a[{mid}] is larger than the target, discard a[{mid}..{hi}] and set hi = {mid - 1}"


def binary_search(rec: TraceRecorder, target: int) -> None:
    lo, hi = 0, len(rec) - 1
    rounds = 0

    while lo <= hi:
        rounds += 1
        rec.partition(
            lo,
            hi,
            description=f"Search range is a[{lo}..{hi}] ({hi - lo + 1} candidate{'s' if hi > lo else ''})",
            variables={"lo": lo, "hi": hi, "round": rounds, "target": target},
        )
        mid = (lo + hi) // 2
        variables = {"lo": lo, "hi": hi, "mid": mid, "round": rounds, "target": target}
        rec.select([mid], description=f"Select mid = ({lo} + {hi}) // 2 = {mid}, where a[{mid}] = {rec[mid]}", variables=variables)

        outcome = rec.compare(mid, Value("target", target), explain=lambda c: _explain(c, lo, mid, hi), variables=variables)
        if outcome == 0:
            rec.found(
                mid,
                description=f"Found target {target} at index {mid} after {rounds} round{'s' if rounds != 1 else ''}",
                variables=variables,
            )
            rec.complete(
                description=f"Binary search complete: target {target} is at index {mid}",
                indices=[mid],
                variables={"target": target, "result_index": mid},
            )
            return
        if outcome < 0:
            lo = mid + 1
        else:
            hi = mid - 1

    if len(rec) == 0:
        reason = f"Array is empty, so target {target} cannot be present"
    else:
        reason = f"Search range is empty (lo = {lo} > hi = {hi}); target {target} is not present"
    rec.not_found(description=reason, variables={"lo": lo, "hi": hi, "target": target})
    rec.complete(
        description=f"Binary search complete: target {target} was not found",
        variables={"target": target, "result_index": None},
    )
