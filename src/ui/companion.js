import { Raycaster, Vector2 } from "three";
import { icon } from "./icons.js";
import { liveAdvice } from "./plantFeedback.js";
import { SPECIES } from "../simulation/species.js";
import { conditionsFor } from "../simulation/simulation.js";
import { touchedLeaf } from "../scene/breeze.js";

const wind = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2"><path d="M3 8h10a3 3 0 1 0-3-3M2 12h17a3 3 0 1 0-3-3M5 16h9a3 3 0 1 1-3 3"/></svg>';
export function createCompanion({ ui, world, interactions, garden, getState, changeMode, onWater, onLamp, isBusy, signal }) {
  const desktop = window.pocket, html = document.documentElement, $ = ui.$;
  const canvas = world.renderer.domElement;
  const listen = (target, event, fn, capture = false) => target.addEventListener(event, fn, { signal, capture });
  const click = (id, fn) => listen($(id), "click", fn);
  html.classList.toggle("native", !!desktop);
  $(".help-menu").insertAdjacentHTML("beforebegin", `
    <nav class="garden-nav">
      <button id="clock-settings">${icon("sun")}<span>Real time</span></button>
      <button id="garden-wind" aria-label="Blow a breeze">${wind}<span>Breeze</span></button>
      <button id="go-mini">${icon("jar")}<span>${desktop ? "Desktop pet" : "Mini view"}</span></button>
      ${desktop ? '<button id="hide-garden" aria-label="Hide in menu bar">−</button>' : ""}
    </nav>`);
  $("#scene-container").insertAdjacentHTML("beforeend", `
    <div class="gust" aria-hidden="true"><i></i><i></i><i></i></div>`);
  $(".workspace").insertAdjacentHTML("afterend", `
    <dialog id="clock-dialog"><form method="dialog">
      <h2>Garden time</h2>
      <label><input type="radio" name="pace" value="natural"> Real time</label>
      <p>Water slowly evaporates and plants grow, even while you’re away. Health updates at local midnight.</p>
      <label class="mortal"><input type="checkbox" id="mortal"> Allow plants to die in real time</label>
      <p id="rest-note">Otherwise, struggling plants sleep until their water and light feel right.</p>
      <label><input type="radio" name="pace" value="manual"> Manual</label>
      <p>Time pauses until you select Next Day. Three critical days in a row can kill a plant.</p>
      <div class="dialog-actions"><button value="cancel" class="secondary-button">Cancel</button><button value="save" class="primary-button">Apply</button></div>
    </form></dialog>
    <section id="pet-tools" aria-label="Companion tools">
      <nav>
        <button id="pet-water">${icon("can")}Water</button>
        <button id="pet-lamp">${icon("sun")}Light</button>
        <button id="pet-wind">${wind}Breeze</button>
        <button id="pet-day">${icon("arrow")}Next</button>
        <button id="pet-open">${icon("jar")}Garden</button>
      </nav>
      <div id="pet-tuning" hidden>
        <label>Range<input type="range" min=".3" max="1.15" step=".01" data-pet="radius"></label>
        <label>Power<input type="range" min="0" max="100" data-pet="power"></label>
      </div>
      <div id="pet-message" role="status"></div>
    </section>`);
  const panel = $("#pet-tools"), clock = $("#clock-dialog");
  const ray = new Raycaster(), pointer = new Vector2();
  let tool = null, drag = null, hoverId = null, ignored = false, awayTimer, feedbackTimer, message = "";
  let originalLamp;
  const isMini = () => world.mini;
  function showClock() {
    if (isBusy() || clock.open) return;
    $("input[value=natural]").checked = garden.data.natural;
    $("input[value=manual]").checked = !garden.data.natural;
    $("#mortal").checked = garden.data.mortal;
    clock.returnValue = "cancel";
    clock.showModal();
  }
  click("#clock-settings", showClock);
  listen(clock,"close", () => {
    if (clock.returnValue === "save") changeMode($("input[value=natural]").checked, $("#mortal").checked);
  });
  listen($("#next-day"),"click", e => {
    if (!garden.data.natural) return;
    e.stopImmediatePropagation();
    showClock();
  }, true);
  function render() {
    const state = getState(), natural = garden.data.natural;
    html.classList.toggle("realtime",natural);
    $("#clock-settings span").textContent = natural ? "Real time" : "Manual";
    if (natural) {
      $("#next-day span").textContent = "Real time";
      $("#next-day").dataset.tooltip = state.plants.length ? "Health updates at midnight · Click to change time mode" : "";
    }
    else $("#next-day span").textContent = isBusy() ? "Growing…" : "Next Day";
    $("#pet-day").hidden = natural;
    $("#pet-day").disabled = !state.plants.length || isBusy();
    for (const input of panel.querySelectorAll("input")) input.value = state.lamp[input.dataset.pet];
    describe();
  }
  function describe() {
    const state = getState();
    let text = "Day " + state.day + " · " + (garden.data.natural ? "Real time" : "Manual");
    const p = state.plants.find(p => p.id === hoverId);
    if (!state.plants.length) text = "Open Garden to plant your first sprout";
    if (p) {
      const c = conditionsFor(state,p);
      text = SPECIES[p.species].name + " · " + (p.dead ? "Dried out" : (p.sleeping ? "Dormant · " : "") + liveAdvice(p.species,c.moisture,c.light)[0].cause);
    }
    $("#pet-message").textContent = message || (tool === "water" ? "Tap a soil patch to water" : tool === "lamp" ? "Drag on soil to aim · tap Light to finish" : text);
  }
  function say(text) {
    clearTimeout(feedbackTimer);
    message = text;
    describe();
    feedbackTimer = setTimeout(() => { message = ""; describe(); }, 1550);
  }
  function pass(value) {
    if (value === ignored) return;
    ignored = value;
    desktop?.passthrough(value);
  }
  function setTool(next) {
    message = "";
    tool = next;
    world.setTool(tool);
    world.waterPreview(null);
    world.setPlantHover(null);
    hoverId = null;
    $("#pet-tuning").hidden = tool !== "lamp";
    for (const key of ["lamp","water"]) $("#pet-" + key).setAttribute("aria-pressed", String(tool === key));
    canvas.style.cursor = tool ? "crosshair" : "grab";
    describe();
  }
  function finish(cancel = false) {
    const prev = drag;
    drag = null;
    if (prev?.kind === "pull") world.breeze.release();
    if (prev?.kind === "move") desktop?.move("end");
    if (prev?.kind === "lamp" && cancel) onLamp(originalLamp);
    if (prev && canvas.hasPointerCapture(prev.id)) canvas.releasePointerCapture(prev.id);
    if (!tool) canvas.style.cursor = "grab";
  }
  function show(mini) {
    finish(true);
    interactions.cancel();
    if (clock.open) clock.close("cancel");
    if ($("#confirm-dialog").open) $("#confirm-dialog").close("cancel");
    $(".help-menu").open = false;
    pass(false);
    html.classList.toggle("pet", mini);
    html.classList.remove("pet-near");
    setTool(null);
    world.setMini(mini);
    canvas.style.cursor = mini ? "grab" : "";
    if (mini) {
      pass(true);
      if (!desktop || !getState().plants.length) near();
    }
    render();
  }
  function view(mini) {
    if (desktop) desktop.mode(mini);
    else show(mini);
  }
  click("#go-mini", () => view(true));
  click("#pet-open", () => view(false));
  if (desktop) {
    desktop.onView(show);
    click("#hide-garden", () => desktop.hide());
  }
  function blow() {
    if (!getState().plants.some(p => !p.dead)) {
      if (isMini()) say("Open Garden to add a plant");
      else ui.toast("Plant something first.");
      return;
    }
    world.breeze.blow();
    const gust = $(".gust");
    gust.getAnimations({subtree:true}).forEach(a => a.cancel());
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      [...gust.children].forEach((el,i) => el.animate([
        { transform:"translateX(-70px) scaleX(.3)", opacity:0 },
        { opacity:.9, offset:.35 },
        { transform:"translateX(165px) scaleX(1.2)", opacity:0 }
      ],{duration:940,delay:i*105,easing:"ease-out"}));
    }
  }
  click("#garden-wind",blow);
  click("#pet-wind",blow);
  click("#pet-day", () => $("#next-day").click());
  for (const t of ["water","lamp"]) click("#pet-" + t, () => setTool(tool === t ? null : t));
  listen(panel,"input",e => {
    if (e.target.dataset.pet) onLamp({[e.target.dataset.pet]: Number(e.target.value)});
  });
  function near() {
    clearTimeout(awayTimer);
    html.classList.add("pet-near");
  }
  function away() {
    if (drag) return;
    clearTimeout(awayTimer);
    awayTimer = setTimeout(() => {
      if (drag || !isMini()) return;
      html.classList.remove("pet-near");
      setTool(null);
    }, 520);
  }
  function hitPlant(e) {
    const r = canvas.getBoundingClientRect();
    pointer.set(2 * (e.clientX-r.x)/r.width-1, 1-2*(e.clientY-r.y)/r.height);
    ray.setFromCamera(pointer,world.camera);
    const hit = ray.intersectObjects([...world.plants.values()],true)[0];
    if (!hit) return null;
    let model = hit.object;
    while (model && !model.userData.plantId) model = model.parent;
    return model && { id:model.userData.plantId, blade:touchedLeaf(hit,model) };
  }
  function track(e) {
    if (!isMini()) return;
    if (drag) {
      if (drag.kind === "move") desktop?.move("move");
      if (drag.kind === "pull") world.breeze.tug(e.clientX-drag.x,e.clientY-drag.y);
      if (drag.kind === "lamp") {
        const target = interactions.soilPoint(e);
        if (target) onLamp({ target });
      }
      if (drag.kind === "water") world.waterPreview(interactions.soilPoint(e));
      return;
    }
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX-r.x)/r.width, y = (e.clientY-r.y)/r.height;
    const overJar = ((x-.5)/.448)**2 + ((y-.50)/.46)**2 <= 1 || (y>.13 && y<.82 && Math.abs(x-.5)<.328);
    const overPanel = panel.contains(e.target);
    const bridge = html.classList.contains("pet-near") && y<.24 && Math.abs(x-.5)<.45 && e.clientY>8;
    const active = overJar || overPanel || bridge || e.buttons !== 0;
    pass(!active);
    if (active) near();
    else if (html.classList.contains("pet-near")) away();
    const id = overJar && !tool && !overPanel ? hitPlant(e)?.id : null;
    if (id !== hoverId) {
      hoverId = id;
      world.setPlantHover(id);
      describe();
    }
    if (tool === "water" && !world.wateringCan.pouring && (overJar || world.wateringCan.footprint.mesh.visible)) {
      const point = overJar ? interactions.soilPoint(e) : null;
      world.waterPreview(point);
    }
  }
  // Electron forwards mousemove while the transparent margins pass clicks through.
  listen(window,"mousemove",track);
  listen(document.documentElement,"mouseleave",() => {
    if (isMini() && !drag) { pass(true); away(); }
  });
  listen(canvas,"pointerdown",e => {
    if (!isMini() || e.button !== 0 || isBusy() || drag) return;
    e.preventDefault();
    near();
    pass(false);
    const point = interactions.soilPoint(e);
    const hit = tool ? null : hitPlant(e);
    if (tool && !point) { say("Choose a spot on the soil"); return; }
    if (tool === "water" && world.wateringCan.pouring) return;
    const kind = tool || (hit ? "pull" : "move");
    drag = { kind, x:e.clientX, y:e.clientY, id:e.pointerId };
    canvas.setPointerCapture(e.pointerId);
    if (kind === "pull") world.breeze.grab(hit.id,hit.blade);
    if (kind === "move") desktop?.move("start");
    if (kind === "lamp") {
      originalLamp = structuredClone(getState().lamp);
      onLamp({target:point});
    }
    if (kind === "water") world.waterPreview(point);
    canvas.style.cursor = "grabbing";
  },true);
  listen(canvas,"pointerup",e => {
    if (!drag || drag.id !== e.pointerId) return;
    const point = interactions.soilPoint(e), kind = drag.kind;
    finish();
    if (kind === "water") {
      setTool(null);
      if (point && onWater(point)) say("A little rain");
    }
  });
  listen(canvas,"pointercancel",() => finish(true));
  listen(canvas,"lostpointercapture",() => { if (drag) finish(true); });
  listen(window,"blur",() => { if (isMini()) { finish(true); away(); } });
  listen(canvas,"dblclick",() => { if (isMini() && !tool) view(false); });
  listen(window,"keydown",e => {
    if (e.key === "Escape" && isMini()) { finish(true); setTool(null); }
  });
  render();
  desktop?.ready();
  return {render};
}
