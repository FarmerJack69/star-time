"""Screen commands for the card."""
from unittest.mock import patch

from homeassistant.core import HomeAssistant
from pytest_homeassistant_custom_component.common import async_capture_events

from .conftest import PIN


async def test_subscribe_gets_charts_and_changes(hass: HomeAssistant, loaded, hass_ws_client) -> None:
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 1, "type": "star_time/subscribe"})
    assert (await ws.receive_json())["success"]
    first = (await ws.receive_json())["event"]
    names = sorted(c["chart"]["name"] for c in first["children"])
    assert names == ["Max", "Poppy"] and first["quiet_start"] == "20:00:00"

    await ws.send_json(
        {"id": 2, "type": "star_time/give_star", "child": "poppy_id", "label": "Lovely dancing", "emoji": "💃"}
    )
    msgs = [await ws.receive_json(), await ws.receive_json()]
    event = next(m for m in msgs if m["id"] == 1)["event"]
    result = next(m for m in msgs if m["id"] == 2)
    assert result["success"] and result["result"]["total"] == 1
    poppy = next(c for c in event["children"] if c["id"] == "poppy_id")
    assert poppy["chart"]["log"][0]["l"] == "Lovely dancing"

    await ws.send_json(
        {"id": 3, "type": "star_time/undo", "child": "poppy_id", "entry_id": result["result"]["entry_id"]}
    )
    msgs = [await ws.receive_json(), await ws.receive_json()]
    assert next(m for m in msgs if m["id"] == 3)["result"]["total"] == 0


async def test_edits_need_pin_and_fresh_rev(hass: HomeAssistant, loaded, hass_ws_client) -> None:
    ws = await hass_ws_client(hass)
    rev = loaded.runtime_data.charts["poppy_id"]["rev"]
    edit = {"type": "star_time/edit", "child": "poppy_id", "op": "set_total", "total": 7, "rev": rev}

    await ws.send_json({"id": 1, **edit, "pass": "made-up"})
    msg = await ws.receive_json()
    assert not msg["success"] and msg["error"]["code"] == "pin"

    await ws.send_json({"id": 2, "type": "star_time/unlock", "pin": "0000"})
    assert (await ws.receive_json())["error"]["code"] == "pin"
    await ws.send_json({"id": 3, "type": "star_time/unlock", "pin": PIN})
    token = (await ws.receive_json())["result"]["pass"]

    await ws.send_json({"id": 4, **edit, "pass": token})
    msg = await ws.receive_json()
    assert msg["success"] and msg["result"]["total"] == 7

    # Same rev again: someone else's change got in first, so refuse.
    await ws.send_json({"id": 5, **edit, "total": 9, "pass": token})
    msg = await ws.receive_json()
    assert not msg["success"] and msg["error"]["code"] == "stars"
    assert loaded.runtime_data.charts["poppy_id"]["total"] == 7


async def test_too_many_wrong_pins_pause(hass: HomeAssistant, loaded, hass_ws_client) -> None:
    ws = await hass_ws_client(hass)
    for i in range(5):
        await ws.send_json({"id": i + 1, "type": "star_time/unlock", "pin": "0000"})
        await ws.receive_json()
    await ws.send_json({"id": 10, "type": "star_time/unlock", "pin": PIN})
    msg = await ws.receive_json()
    assert not msg["success"] and "Wait" in msg["error"]["message"]


async def test_reload_asks_card_to_subscribe_again(hass: HomeAssistant, loaded, hass_ws_client) -> None:
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 1, "type": "star_time/subscribe"})
    await ws.receive_json()
    await ws.receive_json()
    await hass.config_entries.async_reload(loaded.entry_id)
    await hass.async_block_till_done()
    assert (await ws.receive_json())["event"] == {"resubscribe": True}


async def test_lists_save_without_rev_but_total_needs_one(hass: HomeAssistant, loaded, hass_ws_client) -> None:
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 1, "type": "star_time/unlock", "pin": PIN})
    token = (await ws.receive_json())["result"]["pass"]
    lists = {"type": "star_time/edit", "pass": token, "child": "max_id", "op": "set_lists"}
    await ws.send_json({"id": 2, **lists, "jobs": [{"id": "j1", "e": "👟", "l": "Shoes on"}], "rewards": []})
    assert (await ws.receive_json())["success"]
    assert loaded.runtime_data.charts["max_id"]["jobs"][0]["l"] == "Shoes on"
    await ws.send_json({"id": 3, "type": "star_time/edit", "pass": token, "child": "max_id", "op": "set_total", "total": 5})
    msg = await ws.receive_json()
    assert not msg["success"] and loaded.runtime_data.charts["max_id"]["total"] == 0


