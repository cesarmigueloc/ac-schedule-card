# AC Schedule Card

A Lovelace card for weekly programs on an air conditioner (`climate`). Each program has days, a start time, a duration, a mode, a temperature and a fan speed. Programs are stored in a Home Assistant **Schedule** helper (`schedule`). An automation blueprint turns the AC on when a program starts and off when it ends.

- Each program has a switch to turn it on or off without deleting it.
- Programs can run past midnight. Overlapping programs are rejected.
- Programs can pause in vacation mode (in the blueprint; the card can show a notice too).
- A second card in the same file, **AC Timer Card**, runs the AC for 15, 30 or 60 minutes and then turns it off. See [AC Timer Card](#ac-timer-card).
- Colours come from your theme, and no background, border or radius is forced on `ha-card`, so card-mod works.
- The interface follows the user's Home Assistant language: English, with a Portuguese translation.

## Screenshots

| | |
|---|---|
| <img src="https://raw.githubusercontent.com/cesarmigueloc/ac-schedule-card/main/docs/images/list-dark.png" width="420" alt="Program list, dark theme"> | <img src="https://raw.githubusercontent.com/cesarmigueloc/ac-schedule-card/main/docs/images/list-light.png" width="420" alt="Paused program list, light theme"> |
| <img src="https://raw.githubusercontent.com/cesarmigueloc/ac-schedule-card/main/docs/images/edit-dark.png" width="420" alt="Editing a program, dark theme"> | <img src="https://raw.githubusercontent.com/cesarmigueloc/ac-schedule-card/main/docs/images/edit-mobile-light.png" width="300" alt="Editing a program on a phone, light theme"> |

The card adapts to its own width, not the screen width. To embed it inside another card without its inner padding, set the CSS variable `--ac-schedule-card-padding: 0` on it or on a parent. Below 420px the fields wrap to two columns. The screenshots come from [docs/demo.html](docs/demo.html), a test page with mocked data.

## Requirements

- Home Assistant 2024.10 or newer.
- Saving programs needs an **administrator** user, because the card uses `schedule/update`. Other users can only see the programs.

## Installation

### HACS

1. HACS → ⋮ menu → **Custom repositories** → add this repository's URL with category **Dashboard**.
2. Search for **AC Schedule Card**, install it and reload the browser.

### Manual

1. Copy `dist/ac-schedule-card.js` to `config/www/ac-schedule-card/`.
2. In **Settings → Dashboards → Resources**, add `/local/ac-schedule-card/ac-schedule-card.js` as a **JavaScript module**.

## Configuration

For each AC:

1. **Schedule**: in **Settings → Devices & services → Helpers → Create helper → Schedule**, create an empty schedule, for example "AC Living schedule". Do not add blocks by hand; the card manages them.

   Or let the card create it: in the visual editor, pick the AC and press **Create schedule**. The button is shown to administrators only. In that case, add the card (step 4) before the automation.
2. **Timer**: in **Helpers → Timer**, create a timer with **Restore** on, for example "AC Living program".
3. **Automation**: import the blueprint, create an automation from it, and pick the schedule, the AC and the timer.

   [![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fcesarmigueloc%2Fac-schedule-card%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Fac_schedule.yaml)

   Or import this URL by hand: `https://github.com/cesarmigueloc/ac-schedule-card/blob/main/blueprints/automation/ac_schedule.yaml`.
4. **Card**: in the dashboard, **Edit → Add card**, search for **AC Schedule Card** and pick the AC and the schedule in the visual editor. YAML also works:

```yaml
type: custom:ac-schedule-card
entity: climate.living_ac
schedule: schedule.ac_living_schedule
```

| Option | Required | Description |
|---|---|---|
| `entity` | yes | The `climate` entity. The available modes and fan speeds come from it. |
| `schedule` | yes | The `schedule` helper for this AC. Accepts `schedule.xxx` or `xxx`. |
| `pause_entities` | no | A list of entities. If any is `on` or `armed_vacation`, the card shows "Paused". This is only a notice: the blueprint's pause conditions are what stop the AC from turning on. |
| `title` | no | Section title (default "SCHEDULE"). |

### Blueprint

| Input | Description |
|---|---|
| Schedule helper | The `schedule` helper the card uses. |
| Air conditioner | The `climate` entity. |
| Program timer | A `timer` for this AC only, with Restore on. |
| Pause conditions | Optional. If any is true, programs do not turn the AC on. For example, a vacation `input_boolean` that is on, or an alarm in `armed_vacation`. |
| Failure actions | Optional. They run if the AC does not confirm the mode, temperature or fan speed after 3 attempts, or does not turn off after 5 attempts. The variable `message` holds a description. For example, `notify.mobile_app_…` with `message: "{{ message }}"`. |

Behaviour:

- When a program starts, the blueprint sets the mode, temperature and fan speed (up to 3 attempts) and starts the timer for the program's duration.
- When the timer finishes, it turns the AC off (up to 5 attempts, 1 minute apart).
- If you turn the AC off by hand, the timer is cancelled.
- If you turn a program off in the card while it is running, the AC turns off at once.
- After Home Assistant restarts, it only resumes programs that started less than 15 minutes ago.

## AC Timer Card

A separate card, `custom:ac-timer-card`, in the same file as the schedule card. HACS installs both, and both appear in the card picker. It shows a countdown and one button per duration. A button turns the AC on if it is off and starts the timer. **Cancel** stops the timer and leaves the AC on.

| | |
|---|---|
| <img src="https://raw.githubusercontent.com/cesarmigueloc/ac-schedule-card/main/docs/images/timer-dark.png" width="420" alt="Timer card with a 30-minute timer running, dark theme"> | <img src="https://raw.githubusercontent.com/cesarmigueloc/ac-schedule-card/main/docs/images/timer-light.png" width="420" alt="Timer card with no timer running, light theme"> |

The card does not turn the AC off. The blueprint does, when the timer finishes, so it works with the browser closed. Use the same timer the blueprint uses for this AC. You can create the automation even if you use no programs: pick an empty schedule helper.

The timer is shared with the programs. A running program shows its remaining time in this card, and a button press replaces it.

```yaml
type: custom:ac-timer-card
entity: climate.living_room
timer: timer.ac_living_program
```

| Option | Required | Description |
|---|---|---|
| `entity` | yes | The `climate` entity. |
| `timer` | yes | The `timer` helper the blueprint uses for this AC. |
| `durations` | no | Button durations in minutes (default `[15, 30, 60]`). YAML only. |
| `title` | no | Section title (default "TIMER"). |

## Data format

A program is the set of schedule blocks that share the same `data.id`:

```yaml
data: { id: p1a2b3c, start: "07:00", duration: 60, enabled: true, mode: heat, temp: 21, fan: auto }
```

| Key | Meaning |
|---|---|
| `id` | Program id, shared by all its blocks. |
| `start` | Start time, `HH:MM`. |
| `duration` | Minutes. |
| `enabled` | `false` keeps the program without running it. |
| `mode` | HVAC mode, for example `heat` or `cool`. |
| `temp` | Target temperature. |
| `fan` | Fan mode; empty if the AC has none. |

A program that runs past midnight also creates a `00:00` block on the next day. The card does not change blocks without `data.id`.

Versions before 2.0.0 stored the same values under other key names. The card and the blueprint still read them, and the card rewrites a schedule with the new names the next time it saves it.

## Tests

```bash
node test/progs.test.mjs
```

## License

[MIT](LICENSE)
