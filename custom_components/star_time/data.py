"""Charts kept in Home Assistant's own storage, one chart per child."""

from __future__ import annotations

import asyncio
import hashlib
import hmac
import logging
import secrets
import time
from collections.abc import Callable
from dataclasses import dataclass, field
from types import MappingProxyType
from typing import Any

from homeassistant.config_entries import ConfigEntry, ConfigSubentry
from homeassistant.core import HomeAssistant, callback
from homeassistant.exceptions import ConfigEntryNotReady
from homeassistant.helpers.storage import Store
from homeassistant.util import dt as dt_util

from . import rules
from .const import (
    ACCESSORIES,
    CONF_ACCESSORY,
    CONF_PIN_HASH,
    CONF_PIN_SALT,
    CONF_SAY_AS,
    CONF_THEME,
    DOMAIN,
    EVENT_PIN_LOCKED,
    EVENT_REWARD_REACHED,
    EVENT_STAR_GIVEN,
    MAX_CHILDREN,
    MAX_NAME,
    PASS_SECONDS,
    PIN_PAUSES,
    PIN_TRIES,
    STORAGE_VERSION,
    SUBENTRY_CHILD,
    THEMES,
)

_LOGGER = logging.getLogger(__name__)

type StarTimeConfigEntry = ConfigEntry[StarTimeData]


def hash_pin(pin: str, salt: str | None = None) -> tuple[str, str]:
    """Salted hash of a PIN. Returns (hash, salt)."""
    salt = salt or secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", str(pin).encode(), bytes.fromhex(salt), 100_000)
    return digest.hex(), salt


def pin_ok(pin: str) -> bool:
    """4 to 8 numbers, like the keypad on the card."""
    return isinstance(pin, str) and pin.isdigit() and 4 <= len(pin) <= 8


class PinError(Exception):
    """Wrong or missing PIN, or too many tries. Message is safe to show."""


@dataclass
class _PinGuard:
    wrong: int = 0
    level: int = 0  # how many pauses in a row, for longer pauses
    paused_until: float = 0.0
    passes: dict[str, float] = field(default_factory=dict)


