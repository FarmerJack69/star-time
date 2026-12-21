"""Storage, sensors, actions and events."""

from unittest.mock import patch

import pytest
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.setup import async_setup_component
from pytest_homeassistant_custom_component.common import async_capture_events

from custom_components.star_time.const import DOMAIN, EVENT_REWARD_REACHED, EVENT_STAR_GIVEN

POPPY = "sensor.poppy_stars"


async def _rewards(hass, entry):
    await entry.runtime_data.async_set_lists(
        "poppy_id",
        [{"id": "j1", "e": "💖", "l": "Being kind"}],
        [{"id": "r1", "e": "🍫", "l": "Chocolate bar", "n": 3}, {"id": "r2", "e": "🎡", "l": "Big day out", "n": 10}],
    )


async def test_a_sensor_per_child(hass: HomeAssistant, loaded) -> None:
    assert hass.states.get(POPPY).state == "0"
    assert hass.states.get("sensor.max_stars").state == "0"
    assert hass.states.get(POPPY).attributes["unit_of_measurement"] == "stars"


async def test_give_star_fires_events(hass: HomeAssistant, loaded) -> None:
    await _rewards(hass, loaded)
    given = async_capture_events(hass, EVENT_STAR_GIVEN)
    reached = async_capture_events(hass, EVENT_REWARD_REACHED)
    resp = await hass.services.async_call(
        DOMAIN,
        "give_star",
        {"child": POPPY, "stars": 3, "label": "Being kind", "emoji": "💖"},
        blocking=True,
        return_response=True,
    )
    await hass.async_block_till_done()
    assert resp["total"] == 3 and resp["rewards_reached"] == ["Chocolate bar"]
    state = hass.states.get(POPPY)
    assert state.state == "3"
    assert state.attributes["stars_today"] == 3
    assert state.attributes["next_reward"] == "Big day out"
    assert state.attributes["last_star"] == "Being kind"
    assert "log" not in state.attributes, "full log stays out of the history database"
    assert given[0].data["child"] == "Poppy" and given[0].data["stars"] == 3
    assert reached[0].data["reward"] == "Chocolate bar" and reached[0].data["stars_needed"] == 3


async def test_undo_and_claim(hass: HomeAssistant, loaded) -> None:
    await _rewards(hass, loaded)
    await hass.services.async_call(DOMAIN, "give_star", {"child": POPPY, "stars": 4}, blocking=True)
    await hass.services.async_call(DOMAIN, "give_star", {"child": POPPY}, blocking=True)
    resp = await hass.services.async_call(DOMAIN, "undo_star", {"child": POPPY}, blocking=True, return_response=True)
    assert resp["total"] == 4
    await hass.services.async_call(DOMAIN, "claim_reward", {"child": POPPY, "reward": "chocolate bar"}, blocking=True)
    chart = loaded.runtime_data.charts["poppy_id"]
    assert "r1" in chart["claims"] and chart["total"] == 4, "rewards don't use up stars"
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(DOMAIN, "claim_reward", {"child": POPPY, "reward": "Pony"}, blocking=True)


async def test_grown_up_actions(hass: HomeAssistant, loaded) -> None:
    given = async_capture_events(hass, EVENT_STAR_GIVEN)
    await hass.services.async_call(DOMAIN, "set_total", {"child": POPPY, "total": 20}, blocking=True)
    assert hass.states.get(POPPY).state == "20"
    assert not given, "a correction never sets off a celebration"
    await hass.services.async_call(DOMAIN, "new_start", {"child": POPPY}, blocking=True)
    assert hass.states.get(POPPY).state == "0"
    await hass.services.async_call(
        DOMAIN,
        "import_chart",
        {"child": POPPY, "chart": {"total": 14, "jobs": [], "rewards": [], "log": []}},
        blocking=True,
    )
    assert hass.states.get(POPPY).state == "14"


async def test_wrong_entity_is_refused(hass: HomeAssistant, loaded) -> None:
    with pytest.raises(ServiceValidationError):
        await hass.services.async_call(DOMAIN, "give_star", {"child": "sensor.nothing"}, blocking=True)


async def test_charts_survive_restart(hass: HomeAssistant, loaded, hass_storage) -> None:
    await hass.services.async_call(DOMAIN, "give_star", {"child": POPPY, "stars": 2}, blocking=True)
    assert hass_storage[f"{DOMAIN}.{loaded.entry_id}"]["data"]["charts"]["poppy_id"]["total"] == 2
    assert await hass.config_entries.async_reload(loaded.entry_id)
    await hass.async_block_till_done()
    assert hass.states.get(POPPY).state == "2"


async def test_unreadable_charts_are_never_overwritten(hass: HomeAssistant, entry, hass_storage) -> None:
    key = f"{DOMAIN}.{entry.entry_id}"
    assert await async_setup_component(hass, "websocket_api", {})  # its own storage must load normally
    with (
        patch("homeassistant.helpers.storage.Store.async_load", side_effect=HomeAssistantError("bad file")),
        patch("homeassistant.helpers.storage.Store.async_save") as save,
    ):
        entry.add_to_hass(hass)
        await hass.config_entries.async_setup(entry.entry_id)
        await hass.async_block_till_done()
    assert entry.state is ConfigEntryState.SETUP_RETRY
    save.assert_not_called()
    assert key not in hass_storage


async def test_remove_deletes_charts(hass: HomeAssistant, loaded, hass_storage) -> None:
    key = f"{DOMAIN}.{loaded.entry_id}"
    assert key in hass_storage
    await hass.config_entries.async_remove(loaded.entry_id)
    await hass.async_block_till_done()
    assert key not in hass_storage


async def test_card_is_served(hass: HomeAssistant, loaded, hass_client) -> None:
    client = await hass_client()
    resp = await client.get("/star_time/star-time-card.js")
    assert resp.status == 200
    assert "customElements.define('star-time-card'" in await resp.text()
    font = await client.get("/star_time/comic-relief-700-latin.woff2")
    assert font.status == 200
