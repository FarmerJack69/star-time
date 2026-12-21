"""Setup screens."""

from homeassistant import config_entries
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import entity_registry as er

from custom_components.star_time.const import DOMAIN, SUBENTRY_CHILD
from custom_components.star_time.data import hash_pin


async def test_setup_asks_for_pin(hass: HomeAssistant) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    assert result["type"] is FlowResultType.FORM
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"pin": "12a"})
    assert result["errors"] == {"pin": "bad_pin"}
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"pin": "2468"})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    data = result["result"].data
    assert "2468" not in str(data), "PIN is never stored as typed"
    assert hash_pin("2468", data["pin_salt"])[0] == data["pin_hash"]


async def test_only_one_setup(hass: HomeAssistant, loaded) -> None:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": config_entries.SOURCE_USER})
    assert result["type"] is FlowResultType.ABORT


async def test_add_rename_remove_child(hass: HomeAssistant, loaded) -> None:
    ents = er.async_get(hass)
    result = await hass.config_entries.subentries.async_init(
        (loaded.entry_id, SUBENTRY_CHILD), context={"source": config_entries.SOURCE_USER}
    )
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"], {"name": "poppy", "theme": "blue", "accessory": "crown"}
    )
    assert result["errors"] == {"name": "same_name"}
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"], {"name": "Ivy", "theme": "green", "accessory": "none"}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    ivy = next(s for s in loaded.subentries.values() if s.title == "Ivy")
    state = hass.states.get("sensor.ivy_stars")
    assert state is not None and state.state == "0" and state.attributes["theme"] == "green"

    result = await loaded.start_subentry_reconfigure_flow(hass, ivy.subentry_id)
    result = await hass.config_entries.subentries.async_configure(
        result["flow_id"], {"name": "Ivy Rose", "theme": "pink", "accessory": "bow"}
    )
    assert result["reason"] == "reconfigure_successful"
    await hass.async_block_till_done()
    assert loaded.runtime_data.charts[ivy.subentry_id]["name"] == "Ivy Rose"
    assert hass.states.get("sensor.ivy_stars").attributes["theme"] == "pink"

    hass.config_entries.async_remove_subentry(loaded, ivy.subentry_id)
    await hass.async_block_till_done()
    assert ivy.subentry_id not in loaded.runtime_data.charts
    assert ents.async_get("sensor.ivy_stars") is None


async def test_options_change_pin(hass: HomeAssistant, loaded) -> None:
    result = await hass.config_entries.options.async_init(loaded.entry_id)
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"new_pin": "99", "quiet_start": "19:30:00", "quiet_end": "07:00:00"}
    )
    assert result["errors"] == {"new_pin": "bad_pin"}
    result = await hass.config_entries.options.async_configure(
        result["flow_id"], {"new_pin": "5555", "quiet_start": "19:30:00", "quiet_end": "07:00:00"}
    )
    assert result["type"] is FlowResultType.CREATE_ENTRY
    await hass.async_block_till_done()
    assert loaded.options == {"quiet_start": "19:30:00", "quiet_end": "07:00:00"}
    assert hash_pin("5555", loaded.data["pin_salt"])[0] == loaded.data["pin_hash"]
