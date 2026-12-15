/*
 * Samsung Laundry Card for Home Assistant
 * Status + control for Samsung washers and dryers exposed by the SmartThings integration.
 * https://github.com/digitui/samsung-laundry-card
 * MIT License. Not affiliated with or endorsed by Samsung.
 */
const SLC_VERSION = "1.2.1";

const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const BAD = ["unavailable", "unknown", "", undefined, null];

const JOB_LABELS = {
  none: "Idle", weightsensing: "Sensing load", prewash: "Pre-wash", wash: "Washing", aiwash: "Washing",
  soaking: "Soaking", airwash: "Air wash", rinse: "Rinsing", airinse: "Rinsing", spin: "Spinning",
  aispin: "Spinning", drying: "Drying", aidrying: "Drying", cooling: "Cooling", wrinkleprevent: "Anti-crease",
  finish: "Finished", finished: "Finished", delaywash: "Delayed start", refreshing: "Refreshing",
  dehumidifying: "Dehumidifying", laundrysensing: "Sensing load", steaming: "Steaming", airwashing: "Air wash",
  dryingwithdooropen: "Drying", predrain: "Draining", idle: "Idle", sanitizing: "Sanitising", internalcare: "Drum care", freezeprotection: "Freeze protection",
};

const PHASES = {
  washer: [
    { key: "wash", label: "Wash", match: ["weightsensing", "laundrysensing", "prewash", "predrain", "wash", "aiwash", "soaking", "airwash", "airwashing", "steaming", "delaywash"] },
    { key: "rinse", label: "Rinse", match: ["rinse", "airinse"] },
    { key: "spin", label: "Spin", match: ["spin", "aispin", "drying", "aidrying"] },
    { key: "done", label: "Done", match: ["finish", "finished", "wrinkleprevent"] },
  ],
  dryer: [
    { key: "dry", label: "Dry", match: ["weightsensing", "laundrysensing", "drying", "aidrying", "dryingwithdooropen", "dehumidifying", "refreshing", "sanitizing", "steaming", "delaywash"] },
    { key: "cool", label: "Cool", match: ["cooling"] },
    { key: "crease", label: "Anti-crease", match: ["wrinkleprevent"] },
    { key: "done", label: "Done", match: ["finish", "finished"] },
  ],
};

