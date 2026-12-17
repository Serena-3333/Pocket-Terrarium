import { createInitialState, growFor, settleDay, wakePlants, nextDay } from "./simulation.js";
import { SPECIES } from "./species.js";
import { SOIL_POINTS } from "./environment.js";

const KEY = "pocket.garden.v1";
const DAY = 86400000;
function midnightAfter(ms) {
  const d = new Date(ms);
  d.setHours(24, 0, 0, 0);
  return d.getTime();
}

function restore() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    const s = data?.state;
    if (s && Number.isFinite(data.at) && data.at > 0 && s.lamp?.target &&
        s.moisture.length === SOIL_POINTS.length && s.moisture.every(Number.isFinite) &&
        s.plants.every(p => SPECIES[p.species] && /^plant-\d+$/.test(p.id) && p.position)) return data;
  } catch { /* Storage may be unavailable in a private browser window. */ }
  return { state: createInitialState(), at: Date.now(), natural: true, mortal: false };
}

// The clock, never the animation frame rate, owns time. Split at local midnight
// (including DST), and integrate in hourly slices when the computer was asleep.
export function openGarden(warn) {
  const data = restore();
  let warned = false, timer;
  function flush() {
    clearTimeout(timer);
    try { localStorage.setItem(KEY, JSON.stringify(data)); }
    catch {
      if (!warned) warn("Could not save this garden. Check available storage.");
      warned = true;
    }
  }
  function save() {
    clearTimeout(timer);
    timer = setTimeout(flush, 160);
  }
  function advance(now = Date.now()) {
    if (!data.natural || !data.state.plants.length) {
      data.at = now;
      return data.state;
    }
    if (now <= data.at) return data.state;
    // After a long absence the soil is dry and all plants dormant or dead.
    // Skip identical empty days instead of iterating years of hourly samples.
    while (data.at < now) {
      const midnight = midnightAfter(data.at);
      if (data.state.moisture.every(v => v === 0) &&
          data.state.plants.every(p => p.dead || (p.sleeping && !data.mortal))) {
        const serial = ms => {
          const d = new Date(ms);
          return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY;
        };
        data.state = { ...data.state, day: data.state.day + serial(now) - serial(data.at) };
        data.at = now;
        break;
      }
      const end = Math.min(now, midnight, data.at + 3600000);
      data.state = growFor(data.state, (end - data.at) / DAY);
      data.at = end;
      if (end === midnight) data.state = settleDay(data.state, true, data.mortal);
    }
    save();
    return data.state;
  }
  return {
    data, advance, flush,
    edit(state) {
      data.state = wakePlants(state);
      save();
      return data.state;
    },
    mode(natural, mortal) {
      advance();
      data.natural = natural;
      data.mortal = mortal;
      data.at = Date.now();
      flush();
      return data.state;
    },
    skip() {
      if (data.natural) return data.state;
      data.state = nextDay(data.state);
      data.at = Date.now();
      flush();
      return data.state;
    }
  };
}
