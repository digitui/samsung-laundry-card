// Self-check for cycle detection in _fetchUsage. Run: node test/usage-cycle.check.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

let Card;
globalThis.HTMLElement = class { attachShadow() { return {}; } };
globalThis.customElements = { define: (_, c) => (Card = c) };
globalThis.window = globalThis;
console.info = () => {};
vm.runInThisContext(readFileSync(new URL("../dist/samsung-laundry-card.js", import.meta.url), "utf8"));

const E = "sensor.dryer_energy";
const M = "sensor.dryer_machine_state";
const at = (hhmm, day = 13) => Date.UTC(2026, 11, day, ...hhmm.split(":").map(Number)) / 1000;
const pts = (list) => list.map(([t, s]) => ({ s, lu: t }));

async function usage(history, current) {
  const card = new Card();
  card._hass = {
    states: Object.fromEntries(Object.entries(current).map(([id, state]) => [id, { state, attributes: {} }])),
    callWS: async () => history,
  };
  const u = await card._fetchUsage({}, { energy: E, machine_state: M }, {});
  return { label: u.label, energy: Math.round(u.energy * 10) / 10 };
}

// Finished cycle 22:11-23:17 with two reconnect blips (unavailable for a few seconds) in the middle.
assert.deepEqual(
  await usage(
    {
      [E]: pts([[at("17:09"), "342.2"], [at("22:39"), "unavailable"], [at("22:39") + 5, "342.3"], [at("22:50"), "unavailable"], [at("22:50") + 5, "342.3"], [at("22:53"), "342.4"], [at("23:09"), "342.5"]]),
      [M]: pts([[at("17:00"), "idle"], [at("22:11"), "active"], [at("22:39"), "unavailable"], [at("22:39") + 5, "active"], [at("22:50"), "unavailable"], [at("22:50") + 5, "active"], [at("23:17"), "idle"]]),
    },
    { [E]: "342.5", [M]: "idle" }
  ),
  { label: "Last cycle", energy: 0.3 }
);

// Running cycle since 06:49, energy step at 07:00, blip at 07:19.
assert.deepEqual(
  await usage(
    {
      [E]: pts([[at("23:09"), "342.5"], [at("07:00", 14), "342.6"], [at("07:19", 14), "unavailable"], [at("07:19", 14) + 5, "342.6"]]),
      [M]: pts([[at("23:17"), "idle"], [at("06:49", 14), "active"], [at("07:19", 14), "unavailable"], [at("07:19", 14) + 5, "active"]]),
    },
    { [E]: "342.6", [M]: "active" }
  ),
  { label: "This cycle", energy: 0.1 }
);

console.log("ok");
