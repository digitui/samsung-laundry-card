# Samsung Laundry Card

[![HACS](https://img.shields.io/badge/HACS-Default-41BDF5.svg)](https://github.com/hacs/integration)
[![Validate](https://github.com/digitui/samsung-laundry-card/actions/workflows/validate.yml/badge.svg)](https://github.com/digitui/samsung-laundry-card/actions/workflows/validate.yml)
[![Release](https://img.shields.io/github/v/release/digitui/samsung-laundry-card)](https://github.com/digitui/samsung-laundry-card/releases)
[![Buy me a coffee](https://img.shields.io/badge/Buy%20me%20a%20coffee-support-orange)](https://buymeacoffee.com/digitui)

A Home Assistant dashboard card for Samsung front-loading washers and dryers. It works with both [LocalThings](https://github.com/mbillow/localthings) (local, no cloud) and the built-in [SmartThings integration](https://www.home-assistant.io/integrations/smartthings/). It shows live status, and you can control the machines from it.

![Washer running, dryer off](https://raw.githubusercontent.com/digitui/samsung-laundry-card/main/images/preview.png)

## Features

- **Animated machines:** clothes tumble while a cycle runs and speed up during spin. Water moves in the washer, heat rises in the dryer, and a tick shows when a cycle has finished.
- **Live display:** the drawn control panel shows the current phase, time remaining, rinse count and spin speed.
- **Countdown:** time left, the time it will be done, a progress bar and cycle stages (Wash, Rinse, Spin, Done / Dry, Cool, Anti-crease, Done).
- **Controls:** Power, Start/Resume, Pause and Stop. By default Stop needs a second tap.
- **Cycle options:** spin level, water temperature, rinse cycles, bubble soak, wrinkle prevent, and any other select, number, switch or button the device exposes.
- **Energy, water and energy saved:** usage for the current or last cycle, worked out from Home Assistant's history, or today's usage when nothing has run recently. Tap a tile for its history graph.
- **Cost of the wash:** electricity and water cost for the current (or last) wash, plus what Energy saved is worth. Prices come from your Energy dashboard automatically, or you can set them on the card.
- **Care screen:** like the SmartThings app's maintenance pages. It shows the drum clean countdown and last-cleaned date with a one-tap Drum Clean cycle, auto-dispense detergent and softener levels and settings, filter status with reset, Smart Check (self-check, diagnosis and error codes), child lock and door. The Care button shows how many things need attention.
- **Smart Control awareness:** buttons are disabled, with an explanation, until remote control is enabled on the machine.
- **No setup:** pick the appliance in the visual editor and every entity is found for you.
- Works in light and dark themes, and can show one appliance or several side by side.

![Finished washer, running dryer and the options panel](https://raw.githubusercontent.com/digitui/samsung-laundry-card/main/images/options.png)

![Care and maintenance screen](https://raw.githubusercontent.com/digitui/samsung-laundry-card/main/images/care.png)

## Installation

### HACS (recommended)

[![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=digitui&repository=samsung-laundry-card&category=plugin)

1. Open HACS and search for **Samsung Laundry Card**. Until it's listed in the default store, add `https://github.com/digitui/samsung-laundry-card` as a custom repository of type **Dashboard**.
2. Download it, then reload your browser.

### Manual

1. Download `samsung-laundry-card.js` from the [latest release](https://github.com/digitui/samsung-laundry-card/releases/latest) and copy it to `/config/www/`.
2. Go to Settings → Dashboards → ⋮ → Resources, and add `/local/samsung-laundry-card.js` as a **JavaScript module**.
3. Hard-refresh your browser.

## Requirements

- Home Assistant 2024.1 or newer.
- A Samsung washer and/or dryer set up in either **LocalThings** or the built-in **SmartThings** integration.
- To start the machine remotely, turn on **Smart Control** on the appliance after loading it. This is a Samsung safety requirement.

## Usage

Edit a dashboard, add a card and search for **Samsung Laundry Card**. Then pick your appliance in the visual editor.

## YAML

Washer and dryer side by side in one card (as in the preview):

```yaml
type: custom:samsung-laundry-card
title: Laundry
appliances:
  - device_id: <washer device id>
    name: Washer
  - device_id: <dryer device id>
    name: Dryer
```

To find a device ID, go to Settings → Devices, open the washer, and copy the long ID from the end of the URL.

A single appliance:

```yaml
type: custom:samsung-laundry-card
device_id: <device id>
show_options: true      # cycle options panel (default true)
confirm_stop: true      # tap Stop twice (default true)
```

### All options (per appliance)

| Option | Default | Notes |
|---|---|---|
| `device_id` | – | The washer or dryer device |
| `entity` | – | Instead of `device_id`: any one entity of the appliance. Its device is used |
| `entity_prefix` | – | e.g. `washer`. Matches `sensor.washer_*` etc. if you would rather not use device IDs |
| `name` | device name | |
| `panel_label` | – | Short text printed on the drawn control panel, e.g. `WASHER` |
| `type` | auto | `washer` or `dryer`. Set this for a washer-dryer combo |
| `color` | blue / orange | Accent colour |
| `show_options` | `true` | |
| `confirm_stop` | `true` | |
| `ignore_remote_control` | `false` | Keeps the buttons enabled even when the remote-control sensor says off |
| `show_usage` | `true` | Energy / water / saved tiles |
| `usage_period` | `auto` | `auto` (this or last cycle, else today), `cycle`, `today` or `total` (lifetime) |
| `show_care` | `true` | Care (maintenance) button and screen |
| `drum_clean_interval` | `40` | Cycles between drum cleans, used to fill the drum-clean ring |
| `show_cost` | `true` | Cost of the wash under the usage tiles |
| `electricity_price` | Energy dashboard | Price per kWh, e.g. `0.32` |
| `electricity_price_entity` | – | Entity holding the price per kWh (or per MWh) for dynamic tariffs |
| `water_price` | Energy dashboard | Water price, e.g. `2.10` |
| `water_price_entity` | – | Entity holding the water price |
| `water_price_unit` | `m3` | What the water price is per: `m3`, `kL`, `L` or `gal` |
| `currency` | HA's currency | e.g. `NZD`. Normally taken from Settings → General |
| `exclude_entities` | – | Entities to hide from Cycle options |
| `options` | auto | An explicit list of entities for Cycle options |
| `entities` | auto | Override any detected entity: `machine_state`, `job_state`, `completion_time`, `remaining_time`, `progress`, `mode`, `control`, `power`, `remote_control`, `energy`, `water`, `energy_saved`, `drum_clean_due`, `drum_clean_last`, `detergent_low`, `softener_low`, `detergent_amount`, `softener_amount`, `filter_status`, `filter_usage`, `filter_reset`, `selfcheck_button`, `diagnosis_button`, `alarm_code`, `child_lock`, `door`, `spin`, `rinse`, `temperature` |
| `actions` | – | Custom actions for `run`, `pause`, `stop`, `power_on` and `power_off` (see below) |

## Supported integrations

| | LocalThings | SmartThings (built-in) |
|---|---|---|
| State | `Machine state` (idle/active/pause) | `Machine state` (run/pause/stop) |
| Phase | `Progress` | `Job state` |
| Time left | `Estimated finish`, `Completion time` | `Completion time` |
| Progress bar | `Progress percent` | `Progress` (or estimated) |
| Start / Pause / Stop | Start, Pause and Stop buttons | Operating-state select |
| Power | `Power` switch | Power switch, where provided |
| Energy / water / saved | `Energy`, `Water consumption`, `Energy saved` | `Energy`, `Water consumption`, `Energy saved` |
| Care | Drum clean due and last cleaned, detergent/softener low, dispense amount and concentration, filter usage/status/reset, self-check, diagnosis, error code, child lock, running time | Detergent dispense amount (incl. flexible compartment), filter status/reset, filter blockage, child lock, door |
| Options | Cycle, temperature, spin, rinse, soil, dry level, wrinkle prevent... | Spin, temperature, rinse, soil, bubble soak... |

Both are detected automatically from the device. LocalThings' LED, sound and drum-clean entities are left out of the options panel; to show one anyway, list the entities you want under `options:`.

## How control works

With LocalThings, Start, Pause and Stop press the integration's Start, Pause and Stop buttons. With SmartThings, they call `select.select_option` on the operating-state select. The card finds it by looking for the select whose options include `run` and `pause` or `stop`. Power uses the appliance's `switch` entity, if the integration gives you one.

**Smart Control must be on.** Load the machine, choose the cycle, press Smart Control (or hold it on some models), and the card can then start it. This is a Samsung safety rule, not something the card can work around.

### If your setup has no operating-state select

Older integration versions or some models don't expose one. In that case, point the buttons at your own scripts or `rest_command`s that call the SmartThings API (`washerOperatingState` → `setMachineState` with `run`, `pause` or `stop`):

```yaml
appliances:
  - device_id: <washer id>
    actions:
      run:   { action: rest_command.washer_set_state, data: { state: run } }
      pause: { action: rest_command.washer_set_state, data: { state: pause } }
      stop:  { action: rest_command.washer_set_state, data: { state: stop } }
```

```yaml
# configuration.yaml
rest_command:
  washer_set_state:
    url: https://api.smartthings.com/v1/devices/<DEVICE_ID>/commands
    method: post
    headers:
      Authorization: !secret smartthings_bearer   # "Bearer <token>"
      Content-Type: application/json
    payload: >
      {"commands":[{"component":"main","capability":"washerOperatingState","command":"setMachineState","arguments":["{{ state }}"]}]}
```

For a dryer, use `dryerOperatingState` as the capability.

## Troubleshooting

- **Buttons are greyed out.** Smart Control is off, or the machine is powered down. Check the remote-control entity on the device page.
- **No time remaining is shown.** The completion-time sensor may be disabled. Enable it on the device page.
- **Usage tiles show a dash.** The meter has no history for that period yet, or it's excluded from the recorder. Energy totals often update only every few minutes, so a cycle's figure can lag behind.
- **No cost shown.** Add your electricity and water prices to the Energy dashboard (Settings → Dashboards → Energy), or set `electricity_price` and `water_price` on the card. Costs use the current price, so with a time-of-use price entity, a long wash is an estimate.
- **Care screen is missing a section.** Each section appears only when the machine reports it. The official SmartThings integration has no drum-clean counter, for example. LocalThings exposes the most.
- **No Energy saved tile.** Only some models report it, and it needs AI Energy mode.
- **Wrong entity picked.** Override it under `entities:`.
- **Appliance not in the device list, or the card says no state sensor was found.** Pick one of the appliance's entities instead, or map the entities under `entities:`. The card shows which entities it found on the device.

## Contributing

Issues and pull requests are welcome. If your model exposes different entities, open an issue that lists the entity IDs on the device page, so detection can be improved.

## Support

If this card made laundry day a bit smarter, you can [buy me a coffee](https://buymeacoffee.com/digitui). Thank you!

## Disclaimer

This is an independent community project. It is not affiliated with, endorsed by or sponsored by Samsung Electronics. Samsung and SmartThings are trademarks of their respective owners.
