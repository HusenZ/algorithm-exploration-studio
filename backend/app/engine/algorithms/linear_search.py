"""Linear search: check each element left to right; report the first match."""

from __future__ import annotations

from app.engine.recorder import TraceRecorder, Value


def _explain(outcome: int) -> str:
    return "match" if outcome == 0 else "no match, move to the next element"


def linear_search(rec: TraceRecorder, target: int) -> None:
    n = len(rec)

    for i in range(n):
        variables = {"i": i, "target": target}
        if rec.compare(i, Value("target", target), explain=_explain, variables=variables) == 0:
            rec.found(
                i,
                description=f"Found target {target} at index {i} after {i + 1} comparison{'s' if i else ''}",
                variables=variables,
            )
            rec.complete(
                description=f"Linear search complete: target {target} is at index {i}",
                indices=[i],
                variables={"target": target, "result_index": i},
            )
            return

    if n == 0:
        reason = f"Array is empty, so target {target} cannot be present"
    else:
        reason = f"Checked all {n} element{'s' if n != 1 else ''}; target {target} is not present"
    rec.not_found(description=reason, variables={"target": target})
    rec.complete(
        description=f"Linear search complete: target {target} was not found",
        variables={"target": target, "result_index": None},
    )
