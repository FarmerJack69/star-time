"""Setup screens: Star Time itself, then each child added underneath it."""

from __future__ import annotations

from typing import Any

import voluptuous as vol
from homeassistant.config_entries import (
    ConfigEntry,
    ConfigFlow,
    ConfigFlowResult,
    ConfigSubentryFlow,
    OptionsFlow,
    SubentryFlowResult,
)
from homeassistant.core import callback
from homeassistant.helpers.selector import (
    SelectSelector,
    SelectSelectorConfig,
    SelectSelectorMode,
    TextSelector,
    TextSelectorConfig,
    TextSelectorType,
    TimeSelector,
)

from .const import (
    ACCESSORIES,
    CONF_ACCESSORY,
    CONF_NEW_PIN,
    CONF_PIN,
    CONF_PIN_HASH,
    CONF_PIN_SALT,
    CONF_QUIET_END,
    CONF_QUIET_START,
    CONF_SAY_AS,
    CONF_THEME,
    DEFAULT_QUIET_END,
    DEFAULT_QUIET_START,
    DOMAIN,
    SUBENTRY_CHILD,
    THEMES,
)
from .data import hash_pin
from .data import pin_ok as _pin_ok

PIN_SELECTOR = TextSelector(TextSelectorConfig(type=TextSelectorType.PASSWORD))


def _pin_data(pin: str) -> dict[str, str]:
    digest, salt = hash_pin(pin)
    return {CONF_PIN_HASH: digest, CONF_PIN_SALT: salt}


class StarTimeConfigFlow(ConfigFlow, domain=DOMAIN):
    """First setup: just the grown-up PIN."""

    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            if _pin_ok(user_input[CONF_PIN]):
                return self.async_create_entry(title="Star Time", data=_pin_data(user_input[CONF_PIN]))
            errors[CONF_PIN] = "bad_pin"
        return self.async_show_form(
            step_id="user",
            data_schema=vol.Schema({vol.Required(CONF_PIN): PIN_SELECTOR}),
            errors=errors,
        )

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: ConfigEntry) -> OptionsFlow:
        return StarTimeOptionsFlow()

    @classmethod
    @callback
    def async_get_supported_subentry_types(cls, config_entry: ConfigEntry) -> dict[str, type[ConfigSubentryFlow]]:
        return {SUBENTRY_CHILD: ChildFlow}


class StarTimeOptionsFlow(OptionsFlow):
    """Change the PIN and quiet hours."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            new_pin = (user_input.pop(CONF_NEW_PIN, "") or "").strip()
            if new_pin and not _pin_ok(new_pin):
                errors[CONF_NEW_PIN] = "bad_pin"
            else:
                if new_pin:
                    # Also how a forgotten PIN is reset: settings are for Home Assistant admins only.
                    self.config_entry.runtime_data.reset_pin_pause()
                    self.config_entry.runtime_data.forget_passes()
                    self.hass.config_entries.async_update_entry(
                        self.config_entry, data={**self.config_entry.data, **_pin_data(new_pin)}
                    )
                return self.async_create_entry(data=user_input)
        opts = self.config_entry.options
        return self.async_show_form(
            step_id="init",
            data_schema=vol.Schema(
                {
                    vol.Optional(CONF_NEW_PIN): PIN_SELECTOR,
                    vol.Required(
                        CONF_QUIET_START, default=opts.get(CONF_QUIET_START, DEFAULT_QUIET_START)
                    ): TimeSelector(),
                    vol.Required(CONF_QUIET_END, default=opts.get(CONF_QUIET_END, DEFAULT_QUIET_END)): TimeSelector(),
                }
            ),
            errors=errors,
        )


class ChildFlow(ConfigSubentryFlow):
    """Add or change a child."""

    def _schema(self, current: dict[str, Any]) -> vol.Schema:
        def select(options: list[str], key: str) -> SelectSelector:
            return SelectSelector(
                SelectSelectorConfig(options=options, translation_key=key, mode=SelectSelectorMode.DROPDOWN)
            )

        return vol.Schema(
            {
                vol.Required("name", default=current.get("name", "")): str,
                vol.Required(CONF_THEME, default=current.get(CONF_THEME, THEMES[0])): select(THEMES, CONF_THEME),
                vol.Required(CONF_ACCESSORY, default=current.get(CONF_ACCESSORY, "bow")): select(
                    ACCESSORIES, CONF_ACCESSORY
                ),
                vol.Optional(CONF_SAY_AS, description={"suggested_value": current.get(CONF_SAY_AS)}): str,
            }
        )

    def _check(self, user_input: dict[str, Any], own_id: str | None) -> dict[str, str]:
        name = user_input["name"].strip()
        if not name:
            return {"name": "no_name"}
        entry = self._get_entry()
        if any(
            s.title.casefold() == name.casefold()
            for sid, s in entry.subentries.items()
            if s.subentry_type == SUBENTRY_CHILD and sid != own_id
        ):
            return {"name": "same_name"}
        return {}

    @staticmethod
    def _data(user_input: dict[str, Any]) -> dict[str, Any]:
        return {
            CONF_THEME: user_input[CONF_THEME],
            CONF_ACCESSORY: user_input[CONF_ACCESSORY],
            CONF_SAY_AS: (user_input.get(CONF_SAY_AS) or "").strip(),
        }

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            errors = self._check(user_input, None)
            if not errors:
                return self.async_create_entry(title=user_input["name"].strip(), data=self._data(user_input))
        return self.async_show_form(step_id="user", data_schema=self._schema(user_input or {}), errors=errors)

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        sub = self._get_reconfigure_subentry()
        errors: dict[str, str] = {}
        if user_input is not None:
            errors = self._check(user_input, sub.subentry_id)
            if not errors:
                return self.async_update_and_abort(
                    self._get_entry(), sub, title=user_input["name"].strip(), data=self._data(user_input)
                )
        current = user_input or {"name": sub.title, **sub.data}
        return self.async_show_form(step_id="reconfigure", data_schema=self._schema(current), errors=errors)
