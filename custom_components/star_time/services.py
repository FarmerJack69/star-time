"""Actions for automations and scripts."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant, ServiceCall, ServiceResponse, SupportsResponse, callback
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.service import async_register_admin_service

from . import rules
from .const import DOMAIN
from .data import StarTimeData

ATTR_CHILD = "child"

CHILD = {vol.Required(ATTR_CHILD): cv.entity_id}

GIVE_STAR = vol.Schema(
    {
        **CHILD,
        vol.Optional("stars", default=1): vol.All(vol.Coerce(int), vol.Range(min=1, max=rules.MAX_STARS_AT_ONCE)),
        vol.Optional("label", default="A star"): cv.string,
        vol.Optional("emoji", default="⭐"): cv.string,
    }
)
UNDO_STAR = vol.Schema({**CHILD, vol.Optional("entry_id"): vol.Coerce(int)})
CLAIM_REWARD = vol.Schema({**CHILD, vol.Required("reward"): cv.string, vol.Optional("had", default=True): cv.boolean})
SET_TOTAL = vol.Schema(
    {**CHILD, vol.Required("total"): vol.All(vol.Coerce(int), vol.Range(min=0, max=rules.MAX_TOTAL))}
)
NEW_START = vol.Schema(CHILD)
IMPORT_CHART = vol.Schema({**CHILD, vol.Required("chart"): dict})


def _fail(key: str, **placeholders: str) -> ServiceValidationError:
    return ServiceValidationError(translation_domain=DOMAIN, translation_key=key, translation_placeholders=placeholders)


def _resolve(hass: HomeAssistant, entity_id: str) -> tuple[StarTimeData, str]:
    """Find the chart behind a child's star sensor."""
    ent = er.async_get(hass).async_get(entity_id)
    if ent is None or ent.platform != DOMAIN or ent.config_entry_id is None:
        raise _fail("not_a_child", entity_id=entity_id)
    entry = hass.config_entries.async_get_entry(ent.config_entry_id)
    if entry is None or entry.state is not ConfigEntryState.LOADED:
        raise _fail("not_loaded")
    data: StarTimeData = entry.runtime_data
    if ent.unique_id not in data.charts:
        raise _fail("not_a_child", entity_id=entity_id)
    return data, ent.unique_id


async def _run(call: ServiceCall, action) -> Any:
    data, child_id = _resolve(call.hass, call.data[ATTR_CHILD])
    try:
        return await action(data, child_id)
    except rules.StarsError as err:
        raise _fail("stars_error", message=str(err)) from err


@callback
def async_setup_services(hass: HomeAssistant) -> None:
    async def give_star(call: ServiceCall) -> ServiceResponse:
        async def act(data: StarTimeData, child_id: str) -> ServiceResponse:
            chart, entry, reached = await data.async_give_star(
                child_id, call.data["stars"], call.data["label"], call.data["emoji"]
            )
            return {"total": chart["total"], "entry_id": entry["id"], "rewards_reached": [r["l"] for r in reached]}

        return await _run(call, act)

    async def undo_star(call: ServiceCall) -> ServiceResponse:
        async def act(data: StarTimeData, child_id: str) -> ServiceResponse:
            chart, removed = await data.async_undo(child_id, call.data.get("entry_id"))
            return {"total": chart["total"], "removed": removed}

        return await _run(call, act)

    async def claim_reward(call: ServiceCall) -> None:
        await _run(call, lambda d, c: d.async_claim(c, call.data["reward"], call.data["had"]))

    async def set_total(call: ServiceCall) -> None:
        await _run(call, lambda d, c: d.async_set_total(c, call.data["total"]))

    async def new_start(call: ServiceCall) -> None:
        await _run(call, lambda d, c: d.async_new_start(c))

    async def import_chart(call: ServiceCall) -> None:
        await _run(call, lambda d, c: d.async_import(c, call.data["chart"]))

    hass.services.async_register(DOMAIN, "give_star", give_star, GIVE_STAR, supports_response=SupportsResponse.OPTIONAL)
    hass.services.async_register(DOMAIN, "undo_star", undo_star, UNDO_STAR, supports_response=SupportsResponse.OPTIONAL)
    hass.services.async_register(DOMAIN, "claim_reward", claim_reward, CLAIM_REWARD)
    # Grown-up changes: only Home Assistant admins (and automations) can call these directly.
    async_register_admin_service(hass, DOMAIN, "set_total", set_total, SET_TOTAL)
    async_register_admin_service(hass, DOMAIN, "new_start", new_start, NEW_START)
    async_register_admin_service(hass, DOMAIN, "import_chart", import_chart, IMPORT_CHART)
