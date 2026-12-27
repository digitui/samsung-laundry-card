# Changelog

## 1.4.0

- Cost of the wash: electricity and water cost on the usage tiles and a total for the current wash so far (or the last wash, today, or lifetime). Energy saved shows what it's worth.
- Prices come from the Energy dashboard (grid price and water price, fixed or from an entity), so most setups need no configuration.
- Card settings to override them: `electricity_price` or `electricity_price_entity` (per kWh, or per MWh if the entity's unit says so), `water_price` or `water_price_entity`, `water_price_unit` (`m3`, `kL`, `L`, `gal`), and `currency`. Turn it off with `show_cost: false`.

## 1.3.0

- Care screen, modelled on the SmartThings app's maintenance pages. Open it with the new Care button, which shows a red count when something needs attention.
  - **Drum clean:** cycles-left ring, last-cleaned date, and a button that sets the Drum Clean cycle when the washer offers one.
  - **Auto dispense:** detergent and softener low warnings, plus auto-dispense on/off, amount and concentration (flexible compartment on SmartThings).
  - **Filter:** status, usage and blockage, plus a reset button that needs a second tap.
  - **Smart Check:** self-check and diagnosis buttons and results, plus the current error code.
  - **Status:** child lock, door, Smart Control and running time.
- Maintenance settings no longer clutter the Cycle options list.
- New options: `show_care` and `drum_clean_interval`, plus entity overrides for every Care item.
- CI now runs the self-checks in `test/`.

## 1.2.1

- Cycle energy and water no longer drop usage when the appliance briefly goes unavailable mid-cycle, for example during a Home Assistant restart or an integration reconnect.

## 1.2.0

- Energy used, water used and energy saved tiles, for both LocalThings and SmartThings.
- Figures are for the current cycle (or the last one, with the time it ended), worked out from the meters' history in Home Assistant, so they survive page reloads. With no recent cycle, the tiles show today's usage. `usage_period` can force `cycle`, `today` or `total`.
- Tap a tile for that meter's history graph.
- New options: `show_usage` and `usage_period`, plus `energy`, `water` and `energy_saved` entity overrides.

## 1.1.0

- LocalThings support: machine state (idle/active/pause), Progress phase, Estimated finish and Completion time, Progress percent, the Start/Pause/Stop buttons, the Power switch, Smart Control, and the Cycle, temperature, spin, rinse, soil and dry-level options.
- The options panel lists Cycle, temperature, spin and rinse first, and hides LED, sound and drum-clean noise.
- A new card picks the most likely washer or dryer automatically.
- With nothing picked, the card lists the washers and dryers it found, with their device IDs.
- Start is disabled while the machine is powered off.

## 1.0.1

- The editor's device picker now lists every device, not only those from the built-in SmartThings integration, so appliances added through other integrations show up.
- New `entity` option: pick any entity of the appliance instead of the device.
- Wider detection of entity names (operating state, cycle phase, remaining time) and state values (running, paused, idle...).
- Supports a remaining-time sensor (minutes, hours, seconds or H:MM:SS) when there's no completion-time sensor.
- A setup message lists the device's entities when no washer/dryer state can be found.

## 1.0.0

- First release.
- Animated washer and dryer graphics with a live display, countdown, finish time, progress bar and cycle stages.
- Power, Start/Resume, Pause and Stop controls through the SmartThings operating-state select, with custom actions as a fallback.
- Cycle options panel (spin, temperature, rinse, bubble soak, wrinkle prevent and any other select, number, switch or button on the device).
- Smart Control (remote control) awareness.
- Visual editor with an appliance picker.
