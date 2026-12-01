"""The frontend's test fixtures must be current engine output."""

from __future__ import annotations

import pytest

from scripts.export_fixtures import FIXTURE_PATH, render


def test_frontend_fixtures_match_current_engine_output() -> None:
    if not FIXTURE_PATH.exists():
        pytest.skip("frontend fixtures not present")
    assert FIXTURE_PATH.read_text(encoding="utf-8") == render(), (
        "Frontend fixtures are stale. Regenerate with: .venv/bin/python -m scripts.export_fixtures"
    )
