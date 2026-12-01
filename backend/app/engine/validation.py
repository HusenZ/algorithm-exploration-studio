"""Domain-level input rules, shared by every entry point (API, tests, future WebSocket).

The API layer checks request *shape* with Pydantic; these checks cover what
an algorithm needs to run meaningfully: size and value limits, a target for
searches, and ascending input for binary search.
"""

from __future__ import annotations

from collections.abc import Sequence

from app.engine.registry import AlgorithmSpec

#: Upper bound on input length. Keeps O(n^2) traces small and the bars readable.
MAX_INPUT_LENGTH = 50
MIN_VALUE = -999
MAX_VALUE = 999


class InputValidationError(ValueError):
    """The input cannot be executed by the chosen algorithm.

    `field` names the offending input (``"input"`` or ``"target"``) so callers
    can attach the message to the right form control.
    """

    def __init__(self, message: str, *, field: str) -> None:
        super().__init__(message)
        self.message = message
        self.field = field


def _is_int(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def validate_input(spec: AlgorithmSpec, data: Sequence[int], target: int | None) -> None:
    if len(data) > MAX_INPUT_LENGTH:
        raise InputValidationError(
            f"Input has {len(data)} elements; the maximum is {MAX_INPUT_LENGTH}", field="input"
        )
    for i, value in enumerate(data):
        if not _is_int(value):
            raise InputValidationError(f"Element at index {i} ({value!r}) is not an integer", field="input")
        if not MIN_VALUE <= value <= MAX_VALUE:
            raise InputValidationError(
                f"Element at index {i} ({value}) is outside the supported range [{MIN_VALUE}, {MAX_VALUE}]",
                field="input",
            )

    if spec.requires_target:
        if target is None:
            raise InputValidationError(f"{spec.name} needs a search target", field="target")
        if not _is_int(target):
            raise InputValidationError(f"Target ({target!r}) is not an integer", field="target")
        if not MIN_VALUE <= target <= MAX_VALUE:
            raise InputValidationError(
                f"Target {target} is outside the supported range [{MIN_VALUE}, {MAX_VALUE}]", field="target"
            )
    elif target is not None:
        raise InputValidationError(f"{spec.name} does not take a search target", field="target")

    if spec.requires_sorted_input:
        for i in range(1, len(data)):
            if data[i - 1] > data[i]:
                raise InputValidationError(
                    f"{spec.name} needs input sorted in ascending order, "
                    f"but a[{i - 1}]={data[i - 1]} > a[{i}]={data[i]}",
                    field="input",
                )
