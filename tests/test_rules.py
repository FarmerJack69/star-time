"""The star rules, checked the same way as stars_rules_reference.py plus the additions."""

from copy import deepcopy
from datetime import UTC, date, datetime

import pytest

from custom_components.star_time import rules

NOW = datetime(2026, 1, 1, 9, 0, tzinfo=UTC)


def chart():
    return rules.set_lists(
        rules.new_chart("Poppy"),
        [{"id": "j1", "e": "💖", "l": "Being kind"}, {"id": "j2", "l": "  "}],
        [{"id": "r2", "l": "Cinema", "n": 10}, {"id": "r1", "l": "Ice cream", "n": 3}],
    )


def test_reference_checks():
    c = chart()
    assert len(c["jobs"]) == 1 and [r["id"] for r in c["rewards"]] == ["r1", "r2"]
    before = deepcopy(c)
    c, got = rules.add_star(c, NOW, "Being kind", "💖", 2)
    assert c["total"] == 2 and not got
    assert before["total"] == 0, "inputs are never changed"
    c, got = rules.add_star(c, NOW, stars=1)
    assert [r["id"] for r in got] == ["r1"]
    assert c["log"][0]["id"] > c["log"][1]["id"], "ids always go up, even in the same millisecond"
    c = rules.claim(c, "r1", NOW.date())
    assert c["total"] == 3 and "r1" in c["claims"]
    c, hit = rules.undo(c, c["log"][0]["id"])
    assert c["total"] == 2 and hit["n"] == 1
    with pytest.raises(rules.StarsError):
        rules.undo(c, 1)
    assert rules.set_total(c, 5000)["total"] == 999 and rules.set_total(c, -4)["total"] == 0
    for _ in range(100):
        c, _x = rules.add_star(c, NOW)
    assert len(c["log"]) == rules.MAX_LOG
    n = rules.new_start(c)
    assert n["total"] == 0 and n["jobs"] and not n["log"] and not n["claims"]


def test_rev_goes_up_every_change():
    c = chart()
    rev = c["rev"]
    c, _ = rules.add_star(c, NOW)
    assert c["rev"] == rev + 1


def test_undo_newest_when_no_id():
    c, _ = rules.add_star(chart(), NOW, stars=2)
    c, _ = rules.add_star(c, NOW, stars=3)
    c, hit = rules.undo(c)
    assert hit["n"] == 3 and c["total"] == 2
    with pytest.raises(rules.StarsError):
        rules.undo(rules.new_chart("Max"))


def test_total_never_passes_max():
    c = rules.set_total(chart(), 998)
    c, _ = rules.add_star(c, NOW, stars=5)
    assert c["total"] == 999


def test_one_star_can_reach_two_rewards():
    c, got = rules.add_star(chart(), NOW, stars=10)
    assert [r["id"] for r in got] == ["r1", "r2"]


def test_removed_reward_loses_its_tick():
    c = rules.claim(chart(), "r1", NOW.date())
    c = rules.set_lists(c, rewards=[{"id": "r2", "l": "Cinema", "n": 10}])
    assert c["claims"] == {}


def test_duplicate_ids_are_split():
    c = rules.set_lists(chart(), rewards=[{"id": "a", "l": "One", "n": 1}, {"id": "a", "l": "Two", "n": 2}])
    assert len({r["id"] for r in c["rewards"]}) == 2


def test_find_reward_by_words_or_id():
    c = chart()
    assert rules.find_reward(c, "ice CREAM")["id"] == "r1"
    assert rules.find_reward(c, "r2")["l"] == "Cinema"
    with pytest.raises(rules.StarsError):
        rules.find_reward(c, "Pony")


def test_import_cleans_and_keeps_name():
    data = {
        "name": "Someone else",
        "total": "14",
        "claims": {"r1": "2026-01-01", "gone": "2026-01-01"},
        "jobs": [{"id": "j1", "e": "💖", "l": "Being kind", "n": 1}],
        "rewards": [{"id": "r1", "e": "🍫", "l": "Chocolate bar", "n": 15}],
        "log": [
            {"id": 5, "t": "2026-01-01T09:00:00+00:00", "n": 1, "e": "💖", "l": "Being kind"},
            {"id": 9, "t": "2026-01-02T09:00:00+00:00", "n": 1, "e": "💖", "l": "Being kind"},
            {"bad": 1},
        ],
    }
    c = rules.import_chart(rules.new_chart("Poppy"), data)
    assert c["name"] == "Poppy" and c["total"] == 14
    assert c["claims"] == {"r1": "2026-01-01"}
    assert [e["id"] for e in c["log"]] == [9, 5]
    with pytest.raises(rules.StarsError):
        rules.import_chart(c, {"jobs": []})


def test_stars_today_and_next_reward():
    c, _ = rules.add_star(chart(), NOW, stars=2)
    assert rules.stars_today(c, date(2026, 1, 1)) == 2
    assert rules.stars_today(c, date(2026, 1, 2)) == 0
    assert rules.next_reward(c)["id"] == "r1"
    assert rules.next_reward(rules.set_total(c, 999)) is None