class StarTimeData:
    """Holds every child's chart, saves changes and tells listeners."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry) -> None:
        self.hass = hass
        self.entry = entry
        self.store: Store[dict[str, Any]] = Store(hass, STORAGE_VERSION, f"{DOMAIN}.{entry.entry_id}")
        self.charts: dict[str, rules.Chart] = {}
        self._lock = asyncio.Lock()
        self._listeners: list[Callable[[str | None], None]] = []
        # Kept outside the entry so a reload doesn't clear a pause.
        self._pin: _PinGuard = hass.data.setdefault(DOMAIN, {}).setdefault("pin_guard", _PinGuard())
        self.setup_signature = ""
        # Set when a child is added from the card, so the reload that follows keeps Grown-ups unlocked.
        self.keep_passes = False

    # ---- loading and saving -------------------------------------------------

    async def async_load(self) -> None:
        """Load charts. If they can't be read, stop: never start fresh over a real chart."""
        try:
            stored = await self.store.async_load()
        except Exception as err:
            raise ConfigEntryNotReady(f"Star charts could not be read, nothing was changed: {err}") from err
        if stored is not None and not isinstance(stored.get("charts"), dict):
            raise ConfigEntryNotReady("Star charts file is not in the expected shape, nothing was changed")
        self.charts = dict((stored or {}).get("charts", {}))
        changed = self._sync_children()
        if changed:
            await self._async_save()

    @callback
    def _sync_children(self) -> bool:
        """Make the charts match the children set up under the entry."""
        changed = False
        children = {sid: sub for sid, sub in self.entry.subentries.items() if sub.subentry_type == SUBENTRY_CHILD}
        for sid, sub in children.items():
            theme = sub.data.get(CONF_THEME, "purple")
            chart = self.charts.get(sid)
            if chart is None:
                self.charts[sid] = rules.new_chart(sub.title, theme)
                changed = True
            elif chart["name"] != sub.title or chart["theme"] != theme:
                self.charts[sid] = {**chart, "name": sub.title, "theme": theme, "rev": chart["rev"] + 1}
                changed = True
        # GUESS: a child removed in settings loses their chart. Settings asks to confirm before removing.
        for sid in [s for s in self.charts if s not in children]:
            _LOGGER.info("Removing the star chart of a child who was removed in settings")
            del self.charts[sid]
            changed = True
        return changed

    async def _async_save(self) -> None:
        await self.store.async_save({"charts": self.charts})

    # ---- listeners ----------------------------------------------------------

    @callback
    def async_add_listener(self, update: Callable[[str | None], None]) -> Callable[[], None]:
        """update(child_id) is called after a change; child_id None means all."""
        self._listeners.append(update)
        return lambda: self._listeners.remove(update)

    @callback
    def notify_all(self) -> None:
        self._notify(None)

    @callback
    def _notify(self, child_id: str | None) -> None:
        for update in list(self._listeners):
            update(child_id)

    # ---- changes ------------------------------------------------------------

    def chart(self, child_id: str) -> rules.Chart:
        if child_id not in self.charts:
            raise rules.StarsError("There's no child with that chart")
        return self.charts[child_id]

    async def _async_change(
        self, child_id: str, change: Callable[[rules.Chart], rules.Chart], rev: int | None = None
    ) -> rules.Chart:
        async with self._lock:
            chart = self.chart(child_id)
            if rev is not None and rev != chart["rev"]:
                raise rules.StarsError("The chart changed while you were editing. Please look again and redo it")
            new = change(chart)
            self.charts[child_id] = new
            await self._async_save()
        self._notify(child_id)
        return new

    async def async_give_star(
        self, child_id: str, stars: int = 1, label: str = "A star", emoji: str = "⭐"
    ) -> tuple[rules.Chart, dict[str, Any], list[dict[str, Any]]]:
        reached: list[dict[str, Any]] = []

        def change(chart: rules.Chart) -> rules.Chart:
            new, got = rules.add_star(chart, dt_util.now(), label, emoji, stars)
            reached.extend(got)
            return new

        chart = await self._async_change(child_id, change)
        entry = chart["log"][0]
        base = {"child_id": child_id, "child": chart["name"], "total": chart["total"]}
        self.hass.bus.async_fire(
            EVENT_STAR_GIVEN,
            {**base, "stars": entry["n"], "label": entry["l"], "emoji": entry["e"], "entry_id": entry["id"]},
        )
        for r in reached:
            self.hass.bus.async_fire(
                EVENT_REWARD_REACHED,
                {**base, "reward_id": r["id"], "reward": r["l"], "emoji": r["e"], "stars_needed": r["n"]},
            )
        return chart, entry, reached

    async def async_undo(self, child_id: str, entry_id: int | None = None) -> tuple[rules.Chart, dict[str, Any]]:
        removed: list[dict[str, Any]] = []

        def change(chart: rules.Chart) -> rules.Chart:
            new, hit = rules.undo(chart, entry_id)
            removed.append(hit)
            return new

        chart = await self._async_change(child_id, change)
        return chart, removed[0]

    async def async_claim(self, child_id: str, reward: str, had: bool = True, rev: int | None = None) -> rules.Chart:
        r = rules.find_reward(self.chart(child_id), reward)
        if had:
            return await self._async_change(child_id, lambda c: rules.claim(c, r["id"], dt_util.now().date()), rev)
        return await self._async_change(child_id, lambda c: rules.unclaim(c, r["id"]), rev)

    async def async_set_total(self, child_id: str, total: int, rev: int | None = None) -> rules.Chart:
        return await self._async_change(child_id, lambda c: rules.set_total(c, total), rev)

    async def async_set_lists(
        self, child_id: str, jobs: list | None, rewards: list | None, rev: int | None = None
    ) -> rules.Chart:
        return await self._async_change(child_id, lambda c: rules.set_lists(c, jobs, rewards), rev)

    async def async_new_start(self, child_id: str, rev: int | None = None) -> rules.Chart:
        return await self._async_change(child_id, rules.new_start, rev)

    async def async_import(self, child_id: str, data: dict[str, Any]) -> rules.Chart:
        return await self._async_change(child_id, lambda c: rules.import_chart(c, data))

    @callback
    def set_say_as(self, child_id: str, say_as: str) -> None:
        """How the screen should say a child's name. Kept with the child's settings."""
        sub = self.entry.subentries.get(child_id)
        if sub is None:
            raise rules.StarsError("There's no child with that chart")
        self.hass.config_entries.async_update_subentry(
            self.entry, sub, data={**sub.data, CONF_SAY_AS: str(say_as).strip()[:60]}
        )

    def add_child(self, token: str | None, name: str, theme: str, accessory: str) -> str:
        """Add a child from the card's Grown-ups. The same as Settings > Star Time > Add a child."""
        self.check_pass(token)
        name = " ".join(str(name).split())
        if not name:
            raise rules.StarsError("Give the child a name")
        if len(name) > MAX_NAME:
            raise rules.StarsError(f"Names can be up to {MAX_NAME} letters")
        if theme not in THEMES or accessory not in ACCESSORIES:
            raise rules.StarsError("Pick a colour and a bow, crown or nothing")
        children = [s for s in self.entry.subentries.values() if s.subentry_type == SUBENTRY_CHILD]
        if len(children) >= MAX_CHILDREN:
            raise rules.StarsError(f"Star Time has room for {MAX_CHILDREN} children")
        if any(s.title.casefold() == name.casefold() for s in children):
            raise rules.StarsError(f"There's already a child called {name}")
        sub = ConfigSubentry(
            data=MappingProxyType({CONF_THEME: theme, CONF_ACCESSORY: accessory, CONF_SAY_AS: ""}),
            subentry_type=SUBENTRY_CHILD,
            title=name,
            unique_id=None,
        )
        self.keep_passes = True
        self.hass.config_entries.async_add_subentry(self.entry, sub)
        return sub.subentry_id

    # ---- PIN ----------------------------------------------------------------

    async def async_unlock(self, pin: str) -> tuple[str, float]:
        """Check the grown-up PIN. Returns a short-lived pass and when it ends (unix time)."""
        guard = self._pin
        if (wait := guard.paused_until - time.monotonic()) > 0:
            raise PinError(f"Too many wrong tries. Wait {int(wait) + 1} seconds")
        stored, salt = self.entry.data.get(CONF_PIN_HASH), self.entry.data.get(CONF_PIN_SALT)
        # Hashing takes a moment; keep it off the event loop.
        given = await self.hass.async_add_executor_job(hash_pin, pin, salt) if salt else ("", "")
        now = time.monotonic()
        if not stored or not hmac.compare_digest(given[0], stored):
            guard.wrong += 1
            if guard.wrong >= PIN_TRIES:
                pause = PIN_PAUSES[min(guard.level, len(PIN_PAUSES) - 1)]
                guard.wrong, guard.level, guard.paused_until = 0, guard.level + 1, now + pause
                _LOGGER.warning("Star Time: %s wrong PIN tries, paused for %s seconds", PIN_TRIES, pause)
                self.hass.bus.async_fire(EVENT_PIN_LOCKED, {"seconds": pause})
                raise PinError(f"Too many wrong tries. Wait {pause} seconds")
            raise PinError("That PIN isn't right")
        guard.wrong = guard.level = 0
        guard.passes = {k: v for k, v in guard.passes.items() if v > now}
        token = secrets.token_urlsafe(24)
        guard.passes[token] = now + PASS_SECONDS
        return token, time.time() + PASS_SECONDS

    def check_pass(self, token: str | None) -> None:
        ends = self._pin.passes.get(token or "")
        if ends is None or ends < time.monotonic():
            raise PinError("Please enter the grown-up PIN again")

    @callback
    def forget_passes(self) -> None:
        self._pin.passes.clear()

    async def async_change_pin(self, token: str, new_pin: str) -> None:
        """Change the PIN from the card. The pass shows the old PIN was given in the last few minutes."""
        self.check_pass(token)
        if not pin_ok(new_pin):
            raise PinError("Use 4 to 8 numbers")
        digest, salt = await self.hass.async_add_executor_job(hash_pin, new_pin)
        self.forget_passes()
        self.hass.config_entries.async_update_entry(
            self.entry, data={**self.entry.data, CONF_PIN_HASH: digest, CONF_PIN_SALT: salt}
        )

    @callback
    def reset_pin_pause(self) -> None:
        """A new PIN set in settings clears any pause."""
        self._pin.wrong = self._pin.level = 0
        self._pin.paused_until = 0.0