async def test_spoken_name_saved_without_reload(hass: HomeAssistant, loaded, hass_ws_client) -> None:
    ws = await hass_ws_client(hass)
    await ws.send_json({"id": 1, "type": "star_time/unlock", "pin": PIN})
    token = (await ws.receive_json())["result"]["pass"]
    await ws.send_json({"id": 2, "type": "star_time/subscribe"})
    await ws.receive_json()
    await ws.receive_json()
    say = {"type": "star_time/edit", "pass": token, "child": "poppy_id", "op": "set_say_as"}
    await ws.send_json({"id": 3, **say, "say_as": "Pop-ee"})
    msgs = [await ws.receive_json(), await ws.receive_json()]
    assert next(m for m in msgs if m["id"] == 3)["success"]
    event = next(m for m in msgs if m["id"] == 2)["event"]
    assert next(c for c in event["children"] if c["id"] == "poppy_id")["say_as"] == "Pop-ee"
    assert loaded.subentries["poppy_id"].data["say_as"] == "Pop-ee"
    # No reload: the same pass still works.
    await ws.send_json({"id": 4, **say, "say_as": ""})
    assert next(m for m in [await ws.receive_json(), await ws.receive_json()] if m["id"] == 4)["success"]


async def _unlock(ws, i, pin):
    await ws.send_json({"id": i, "type": "star_time/unlock", "pin": pin})
    return await ws.receive_json()


async def test_pauses_get_longer_and_alert(hass: HomeAssistant, loaded, hass_ws_client) -> None:
    locked = async_capture_events(hass, "star_time_pin_locked")
    ws = await hass_ws_client(hass)
    clock = [1000.0]
    with patch("custom_components.star_time.data.time.monotonic", side_effect=lambda: clock[0]):
        for i in range(5):
            msg = await _unlock(ws, i + 1, "0000")
        assert "60 seconds" in msg["error"]["message"]
        clock[0] += 61
        for i in range(5):
            msg = await _unlock(ws, i + 10, "0000")
        assert "300 seconds" in msg["error"]["message"]
        # Reloading Star Time doesn't clear the pause.
        await hass.config_entries.async_reload(loaded.entry_id)
        await hass.async_block_till_done()
        ws = await hass_ws_client(hass)
        assert "Wait" in (await _unlock(ws, 20, PIN))["error"]["message"]
        clock[0] += 301
        assert (await _unlock(ws, 21, PIN))["success"]
    await hass.async_block_till_done()
    assert [e.data["seconds"] for e in locked] == [60, 300]


async def test_change_pin_from_card(hass: HomeAssistant, loaded, hass_ws_client) -> None:
    ws = await hass_ws_client(hass)
    token = (await _unlock(ws, 1, PIN))["result"]["pass"]
    await ws.send_json({"id": 2, "type": "star_time/change_pin", "pass": token, "new_pin": "12"})
    assert (await ws.receive_json())["error"]["code"] == "pin"
    await ws.send_json({"id": 3, "type": "star_time/change_pin", "pass": token, "new_pin": "8642"})
    assert (await ws.receive_json())["success"]
    await hass.async_block_till_done()
    assert not (await _unlock(ws, 4, PIN))["success"]
    assert (await _unlock(ws, 5, "8642"))["success"]
    await ws.send_json({"id": 6, "type": "star_time/change_pin", "pass": token, "new_pin": "1111"})
    assert (await ws.receive_json())["error"]["code"] == "pin", "old passes end when the PIN changes"


async def test_new_pin_in_settings_ends_pause(hass: HomeAssistant, loaded, hass_ws_client) -> None:
    ws = await hass_ws_client(hass)
    for i in range(5):
        await _unlock(ws, i + 1, "0000")
    result = await hass.config_entries.options.async_init(loaded.entry_id)
    await hass.config_entries.options.async_configure(
        result["flow_id"], {"new_pin": "4321", "quiet_start": "20:00:00", "quiet_end": "06:00:00"}
    )
    await hass.async_block_till_done()
    ws = await hass_ws_client(hass)
    assert (await _unlock(ws, 10, "4321"))["success"]


async def test_add_child_from_card(hass: HomeAssistant, loaded, hass_ws_client) -> None:
    ws = await hass_ws_client(hass)
    add = {"type": "star_time/add_child", "name": "  Ivy  ", "theme": "green", "accessory": "crown"}
    await ws.send_json({"id": 1, **add, "pass": "made-up"})
    assert (await ws.receive_json())["error"]["code"] == "pin"

    await ws.send_json({"id": 2, "type": "star_time/unlock", "pin": PIN})
    token = (await ws.receive_json())["result"]["pass"]
    await ws.send_json({"id": 3, **add, "name": "poppy", "pass": token})
    assert (await ws.receive_json())["error"]["code"] == "stars"  # same name as Poppy
    await ws.send_json({"id": 4, **add, "theme": "tartan", "pass": token})
    assert (await ws.receive_json())["error"]["code"] == "stars"

    await ws.send_json({"id": 5, **add, "pass": token})
    msg = await ws.receive_json()
    assert msg["success"]
    child = msg["result"]["child"]
    await hass.async_block_till_done()

    entry = hass.config_entries.async_get_entry(loaded.entry_id)
    sub = entry.subentries[child]
    assert sub.title == "Ivy" and sub.data["theme"] == "green" and sub.data["accessory"] == "crown"
    assert entry.runtime_data.charts[child]["total"] == 0
    assert hass.states.get("sensor.ivy_stars") is not None
    # Grown-ups stays unlocked through the reload.
    entry.runtime_data.check_pass(token)
