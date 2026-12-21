"""Shared test setup. Made-up children only: Poppy and Max."""

from __future__ import annotations

from types import MappingProxyType

import pytest
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.star_time.const import DOMAIN, SUBENTRY_CHILD
from custom_components.star_time.data import hash_pin

PIN = "1234"


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(enable_custom_integrations):
    yield


def child(name: str, theme: str, sid: str) -> ConfigSubentryData:
    return ConfigSubentryData(
        data=MappingProxyType({"theme": theme, "accessory": "bow", "say_as": ""}),
        subentry_type=SUBENTRY_CHILD,
        title=name,
        unique_id=None,
        subentry_id=sid,
    )


@pytest.fixture
def entry() -> MockConfigEntry:
    digest, salt = hash_pin(PIN)
    return MockConfigEntry(
        domain=DOMAIN,
        title="Star Time",
        data={"pin_hash": digest, "pin_salt": salt},
        subentries_data=[child("Poppy", "purple", "poppy_id"), child("Max", "yellow", "max_id")],
    )


@pytest.fixture
async def loaded(hass: HomeAssistant, entry: MockConfigEntry) -> MockConfigEntry:
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    await hass.async_block_till_done()
    return entry
