import "./styles/main.css";
import "./styles/desk.css";
import "./styles/background.css";
import "./styles/uiRefinements.css";
import "./styles/companion.css";
import { openGarden } from "./simulation/clock.js";
import { createCompanion } from "./ui/companion.js";
import { createUI } from "./ui/uiController.js";
import { createScene } from "./scene/createScene.js";
import { createInteractions } from "./interactions/plantDrag.js";
import {
  createInitialState,
  plantAt,
  movePlant,
  removePlant,
  placementError,
  waterSoil,
  setLamp,
  resetExperiment,
} from "./simulation/simulation.js";
const ui = createUI(document.querySelector("#app"));
const garden = openGarden(text => ui.toast(text));
let state = garden.advance(),
  companion, minuteTimer,
  busy = false,
  dayTimer,
  world,
  interactions;
const controller = new AbortController();
const getState = () => state,
  isBusy = () => busy;
function paint() {
  world.sync();
  ui.render(state, busy);
  companion?.render();
}
function update(next) {
  const waking = state.plants.filter(p => p.sleeping);
  state = garden.edit(next);
  if (waking.some(old => state.plants.some(p => p.id === old.id && !p.sleeping)))
    ui.toast("A sleepy plant woke up!");
  paint();
}
function catchUp() {
  const before = state;
  state = garden.advance();
  if (state !== before) paint();
}
function changeMode(natural, mortal) {
  state = garden.mode(natural, mortal);
  paint();
}

function onPlace(species, point, movingId = null) {
  if (busy) return;
  state = garden.advance();
  const next = movingId
    ? movePlant(state, movingId, point)
    : plantAt(state, species, point);
  if (next === state) {
    const error = placementError(state, point, movingId);
    if (error) ui.toast(error);
    return;
  }
  update(next);
  if (!movingId && next.plants.length === 5) ui.scheduleCollectionClose();
}
function onLamp(patch) {
  if (!busy) {
    if (Date.now() - garden.data.at > 1000) state = garden.advance();
    update(setLamp(state, patch));
  }
}

function onWater(point) {
  if (busy || world.wateringCan.pouring) return;
  state = garden.advance();
  const next = waterSoil(state, point);
  if (next === state) return;
  if (!next.moisture.some((value, i) => value > state.moisture[i] + 0.001)) {
    ui.toast("This patch is fully watered.");
    return;
  }
  update(next);
  world.pour(point);
  return true;
}
try {
  world = createScene(ui.$("#scene-container"), getState);
  ui.thumbnails(world.thumbnails);
  interactions = createInteractions(world, ui, {
    getState,
    isBusy,
    onPlace,
    onLamp,
    onWater,
  });
  ui.$("#scene-loading").hidden = true;
  ui.render(state, busy);
  companion = createCompanion({ ui, world, interactions, garden, getState, changeMode, onWater, onLamp, isBusy, signal: controller.signal });
  minuteTimer = setInterval(() => {
    if (!document.hidden && garden.data.natural) catchUp();
  }, 60000);
  window.pocket?.onWake(catchUp);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) garden.flush();
    else catchUp();
  }, { signal: controller.signal });
  const listen = (id, type, fn) =>
    ui.$(id).addEventListener(type, fn, { signal: controller.signal });
  listen("#water-button", "click", () => interactions.setTool("water"));
  listen("#lamp-button", "click", () => interactions.setTool("lamp"));
  listen("#tool-close", "click", () => interactions.cancel());
  for (const input of document.querySelectorAll("[data-lamp]")) {
    input.addEventListener(
      "input",
      () => onLamp({ [input.dataset.lamp]: Number(input.value) }, false),
      { signal: controller.signal },
    );
    input.addEventListener("change", () => onLamp({}, true), {
      signal: controller.signal,
    });
  }
  listen("#collection-close", "click", () => ui.setCollectionOpen(false));
  listen("#collection-open", "click", () => ui.setCollectionOpen(true));
  listen("#plant-conditions", "click", (event) => {
    const button = event.target.closest("[data-remove]");
    if (!button || busy) return;
    interactions.cancel();
    update(removePlant(garden.advance(), button.dataset.remove));
  });
  listen("#camera-reset", "click", () => world.resetCamera());
  listen("#next-day", "click", () => {
    if (busy || state.plants.length === 0) return;
    interactions.cancel();
    busy = true;
    state = garden.skip();
    paint();
    dayTimer = setTimeout(() => {
      busy = false;
      ui.render(state, busy);
      companion.render();
    }, 800);
  });
  for (const kind of ["reset", "clear"])
    listen("#" + kind + "-button", "click", () => {
      if (busy) return;
      interactions.cancel();
      ui.confirm(kind, () => {
        garden.advance();
        update(
          kind === "reset" ? resetExperiment(state) : createInitialState(),
        );
        ui.setCollectionOpen(true);
        world.resetCamera();
      });
    });
  world.renderer.domElement.addEventListener(
    "webglcontextlost",
    (event) => {
      event.preventDefault();
      ui.$("#scene-loading").hidden = false;
      ui.$("#scene-loading").textContent =
        "The 3D view paused. Reload to start again.";
    },
    { signal: controller.signal },
  );
} catch (error) {
  window.pocket?.mode(false);
  console.error("Terrarium could not start:", error);
  ui.$("#scene-loading").textContent =
    "The 3D view needs WebGL. Please enable hardware acceleration and reload.";
}
function dispose() {
  clearTimeout(dayTimer);
  clearInterval(minuteTimer);
  controller.abort();
  interactions?.dispose();
  garden.flush();
  world?.dispose();
  ui.dispose();
}
window.addEventListener("pagehide", dispose, { once: true });
if (import.meta.hot) import.meta.hot.dispose(dispose);
// Read-only application state for automated acceptance checks.
export const getSnapshot = () => structuredClone(state);
export function inspectScene() {
  if (import.meta.env.DEV) return world;
}
