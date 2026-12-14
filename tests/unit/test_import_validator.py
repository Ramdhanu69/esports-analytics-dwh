"""
Unit tests for the CSV import validator. The dimension lookups are stubbed, so no database is needed.
"""
from datetime import date
import pytest
from backend.app.api.v1 import admin

VALID_ROW = {
    "match_date": "2026-01-15", "game_key": "1", "map_key": "1", "team_a_key": "1", "team_b_key": "2",
    "team_a_score": "16", "team_b_score": "12", "duration_min": "40",
}


@pytest.fixture(autouse=True)
def dimensions(monkeypatch):
    """Two teams, one map per game, and a calendar running 2024-11-01 to 2026-10-31."""
    def rows(sql):
        if "dim_map" in sql:
            return [{"game_key": 1, "map_key": 1}, {"game_key": 2, "map_key": 2}]
        return [{"team_key": 1}, {"team_key": 2}]

    monkeypatch.setattr(admin, "execute_query", rows)
    monkeypatch.setattr(admin, "execute_one", lambda sql: {"first": date(2024, 11, 1), "last": date(2026, 10, 31)})


def parse(**changes):
    row = {**VALID_ROW, **changes}
    return admin._parse_import_csv(f"{','.join(row)}\n{','.join(row.values())}\n".encode())


@pytest.mark.parametrize("match_date", ["2026-01-15", "2024-11-01", "2026-10-31"])
def test_accepts_a_valid_row_up_to_both_ends_of_the_calendar(match_date):
    total, valid, errors = parse(match_date=match_date)
    assert (total, len(valid), errors) == (1, 1, [])


@pytest.mark.parametrize(
    "changes, field, rule",
    [
        ({"match_date": "2024-10-31"}, "match_date", "DATE_OUT_OF_RANGE"),
        ({"match_date": "2026-11-01"}, "match_date", "DATE_OUT_OF_RANGE"),
        ({"team_b_key": "1"}, "team_b_key", "NO_SELF_PLAY"),
        ({"map_key": "99"}, "map_key", "UNKNOWN_MAP"),
        ({"map_key": "2"}, "map_key", "UNKNOWN_MAP"),  # the map exists, but in game 2
        ({"team_b_score": "16"}, "team_b_score", "NO_TIED_SCORES"),
    ],
)
def test_rejects_the_row_for_exactly_one_reason(changes, field, rule):
    total, valid, errors = parse(**changes)
    assert (total, valid) == (1, [])
    assert [error[:3] for error in errors] == [(2, field, rule)]  # row 2: the header is row 1
