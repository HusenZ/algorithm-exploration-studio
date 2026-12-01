"""Top-down merge sort.

`partition` events record each split of a[lo..hi] into a[lo..mid] and
a[mid+1..hi]. To merge, both sorted halves are copied into buffers (`left`,
`right`), then every position of a[lo..hi] is rewritten from those buffers,
taking the smaller head each time. Ties take from `left`, so the sort is stable.

The buffers live outside the array, so merge comparisons use `Value` operands
and each merge event carries the buffers and their pointers (i, j, k) in its
variables. Buffers are bounded by O(n^2) integers over the whole trace and keep
every event self-describing; the array itself is never copied into the trace.
"""

from __future__ import annotations

from app.engine.recorder import TraceRecorder, Value


def merge_sort(rec: TraceRecorder) -> None:
    n = len(rec)
    if n > 1:
        _sort(rec, 0, n - 1, depth=0)

    if n < 2:
        description = f"Array has {n} element{'s' if n != 1 else ''}; it is already sorted"
    else:
        description = f"Sorted {n} elements: all runs have been merged into a[0..{n - 1}]"
    rec.complete(description=description, indices=range(n))


def _sort(rec: TraceRecorder, lo: int, hi: int, depth: int) -> None:
    if lo >= hi:
        return
    mid = (lo + hi) // 2
    rec.partition(
        lo,
        hi,
        description=f"Split a[{lo}..{hi}] into a[{lo}..{mid}] and a[{mid + 1}..{hi}]",
        variables={"lo": lo, "mid": mid, "hi": hi, "depth": depth},
    )
    _sort(rec, lo, mid, depth + 1)
    _sort(rec, mid + 1, hi, depth + 1)
    _merge(rec, lo, mid, hi, depth)


def _merge(rec: TraceRecorder, lo: int, mid: int, hi: int, depth: int) -> None:
    left = rec.snapshot(lo, mid + 1)
    right = rec.snapshot(mid + 1, hi + 1)
    rec.select(
        range(lo, hi + 1),
        description=f"Merge sorted runs left={left} and right={right} back into a[{lo}..{hi}]",
        variables={"lo": lo, "mid": mid, "hi": hi, "depth": depth, "left": left, "right": right},
    )

    i = j = 0
    k = lo

    def variables() -> dict[str, int | list[int]]:
        return {"lo": lo, "mid": mid, "hi": hi, "depth": depth, "i": i, "j": j, "k": k, "left": left, "right": right}

    while i < len(left) and j < len(right):
        outcome = rec.compare(
            Value(f"left[{i}]", left[i]),
            Value(f"right[{j}]", right[j]),
            explain=lambda c: (
                f"take left[{i}]" + (" (ties take left, keeping the sort stable)" if c == 0 else "")
                if c <= 0
                else f"take right[{j}]"
            ),
            variables=variables(),
        )
        if outcome <= 0:
            rec.write(k, left[i], note=f"Take left[{i}]", variables=variables())
            i += 1
        else:
            rec.write(k, right[j], note=f"Take right[{j}]", variables=variables())
            j += 1
        k += 1

    while i < len(left):
        rec.write(k, left[i], note=f"Right run exhausted, copy left[{i}]", variables=variables())
        i += 1
        k += 1

    while j < len(right):
        rec.write(k, right[j], note=f"Left run exhausted, copy right[{j}]", variables=variables())
        j += 1
        k += 1
