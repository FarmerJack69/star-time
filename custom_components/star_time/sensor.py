"""One sensor per child: their star total.

Only light details go in attributes, so the history database isn't filled with every edit.
The full chart and log go to the card over the integration's own screen commands.
"""

from __future__ import annotations

from typing import Any

from homeassistant.components.sensor import SensorEntity, SensorStateClass
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback
from homeassistant.util import dt as dt_util

from . import rules
from .const import CONF_ACCESSORY, DOMAIN, SUBENTRY_CHILD
from .data import StarTimeConfigEntry, StarTimeData


async def async_setup_entry(
    hass: HomeAssistant, entry: StarTimeConfigEntry, async_add_entities: AddConfigEntryEntitiesCallback
) -> None:
    data = entry.runtime_data
    for sid, sub in entry.subentries.items():
        if sub.subentry_type != SUBENTRY_CHILD:
            continue
        async_add_entities([StarsSensor(data, sid, sub.title, sub.data.get(CONF_ACCESSORY))], config_subentry_id=sid)


class StarsSensor(SensorEntity):
    """A child's star total."""

    _attr_has_entity_name = True
    _attr_translation_key = "stars"
    _attr_should_poll = False
    # GUESS: TOTAL lets people graph stars over time. Undo and "new chart" make it go down, which TOTAL allows.
    _attr_state_class = SensorStateClass.TOTAL

    def __init__(self, data: StarTimeData, child_id: str, name: str, accessory: str | None) -> None:
        self._data = data
        self._child_id = child_id
        self._accessory = accessory
        self._attr_unique_id = child_id
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, child_id)},
            name=name,
            manufacturer="Star Time",
            model="Star chart",
            entry_type=DeviceEntryType.SERVICE,
        )

    async def async_added_to_hass(self) -> None:
        self.async_on_remove(self._data.async_add_listener(self._changed))

    @callback
    def _changed(self, child_id: str | None) -> None:
        if child_id in (None, self._child_id):
            self.async_write_ha_state()

    @property
    def _chart(self) -> rules.Chart:
        return self._data.charts[self._child_id]

    @property
    def available(self) -> bool:
        return self._child_id in self._data.charts

    @property
    def native_value(self) -> int:
        return self._chart["total"]

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        c = self._chart
        nxt = rules.next_reward(c)
        last = c["log"][0] if c["log"] else None
        return {
            "child_id": self._child_id,
            "theme": c["theme"],
            "accessory": self._accessory,
            "rev": c["rev"],
            # GUESS: Home Assistant's clock decides "today", not the screen's (handoff known fault).
            "stars_today": rules.stars_today(c, dt_util.now().date()),
            "next_reward": nxt["l"] if nxt else None,
            "next_reward_stars": nxt["n"] if nxt else None,
            "last_star": last["l"] if last else None,
            "last_star_at": last["t"] if last else None,
        }
