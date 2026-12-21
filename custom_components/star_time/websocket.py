"""Screen commands for the card: the full charts, giving stars, and PIN-protected grown-up edits.

The card gets each chart whole from here rather than from sensor attributes.
Grown-up edits need a pass from star_time/unlock. Changing the total also needs the chart's rev
it started from, so a star given meanwhile is never lost.
"""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant, callback

from . import rules
from .const import (
    CONF_ACCESSORY,
    CONF_QUIET_END,
    CONF_QUIET_START,
    CONF_SAY_AS,
    DEFAULT_QUIET_END,
    DEFAULT_QUIET_START,
    DOMAIN,
)
from .data import PinError, StarTimeData


def _data(hass: HomeAssistant) -> StarTimeData | None:
    for entry in hass.config_entries.async_entries(DOMAIN):
        if entry.state is ConfigEntryState.LOADED:
            return entry.runtime_data
    return None


def _snapshot(data: StarTimeData) -> dict[str, Any]:
    entry = data.entry
    children = []
    for sid, chart in data.charts.items():
        sub = entry.subentries.get(sid)
        children.append(
            {
                "id": sid,
                "accessory": sub.data.get(CONF_ACCESSORY) if sub else None,
                "say_as": (sub.data.get(CONF_SAY_AS) if sub else None) or None,
                "chart": chart,
            }
        )
    return {
        "children": children,
        "quiet_start": entry.options.get(CONF_QUIET_START, DEFAULT_QUIET_START),
        "quiet_end": entry.options.get(CONF_QUIET_END, DEFAULT_QUIET_END),
    }


@callback
def async_setup_websocket(hass: HomeAssistant) -> None:
    for cmd in (ws_subscribe, ws_give_star, ws_undo, ws_claim, ws_unlock, ws_change_pin, ws_edit, ws_add_child):
        websocket_api.async_register_command(hass, cmd)


def _need(connection: websocket_api.ActiveConnection, msg_id: int, hass: HomeAssistant) -> StarTimeData | None:
    data = _data(hass)
    if data is None:
        connection.send_error(msg_id, "not_loaded", "Star Time isn't set up yet")
    return data


