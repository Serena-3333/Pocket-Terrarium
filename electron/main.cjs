const { app, BrowserWindow, Menu, Tray, ipcMain, powerMonitor, screen, nativeImage } = require("electron");
const path = require("node:path");
const fs = require("node:fs");

app.setName("Pocket Terrarium");
const profile = path.join(app.getPath("appData"), "Pocket Terrarium");
fs.mkdirSync(profile, { recursive: true });
app.setPath("userData", profile);
const settings = path.join(app.getPath("userData"), "windows.json");
let win, tray, mini = false, ignored = false, drag, saveTimer;
let prefs = {};
try { prefs = JSON.parse(fs.readFileSync(settings, "utf8")) || {}; } catch {}
function save() {
  if (!win || win.isDestroyed()) return;
  prefs[mini ? "pet" : "studio"] = win.getBounds();
  prefs.mini = mini;
  try {
    fs.mkdirSync(path.dirname(settings), { recursive: true });
    fs.writeFileSync(settings + ".tmp", JSON.stringify(prefs));
    fs.renameSync(settings + ".tmp", settings);
  } catch (e) { console.warn("Cannot save window location", e.message); }
}
function fit(pet, saved) {
  const valid = saved && ["x","y","width","height"].every(k => Number.isInteger(saved[k]));
  const area = (valid ? screen.getDisplayMatching(saved) : screen.getPrimaryDisplay()).workArea;
  const width = Math.min(area.width, pet ? 272 : Math.max(940, valid ? saved.width : 1420));
  const height = Math.min(area.height, pet ? 368 : Math.max(610, valid ? saved.height : 880));
  // Keep a previously docked jar against the same screen edges after resizing.
  if (pet && valid && (saved.width !== width || saved.height !== height)) {
    const right = saved.x + saved.width > area.x + area.width / 2;
    const bottom = saved.y + saved.height > area.y + area.height / 2;
    saved = { ...saved, x: saved.x + (right ? saved.width - width : 0),
      y: saved.y + (bottom ? saved.height - height : 0) };
  }
  const limit = (v, start, length) => Math.round(Math.min(start + length, Math.max(start, v)));
  return { width, height,
    x: limit(valid ? saved.x : area.x + (area.width - width) * (pet ? 1 : .5), area.x, area.width - width),
    y: limit(valid ? saved.y : area.y + (area.height - height) * (pet ? 1 : .5), area.y, area.height - height) };
}
function pass(value) {
  if (ignored === value) return;
  ignored = value;
  win.setIgnoreMouseEvents(value, value ? { forward: true } : {});
}
function switchView(value) {
  if (win.isMinimized()) win.restore();
  if (mini !== value) save();
  clearTimeout(saveTimer);
  mini = value;
  drag = null;
  pass(false);
  win.setAlwaysOnTop(mini, "floating");
  win.setVisibleOnAllWorkspaces(mini, { skipTransformProcessType: true });
  win.setBounds(fit(mini, prefs[mini ? "pet" : "studio"]), false);
  win.webContents.send("view", mini);
  win.show();
  win.focus();
  save();
}
function wake() {
  win.webContents.send("wake");
}
function start() {
  mini = !!prefs.mini;
  win = new BrowserWindow({
    ...fit(mini, prefs[mini ? "pet" : "studio"]),
    acceptFirstMouse: true, frame: false, transparent: true, backgroundColor: "#00000000",
    show: false, resizable: false, hasShadow: false, fullscreenable: false,
    webPreferences: { preload: path.join(__dirname,"preload.cjs"), sandbox: true,
      nodeIntegration: false, contextIsolation: true }
  });
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", e => e.preventDefault());
  win.on("move", () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 240);
  });
  win.on("hide", () => { drag = null; pass(false); });
  win.on("show", wake);
  win.on("blur", () => { drag = null; });
  win.on("close", save);
  app.on("before-quit", save);
  app.on("activate", () => switchView(false));
  app.on("second-instance", () => switchView(mini));
  for (const event of ["resume","unlock-screen"]) powerMonitor.on(event, wake);
  for (const event of ["display-removed","display-metrics-changed"]) screen.on(event, () => {
    win.setBounds(fit(mini, win.getBounds()), false);
  });
  ipcMain.on("ready", () => switchView(mini));
  ipcMain.on("view", (_, value) => switchView(value === true));
  ipcMain.on("hide", () => win.hide());
  ipcMain.on("passthrough", (_, value) => pass(mini && !drag && value === true));
  ipcMain.on("move", (_, phase) => {
    if (!mini) return;
    const cursor = screen.getCursorScreenPoint();
    if (phase === "start") {
      pass(false);
      drag = { cursor, bounds: win.getBounds() };
    } else if (drag && phase === "move") {
      const { bounds, cursor: start } = drag;
      win.setBounds(fit(true, { ...bounds, x: bounds.x + cursor.x - start.x, y: bounds.y + cursor.y - start.y }), false);
    } else {
      drag = null;
      save();
    }
  });
  const views = [
    { label: "Open garden", accelerator:"CmdOrCtrl+1", click: () => switchView(false) },
    { label: "Desktop companion", accelerator:"CmdOrCtrl+2", click: () => switchView(true) },
    { label: "Return to corner", click: () => { const b = fit(true); switchView(true); win.setBounds(b); save(); } },
    { label: "Hide", accelerator:"CmdOrCtrl+W", click: () => win.hide() },
    { type:"separator" }, { role:"quit" }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: app.name, submenu: views }, { role:"editMenu" }]));
  const img = nativeImage.createFromPath(path.join(__dirname,"sproutTemplate.png"));
  img.setTemplateImage(true);
  tray = new Tray(img);
  tray.setToolTip(app.name);
  tray.setContextMenu(Menu.buildFromTemplate(views));
  win.loadFile(path.join(__dirname, "../dist/index.html"));
}
if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(start);
app.on("window-all-closed", () => app.quit());
