// Self-check for wash cost maths. Run: node test/cost.check.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

let Card;
globalThis.HTMLElement = class { attachShadow() { return {}; } };
globalThis.customElements = { define: (_, c) => (Card = c) };
globalThis.window = globalThis;
console.info = () => {};
vm.runInThisContext(readFileSync(new URL("../dist/samsung-laundry-card.js", import.meta.url), "utf8"));

const round = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === "number" ? Math.round(v * 10000) / 10000 : v]));
function card(config, states = {}, prices = null) {
  const c = new Card();
  c._config = config;
  c._hass = { states, config: { currency: "NZD", unit_system: { volume: "L" } }, locale: { language: "en-NZ" } };
  c._prices = prices;
  return c;
}
const usage = { energy: 0.25, water: 42, saved: 0.05 };

// Prices from the Energy dashboard: $0.32/kWh, $2.10/m3.
assert.deepEqual(
  round(card({}, {}, { elec: { num: 0.32 }, water: { num: 2.1 } })._cost({}, usage)),
  { elec: 0.08, water: 0.0882, saved: 0.016, total: 0.1682, hasE: true, hasW: true }
);

// Card settings win; price entity in $/MWh; water per litre.
assert.deepEqual(
  round(card({ electricity_price_entity: "sensor.price", water_price: 0.003, water_price_unit: "L" }, { "sensor.price": { state: "300", attributes: { unit_of_measurement: "NZD/MWh" } } }, { elec: { num: 9 } })._cost({}, usage)),
  { elec: 0.075, water: 0.126, saved: 0.015, total: 0.201, hasE: true, hasW: true }
);

// No prices anywhere: no cost.
assert.equal(card({}, {}, {})._cost({}, usage).total, null);

// Currency formatting.
const c = card({}, {}, {});
assert.equal(c._money(0.1682), "$0.17");
assert.equal(c._money(0.002), "< $0.01");

console.log("ok");
