// Self-check for Care (maintenance) detection and alerts. Run: node test/care.check.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

let Card;
globalThis.HTMLElement = class { attachShadow() { return {}; } };
globalThis.customElements = { define: (_, c) => (Card = c) };
globalThis.window = globalThis;
console.info = () => {};
vm.runInThisContext(readFileSync(new URL("../dist/samsung-laundry-card.js", import.meta.url), "utf8"));

function hassWith(list) {
  const states = {}, entities = {};
  for (const [id, state, tk, attrs = {}] of list) {
    states[id] = { entity_id: id, state, attributes: attrs };
    entities[id] = { entity_id: id, device_id: "d", translation_key: tk };
  }
  return { states, entities, devices: { d: { name: "Washer" } } };
}
function discover(list) {
  const card = new Card();
  card._hass = hassWith(list);
  const app = { device_id: "d", _i: 0, drum_clean_interval: 40 };
  return { card, app, r: card._discover(app) };
}

// LocalThings washer: drum clean due, detergent low, filter wash, error code.
{
  const { card, app, r } = discover([
    ["sensor.washer_machine_state", "idle", "machine_state", { options: ["idle", "active", "pause"] }],
    ["select.washer_cycle", "cotton", "washer_cycle_table_00", { options: ["cotton", "drum_clean"] }],
    ["sensor.washer_drum_clean_due_in", "0", "drum_clean_cycles_remaining", { unit_of_measurement: "cycles" }],
    ["binary_sensor.washer_detergent_low", "on", "detergent_low"],
    ["binary_sensor.washer_softener_low", "off", "softener_low"],
    ["select.washer_detergent_quantity", "02", "detergent_quantity", { options: ["00", "01", "02"] }],
    ["sensor.washer_filter_status", "wash", "filter_status", { options: ["normal", "wash", "replace"] }],
    ["button.washer_reset_water_filter", "unknown", "filter_reset"],
    ["sensor.washer_alarm_code", "4E", "alarm_code"],
  ]);
  assert.equal(r.care.drum_due, "sensor.washer_drum_clean_due_in");
  assert.deepEqual(r.care.drum_cycle, { select: "select.washer_cycle", option: "drum_clean" });
  assert.equal(r.care.det_amt, "select.washer_detergent_quantity");
  assert.equal(r.care.filter_reset, "button.washer_reset_water_filter");
  assert.ok(!r.options.includes("select.washer_detergent_quantity"), "care controls stay out of Cycle options");
  assert.deepEqual(
    card._careAlerts(app, r).map((a) => a.text),
    ["Drum clean due", "Detergent low", "Clean the filter", "Error 4E"]
  );
}

// SmartThings washer: detergent amount select, binary filter status off, no alerts.
{
  const { card, app, r } = discover([
    ["sensor.washer_machine_state", "stop", "washer_machine_state", { options: ["pause", "run", "stop"] }],
    ["select.washer_detergent_dispense_amount", "standard", "detergent_amount", { options: ["none", "standard"] }],
    ["binary_sensor.washer_filter_status", "off", "filter_status"],
    ["button.washer_reset_water_filter", "unknown", "reset_water_filter"],
    ["binary_sensor.washer_child_lock", "off", "child_lock"],
  ]);
  assert.equal(r.care.det_amt, "select.washer_detergent_dispense_amount");
  assert.equal(r.care.filter_status, "binary_sensor.washer_filter_status");
  assert.equal(r.care.filter_reset, "button.washer_reset_water_filter");
  assert.equal(card._hasCare(r), true);
  assert.deepEqual(card._careAlerts(app, r), []);
}

// No maintenance entities at all: no Care screen.
{
  const { card, r } = discover([["sensor.washer_machine_state", "stop", "washer_machine_state", { options: ["pause", "run", "stop"] }]]);
  assert.equal(card._hasCare(r), false);
}

console.log("ok");
