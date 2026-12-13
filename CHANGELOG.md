# Changelog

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
