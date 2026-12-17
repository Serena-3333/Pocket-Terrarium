import { MathUtils } from "three";

// The leaves remain attached to their growth pivots, even in instanced batches.
export function touchedLeaf(hit, model) {
  let node = hit.object.userData.sources?.[hit.instanceId] ?? hit.object;
  while (node && node !== model) {
    if (node.userData.blade) return node;
    node = node.parent;
  }
  return null;
}

export function createBreeze(invalidate, reduced) {
  let gust = null, held = null, idleTimer;
  function blow(soft = false) {
    if (reduced && soft) return;
    gust = { start: performance.now(), soft };
    invalidate(0);
  }
  function idle(enabled) {
    clearTimeout(idleTimer);
    if (!enabled || reduced) return;
    idleTimer = setTimeout(() => {
      if (!document.hidden && !held && !gust) blow(true);
      idle(true);
    }, 15000 + Math.random() * 23000);
  }
  function grab(id, pivot) {
    held = { id, pivot, x: .07, y: .12, release: null };
    invalidate(0);
  }
  function tug(dx, dy) {
    if (!held || held.release !== null) return;
    held.x = MathUtils.clamp(dx / 58, -.62, .62);
    held.y = MathUtils.clamp(-dy / 55, -.55, .55);
    invalidate(0);
  }
  function release() {
    if (!held || held.release !== null) return;
    held.release = performance.now();
    invalidate(0);
  }
  function step(now) {
    if (gust && now - gust.start > (gust.soft ? 3000 : 2100)) gust = null;
    if (held?.release != null && now - held.release > 880) held = null;
  }
  function pose(plant, now) {
    if (plant.dead) return null;
    const pull = held?.id === plant.id ? held : null;
    if (!gust && !pull) return null;
    const flex = { fern: 1, fittonia: .82, succulent: .43, moss: .32 }[plant.species];
    const age = gust ? (now - gust.start) / 1000 - (plant.position.x + 1) * .17 : -1;
    const u = MathUtils.clamp(age / (gust?.soft ? 2.6 : 1.7), 0, 1);
    const wave = Math.sin(Math.PI * u) * Math.sin((gust?.soft ? 2 : 3.4) * Math.PI * u);
    const wind = (gust?.soft ? .047 : .24) * wave * flex;
    const t = pull?.release == null ? 0 : (now - pull.release) / 1000;
    const k = Math.exp(-5.8 * t) * Math.cos(t * 16);
    const x = (pull?.x || 0) * k, y = (pull?.y || 0) * k;
    return { wind, age, x, y, pivot: pull?.pivot,
      lean: wind + flex * x * .43, squash: plant.species === "moss" ? Math.abs(wind) + Math.abs(y) * .55 : 0,
      amplitude: reduced ? .22 : 1 };
  }
  return { blow, idle, grab, tug, release, step, pose,
    get moving() { return !!gust || held?.release != null; },
    get slow() { return gust?.soft && !held; }
  };
}