const ICONS = {
  power: "M16.56,5.44L15.11,6.89C16.84,7.94 18,9.83 18,12A6,6 0 0,1 12,18A6,6 0 0,1 6,12C6,9.83 7.16,7.94 8.88,6.88L7.44,5.44C5.36,6.88 4,9.28 4,12A8,8 0 0,0 12,20A8,8 0 0,0 20,12C20,9.28 18.64,6.88 16.56,5.44M13,3H11V13H13",
  play: "M8,5.14V19.14L19,12.14L8,5.14Z",
  pause: "M14,19H18V5H14M6,19H10V5H6V19Z",
  stop: "M18,18H6V6H18V18Z",
  remote: "M12,21L15.6,16.2C14.6,15.45 13.35,15 12,15C10.65,15 9.4,15.45 8.4,16.2L12,21M12,3C7.95,3 4.21,4.34 1.2,6.6L3,9C5.5,7.12 8.62,6 12,6C15.38,6 18.5,7.12 21,9L22.8,6.6C19.79,4.34 16.05,3 12,3M12,9C9.3,9 6.81,9.89 4.8,11.4L6.6,13.8C8.1,12.67 9.97,12 12,12C14.03,12 15.9,12.67 17.4,13.8L19.2,11.4C17.19,9.89 14.7,9 12,9Z",
  check: "M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z",
  energy: "M7,2V13H10V22L17,10H13L17,2H7Z",
  water: "M12,20A6,6 0 0,1 6,14C6,10 12,3.25 12,3.25C12,3.25 18,10 18,14A6,6 0 0,1 12,20Z",
  leaf: "M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z",
  tune: "M3,17V19H9V17H3M3,5V7H13V5H3M13,21V19H21V17H13V15H11V21H13M7,9V11H3V13H7V15H9V9H7M21,13V11H11V13H21M15,9H17V7H21V5H17V3H15V9Z",
};
const icon = (name, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24"><path d="${ICONS[name]}"/></svg>`;

class SamsungLaundryCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._uid = Math.random().toString(36).slice(2, 8);
    this._sig = "";
    this._confirm = {};
    this._busy = {};
    this._maxRemaining = {};
    this._open = {};
    this._usage = {};
    this._usageKey = {};
    this._usageBusy = {};
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "device_id", selector: { device: {} } },
        { name: "entity", selector: { entity: {} } },
        { name: "name", selector: { text: {} } },
        {
          name: "type",
          selector: {
            select: {
              mode: "dropdown",
              options: [
                { value: "auto", label: "Auto-detect" },
                { value: "washer", label: "Washer" },
                { value: "dryer", label: "Dryer" },
              ],
            },
          },
        },
        { name: "panel_label", selector: { text: {} } },
        { name: "show_options", selector: { boolean: {} } },
        { name: "show_usage", selector: { boolean: {} } },
        {
          name: "usage_period",
          selector: {
            select: {
              mode: "dropdown",
              options: [
                { value: "auto", label: "This / last cycle, else today" },
                { value: "cycle", label: "This / last cycle" },
                { value: "today", label: "Today" },
                { value: "total", label: "Lifetime total" },
              ],
            },
          },
        },
        { name: "confirm_stop", selector: { boolean: {} } },
      ],
      computeLabel: (s) =>
        ({
          device_id: "Appliance (device)",
          entity: "...or pick any entity of the washer/dryer",
          name: "Name (optional)",
          type: "Appliance type",
          panel_label: "Label on the machine's control panel (optional)",
          show_options: "Show cycle options (spin, temperature, rinse\u2026)",
          show_usage: "Show energy, water and energy saved",
          usage_period: "Usage shown for",
          confirm_stop: "Tap twice to stop a cycle",
        })[s.name],
    };
  }

  static getStubConfig(hass) {
    const score = {};
    for (const e of Object.values(hass?.entities || {})) {
      if (!e.device_id) continue;
      const dev = hass.devices?.[e.device_id];
      const t = `${e.translation_key || ""} ${e.entity_id}`.toLowerCase();
      let sc = 0;
      if (/washer_|dryer_|wash_temperature|spin_speed|spin_level|rinse_cycles|dry_level/.test(t)) sc += 3;
      if (/machine_state|job_state/.test(t)) sc += 1;
      if (/wash|dry|laundry/.test(`${dev?.name || ""} ${dev?.name_by_user || ""} ${dev?.model || ""}`.toLowerCase())) sc += 2;
      if (sc) score[e.device_id] = (score[e.device_id] || 0) + sc;
    }
    const ranked = Object.entries(score).sort((a, b) => b[1] - a[1]).map(([d]) => d);
    return { device_id: ranked[0] || "", show_options: true, confirm_stop: true };
  }

  static findLaundryDevices(hass) {
    const out = {};
    for (const e of Object.values(hass?.entities || {})) {
      if (!e.device_id) continue;
      const t = `${e.translation_key || ""} ${e.entity_id}`.toLowerCase();
      if (/washer_|dryer_|wash_temperature|spin_speed|spin_level|rinse_cycles|dry_level|job_state/.test(t)) out[e.device_id] = true;
    }
    return Object.keys(out).map((id) => ({ id, name: hass.devices?.[id]?.name_by_user || hass.devices?.[id]?.name || id, platform: Object.values(hass.entities).find((e) => e.device_id === id)?.platform }));
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    const base = {
      show_options: config.show_options !== false,
      show_usage: config.show_usage !== false,
      usage_period: config.usage_period || "auto",
      confirm_stop: config.confirm_stop !== false,
      ignore_remote_control: !!config.ignore_remote_control,
    };
    let apps = config.appliances;
    if (!apps) apps = [{ ...config }];
    if (!Array.isArray(apps) || !apps.length) throw new Error("Set device_id, entity_prefix or appliances");
    this._apps = apps.map((a, i) => ({ ...base, ...a, _i: i }));
    this._config = config;
    this._sig = "";
    if (this._hass) this._render();
  }

  set hass(hass) {
    this._hass = hass;
    this._render();
  }

  connectedCallback() {
    this._tick = setInterval(() => this._updateTimers(), 1000);
  }
  disconnectedCallback() {
    clearInterval(this._tick);
  }

  getCardSize() {
    return 6;
  }
  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  /* ---------- entity discovery ---------- */
  _isOpSelect(id) {
    const o = (this._hass.states[id]?.attributes?.options || []).map(norm);
    return o.includes("run") && (o.includes("pause") || o.includes("stop"));
  }

  _discover(app) {
    const hass = this._hass;
    const ov = app.entities || {};
    let ents = [];
    let deviceId = app.device_id;
    let prefix = app.entity_prefix;
    if (!deviceId && app.entity) {
      deviceId = hass.entities?.[app.entity]?.device_id;
      if (!deviceId) prefix = prefix || app.entity.split(".")[1].split("_")[0];
    }
    app._device = deviceId;
    if (deviceId && hass.entities) {
      ents = Object.values(hass.entities).filter((e) => e.device_id === deviceId);
    } else if (prefix) {
      ents = Object.keys(hass.states)
        .filter((id) => id.split(".")[1].startsWith(prefix))
        .map((id) => ({ entity_id: id, ...(hass.entities?.[id] || {}) }));
    }
    ents = ents.filter((e) => hass.states[e.entity_id] && !e.hidden);

    const key = (e) => norm(`${e.translation_key || ""} ${e.entity_id} ${hass.states[e.entity_id]?.attributes?.friendly_name || ""}`);
    const dom = (e) => e.entity_id.split(".")[0];
    const typeHint = app.type && app.type !== "auto" ? app.type : null;
    const rank = (e) => (typeHint && key(e).includes(typeHint) ? 0 : 1);
    const sorted = [...ents].sort((a, b) => rank(a) - rank(b));
    const find = (d, ...words) => sorted.find((e) => dom(e) === d && words.some((w) => key(e).includes(w)))?.entity_id;

    const r = {};
    const tk = (e) => e.translation_key || "";
    const stateOf = (e) => norm(hass.states[e.entity_id]?.state);
    const attrs = (e) => hass.states[e.entity_id]?.attributes || {};
    const optsOf = (e) => (attrs(e).options || []).map(norm);
    const byTk = (d, ...keys) => sorted.find((e) => dom(e) === d && keys.includes(tk(e)))?.entity_id;
    const PHASE_WORDS = ["wash", "rinse", "spin", "drying", "cooling", "finish", "weightsensing"];

    // Machine state: official = run/pause/stop, LocalThings = idle/active/pause
    r.machine_state =
      ov.machine_state ||
      byTk("sensor", "machine_state", "washer_machine_state", "dryer_machine_state") ||
      find("sensor", "machinestate", "operatingstate", "operationstate", "runstate", "runningstate") ||
      sorted.find((e) => dom(e) === "sensor" && optsOf(e).includes("pause") && (optsOf(e).includes("run") || optsOf(e).includes("active")))?.entity_id;

    // Job / phase: official = job_state, LocalThings = "progress" enum sensor
    r.job_state =
      ov.job_state ||
      byTk("sensor", "washer_job_state", "dryer_job_state", "job_state", "progress") ||
      find("sensor", "jobstate", "jobphase", "cyclephase", "currentcycle") ||
      sorted.find((e) => dom(e) === "sensor" && e.entity_id !== r.machine_state && optsOf(e).filter((o) => PHASE_WORDS.includes(o)).length >= 2)?.entity_id;

    // Finish timestamp (must be a timestamp sensor)
    const isTs = (e) => dom(e) === "sensor" && attrs(e).device_class === "timestamp";
    r.completion_time =
      ov.completion_time ||
      sorted.find((e) => isTs(e) && ["finish_time", "completion_time"].includes(tk(e)))?.entity_id ||
      sorted.find((e) => isTs(e) && ["completion", "finish", "endtime"].some((w) => key(e).includes(w)) && !key(e).includes("delay"))?.entity_id;

    // Remaining duration (minutes etc.)
    r.remaining =
      ov.remaining_time ||
      byTk("sensor", "completion_minutes", "remaining_time") ||
      sorted.find(
        (e) =>
          dom(e) === "sensor" &&
          !isTs(e) &&
          ["remainingtime", "remaining", "timeleft", "remaintime", "completionminutes"].some((w) => key(e).includes(w)) &&
          !["drumclean", "cyclesremaining", "filter"].some((w) => key(e).includes(w))
      )?.entity_id;

    // Progress percentage
    const pct = (e) => dom(e) === "sensor" && attrs(e).unit_of_measurement === "%" && key(e).includes("progress");
    r.progress =
      ov.progress ||
      byTk("sensor", "progress_percentage") ||
      sorted.find((e) => pct(e) && !/wash|dry/.test(tk(e)))?.entity_id ||
      sorted.find(pct)?.entity_id;

    // Start / pause / stop: official = select with run/pause/stop, LocalThings = buttons
    r.control = ov.control || sorted.find((e) => dom(e) === "select" && this._isOpSelect(e.entity_id))?.entity_id;
    const btn = (k, ...words) =>
      ov[`${k}_button`] ||
      byTk("button", k) ||
      sorted.find((e) => dom(e) === "button" && words.some((w) => norm(e.entity_id).endsWith(w)) && !/diagnos|selfcheck|clean|cook/.test(e.entity_id))?.entity_id;
    r.buttons = { run: btn("start", "start"), pause: btn("pause", "pause"), stop: btn("stop", "stop", "cancel") };
    if (!r.buttons.run && !r.buttons.pause && !r.buttons.stop) r.buttons = null;

    // Power
    r.power =
      ov.power ||
      byTk("switch", "power_switch", "power") ||
      sorted.find((e) => dom(e) === "switch" && !e.translation_key && !e.entity_category)?.entity_id ||
      byTk("binary_sensor", "power_switch", "power_state") ||
      sorted.find((e) => dom(e) === "binary_sensor" && !e.translation_key && !e.entity_category)?.entity_id;
    r.running = byTk("binary_sensor", "cycle_active");

    // Cycle / programme
    const cycleSelect = sorted.find((e) => dom(e) === "select" && (/(^|_)cycle($|_)/.test(tk(e)) || /(washer|dryer)_cycle/.test(tk(e)) || /_cycle$|_course$|_program$/.test(e.entity_id)) && !/rinse|clean/.test(e.entity_id))?.entity_id;
    r.mode =
      ov.mode ||
      sorted.find(
        (e) =>
          dom(e) === "sensor" &&
          ![r.machine_state, r.job_state].includes(e.entity_id) &&
          ["washermode", "dryermode", "course", "program", "cycle"].some((w) => key(e).includes(w)) &&
          !["phase", "remaining", "time", "count", "clean", "flow", "pump", "temperature", "updated"].some((w) => key(e).includes(w))
      )?.entity_id ||
      cycleSelect;

    r.remote_control = ov.remote_control || byTk("binary_sensor", "remote_control") || find("binary_sensor", "remotecontrol", "smartcontrol");
    r.spin = ov.spin || byTk("select", "spin_speed", "spin_level") || find("select", "spin") || find("sensor", "spin");
    r.rinse = ov.rinse || find("number", "rinse") || find("select", "rinse") || find("sensor", "rinse");
    r.temperature = ov.temperature || find("select", "watertemperature", "washtemperature", "temperature");

    // Usage meters
    const dc = (e) => attrs(e).device_class;
    r.energy =
      ov.energy ||
      byTk("sensor", "energy_kwh") ||
      sorted.find((e) => dom(e) === "sensor" && dc(e) === "energy" && !e.translation_key && attrs(e).state_class === "total_increasing")?.entity_id ||
      sorted.find(
        (e) =>
          dom(e) === "sensor" &&
          dc(e) === "energy" &&
          attrs(e).state_class === "total_increasing" &&
          !/saved|saving|month|difference|delta/.test(`${tk(e)} ${e.entity_id}`)
      )?.entity_id;
    r.energy_saved =
      ov.energy_saved ||
      byTk("sensor", "energy_saved_kwh", "energy_saved") ||
      sorted.find((e) => dom(e) === "sensor" && dc(e) === "energy" && /saved/.test(`${tk(e)} ${e.entity_id}`))?.entity_id;
    r.water =
      ov.water ||
      byTk("sensor", "water_liters", "water_consumption") ||
      sorted.find((e) => dom(e) === "sensor" && dc(e) === "water" && !/month|today|day|current/.test(`${tk(e)} ${e.entity_id}`))?.entity_id;

    r.found = ents.map((e) => e.entity_id);
    const used = new Set([
      r.machine_state, r.job_state, r.completion_time, r.remaining, r.progress, r.control, r.power, r.remote_control, r.running,
      ...(r.buttons ? Object.values(r.buttons) : []),
    ]);
    const exclude = new Set(app.exclude_entities || []);
    const NOISE = /led|sound|buzzer|volume|tone|night|light|diagnos|selfcheck|self_check|drum_clean|auto_clean|energy|firmware|update|identify|restart|reboot|refresh|alarm|hardness|concentration|quantity/;
    const preferred = [cycleSelect, r.temperature, r.spin, r.rinse];
    r.options =
      app.options ||
      [
        ...preferred.filter((id) => id && !exclude.has(id) && ["select", "number", "switch"].includes(id.split(".")[0])),
        ...sorted
          .filter(
            (e) =>
              ["select", "number", "switch", "button"].includes(dom(e)) &&
              !used.has(e.entity_id) &&
              !preferred.includes(e.entity_id) &&
              !exclude.has(e.entity_id) &&
              e.entity_category !== "diagnostic" &&
              !NOISE.test(`${tk(e)} ${e.entity_id}`)
          )
          .map((e) => e.entity_id),
      ].filter((v, i, a) => a.indexOf(v) === i);

    let type = typeHint;
    if (!type) {
      const tks = ents.map(tk).join(" ");
      const blob = norm(`${r.machine_state} ${r.job_state} ${this._deviceName(app, r)}`);
      if (/dryer_/.test(tks) && !/washer_|wash_temperature|spin_/.test(tks)) type = "dryer";
      else if (/washer_|wash_temperature|spin_speed|spin_level|rinse/.test(tks)) type = "washer";
      else type = blob.includes("dryer") ? "dryer" : "washer";
    }
    r.type = type;
    return r;
  }

  _deviceName(app, r) {
    if (app.name) return app.name;
    const did = app._device || app.device_id;
    const dev = did && this._hass.devices?.[did];
    if (dev) return dev.name_by_user || dev.name;
    const any = r && (r.machine_state || r.job_state);
    return any ? (this._hass.states[any].attributes.friendly_name || "").split(" ")[0] : "Appliance";
  }

  /* ---------- state helpers ---------- */
  _st(id) {
    return id ? this._hass.states[id] : undefined;
  }
  _val(id) {
    const s = this._st(id);
    return s && !BAD.includes(s.state) ? s.state : null;
  }
  _fmt(id) {
    const s = this._st(id);
    if (!s || BAD.includes(s.state)) return null;
    try {
      if (this._hass.formatEntityState) return this._hass.formatEntityState(s);
    } catch (e) {}
    return s.state;
  }
  _fmtOpt(s, opt) {
    try {
      if (this._hass.formatEntityState) return this._hass.formatEntityState(s, opt);
    } catch (e) {}
    return String(opt).replace(/_/g, " ");
  }
  _short(id, devName) {
    const fn = this._st(id)?.attributes?.friendly_name || id;
    const n = devName && fn.toLowerCase().startsWith(devName.toLowerCase()) ? fn.slice(devName.length).trim() : fn;
    return n ? n.charAt(0).toUpperCase() + n.slice(1) : fn;
  }

  _status(app, r) {
    const MS = { active: "run", running: "run", inprogress: "run", on: "run", started: "run", paused: "pause", stopped: "stop", idle: "stop", ready: "stop", end: "stop", off: "stop" };
    let ms = norm(this._val(r.machine_state) || (r.control ? this._val(r.control) : ""));
    ms = MS[ms] || ms;
    const job = norm(this._val(r.job_state));
    const pwr = this._val(r.power);
    const stEnt = r.machine_state || r.control || r.job_state;
    const unavailable = !this._st(stEnt) || this._st(stEnt).state === "unavailable";
    const on = pwr ? pwr === "on" : ms === "run" || ms === "pause" || this._val(r.running) === "on";
    let state = "off";
    if (unavailable && !pwr) state = "unavailable";
    else if (["finish", "finished"].includes(job) && ms !== "pause") state = "done";
    else if (ms === "run") state = "run";
    else if (ms === "pause") state = "pause";
    else if (!r.machine_state && this._val(r.running) === "on") state = "run";
    else if (job === "wrinkleprevent") state = "done";
    else if (on) state = "ready";
    const remote = r.remote_control ? this._val(r.remote_control) === "on" : null;

    let remainingMs = null;
    let eta = null;
    const ct = this._val(r.completion_time);
    if (ct && (state === "run" || state === "pause")) {
      const t = Date.parse(ct);
      if (!isNaN(t)) {
        eta = new Date(t);
        remainingMs = Math.max(0, t - Date.now());
      }
    }
    if (remainingMs == null && r.remaining && (state === "run" || state === "pause")) {
      remainingMs = this._parseRemaining(r.remaining);
      if (remainingMs != null) eta = new Date(Date.now() + remainingMs);
    }
    let progress = null;
    const p = parseFloat(this._val(r.progress));
    if (!isNaN(p)) progress = Math.max(0, Math.min(100, p));
    const k = app._i;
    if (state === "run" || state === "pause") {
      if (remainingMs != null) {
        this._maxRemaining[k] = Math.max(this._maxRemaining[k] || 0, remainingMs);
        if (progress == null && this._maxRemaining[k] > 0) progress = 100 * (1 - remainingMs / this._maxRemaining[k]);
      }
    } else {
      this._maxRemaining[k] = 0;
      if (state === "done") progress = 100;
    }

    const phases = PHASES[r.type];
    let phaseIdx = phases.findIndex((ph) => ph.match.includes(job));
    if (state === "done") phaseIdx = phases.length - 1;
    const rawJob = this._val(r.job_state);
    const fmtJob = this._fmt(r.job_state);
    const jobLabel = job === "none" || job === "idle" || !rawJob ? null : fmtJob && fmtJob !== rawJob ? fmtJob : JOB_LABELS[job] || rawJob.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
    return { state, job, jobLabel, remote, remainingMs, eta, progress, phaseIdx, phases, on };
  }

  /* ---------- rendering ---------- */
  _render() {
    if (!this._hass || !this._apps) return;
    const apps = this._apps.map((a) => ({ app: a, r: this._discover(a) }));
    const ids = new Set();
    apps.forEach(({ r }) =>
      Object.values(r)
        .flat()
        .forEach((v) => typeof v === "string" && v.includes(".") && ids.add(v))
    );
    const sig =
      JSON.stringify([...ids].map((id) => [id, this._hass.states[id]?.state, this._hass.states[id]?.last_updated])) +
      JSON.stringify(this._confirm) +
      JSON.stringify(this._busy) +
      JSON.stringify(this._open) +
      JSON.stringify(this._usage) +
      (this._hass.themes?.darkMode ? "d" : "l");
    if (sig === this._sig) return;
    this._sig = sig;
    this._view = apps;

    const multi = apps.length > 1;
    this.shadowRoot.innerHTML = `
      <style>${SamsungLaundryCard.styles}</style>
      <ha-card>
        ${this._config.title ? `<div class="title">${esc(this._config.title)}</div>` : ""}
        <div class="grid ${multi ? "multi" : "single"}">
          ${apps.map(({ app, r }) => this._renderApp(app, r)).join("")}
        </div>
      </ha-card>`;
    this._bind();
    apps.forEach(({ app, r }) => app.show_usage && this._maybeFetchUsage(app, r));
  }

  _renderApp(app, r) {
    if (!r.machine_state && !r.job_state && !r.control && !r.completion_time && !r.remaining) {
      const what = app.device_id || app.entity || app.entity_prefix;
      const list = (r.found || []).slice(0, 14).map((id) => `<li><code>${esc(id)}</code> <span>${esc(this._hass.states[id]?.state)}</span></li>`).join("");
      return `<div class="app setup" data-k="${app._i}">
        <div class="name">${esc(this._deviceName(app, r))}</div>
        ${!what
          ? `<p>Pick your washer or dryer in the card editor, either the device or any one of its entities.</p>${(() => {
              const found = SamsungLaundryCard.findLaundryDevices(this._hass);
              return found.length
                ? `<p>Appliances found in Home Assistant:</p><ul>${found.map((d) => `<li>${esc(d.name)} <span>(${esc(d.platform || "")})</span><br><code>device_id: ${esc(d.id)}</code></li>`).join("")}</ul>`
                : "";
            })()}`
          : r.found && r.found.length
          ? `<p>This device has ${r.found.length} entities, but none looks like a washer/dryer state (run/pause/stop) or job sensor. Map them under <code>entities:</code> in YAML, e.g. <code>machine_state</code>, <code>job_state</code>, <code>remaining_time</code>, <code>control</code>.</p><ul>${list}</ul>`
          : `<p>No entities were found for <code>${esc(what)}</code>. Try picking one of the appliance's entities instead of the device.</p>`}
      </div>`;
    }
    const s = this._status(app, r);
    const name = this._deviceName(app, r);
    const k = app._i;
    const color = app.color || (r.type === "dryer" ? "#ef8a2b" : "#2e8cf0");
    const pillText = {
      run: "Running", pause: "Paused", done: "Finished", ready: "Ready", off: "Off", unavailable: "Unavailable",
    }[s.state];
    const remoteBlocked = s.remote === false && !app.ignore_remote_control;
    const busy = this._busy[k];
    const mode = this._fmt(r.mode);

    // headline
    let big = "", unit = "", sub = "";
    if (s.state === "run" || s.state === "pause") {
      const t = this._fmtDuration(s.remainingMs);
      big = t.big; unit = t.unit;
      sub = s.eta ? `Done at ${this._fmtClock(s.eta)}` : "";
    } else if (s.state === "done") {
      big = icon("check", "donecheck"); unit = "Cycle complete"; sub = "Ready to unload";
    } else if (s.state === "ready") {
      big = "Ready"; sub = mode ? `Cycle: ${mode}` : "Waiting to start";
    } else if (s.state === "unavailable") {
      big = "\u2014"; sub = "Not reporting";
    } else {
      big = "Off"; sub = "";
    }

    const controls = this._renderControls(app, r, s, remoteBlocked, busy);
    const options = app.show_options && r.options.length ? this._renderOptions(app, r, name, remoteBlocked) : "";

    return `
      <div class="app st-${s.state} t-${r.type}" style="--accent:${esc(color)}" data-k="${k}">
        <div class="machine-wrap">${this._machineSvg(app, r, s)}</div>
        <div class="head">
          <div class="name">${esc(name)}</div>
          <div class="pill">${s.state === "run" ? '<span class="dot"></span>' : ""}${pillText}</div>
        </div>
        <div class="phase-line">${esc([s.state === "run" || s.state === "pause" ? s.jobLabel : null, mode && s.state !== "ready" ? mode : null].filter(Boolean).join(" \u00b7 "))}</div>
        <div class="time">
          <span class="big" data-big="${k}">${big}</span><span class="unit" data-unit="${k}">${esc(unit)}</span>
        </div>
        <div class="sub" data-sub="${k}">${esc(sub)}</div>
        ${s.state === "run" || s.state === "pause" || s.state === "done" ? `
        <div class="bar"><div class="fill" data-fill="${k}" style="width:${(s.progress ?? 0).toFixed(1)}%"></div></div>
        <div class="steps">
          ${s.phases.map((ph, i) => `<div class="step ${i < s.phaseIdx ? "past" : i === s.phaseIdx ? "now" : ""}"><span></span>${ph.label}</div>`).join("")}
        </div>` : ""}
        ${remoteBlocked && s.state !== "off" && s.state !== "unavailable" ? `
          <div class="warn">${icon("remote")}<span>Remote control is off. Press <b>Smart Control</b> on the ${r.type} to allow Home Assistant to start it.</span></div>` : ""}
        ${controls}
        ${app.show_usage ? this._renderUsage(app, r) : ""}
        ${options}
      </div>`;
  }

  _renderControls(app, r, s, remoteBlocked, busy) {
    const canCtl = !!(r.control || r.buttons || app.actions);
    const powerSwitch = r.power && r.power.startsWith("switch.");
    const dis = remoteBlocked || busy || s.state === "unavailable" ? "disabled" : "";
    const btns = [];
    if (powerSwitch || app.actions?.power_on || app.actions?.power_off) {
      btns.push(`<button class="cbtn round ${s.on ? "on" : ""}" data-act="power" ${busy ? "disabled" : ""} title="Power">${icon("power")}<span>Power</span></button>`);
    }
    if (canCtl) {
      if (s.state === "run") {
        btns.push(`<button class="cbtn round" data-act="pause" ${dis} title="Pause">${icon("pause")}<span>Pause</span></button>`);
      } else {
        const lbl = s.state === "pause" ? "Resume" : "Start";
        btns.push(`<button class="cbtn round primary" data-act="run" ${dis || (s.state === "off" && powerSwitch ? "disabled" : "")} title="${s.state === "off" && powerSwitch ? "Turn the machine on first" : lbl}">${icon("play")}<span>${lbl}</span></button>`);
      }
      if (s.state === "run" || s.state === "pause") {
        const c = this._confirm[app._i];
        btns.push(`<button class="cbtn round ${c ? "danger" : ""}" data-act="stop" ${dis} title="Stop">${icon("stop")}<span>${c ? "Tap again" : "Stop"}</span></button>`);
      }
    }
    if (!btns.length) return "";
    return `<div class="controls">${btns.join("")}</div>`;
  }

  _renderOptions(app, r, devName, remoteBlocked) {
    const k = app._i;
    const open = this._open[k] ?? false;
    const items = r.options
      .map((id) => {
        const s = this._st(id);
        if (!s) return "";
        const d = id.split(".")[0];
        const label = esc(this._short(id, devName));
        const na = BAD.includes(s.state);
        const dis = na ? "disabled" : "";
        if (d === "select") {
          const opts = s.attributes.options || [];
          return `<label class="opt"><span class="ol">${label}</span>
            <select data-sel="${esc(id)}" ${dis}>
              ${na ? `<option selected>\u2014</option>` : ""}
              ${opts.map((o) => `<option value="${esc(o)}" ${o === s.state ? "selected" : ""}>${esc(this._fmtOpt(s, o))}</option>`).join("")}
            </select></label>`;
        }
        if (d === "number") {
          const v = parseFloat(s.state);
          return `<div class="opt"><span class="ol">${label}</span>
            <div class="stepper">
              <button data-num="${esc(id)}" data-dir="-1" ${dis}>\u2212</button>
              <b>${na ? "\u2014" : v}${s.attributes.unit_of_measurement ? " " + esc(s.attributes.unit_of_measurement) : ""}</b>
              <button data-num="${esc(id)}" data-dir="1" ${dis}>+</button>
            </div></div>`;
        }
        if (d === "switch") {
          return `<button class="opt tog ${s.state === "on" ? "on" : ""}" data-tog="${esc(id)}" ${dis}>
            <span class="ol">${label}</span><span class="sw"><i></i></span></button>`;
        }
        if (d === "button") {
          return `<button class="opt press" data-press="${esc(id)}" ${dis}><span class="ol">${label}</span><span class="go">Run</span></button>`;
        }
        return "";
      })
      .join("");
    return `
      <div class="opts ${open ? "open" : ""}">
        <button class="opts-h" data-toggle-opts="${k}">${icon("tune")}<span>Cycle options</span><span class="chev">${open ? "\u25b4" : "\u25be"}</span></button>
        ${open ? `<div class="opts-b">${items}</div>${remoteBlocked ? `<div class="hint">Most options can only change while Smart Control is on and the cycle hasn't started.</div>` : ""}` : ""}
      </div>`;
  }

  /* Machine illustration modelled on Samsung Bespoke AI front-loaders (white body, grey panel, chrome dial, smoked glass) */
  _machineSvg(app, r, s) {
    const id = `${this._uid}${app._i}`;
    const dryer = r.type === "dryer";
    const lit = s.state !== "off" && s.state !== "unavailable";
    const running = s.state === "run";
    const job = s.job;
    const phaseCls = ["spin", "aispin"].includes(job) ? "fast" : ["rinse", "airinse"].includes(job) ? "med" : "";

    // display text
    let l1 = "", l2 = "", l3 = "", l4 = "";
    if (lit) {
      if (s.state === "run" || s.state === "pause") {
        const m = s.remainingMs != null ? Math.ceil(s.remainingMs / 60000) : null;
        l2 = m == null ? "--" : m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}` : `${m}min`;
        l1 = (s.jobLabel || "").slice(0, 12);
        if (s.state === "pause") l1 = "Paused";
      } else if (s.state === "done") {
        l2 = "End";
      } else {
        l2 = "--";
        l1 = (this._fmt(r.mode) || "").slice(0, 12);
      }
      if (!dryer) {
        const rin = this._val(r.rinse);
        const spn = this._val(r.spin);
        l3 = rin != null && !isNaN(parseInt(rin)) ? String(parseInt(rin)) : "";
        l4 = spn != null ? (String(spn).match(/\d{3,4}/)?.[0] || "") : "";
      }
    }

    const clothes = dryer
      ? ["#e9e4d8", "#7d8fa8", "#c96a5a", "#9aa77c"]
      : ["#6f8fc0", "#d9d3c4", "#b9575a", "#8a9a6a"];

    return `
<svg class="machine ${running ? "running" : ""} ${s.state === "pause" ? "paused" : ""} ${phaseCls} ${lit ? "lit" : ""}" viewBox="0 0 200 232" role="img" aria-label="${dryer ? "Dryer" : "Washer"}">
  <defs>
    <linearGradient id="body${id}" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#e9ebec"/><stop offset=".08" stop-color="#fbfcfc"/><stop offset=".9" stop-color="#f6f7f7"/><stop offset="1" stop-color="#dfe2e3"/>
    </linearGradient>
    <linearGradient id="panel${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d7d4cf"/><stop offset=".55" stop-color="#bdb9b2"/><stop offset="1" stop-color="#a9a59e"/>
    </linearGradient>
    <radialGradient id="knob${id}" cx=".35" cy=".3" r=".8">
      <stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#c9c7c3"/><stop offset=".8" stop-color="#8f8c87"/><stop offset="1" stop-color="#6d6a66"/>
    </radialGradient>
    <linearGradient id="ring${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f4f4f4"/><stop offset=".35" stop-color="#a8abae"/><stop offset=".6" stop-color="#e6e7e8"/><stop offset="1" stop-color="#8c9094"/>
    </linearGradient>
    <radialGradient id="glass${id}" cx=".45" cy=".4" r=".7">
      <stop offset="0" stop-color="#1e2a44"/><stop offset=".7" stop-color="#111a2d"/><stop offset="1" stop-color="#070b14"/>
    </radialGradient>
    <clipPath id="clip${id}"><circle cx="101" cy="140" r="53"/></clipPath>
  </defs>

  <!-- body -->
  <rect x="5" y="5" width="190" height="222" rx="7" fill="url(#body${id})" stroke="#cfd3d5" stroke-width="1"/>
  <!-- control strip -->
  <path d="M5 12a7 7 0 0 1 7-7h176a7 7 0 0 1 7 7v24H5z" fill="url(#panel${id})"/>
  <line x1="66" y1="5" x2="66" y2="36" stroke="#9e9a93" stroke-width=".8"/>
  ${app.panel_label ? `<text x="35.5" y="23.5" text-anchor="middle" class="brand">${esc(String(app.panel_label).slice(0, 12))}</text>` : ""}
  <!-- drawer handle -->
  <path d="M5 36h61v4l-8 11H5z" fill="#f3f4f4" stroke="#d3d6d8" stroke-width=".8"/>
  <path d="M66 40l-8 11" stroke="#c4c8ca" stroke-width="1.2" fill="none"/>
  <line x1="5" y1="56" x2="195" y2="56" stroke="#e2e5e6" stroke-width=".8"/>
  <!-- buttons -->
  <g class="pbtn ${lit ? "on" : ""}" transform="translate(77 20) scale(.36)"><path d="${ICONS.power}" transform="translate(-12 -12)"/></g>
  <g class="knob${lit && running ? " spin" : ""}">
    <circle cx="98" cy="20" r="10.5" fill="url(#knob${id})" stroke="#7d7a75" stroke-width=".6"/>
    <circle cx="98" cy="20" r="7.2" fill="none" stroke="#ffffff" stroke-opacity=".35" stroke-width=".6"/>
    <line x1="98" y1="11.5" x2="98" y2="14" stroke="#5e5b57" stroke-width="1"/>
  </g>
  <g class="pbtn" transform="translate(119 20) scale(.34)"><path d="M3 5v14l9-7zM14 5h3v14h-3zM19 5h3v14h-3z" transform="translate(-12 -12)"/></g>
  <!-- display -->
  <rect x="129" y="11" width="60" height="18" rx="1.5" class="lcd ${lit ? "on" : ""}"/>
  ${lit ? `
  <text x="132" y="17.5" class="lcd-s">${esc(l1)}</text>
  <text x="${dryer ? 159 : 147}" y="26.5" text-anchor="middle" class="lcd-b">${esc(l2)}</text>
  ${!dryer ? `<text x="165" y="26.5" text-anchor="middle" class="lcd-m">${esc(l3)}</text><text x="179" y="26.5" text-anchor="middle" class="lcd-m">${esc(l4)}</text>` : ""}
  ${s.remote ? `<g transform="translate(184 15.5) scale(.22)" class="lcd-wifi"><path d="${ICONS.remote}" transform="translate(-12 -12)"/></g>` : ""}` : ""}

  <!-- door -->
  <circle cx="100" cy="140" r="66" fill="#e7e9ea"/>
  <circle cx="100" cy="140" r="62" fill="url(#ring${id})"/>
  <circle cx="101" cy="140" r="56" fill="#0a0f19"/>
  <circle cx="101" cy="140" r="53" fill="url(#glass${id})"/>
  <g clip-path="url(#clip${id})">
    <circle cx="101" cy="140" r="40" fill="none" stroke="#2a3650" stroke-width="1.2" stroke-dasharray="2 4" class="drum"/>
    ${!dryer ? `
    <g class="water"><path d="M30 156 q12.5 -6 25 0 t25 0 t25 0 t25 0 t25 0 t25 0 t25 0 V200 H30z" fill="#3f78c2" fill-opacity=".42"/></g>` : `
    <g class="heat"><path d="M86 112 q4 -5 0 -10 t0 -10" /><path d="M101 112 q4 -5 0 -10 t0 -10"/><path d="M116 112 q4 -5 0 -10 t0 -10"/></g>`}
    <g class="tumble">
      <path d="M78 160 q8 -10 18 -4 q6 6 -2 12 q-10 6 -16 -8z" fill="${clothes[0]}"/>
      <path d="M104 164 q10 -8 20 0 q2 8 -8 10 q-12 0 -12 -10z" fill="${clothes[1]}"/>
      <path d="M92 150 q6 -6 14 -2 q4 6 -4 9 q-8 1 -10 -7z" fill="${clothes[2]}"/>
      <path d="M116 150 q6 -2 9 3 q-1 6 -7 5 q-4 -3 -2 -8z" fill="${clothes[3]}"/>
    </g>
  </g>
  <path d="M60 118 a46 46 0 0 1 36 -27" stroke="#ffffff" stroke-opacity=".14" stroke-width="5" fill="none" stroke-linecap="round"/>
  ${s.state === "done" ? `<g class="done-badge"><circle cx="101" cy="140" r="17" /><path d="${ICONS.check}" transform="translate(89 128)" fill="#fff"/></g>` : ""}

  <!-- base -->
  ${dryer ? `
  <rect x="14" y="208" width="70" height="15" rx="2" fill="none" stroke="#dde0e2"/>
  <g stroke="#cfd3d5" stroke-width="1.1">${Array.from({ length: 5 }, (_, i) => `<line x1="112" y1="${210 + i * 2.6}" x2="184" y2="${210 + i * 2.6}"/>`).join("")}</g>
  <rect x="108" y="207" width="80" height="17" rx="2" fill="none" stroke="#dde0e2"/>` : `
  <rect x="150" y="207" width="34" height="15" rx="2.5" fill="none" stroke="#d6d9db"/>
  <line x1="162" y1="207.5" x2="172" y2="207.5" stroke="#c3c7ca" stroke-width="1.2"/>`}
</svg>`;
  }

  /* ---------- energy / water usage ---------- */
  _usageIds(r) {
    return [r.energy, r.water, r.energy_saved].filter(Boolean);
  }

  _maybeFetchUsage(app, r) {
    const ids = this._usageIds(r);
    if (!ids.length) return;
    const k = app._i;
    const s = this._status(app, r);
    const key = [s.state, ...ids.map((id) => this._val(id))].join("|");
    const prev = this._usageKey[k];
    const stale = !prev || prev.key !== key || Date.now() - prev.t > 300000;
    if (!stale || this._usageBusy[k]) return;
    this._usageKey[k] = { key, t: Date.now() };
    this._usageBusy[k] = true;
    this._fetchUsage(app, r, s)
      .then((u) => {
        this._usage[k] = u;
      })
      .catch(() => {
        this._usage[k] = this._totalsOnly(r);
      })
      .finally(() => {
        this._usageBusy[k] = false;
        this._sig = "";
        this._render();
      });
  }

  _totalsOnly(r) {
    const v = (id) => (id ? parseFloat(this._val(id)) : NaN);
    return { label: "Lifetime", energy: v(r.energy), water: v(r.water), saved: v(r.energy_saved) };
  }

  async _fetchUsage(app, r, s) {
    const period = app.usage_period || "auto";
    if (period === "total" || !this._hass.callWS) return this._totalsOnly(r);
    const ids = this._usageIds(r);
    const now = Date.now();
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    const stateId = r.machine_state || r.running || r.job_state;
    const res = await this._hass.callWS({
      type: "history/history_during_period",
      start_time: new Date(now - 36 * 3600000).toISOString(),
      end_time: new Date(now).toISOString(),
      entity_ids: [...ids, ...(stateId ? [stateId] : [])],
      minimal_response: true,
      no_attributes: true,
      significant_changes_only: false,
    });
    const series = (id) =>
      (res?.[id] || [])
        .map((p) => ({
          t: p.lu != null ? p.lu * 1000 : p.lc != null ? p.lc * 1000 : Date.parse(p.last_updated || p.last_changed),
          s: p.s ?? p.state,
        }))
        .filter((p) => !isNaN(p.t))
        .sort((a, b) => a.t - b.t);
    const num = (v) => {
      const n = parseFloat(v);
      return isNaN(n) ? null : n;
    };
    const valueAt = (id, t) => {
      const ser = series(id).filter((p) => num(p.s) != null);
      let best = null;
      for (const p of ser) {
        if (p.t <= t) best = p;
        else break;
      }
      if (!best) best = ser[0];
      return best ? num(best.s) : null;
    };

    let start = null;
    let end = null;
    let label = "Today";
    if (period !== "today" && stateId) {
      // Skip restart/reconnect blips so they neither start nor end a run.
      const ser = series(stateId).filter((p) => !BAD.includes(p.s));
      const RUN = ["run", "active", "running", "pause", "paused", "on"];
      const IDLE_JOB = ["none", "idle", "finish", "finished", "unavailable", "unknown"];
      const isRun = (v) => (stateId === r.job_state && stateId !== r.machine_state ? !IDLE_JOB.includes(norm(v)) : RUN.includes(norm(v)));
      for (let i = ser.length - 1; i >= 0; i--) {
        if (isRun(ser[i].s) && (i === 0 || !isRun(ser[i - 1].s))) {
          start = ser[i].t;
          const after = ser.slice(i + 1).find((p) => !isRun(p.s));
          end = after ? after.t : null;
          break;
        }
      }
      if (start != null) label = end == null ? "This cycle" : "Last cycle";
    }
    if (start == null) {
      if (period === "cycle") return { label: "Last cycle", energy: null, water: null, saved: null, none: true };
      start = midnight.getTime();
      end = null;
      label = "Today";
    }
    const delta = (id) => {
      if (!id) return NaN;
      const a = valueAt(id, start);
      const b = end == null ? num(this._val(id)) : valueAt(id, end);
      if (a == null || b == null) return NaN;
      return Math.max(0, b - a);
    };
    return { label, energy: delta(r.energy), water: delta(r.water), saved: delta(r.energy_saved), start, end };
  }

  _renderUsage(app, r) {
    const ids = this._usageIds(r);
    if (!ids.length) return "";
    const u = this._usage[app._i];
    const fmtE = (v) => {
      if (v == null || isNaN(v)) return { v: "\u2014", u: "" };
      if (u?.label !== "Lifetime" && v < 1) return { v: String(Math.round(v * 1000)), u: "Wh" };
      return { v: v >= 100 ? v.toFixed(0) : v.toFixed(2), u: "kWh" };
    };
    const fmtW = (v) => {
      if (v == null || isNaN(v)) return { v: "\u2014", u: "" };
      if (v >= 1000) return { v: (v / 1000).toFixed(v >= 10000 ? 0 : 1), u: "m\u00b3" };
      return { v: v.toFixed(v < 10 ? 1 : 0), u: "L" };
    };
    const tiles = [];
    if (r.energy) tiles.push({ id: r.energy, icon: "energy", cls: "en", label: "Energy", ...fmtE(u?.energy) });
    if (r.water) tiles.push({ id: r.water, icon: "water", cls: "wa", label: "Water", ...fmtW(u?.water) });
    if (r.energy_saved) tiles.push({ id: r.energy_saved, icon: "leaf", cls: "sv", label: "Saved", ...fmtE(u?.saved) });
    const when = u?.label === "Last cycle" && u.end ? ` \u00b7 ended ${this._fmtClock(new Date(u.end))}` : "";
    return `
      <div class="usage">
        <div class="usage-h">${esc(u ? u.label : "Usage")}${esc(when)}</div>
        <div class="tiles">
          ${tiles
            .map(
              (t) => `<button class="tile ${t.cls}" data-info="${esc(t.id)}" title="${esc(t.label)}">
                ${icon(t.icon)}
                <span class="tv"><b>${esc(t.v)}</b><i>${esc(t.u)}</i></span>
                <small>${esc(t.label)}</small>
              </button>`
            )
            .join("")}
        </div>
      </div>`;
  }

  _parseRemaining(id) {
    const s = this._st(id);
    const v = this._val(id);
    if (v == null) return null;
    if (/^\d+:\d{2}(:\d{2})?$/.test(v)) {
      const p = v.split(":").map(Number);
      return (p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 3600 + p[1] * 60) * 1000;
    }
    const t = Date.parse(v);
    if (isNaN(Number(v)) && !isNaN(t)) return Math.max(0, t - Date.now());
    const n = parseFloat(v);
    if (isNaN(n)) return null;
    const u = String(s.attributes.unit_of_measurement || "min").toLowerCase();
    const mult = u.startsWith("h") ? 3600000 : u === "s" || u.startsWith("sec") ? 1000 : 60000;
    return n * mult;
  }

  _fmtDuration(ms) {
    if (ms == null) return { big: "--", unit: "" };
    const m = Math.ceil(ms / 60000);
    if (m >= 60) return { big: `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`, unit: "h left" };
    return { big: String(m), unit: m === 1 ? "min left" : "min left" };
  }
  _fmtClock(d) {
    const lang = this._hass?.locale?.language || this._hass?.language || undefined;
    const tf = this._hass?.locale?.time_format;
    const opts = { hour: "numeric", minute: "2-digit" };
    if (tf === "12") opts.hour12 = true;
    if (tf === "24") opts.hour12 = false;
    try {
      return d.toLocaleTimeString(lang, opts);
    } catch (e) {
      return d.toLocaleTimeString();
    }
  }

  _updateTimers() {
    if (!this._view || !this._hass) return;
    for (const { app, r } of this._view) {
      const s = this._status(app, r);
      if (s.state !== "run" && s.state !== "pause") continue;
      const k = app._i;
      const t = this._fmtDuration(s.remainingMs);
      const big = this.shadowRoot.querySelector(`[data-big="${k}"]`);
      const unit = this.shadowRoot.querySelector(`[data-unit="${k}"]`);
      const fill = this.shadowRoot.querySelector(`[data-fill="${k}"]`);
      if (big && big.textContent !== t.big) big.textContent = t.big;
      if (unit && unit.textContent !== t.unit) unit.textContent = t.unit;
      if (fill && s.progress != null) fill.style.width = `${s.progress.toFixed(1)}%`;
    }
  }

  /* ---------- actions ---------- */
  _bind() {
    const root = this.shadowRoot;
    root.querySelectorAll("[data-act]").forEach((b) =>
      b.addEventListener("click", (ev) => {
        ev.stopPropagation();
        const k = +b.closest(".app").dataset.k;
        this._action(k, b.dataset.act);
      })
    );
    root.querySelectorAll("[data-sel]").forEach((el) =>
      el.addEventListener("change", () =>
        this._call("select", "select_option", { entity_id: el.dataset.sel, option: el.value })
      )
    );
    root.querySelectorAll("[data-num]").forEach((el) =>
      el.addEventListener("click", () => {
        const id = el.dataset.num;
        const s = this._st(id);
        const step = parseFloat(s.attributes.step) || 1;
        let v = parseFloat(s.state) + step * +el.dataset.dir;
        if (s.attributes.min != null) v = Math.max(s.attributes.min, v);
        if (s.attributes.max != null) v = Math.min(s.attributes.max, v);
        this._call("number", "set_value", { entity_id: id, value: v });
      })
    );
    root.querySelectorAll("[data-tog]").forEach((el) =>
      el.addEventListener("click", () => this._call("switch", "toggle", { entity_id: el.dataset.tog }))
    );
    root.querySelectorAll("[data-press]").forEach((el) =>
      el.addEventListener("click", () => this._call("button", "press", { entity_id: el.dataset.press }))
    );
    root.querySelectorAll("[data-info]").forEach((el) =>
      el.addEventListener("click", () =>
        this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: el.dataset.info }, bubbles: true, composed: true }))
      )
    );
    root.querySelectorAll("[data-toggle-opts]").forEach((el) =>
      el.addEventListener("click", () => {
        const k = +el.dataset.toggleOpts;
        this._open[k] = !this._open[k];
        this._sig = "";
        this._render();
      })
    );
  }

  async _action(k, act) {
    const { app, r } = this._view.find((v) => v.app._i === k);
    const s = this._status(app, r);
    if (act === "stop" && app.confirm_stop && !this._confirm[k]) {
      this._confirm[k] = true;
      this._sig = "";
      this._render();
      clearTimeout(this._confirmT);
      this._confirmT = setTimeout(() => {
        this._confirm[k] = false;
        this._sig = "";
        this._render();
      }, 3500);
      return;
    }
    this._confirm[k] = false;

    const custom = app.actions || {};
    let target = act;
    if (act === "power") target = s.on ? "power_off" : "power_on";

    this._busy[k] = true;
    this._sig = "";
    this._render();
    try {
      if (custom[target]) {
        await this._runCustom(custom[target]);
      } else if (act !== "power" && r.buttons?.[act]) {
        await this._hass.callService("button", "press", { entity_id: r.buttons[act] });
      } else if (act === "run" && s.state === "pause" && r.buttons?.run == null && r.buttons?.pause) {
        throw new Error("No start/resume button found on this appliance");
      } else if (act === "power") {
        await this._hass.callService("switch", s.on ? "turn_off" : "turn_on", { entity_id: r.power });
      } else {
        const opts = this._st(r.control)?.attributes?.options || [];
        const option = opts.find((o) => norm(o) === act);
        if (!option) throw new Error(`${r.control} has no "${act}" option`);
        await this._hass.callService("select", "select_option", { entity_id: r.control, option });
      }
    } catch (e) {
      this._toast(`${this._deviceName(app, r)}: ${e.message || e}`);
    } finally {
      setTimeout(() => {
        this._busy[k] = false;
        this._sig = "";
        this._render();
      }, 1200);
    }
  }

  _runCustom(a) {
    const svc = a.action || a.service;
    if (!svc) throw new Error("Custom action needs 'action: domain.service'");
    const [domain, service] = svc.split(".");
    return this._hass.callService(domain, service, a.data || {}, a.target);
  }

  async _call(domain, service, data) {
    try {
      await this._hass.callService(domain, service, data);
    } catch (e) {
      this._toast(e.message || String(e));
      this._sig = "";
      this._render();
    }
  }

  _toast(message) {
    this.dispatchEvent(new CustomEvent("hass-notification", { detail: { message }, bubbles: true, composed: true }));
  }
}

