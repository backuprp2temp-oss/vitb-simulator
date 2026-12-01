# VIT Bhopal Simulator

A walkable VIT Bhopal campus that runs in the browser. Walk in through the main gate on the western edge, follow the spine road past the academic blocks and the pond, loop the hostels and the mess, and watch the sun go down from the open-air auditorium.

Built with [Three.js](https://threejs.org/) and [Vite](https://vite.dev/). Every texture and model is generated in code — there are no external runtime assets, no trackers and no server.

**Live at <https://backuprp2temp-oss.github.io/vitb-simulator/>**

> **Unofficial fan project.** Not affiliated with VIT Bhopal University. Building footprints, roads, footpaths and ponds are derived from [OpenStreetMap](https://www.openstreetmap.org/) data (© OpenStreetMap contributors, ODbL) and projected onto a flat local plane. The campus is simplified to boxes for the game, a few amenities that OSM does not map are placed approximately, and the boundary is schematic — it is not survey data. Campus details change; check the university's own pages for anything official.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
```

Production build:

```bash
npm run build
npm run preview    # http://localhost:4173
```

You need a browser with WebGL 2 (any current Chrome, Edge, Firefox or Safari) and Node 18+ to build.

## Deploy

The app is a fully static bundle, so it deploys as-is — no server, no environment variables.

**GitHub Pages (live)** — pushing to `main` runs `.github/workflows/deploy.yml`, which builds with `npm ci && npm run build` and publishes `dist/` to GitHub Pages. The Pages source is set to *GitHub Actions*, so there is nothing else to configure.

```bash
git push origin main     # builds and deploys automatically
```

Every push to `main` redeploys. Check the run under **Actions → Deploy to GitHub Pages**. To publish by hand, use the workflow's **Run workflow** button.

**Any other static host** — `npm run build` emits `dist/`; upload that directory to Netlify, Vercel, Cloudflare Pages, Firebase Hosting, S3, or any web server. `vite.config.js` sets `base: './'`, so assets resolve correctly under a subpath as well as at a domain root.

## Controls

| Action | Keys |
| --- | --- |
| Walk | `W` `A` `S` `D` or arrow keys |
| Run | `Shift` |
| Jump | `Space` |
| Look around | Mouse (click the scene to capture, `Esc` to release) |
| Zoom (third person) | Mouse wheel |
| First / third person | `V` |
| Explore what is nearby | `E` |
| Landmarks directory | `L` |
| Campus map | `M` |
| Controls | `H` |
| Customize character | `C` |
| Time of day | `T` |

On a phone or tablet, drag the scene to look, use the on-screen stick to walk, and the buttons to jump or interact.

## What is on campus

- **Academic Block 1** and **Academic Block 2** (AB-1 and AB-2), the **Lab Complex**, the **Architecture Building** and the **Multi-purpose Hall** around the north-western academic cluster.
- **The Underbelly** container food court with **Safal Mart** and **Mayuri Café**, plus **Mayuri Dining Hall**, the **Boys Hostel Mess**, **Bistro** and **AB Dakshin** counters.
- **Boys Hostel Blocks 1–8**, **Girls Hostel Blocks 1–2**, the **Central Hostel Office** and the **Chancellor's Residence**.
- The two **campus ponds** with a walking loop, the **open-air auditorium** (amphitheatre), and the **main gate & security cabin** on the western approach road.
- The **cricket and football ground**, **cricket practice nets**, **basketball court** and **volleyball court**.
- The **package collection area**, parking, bicycles, cars, street lights, benches and students moving between classes.

## Features

- Third-person and first-person walking with jumping; collisions use real building footprints (polygons and rotated rectangles) and the traced campus boundary.
- Minimap with a clickable full campus map and one-click "take me there" from the landmark directory.
- Character customization — skin, hair, shirt, trousers, shoes, bag and cap — saved to `localStorage`.
- Day, golden hour and night presets that smoothly cross-fade the sky, sun, fog, exposure, window lights and street lamps.
- Procedural canvas textures, instanced trees and lamps, animated students, and floating landmark labels that fade with distance.
- Touch controls for phones and tablets, plus reduced-motion support.

## Project layout

```
index.html          markup for the title screen, HUD, map, drawers and modals
src/
  main.js           boot, render loop and interaction glue
  config.js         campus layout: bounds, boundary, gate, roads, buildings, landmarks, time presets
  campus-osm.js     generated OSM data: footprints, roads, paths, ponds, pitch (do not hand-edit)
  world.js          assembles the scene from the data in config.js
  buildings.js      building factory, gate and footprint colliders
  props.js          trees, lamps, benches, ponds, grounds, vehicles, NPCs, wall
  textures.js       every procedural texture and label
  sky.js            gradient sky, sun, stars, clouds, lighting and time presets
  player.js         input, movement, collisions and camera
  avatar.js         low-poly avatar and the 2D customization preview
  minimap.js        minimap and full campus map renderer
  ui.js             screens, HUD, directory, map, customization
  style.css         all interface styling
```

The campus layout is data-driven. `src/config.js` is the single source of truth: edit a building's `x`, `z`, `w`, `d`, `rot` or `h`, add a road or path, or add a landmark and it will appear in the world, the minimap, the map and the directory. Coordinates are metres on a flat tangent plane at 23.0755°N, 76.8555°E: `+X` east and `+Z` south. The main gate sits on the western edge where the public approach road meets the campus spine.

`src/campus-osm.js` is regenerated from an Overpass extract — edit the generator or the source data rather than the generated file. Buildings are matched by OSM id or `ref` tag; anything OSM does not map (the library reading floors, admin, health centre, gym, salon) stays as a point landmark rather than an invented footprint.

## Notes

- The world is intentionally low-poly; it favours atmosphere and a sense of place over architectural accuracy.
- Building positions and footprints come from public map data, but heights, facade detail and the boundary wall are approximations.
- Nothing is fetched at runtime. The build is a static bundle you can host anywhere.
- Map data © OpenStreetMap contributors, available under the [Open Database License](https://opendatacommons.org/licenses/odbl/).
