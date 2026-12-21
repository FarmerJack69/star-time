"""Star chart rules. Pure functions, no Home Assistant imports.

Ported from stars_rules_reference.py (the rules of the working page). Every function
returns a new chart and never changes the one passed in.

A chart is a dict:
  name, theme, total
  jobs    [{id, e emoji, l label, n stars each time}]
  rewards [{id, e, l, n total stars needed}]        always sorted by n
  claims  {reward id: 'YYYY-MM-DD'}                  rewards the child has had
  log     [{id, t ISO time, n stars, e, l}]          newest first, last 80
  rev     goes up by 1 on every change
"""

from __future__ import annotations

from copy import deepcopy
from datetime import date, datetime
from typing import Any

MAX_LOG, MAX_TOTAL, MAX_EMOJI = 80, 999, 8  # 8 code points: long joined emojis get cut
MAX_JOBS, MAX_REWARDS = 12, 8
MAX_STARS_AT_ONCE = 10

Chart = dict[str, Any]


class StarsError(Exception):
    """Message is safe to show to a parent."""


def _clamp(value: Any, low: int, high: int, default: int) -> int:
    try:
        value = int(value)
    except (TypeError, ValueError):
        value = default
    return max(low, min(high, value))


def new_chart(name: str, theme: str = "purple") -> Chart:
    return {"name": name, "theme": theme, "total": 0, "rev": 1, "claims": {}, "jobs": [], "rewards": [], "log": []}


def _next(chart: Chart) -> Chart:
    chart = deepcopy(chart)
    chart["rev"] += 1
    return chart


def add_star(
    chart: Chart, now: datetime, label: str = "A star", emoji: str = "⭐", stars: int = 1
) -> tuple[Chart, list[dict[str, Any]]]:
    """now: timezone-aware datetime. Returns (chart, rewards reached by this star)."""
    c = _next(chart)
    n = _clamp(stars, 1, MAX_STARS_AT_ONCE, 1)
    was = c["total"]
    c["total"] = min(MAX_TOTAL, c["total"] + n)
    entry_id = max(int(now.timestamp() * 1000), (c["log"][0]["id"] + 1) if c["log"] else 0)
    c["log"].insert(
        0,
        {
            "id": entry_id,
            "t": now.isoformat(timespec="seconds"),
            "n": n,
            "e": str(emoji or "⭐")[:MAX_EMOJI],
            "l": str(label or "").strip()[:60] or "A star",
        },
    )
    del c["log"][MAX_LOG:]
    return c, [r for r in c["rewards"] if was < r["n"] <= c["total"]]


def undo(chart: Chart, entry_id: int | None = None) -> tuple[Chart, dict[str, Any]]:
    """Take a logged star back off. No entry_id means the newest. Returns (chart, removed entry)."""
    if entry_id is None:
        hit = chart["log"][0] if chart["log"] else None
    else:
        hit = next((e for e in chart["log"] if e["id"] == entry_id), None)
    if hit is None:
        raise StarsError("That star has already been taken off")
    c = _next(chart)
    c["total"] = max(0, c["total"] - hit["n"])
    c["log"] = [e for e in c["log"] if e["id"] != hit["id"]]
    return c, hit


def find_reward(chart: Chart, reward: str) -> dict[str, Any]:
    """Find a reward by id, or by its words (case ignored)."""
    key = str(reward).strip().casefold()
    for r in chart["rewards"]:
        if r["id"] == reward or r["l"].casefold() == key:
            return r
    raise StarsError("There's no reward called that")


def claim(chart: Chart, reward_id: str, today: date) -> Chart:
    """Tick a reward off as had. Never changes the total."""
    c = _next(chart)
    c["claims"][reward_id] = today.isoformat()
    return c


def unclaim(chart: Chart, reward_id: str) -> Chart:
    c = _next(chart)
    c["claims"].pop(reward_id, None)
    return c


def set_total(chart: Chart, total: int) -> Chart:
    """A grown-up correction. Not logged, so it never sets off a celebration."""
    c = _next(chart)
    c["total"] = _clamp(total, 0, MAX_TOTAL, c["total"])
    return c


def _clean(rows: list, cap: int, label_max: int, emoji: str, low: int, high: int, default: int) -> list:
    out, seen = [], set()
    for i, r in enumerate(rows[:cap]):
        if not isinstance(r, dict) or not str(r.get("l", "")).strip():
            continue
        rid = str(r.get("id") or f"x{i}")
        while rid in seen:  # ids must be unique or claims get muddled
            rid += "_"
        seen.add(rid)
        out.append(
            {
                "id": rid,
                "e": str(r.get("e") or emoji)[:MAX_EMOJI],
                "l": str(r["l"]).strip()[:label_max],
                "n": _clamp(r.get("n"), low, high, default),
            }
        )
    return out


def set_lists(chart: Chart, jobs: list | None = None, rewards: list | None = None) -> Chart:
    """Rows with a blank label are dropped. Rewards are sorted by stars needed."""
    c = _next(chart)
    if jobs is not None:
        c["jobs"] = _clean(jobs, MAX_JOBS, 40, "⭐", 1, MAX_STARS_AT_ONCE, 1)
    if rewards is not None:
        c["rewards"] = sorted(_clean(rewards, MAX_REWARDS, 50, "🎁", 1, MAX_TOTAL, 10), key=lambda r: r["n"])
        ids = {r["id"] for r in c["rewards"]}
        c["claims"] = {k: v for k, v in c["claims"].items() if k in ids}
    return c


def new_start(chart: Chart) -> Chart:
    """Back to 0 with the lists kept."""
    c = _next(chart)
    c.update(total=0, claims={}, log=[])
    return c


def import_chart(chart: Chart, data: dict[str, Any]) -> Chart:
    """Replace a chart with one in the format above (from the original page). Keeps name and theme.

    Anything odd is cleaned rather than refused, except a missing or broken total.
    """
    if not isinstance(data, dict) or "total" not in data:
        raise StarsError("That doesn't look like a star chart")
    c = set_lists(chart, data.get("jobs") or [], data.get("rewards") or [])
    c["total"] = _clamp(data["total"], 0, MAX_TOTAL, 0)
    log = []
    for e in data.get("log") or []:
        try:
            log.append(
                {
                    "id": int(e["id"]),
                    "t": str(e["t"]),
                    "n": _clamp(e.get("n"), 1, MAX_STARS_AT_ONCE, 1),
                    "e": str(e.get("e") or "⭐")[:MAX_EMOJI],
                    "l": str(e.get("l") or "A star")[:60],
                }
            )
        except (KeyError, TypeError, ValueError):
            continue
    log.sort(key=lambda e: e["id"], reverse=True)
    c["log"] = log[:MAX_LOG]
    ids = {r["id"] for r in c["rewards"]}
    claims = data.get("claims") or {}
    c["claims"] = {str(k): str(v) for k, v in claims.items() if str(k) in ids} if isinstance(claims, dict) else {}
    return c


def stars_today(chart: Chart, today: date) -> int:
    """Stars logged on this date (in the timezone the log times were written in)."""
    day = today.isoformat()
    return sum(e["n"] for e in chart["log"] if e["t"][:10] == day)


def next_reward(chart: Chart) -> dict[str, Any] | None:
    return next((r for r in chart["rewards"] if r["n"] > chart["total"]), None)