SamsungLaundryCard.styles = `
  :host { --slc-radius: 14px; }
  ha-card { padding: 14px; overflow: hidden; }
  .title { font-size: 1.15rem; font-weight: 600; margin: 2px 4px 10px; color: var(--primary-text-color); }
  .grid { display: grid; gap: 14px; }
  .grid.multi { grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr)); }
  .app { display: flex; flex-direction: column; align-items: stretch; min-width: 0;
         background: var(--secondary-background-color, rgba(127,127,127,.06)); border-radius: var(--slc-radius); padding: 14px 14px 12px; }
  .machine-wrap { display: flex; justify-content: center; margin-bottom: 8px; }
  .machine { width: 100%; max-width: 210px; height: auto; filter: drop-shadow(0 6px 10px rgba(0,0,0,.18)); }
  .grid.single .machine { max-width: 230px; }

  .brand { font: 700 6.4px/1 Arial, Helvetica, sans-serif; letter-spacing: 1.3px; fill: #55524d; }
  .st-logo { font: italic 4px/1 Arial, sans-serif; fill: #77736c; }
  .pbtn path { fill: #6b6863; }
  .pbtn.on path { fill: #2a2825; }
  .lcd { fill: #bdbab4; stroke: #a7a39c; stroke-width: .5; transition: fill .3s; }
  .lcd.on { fill: #15181c; }
  .lcd-s { font: 600 4.2px/1 Arial, sans-serif; fill: #e9eef2; }
  .lcd-b { font: 700 8.5px/1 "Courier New", monospace; fill: #ffffff; letter-spacing: -.3px; }
  .lcd-m { font: 700 7px/1 "Courier New", monospace; fill: #ffffff; }
  .lcd-wifi path { fill: #e9eef2; }
  .knob { transform-box: view-box; transform-origin: 98px 20px; }
  .knob.spin { animation: knob 6s ease-in-out infinite; }
  @keyframes knob { 0%,100% { transform: rotate(0) } 50% { transform: rotate(25deg) } }

  .tumble, .drum { transform-box: view-box; transform-origin: 101px 140px; }
  .tumble { opacity: .55; transform: translateY(14px); }
  .water path { opacity: 0; transition: opacity .4s; }
  .heat path { fill: none; stroke: #ff9b4a; stroke-width: 1.6; stroke-linecap: round; opacity: 0; }
  .machine.running .tumble { opacity: .95; animation: tumble 3.2s linear infinite; }
  .machine.running .drum { animation: tumble 3.2s linear infinite; }
  .machine.running.med .tumble, .machine.running.med .drum { animation-duration: 2s; }
  .machine.running.fast .tumble, .machine.running.fast .drum { animation-duration: .45s; }
  .machine.running .water path { opacity: 1; animation: wave 2.2s linear infinite; }
  .machine.running.fast .water path { opacity: .25; }
  .machine.running .heat path { animation: heat 2.4s ease-in-out infinite; }
  .machine.running .heat path:nth-child(2) { animation-delay: .8s; }
  .machine.running .heat path:nth-child(3) { animation-delay: 1.6s; }
  .machine.paused .tumble { opacity: .9; }
  .machine.paused .water path { opacity: .8; }
  @keyframes tumble { to { transform: rotate(360deg); } }
  @keyframes wave { to { transform: translateX(-50px); } }
  @keyframes heat { 0% { opacity: 0; transform: translateY(8px) } 40% { opacity: .7 } 100% { opacity: 0; transform: translateY(-6px) } }
  .done-badge circle { fill: #2bb673; opacity: .92; }
  .done-badge { animation: pop .5s ease-out; transform-box: view-box; transform-origin: 101px 140px; }
  @keyframes pop { from { transform: scale(.4); opacity: 0 } }

  .head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .name { font-size: 1.05rem; font-weight: 600; color: var(--primary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pill { display: inline-flex; align-items: center; gap: 6px; font-size: .74rem; font-weight: 600; padding: 3px 10px; border-radius: 999px;
          background: rgba(127,127,127,.15); color: var(--secondary-text-color); flex-shrink: 0; }
  .st-run .pill { background: color-mix(in srgb, var(--accent) 18%, transparent); color: var(--accent); }
  .st-pause .pill { background: rgba(240,180,40,.18); color: #c98f00; }
  .st-done .pill { background: rgba(43,182,115,.18); color: #20a565; }
  .dot { width: 7px; height: 7px; border-radius: 50%; background: currentColor; animation: blink 1.4s infinite; }
  @keyframes blink { 50% { opacity: .3 } }
  .phase-line { min-height: 1.1em; font-size: .82rem; color: var(--secondary-text-color); margin-top: 2px; }
  .time { display: flex; align-items: baseline; gap: 6px; margin-top: 6px; color: var(--primary-text-color); }
  .big { font-size: 2.3rem; font-weight: 300; line-height: 1; font-variant-numeric: tabular-nums; }
  .st-off .big, .st-unavailable .big { color: var(--disabled-text-color, #999); font-size: 1.8rem; }
  .st-ready .big { font-size: 1.8rem; }
  .unit { font-size: .85rem; color: var(--secondary-text-color); }
  .donecheck { width: 34px; height: 34px; fill: #20a565; vertical-align: -6px; }
  .sub { font-size: .82rem; color: var(--secondary-text-color); min-height: 1.1em; margin-top: 3px; }

  .bar { height: 6px; border-radius: 6px; background: rgba(127,127,127,.18); overflow: hidden; margin-top: 12px; }
  .fill { height: 100%; border-radius: 6px; background: var(--accent); transition: width 1s linear; }
  .st-done .fill { background: #2bb673; }
  .st-pause .fill { background: #e3a81c; }
  .steps { display: flex; justify-content: space-between; margin-top: 8px; gap: 4px; }
  .step { display: flex; align-items: center; gap: 5px; font-size: .72rem; color: var(--disabled-text-color, #9a9a9a); }
  .step span { width: 7px; height: 7px; border-radius: 50%; border: 1.5px solid currentColor; box-sizing: border-box; }
  .step.past { color: var(--secondary-text-color); }
  .step.past span { background: currentColor; }
  .step.now { color: var(--accent); font-weight: 600; }
  .step.now span { background: var(--accent); border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 25%, transparent); }
  .st-done .step.now { color: #20a565; }

  .warn { display: flex; gap: 8px; align-items: flex-start; margin-top: 12px; padding: 8px 10px; border-radius: 10px;
          background: rgba(240,180,40,.13); color: var(--primary-text-color); font-size: .78rem; line-height: 1.35; }
  .warn .ic { width: 18px; height: 18px; flex-shrink: 0; fill: #c98f00; }

  .controls { display: flex; gap: 10px; justify-content: center; margin-top: 14px; }
  .cbtn { flex: 1; max-width: 110px; display: flex; flex-direction: column; align-items: center; gap: 4px; border: 0; cursor: pointer;
          background: var(--card-background-color, #fff); color: var(--primary-text-color); padding: 10px 6px 8px; border-radius: 12px;
          font: 500 .74rem/1 var(--paper-font-body1_-_font-family, inherit); box-shadow: 0 1px 2px rgba(0,0,0,.12); transition: transform .1s, background .2s; }
  .cbtn .ic { width: 22px; height: 22px; fill: currentColor; }
  .cbtn:active:not([disabled]) { transform: scale(.95); }
  .cbtn.primary { background: var(--accent); color: #fff; }
  .cbtn.on .ic { fill: var(--accent); }
  .cbtn.danger { background: #e0453a; color: #fff; }
  .cbtn[disabled] { opacity: .4; cursor: not-allowed; }

  .usage { margin-top: 14px; }
  .usage-h { font-size: .74rem; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--secondary-text-color); margin: 0 2px 6px; }
  .tiles { display: grid; grid-template-columns: repeat(auto-fit, minmax(80px, 1fr)); gap: 8px; }
  .tile { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; border: 0; cursor: pointer; text-align: left;
          background: var(--card-background-color, #fff); color: var(--primary-text-color); border-radius: 12px; padding: 9px 10px 8px;
          box-shadow: 0 1px 2px rgba(0,0,0,.08); font: inherit; min-width: 0; }
  .tile .ic { width: 18px; height: 18px; }
  .tile.en .ic { fill: #f2a500; }
  .tile.wa .ic { fill: #2e8cf0; }
  .tile.sv .ic { fill: #2bb673; }
  .tv { display: flex; align-items: baseline; gap: 3px; }
  .tv b { font-size: 1.15rem; font-weight: 500; font-variant-numeric: tabular-nums; }
  .tv i { font-style: normal; font-size: .72rem; color: var(--secondary-text-color); }
  .tile small { font-size: .7rem; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
  .opts { margin-top: 12px; border-top: 1px solid var(--divider-color, rgba(127,127,127,.2)); }
  .opts-h { width: 100%; display: flex; align-items: center; gap: 8px; background: none; border: 0; cursor: pointer; padding: 10px 2px 2px;
            color: var(--secondary-text-color); font: 500 .82rem/1 inherit; }
  .opts-h .ic { width: 18px; height: 18px; fill: currentColor; }
  .opts-h .chev { margin-left: auto; }
  .opts-b { display: grid; gap: 8px; margin-top: 10px; }
  .opt { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 10px; border-radius: 10px;
         background: var(--card-background-color, #fff); border: 0; color: var(--primary-text-color); font: inherit; font-size: .82rem; text-align: left; width: 100%; box-sizing: border-box; }
  .ol { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .opt select { max-width: 55%; font: inherit; font-size: .82rem; padding: 4px 6px; border-radius: 8px; border: 1px solid var(--divider-color, #ccc);
                background: var(--secondary-background-color, transparent); color: var(--primary-text-color); }
  .stepper { display: flex; align-items: center; gap: 10px; }
  .stepper button { width: 28px; height: 28px; border-radius: 50%; border: 1px solid var(--divider-color, #ccc); background: none; color: var(--primary-text-color); font-size: 1rem; cursor: pointer; }
  .opt.tog, .opt.press { cursor: pointer; }
  .sw { width: 34px; height: 20px; border-radius: 10px; background: rgba(127,127,127,.35); position: relative; flex-shrink: 0; transition: background .2s; }
  .sw i { position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: left .2s; }
  .tog.on .sw { background: var(--accent); }
  .tog.on .sw i { left: 16px; }
  .go { color: var(--accent); font-weight: 600; }
  .opt[disabled], .opt select[disabled] { opacity: .5; }
  .setup { font-size: .85rem; color: var(--secondary-text-color); }
  .setup p { margin: 8px 0; line-height: 1.4; }
  .setup ul { margin: 0; padding-left: 18px; }
  .setup li span { opacity: .7; }
  .setup code { font-size: .78rem; }
  .hint { font-size: .72rem; color: var(--secondary-text-color); margin-top: 8px; }
`;

customElements.define("samsung-laundry-card", SamsungLaundryCard);
window.customCards = window.customCards || [];
window.customCards.push({
  type: "samsung-laundry-card",
  name: "Samsung Laundry Card",
  description: "Status and control for Samsung washers and dryers via SmartThings",
  preview: true,
  documentationURL: "https://github.com/digitui/samsung-laundry-card",
});
console.info(`%c SAMSUNG-LAUNDRY-CARD %c v${SLC_VERSION} `, "background:#1428a0;color:#fff;font-weight:700", "background:#ddd;color:#000");