@websocket_api.websocket_command({vol.Required("type"): "star_time/subscribe"})
@callback
def ws_subscribe(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Send every chart now, and again whenever one changes.

    GUESS: whole snapshot each time. Charts are small (80 log entries each, up to 4 children).
    After a reload (e.g. a child added) the card must subscribe again; the subscription ends with the old entry.
    """
    if (data := _need(connection, msg["id"], hass)) is None:
        return

    @callback
    def changed(_child_id: str | None) -> None:
        connection.send_message(websocket_api.event_message(msg["id"], _snapshot(data)))

    unsub = data.async_add_listener(changed)
    done = False

    @callback
    def stop() -> None:
        nonlocal done
        if not done:
            done = True
            unsub()

    @callback
    def entry_gone() -> None:
        """Star Time reloaded (e.g. a child added): tell the card to subscribe again."""
        if connection.subscriptions.pop(msg["id"], None) is not None:
            connection.send_message(websocket_api.event_message(msg["id"], {"resubscribe": True}))
        stop()

    connection.subscriptions[msg["id"]] = stop
    data.entry.async_on_unload(entry_gone)
    connection.send_result(msg["id"])
    changed(None)


async def _do(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any], action) -> None:
    data = _need(connection, msg["id"], hass)
    if data is None:
        return
    try:
        result = await action(data)
    except PinError as err:
        connection.send_error(msg["id"], "pin", str(err))
    except rules.StarsError as err:
        connection.send_error(msg["id"], "stars", str(err))
    else:
        connection.send_result(msg["id"], result)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "star_time/give_star",
        vol.Required("child"): str,
        vol.Optional("stars", default=1): vol.All(int, vol.Range(min=1, max=rules.MAX_STARS_AT_ONCE)),
        vol.Optional("label", default="A star"): str,
        vol.Optional("emoji", default="⭐"): str,
    }
)
@websocket_api.async_response
async def ws_give_star(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """No PIN: anyone at the screen can give a star (the card asks for a long press)."""

    async def act(data: StarTimeData) -> dict[str, Any]:
        chart, entry, reached = await data.async_give_star(msg["child"], msg["stars"], msg["label"], msg["emoji"])
        return {"total": chart["total"], "entry_id": entry["id"], "rewards_reached": [r["id"] for r in reached]}

    await _do(hass, connection, msg, act)


@websocket_api.websocket_command(
    {vol.Required("type"): "star_time/undo", vol.Required("child"): str, vol.Required("entry_id"): int}
)
@websocket_api.async_response
async def ws_undo(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    async def act(data: StarTimeData) -> dict[str, Any]:
        chart, _removed = await data.async_undo(msg["child"], msg["entry_id"])
        return {"total": chart["total"], "rev": chart["rev"]}

    await _do(hass, connection, msg, act)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "star_time/claim",
        vol.Required("child"): str,
        vol.Required("reward"): str,
        vol.Optional("had", default=True): bool,
    }
)
@websocket_api.async_response
async def ws_claim(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """No PIN, as on the original page: a long press on the reward ticks it off."""

    async def act(data: StarTimeData) -> dict[str, Any]:
        chart = await data.async_claim(msg["child"], msg["reward"], msg["had"])
        return {"rev": chart["rev"]}

    await _do(hass, connection, msg, act)


@websocket_api.websocket_command({vol.Required("type"): "star_time/unlock", vol.Required("pin"): str})
@websocket_api.async_response
async def ws_unlock(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    async def act(data: StarTimeData) -> dict[str, Any]:
        token, ends = await data.async_unlock(msg["pin"])
        return {"pass": token, "ends": ends}

    await _do(hass, connection, msg, act)


@websocket_api.websocket_command(
    {vol.Required("type"): "star_time/change_pin", vol.Required("pass"): str, vol.Required("new_pin"): str}
)
@websocket_api.async_response
async def ws_change_pin(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """New PIN from Grown-ups. Every screen must enter the new one next time."""

    async def act(data: StarTimeData) -> dict[str, Any]:
        await data.async_change_pin(msg["pass"], msg["new_pin"])
        return {}

    await _do(hass, connection, msg, act)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "star_time/edit",
        vol.Required("pass"): str,
        vol.Required("child"): str,
        # Needed to change the total: refused if the chart moved on, so no star given meanwhile is lost.
        # GUESS: optional for lists, where the last save wins (stars given meanwhile don't clash with lists).
        vol.Optional("rev"): int,
        vol.Required("op"): vol.In(["set_lists", "set_total", "new_start", "set_say_as"]),
        vol.Optional("jobs"): list,
        vol.Optional("rewards"): list,
        vol.Optional("total"): int,
        vol.Optional("say_as"): vol.All(str, vol.Length(max=60)),
    }
)
@websocket_api.async_response
async def ws_edit(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Grown-up edits. Refused if the chart changed since the screen read it (rev)."""

    async def act(data: StarTimeData) -> dict[str, Any]:
        data.check_pass(msg["pass"])
        child, rev = msg["child"], msg.get("rev")
        if msg["op"] == "set_lists":
            chart = await data.async_set_lists(child, msg.get("jobs"), msg.get("rewards"), rev)
        elif msg["op"] == "set_total":
            if "total" not in msg or rev is None:
                raise rules.StarsError("No total or rev was given")
            chart = await data.async_set_total(child, msg["total"], rev)
        elif msg["op"] == "set_say_as":
            data.set_say_as(child, msg.get("say_as", ""))
            chart = data.chart(child)
        else:
            chart = await data.async_new_start(child, rev)
        return {"rev": chart["rev"], "total": chart["total"]}

    await _do(hass, connection, msg, act)


@websocket_api.websocket_command(
    {
        vol.Required("type"): "star_time/add_child",
        vol.Required("pass"): str,
        vol.Required("name"): str,
        vol.Required("theme"): str,
        vol.Required("accessory"): str,
    }
)
@websocket_api.async_response
async def ws_add_child(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Add a child from Grown-ups. Star Time reloads, and screens pick the child up when they resubscribe."""

    async def act(data: StarTimeData) -> dict[str, Any]:
        return {"child": data.add_child(msg["pass"], msg["name"], msg["theme"], msg["accessory"])}

    await _do(hass, connection, msg, act)
