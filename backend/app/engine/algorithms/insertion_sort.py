"""Insertion sort, implemented with shifts (the textbook form).

For each position i, the value a[i] is taken out as `key`. Larger elements of
the sorted prefix a[0..i-1] are shifted one slot right (a `write` each), then
`key` is written into the gap. When the key is already in place no write is
recorded, which is why sorted input costs only n-1 comparisons.

Comparisons stop at the first element <= key, so equal values keep their
relative order (the sort is stable).
"""

from __future__ import annotations

from app.engine.recorder import TraceRecorder, Value


def _explain(outcome: int, i: int, j: int) -> str:
    if outcome > 0:
        return f"shift a[{j}] right"
    if j == i - 1:
        return f"key stays at a[{i}]"
    return f"insert key at a[{j + 1}]"


def insertion_sort(rec: TraceRecorder) -> None:
    n = len(rec)

    for i in range(1, n):
        key = rec[i]
        rec.select(
            [i],
            description=f"Select key = a[{i}] = {key} and insert it into the sorted prefix a[0..{i - 1}]",
            variables={"i": i, "key": key, "sorted_until": i - 1},
        )
        j = i - 1
        while j >= 0:
            variables = {"i": i, "j": j, "key": key}
            outcome = rec.compare(
                j, Value("key", key), explain=lambda c: _explain(c, i, j), variables=variables
            )
            if outcome <= 0:
                break
            rec.write(j + 1, rec[j], note=f"Shift a[{j}] right", variables=variables)
            j -= 1

        if j + 1 != i:
            where = "at the front" if j < 0 else f"after a[{j}]"
            rec.write(j + 1, key, note=f"Insert key {where}", variables={"i": i, "j": j, "key": key})

    if n < 2:
        description = f"Array has {n} element{'s' if n != 1 else ''}; it is already sorted"
    else:
        description = f"Sorted {n} elements: every key has been inserted into the sorted prefix"
    rec.complete(description=description, indices=range(n))
