"""Constants for Star Time."""

from typing import Final

DOMAIN: Final = "star_time"

STORAGE_VERSION: Final = 1

SUBENTRY_CHILD: Final = "child"

CONF_PIN: Final = "pin"
CONF_NEW_PIN: Final = "new_pin"
CONF_PIN_HASH: Final = "pin_hash"
CONF_PIN_SALT: Final = "pin_salt"
CONF_QUIET_START: Final = "quiet_start"
CONF_QUIET_END: Final = "quiet_end"
CONF_THEME: Final = "theme"
CONF_ACCESSORY: Final = "accessory"
CONF_SAY_AS: Final = "say_as"

DEFAULT_QUIET_START: Final = "20:00:00"
DEFAULT_QUIET_END: Final = "06:00:00"

# Six colours, each with a bow, a crown or nothing (plan: "at least six").
THEMES: Final = ["purple", "yellow", "pink", "blue", "green", "orange"]
ACCESSORIES: Final = ["bow", "crown", "none"]
MAX_CHILDREN: Final = 8
MAX_NAME: Final = 30

EVENT_STAR_GIVEN: Final = "star_time_star_given"
EVENT_REWARD_REACHED: Final = "star_time_reward_reached"

# Grown-up pass from a correct PIN. GUESS: 10 minutes is long enough to edit lists.
PASS_SECONDS: Final = 600
# Wrong PIN tries before a pause. Fuller lockout and reset come in step 4.
PIN_TRIES: Final = 5
# Pause after each run of wrong tries, getting longer: 1 minute, 5 minutes, then 15 minutes.
PIN_PAUSES: Final = (60, 300, 900)
EVENT_PIN_LOCKED: Final = "star_time_pin_locked"

# Where the card and its font are served from.
CARD_URL_BASE: Final = "/star_time"
