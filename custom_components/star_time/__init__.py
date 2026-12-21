"""Star Time: a star chart for children, with rewards and celebrations."""

from __future__ import annotations

from pathlib import Path

from homeassistant.components.http import StaticPathConfig
from homeassistant.const import Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.storage import Store
from homeassistant.helpers.typing import ConfigType
from homeassistant.loader import async_get_integration

from .const import CARD_URL_BASE, CONF_SAY_AS, DOMAIN, STORAGE_VERSION
from .data import StarTimeConfigEntry, StarTimeData
from .services import async_setup_services
from .websocket import async_setup_websocket

PLATFORMS = [Platform.SENSOR]

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Actions and screen commands are set up once, whatever entries exist."""
    async_setup_services(hass)
    async_setup_websocket(hass)
    await _async_register_card(hass)
    return True


async def _async_register_card(hass: HomeAssistant) -> None:
    """Serve the card and its font, and load the card on every dashboard. No manual resource needed.

    The version in the address makes screens fetch the new card after an update.
    """
    version = (await async_get_integration(hass, DOMAIN)).version
    await hass.http.async_register_static_paths(
        [StaticPathConfig(CARD_URL_BASE, str(Path(__file__).parent / "frontend"), cache_headers=True)]
    )
    if "frontend" in hass.config.components:
        from homeassistant.components.frontend import add_extra_js_url  # noqa: PLC0415

        add_extra_js_url(hass, f"{CARD_URL_BASE}/star-time-card.js?v={version}")


async def async_setup_entry(hass: HomeAssistant, entry: StarTimeConfigEntry) -> bool:
    data = StarTimeData(hass, entry)
    await data.async_load()
    entry.runtime_data = data
    data.setup_signature = _signature(entry)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    # Adding, renaming or removing a child, or changing options, reloads the entry.
    entry.async_on_unload(entry.add_update_listener(_async_reload))
    return True


def _signature(entry: StarTimeConfigEntry) -> str:
    """Everything that needs a reload when it changes. A spoken name alone doesn't."""
    children = sorted(
        (sid, sub.title, sorted((k, v) for k, v in sub.data.items() if k != CONF_SAY_AS))
        for sid, sub in entry.subentries.items()
    )
    return repr((children, sorted(entry.options.items()), sorted(entry.data.items())))


async def _async_reload(hass: HomeAssistant, entry: StarTimeConfigEntry) -> None:
    data = entry.runtime_data
    if _signature(entry) == data.setup_signature:
        data.notify_all()  # screens pick up the new spoken name; Grown-ups stays unlocked
        return
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: StarTimeConfigEntry) -> bool:
    if not entry.runtime_data.keep_passes:
        entry.runtime_data.forget_passes()
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)


async def async_remove_entry(hass: HomeAssistant, entry: StarTimeConfigEntry) -> None:
    """Deleting Star Time deletes its charts too."""
    hass.data.pop(DOMAIN, None)
    await Store(hass, STORAGE_VERSION, f"{DOMAIN}.{entry.entry_id}").async_remove()
