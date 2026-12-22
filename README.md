# ⭐ Star Time

**A star chart that little ones love, on any tablet running Home Assistant.**

Hold a button and a star whooshes into the jar. A little star character in your child's own colour cheers them on, balloons float up to be popped, and when the jar reaches a reward there's confetti and a big "well done!", said out loud.

![Poppy and Max on a kitchen tablet](docs/images/tablet.png)

## Made for little ones
- 🫙 **A jar that fills up.** Children can see their stars pile up, and the next reward is always on screen.
- 🎈 **Balloons to pop** and confetti when a reward is reached.
- 🔢 **Count my stars.** Tap the jar, the stars tumble out, and they count them back in while the screen says the numbers. Over 20, big stars worth 10 come out first, which helps with tens and ones.
- 🗣️ **It talks.** "Well done Poppy!" Grown-ups can fix how a name is said.
- 🎀 **Their own star.** Six colours, with a bow, a crown or nothing.
- 👆 **Hold to give a star**, so a tap by a toddler doesn't count.
- 😌 **Calm mode** for children who find movement too much. It follows the tablet's "reduce motion" setting.
- 🎄 **Snowy Christmas:** switch it on in Grown-ups for falling snow, fairy lights, Christmas trees, igloos, Santa hats and a cheeky elf on every jar.

| Reaching a reward | Counting the stars back in | On a phone |
|---|---|---|
| ![Celebration](docs/images/celebrate.png) | ![Count my stars](docs/images/count.png) | ![Phone](docs/images/phone.png) |

![Snowy Christmas at night](docs/images/christmas.png)

💬 **Questions, ideas or screenshots of your own?** Come and say hi on the [Home Assistant forum thread](https://community.home-assistant.io/t/star-time-a-star-chart-little-kids-actually-love-custom-integration-card/1040735).

## What it isn't
Star Time is not a chore planner. There are plenty of good chore and task integrations for Home Assistant already, with schedules, approvals and points to spend. Star Time is the bit they don't do: a simple, cheerful star chart for young children, like the paper one on the fridge, but it cheers.

Keep it small on purpose: stars, rewards and celebrations. **Rewards don't use up stars.** The total keeps climbing and rewards unlock on the way.

**No Home Assistant user account per child.** Children are added in the card's Grown-ups (behind a PIN) or in the integration's settings.

## Install
Needs Home Assistant 2026.2 or newer.

**From the Marketplace (Home Assistant 2026.11 and newer):**

[![Open Star Time in the Home Assistant Marketplace](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=FarmerJack69&repository=star-time&category=integration)

Click the button, choose your Home Assistant, then download Star Time and restart. If the button doesn't work for you, add `https://github.com/FarmerJack69/star-time` to the Marketplace as a custom repository (type: Integration), then download it.

**With HACS (before 2026.11):** add `https://github.com/FarmerJack69/star-time` as a custom repository (type: Integration), download Star Time, then restart.

**By hand:** copy `custom_components/star_time` into your `config/custom_components` folder and restart.

Then: **Settings › Devices & services › Add integration › Star Time.** Choose a grown-up PIN (4 to 8 numbers).

## Set up
1. Add a card to a dashboard. A panel view works best on a wall tablet:
   ```yaml
   type: custom:star-time-card
   ```
   Star Time loads its card for you, so there's no resource to add.
2. Tap **🔒 Grown-ups**, enter the PIN and add your first child: a name, a colour, and a bow, a crown or nothing.
3. Still in Grown-ups, change what they earn stars for and the rewards.

Each child gets a sensor, e.g. `sensor.poppy_stars`, with the star total. Attributes: stars today, next reward, last star.

## The card
It shows every child. To pick some, or change the order: `kids: [Max, Poppy]`.

- **Any screen, either way up.** The card lays itself out from the space it's given: children side by side when they fit, the scene beside the buttons on wide screens, and one child at a time with name tabs when space is tight. Buttons never get smaller than a finger; the page scrolls instead.
- Set `height: 700` (pixels) if the card shares a dashboard with other cards.
- **Hold a button** to give a star. A tap only shows a hint.
- **Count my stars** never changes the chart.
- **Sound, voice and calm mode** are set per screen in Grown-ups. Small screens start with sound off. Everything goes quiet from 20:00 to 06:00 (change it in Star Time's settings).
- **Grown-ups** (PIN) adds children and changes lists, rewards and totals. Changing a total is refused if a star was given meanwhile, so none get lost.
- Font: Comic Relief, bundled, so it works offline (SIL Open Font License).

### Which tablets?
Android with Chrome or the Home Assistant app (Chrome 84 or newer), or an iPad or iPhone on iOS 14.5 or newer. Emojis the tablet can't draw show as ⭐ instead of an empty box.

## Actions
| Action | What it does |
|---|---|
| `star_time.give_star` | Give stars (1 to 10), with words and an emoji. Returns the new total. |
| `star_time.undo_star` | Take a star back off. Blank entry means the newest. |
| `star_time.claim_reward` | Tick a reward off as had. The total doesn't change. |
| `star_time.set_total` | Grown-up correction (admins only). No celebration. |
| `star_time.new_start` | Back to 0, keeping jobs and rewards (admins only). |
| `star_time.import_chart` | Replace a chart with one given as JSON, e.g. moving from another star chart (admins only). |

## Events
- `star_time_star_given`: `child`, `child_id`, `stars`, `label`, `emoji`, `total`, `entry_id`
- `star_time_pin_locked`: `seconds`
- `star_time_reward_reached`: `child`, `child_id`, `reward`, `reward_id`, `emoji`, `stars_needed`, `total`

Flash the lights when Max reaches a reward:
```yaml
triggers:
  - trigger: event
    event_type: star_time_reward_reached
    event_data: {child: Max}
actions:
  - action: light.turn_on
    target: {entity_id: light.kitchen}
    data: {flash: long}
```

## About the PIN
The PIN keeps children out of the grown-up screen. It's checked by Home Assistant, not just the screen, and stored as a salted hash. It isn't real security: anyone who can use Home Assistant as an admin can change the charts.

- **Change it** in Grown-ups on the card, or in Star Time's settings.
- **Forgotten it?** A Home Assistant admin sets a new one in Star Time's settings. That also ends any pause.
- **Wrong tries:** after 5, a pause of 1 minute, then 5 minutes, then 15 minutes. Each pause fires `star_time_pin_locked` (with `seconds`), so you can get a phone notification.

## Developing
```
pip install -r requirements_test.txt
pytest
```

Card checks in a real browser (needs `playwright` and Chrome): `python tests/card/run_card_checks.py`

## Licence
MIT. The bundled Comic Relief font is under the SIL Open Font License (see `frontend/OFL.txt`).

