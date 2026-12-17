# Pocket Terrarium · Desktop

A small, living garden for my Mac. I built this edition from my [original coursework](https://github.com/Serena-3333/SD5913-assignment3-interactive-design). The desktop repository has its own history going forward and no deployment workflow.

## Using the companion

1. Open **Pocket Terrarium.app** in `release/`. In the full garden, drag one to five plants onto the soil. Drag the can to water locally, the sun spot to aim, or click the lamp to adjust it. Right-drag to orbit.
2. Click **Desktop pet** (⌘2) to float the same garden above other windows. Drag the glass to move it. Tug a leaf and let go, or choose **Breeze**. In the full garden, dragging a plant moves its roots instead.
3. Hover over the jar to see tools. Pick **Water** and click a soil patch; pick **Light** to move the beam and adjust range or power. Click Light again or press Escape to finish.
4. Double-click the jar, choose **Garden**, or press ⌘1 to go back. The sprout menu in the macOS menu bar can restore a hidden window, return it to the corner or quit. Drag the full window by its header.

## Time and storage

**Real time** is the default. Water evaporates locally with light and uptake. Growth accrues over elapsed time, and health changes at local midnight. Reopening or waking the Mac catches up from the saved timestamp. After three consecutive daily health readings below 25, plants normally go dormant. Restoring comfort to at least 75% wakes them. To opt into permanent loss instead, enable the death setting in the clock dialog.

Choose **Manual** and Apply to pause real time and use **Next Day**. Each press simulates an extra day with the original, stricter rules. Three critical days can kill a plant. Changing views keeps the same time setting. Reset restores the planting layout to day one; Clear removes all plants.

The app saves locally in its own Electron profile (Pocket Terrarium under Application Support). No account or network service is needed. The separately served browser edition has its own browser storage; its Mini view stays in the tab.

## Development

Use Node.js 22.12+ and npm on macOS. Run `npm ci`, then:

- `npm run desktop` builds the interface and launches Electron.
- `npm run mac` builds an ad-hoc signed .app in release/ for the build Mac’s architecture. This local build is not notarized for distribution.
- `npm run dev` serves the web UI at the address printed by Vite.

The course [process notes](PROCESS.md), screenshots and tests describe the original web edition. Desktop-specific code lives in `electron/`, `src/ui/companion.js`, `src/simulation/clock.js` and `src/scene/breeze.js`.

## Credits

- **Electron** — desktop window, tray and lifecycle; MIT. [Project](https://www.electronjs.org/).
- **three.js** — 3D rendering, OrbitControls, Raycaster and geometry utilities; MIT. [Project](https://threejs.org/).
- **Vite** — development server and production bundling; MIT. [Project](https://vite.dev/).
- **Playwright** — browser interaction, rendering and deployment checks; Apache-2.0. [Project](https://playwright.dev/).
- **Fredoka** — Fredoka Project Authors; SIL Open Font License 1.1. [Bundled license](public/fonts/Fredoka-LICENSE.txt), [font source](https://github.com/hafontia/Fredoka-One).
- **DM Sans** — DM Sans Project Authors; SIL Open Font License 1.1. [Bundled license](public/fonts/DM-Sans-LICENSE.txt), [font source](https://github.com/googlefonts/dm-fonts).
- **Libre Caslon Display** — Libre Caslon Display Authors; SIL Open Font License 1.1. Bundled from the earlier visual direction. [Bundled license](public/fonts/Libre-Caslon-Display-LICENSE.txt), [font source](https://github.com/impallari/Libre-Caslon-Display).
