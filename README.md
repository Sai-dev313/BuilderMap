<p align="center">
  <img src="showmeembarko/public/favicon.svg" alt="Builder Map logo" width="88" />
</p>

<h1 align="center">Builder Map</h1>

<p align="center">
  <b>Every student in the Embarko Student Challenge (<code>#DeployWithEmbarko</code>),<br/>live on one interactive 3D globe and drill-down map.</b>
</p>

<p align="center">
  <a href="https://buildermap.embarko.app"><img alt="Live site" src="https://img.shields.io/website?url=https%3A%2F%2Fbuildermap.embarko.app%2Fhealthz&label=live%20site&up_message=online&down_message=offline&style=flat-square" /></a>
  <img alt="Runtime" src="https://img.shields.io/badge/runtime-Zero%20npm%20dependencies-1a1916?style=flat-square" />
  <img alt="Refresh Cron" src="https://img.shields.io/badge/data%20sync-every%2015%20min-e2bb5c?style=flat-square" />
  <img alt="Hosting" src="https://img.shields.io/badge/hosted%20on-Embarko-38a173?style=flat-square" />
</p>

<p align="center">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-ES2022%20%C2%B7%20ESM%20%26%20CJS-F7DF1E?style=flat-square&logo=javascript&logoColor=black" />
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-%3E%3D18-339933?style=flat-square&logo=nodedotjs&logoColor=white" />
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-WebGL%203D-000000?style=flat-square&logo=threedotjs&logoColor=white" />
  <img alt="MapLibre GL" src="https://img.shields.io/badge/MapLibre%20GL-Vector%20Maps-396CB2?style=flat-square&logo=maplibre&logoColor=white" />
  <img alt="GSAP" src="https://img.shields.io/badge/GSAP-Animations-88CE02?style=flat-square&logo=greensock&logoColor=black" />
  <img alt="HTML5" src="https://img.shields.io/badge/HTML5-Canvas%202D%20%26%20DOM-E34F26?style=flat-square&logo=html5&logoColor=white" />
  <img alt="CSS3" src="https://img.shields.io/badge/CSS3-Responsive%20UI-1572B6?style=flat-square&logo=css3&logoColor=white" />
  <img alt="Python" src="https://img.shields.io/badge/Python%203-Offline%20Geo%20%26%20Data%20Tools-3776AB?style=flat-square&logo=python&logoColor=white" />
</p>

<p align="center">
  <a href="https://buildermap.embarko.app"><b>Live site</b></a> ·
  <a href="#how-it-works">How it works</a> ·
  <a href="#what-it-looks-like">Screenshots</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#languages-and-tech-stack">Tech stack</a> ·
  <a href="#run-locally">Run locally</a> ·
  <a href="#project-structure">Project structure</a>
</p>

<p align="center">
  <a href="https://buildermap.embarko.app">
    <img src="docs/screenshots/hero-globe.png" alt="Builder Map 3D Globe landing page" width="880" />
  </a>
</p>

---

## Why Builder Map

Thousands of students across hundreds of colleges joined `#DeployWithEmbarko`, but a plain leaderboard hides where the builders actually are. Free-text college entries (`"lpu"`, `"svvv"`, abbreviations, typos) make it hard to see which campuses and states are leading—or to discover what students near you have built.

**Builder Map turns the challenge into a live, explorable geography.** Spin the 3D globe, dive into India (or any participating country), drill down from **states → districts → sub-districts → street-level campus pins**, browse shipped `*.embarko.app` projects by college, and export a personal Builder Card for Instagram, WhatsApp, or X.

## How it works

| | Step | What happens |
|:-:|---|---|
| **1** | **Sync live challenge data** | Every 15 minutes (via `embarko.json` cron), `server.js` pulls `/leaderboard`, `/community`, and `/activity` from Embarko's API and caches a snapshot. |
| **2** | **Normalize & geocode colleges** | Thousands of messy free-text college names are normalized and matched via `data/colleges.json`, regex `data/rules.json`, and OSM `data/campus.json`. |
| **3** | **Explore in 3D & street view** | Browse the Three.js dotted globe, dive into extruded 3D state/district choropleths, or zoom down to a MapLibre GL street map with clustered campus pins. |
| **4** | **Share your Builder Card** | Search for your college or name, jump straight to `/c/<college>` or `/u/<builder>`, and generate a downloadable Post or Story card on HTML5 Canvas. |

## What it looks like

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/india-3d.png" alt="3D extruded India choropleth and leaderboard" /><br/><sub><b>3D India Choropleth</b>: extruded states shaded by registered, submitted, or posted builders</sub></td>
    <td width="50%"><img src="docs/screenshots/state-districts.png" alt="State drill-down showing districts" /><br/><sub><b>State Drill-Down</b>: zoom into any state to inspect district rankings and density</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/district-colleges.png" alt="District sub-divisions and college list" /><br/><sub><b>District & Sub-Districts</b>: tehsil/taluka outlines and campus-level college rankings</sub></td>
    <td width="50%"><img src="docs/screenshots/builder-card.png" alt="Personal shareable Builder Card" /><br/><sub><b>Builder Card</b>: Canvas-rendered Post & Story cards for every student in the challenge</sub></td>
  </tr>
</table>

<sub>Screenshots captured from the live deployment at <a href="https://buildermap.embarko.app">buildermap.embarko.app</a>.</sub>

## Features

- **3D Dotted Globe**: Fibonacci-sphere land grid rendered in Three.js, highlighting India and every country with international builders.
- **Extruded Choropleths**: Smooth GSAP-choreographed dive from the globe into 3D India states (with official boundaries) or any other country (`public/w/<ISO3>.json`), with toggles for **All Registered**, **Submitted**, and **Posted**.
- **Districts, Sub-Districts & Street Map**: Selecting an Indian state loads district and tehsil/mandal/taluka boundaries (`public/d/<state>.json`) and transitions into a styled MapLibre GL street map with clustered campus pins.
- **Instant Search & Deep Links**: Search by college name or student name, and share direct URLs with server-injected OpenGraph metadata (`/c/<college-slug>`, `/u/<person-id>`, `/s/<state-slug>`, `/x/<iso3>`).
- **Anti-Spam & Deduplication**: Filters bulk-generated placeholder accounts (`Name1`, `Name2`, ...) from rankings and hides duplicate/copy app URLs.
- **Shareable Builder Cards**: Interactive modal with avatar picker and Post/Story toggle rendered directly on HTML5 2D Canvas.

## Architecture

```mermaid
flowchart LR
  E["Embarko Challenge API<br/>/leaderboard · /community · /activity"] -->|"Every 15 min cron (/tasks/refresh)<br/>or lazy refresh (>30 min stale)"| S["Node.js Server (server.js)<br/>Zero dependencies · gzip + ETag cache"]
  D[("Prebuilt Geo & Lookup Data<br/>colleges.json · rules.json · campus.json · seed.json")] --> S
  S -->|"GET /api/data + SSR OG HTML"| B(["Browser Client (app.js)"])
  B -->|"3D Globe, States & Districts"| T["Three.js + OrbitControls + GSAP"]
  B -->|"District Street View"| M["MapLibre GL + OpenFreeMap Tiles"]
  B -->|"Shareable Post/Story PNGs"| C["HTML5 Canvas 2D"]
```

**Data refresh & request flow:**

```mermaid
sequenceDiagram
  participant Cron as Embarko Cron (*/15 * * * *)
  participant API as embarko.ai/api/challenge
  participant Srv as server.js (Node.js)
  participant UI as Browser (Three.js / MapLibre)
  Cron->>Srv: GET /tasks/refresh (Bearer CRON_SECRET)
  Srv->>API: Fetch /leaderboard, /community?page=..., /activity
  API-->>Srv: JSON payloads
  Srv->>Srv: Normalize colleges, filter bulk accounts, gzip model
  UI->>Srv: GET /api/data (If-None-Match: ETag)
  Srv-->>UI: 200 OK (gzip JSON) or 304 Not Modified
  UI->>UI: Build 3D globe, state/district meshes & search index
```

## Languages and tech stack

Only **`showmeembarko/`** runs in production; **`tools/`** is an offline build pipeline used to generate the map geometry and lookup tables.

| Layer | Languages & Technologies | Details |
|---|---|---|
| **Runtime Server** (`showmeembarko/server.js`) | **JavaScript (CommonJS)**, **Node.js (>=18)** | Single-process `node:http` server with `zlib` gzip caching, ETag handling, SSR meta-tag injection, and scheduled `/tasks/refresh` sync — **0 npm dependencies**. |
| **3D Engine & Map UI** (`showmeembarko/public/app.js`) | **JavaScript (ES Modules)**, **Three.js (WebGL)**, **OrbitControls**, **GSAP**, **MapLibre GL JS** | Client-side 3D dotted globe, extruded polygon geometry, raycast picking, damped orbit controls, GSAP camera transitions, and MapLibre GL street-level vector tiles. |
| **Markup, Styling & Graphics** (`showmeembarko/public/`) | **HTML5**, **HTML5 Canvas 2D API**, **CSS3**, **SVG** | Responsive mobile bottom-sheet / desktop panel layout (`style.css`), vector icons (`favicon.svg`), and programmatic PNG Builder Card rendering. |
| **Offline Data & Geo Pipeline** (`tools/`) | **Python 3**, **Node.js (ESM)**, **TSV**, **GeoJSON / JSON** | Python scripts (`build_*.py`, `geocode*.py`, `fetch_photos*.py`) for Douglas-Peucker polygon simplification, point-in-polygon assignment, Nominatim/GeoNames geocoding, and Wikimedia lookups; `shot.mjs` (Node + Chrome DevTools Protocol over WebSocket) for headless screenshots. |
| **Data & Hosting** | **JSON**, **Embarko (`embarko.json`)**, **OpenFreeMap / OpenStreetMap / Natural Earth / GeoNames / geoBoundaries** | Prebuilt boundary & college datasets in `data/` and `public/`, hosted on Embarko with a 15-minute cron trigger. |

## Run locally

Only **Node.js 18 or newer** is required. There is no build step and no `npm install`.

```bash
git clone https://github.com/Sai-dev313/BuilderMap.git
cd BuilderMap/showmeembarko
npm start
```

Open **`http://localhost:8080`** in your browser. On first boot, the server loads the bundled fallback snapshot (`data/seed.json`) into `.data/snapshot.json` and refreshes automatically if data is stale.

### Environment variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `8080` | HTTP port for the Node.js server |
| `DATA_DIR` | `showmeembarko/.data` | Directory where `snapshot.json` is persisted |
| `CRON_SECRET` | *(unset)* | Bearer token required by `GET /tasks/refresh` |

### Health check

```bash
curl http://localhost:8080/healthz
```

## Deploy to Embarko

1. Deploy the [`showmeembarko/`](showmeembarko/) folder (contains `package.json`, `server.js`, `embarko.json`, `data/`, and `public/`).
2. Set `CRON_SECRET` in the Embarko environment so the `*/15 * * * *` cron defined in [`showmeembarko/embarko.json`](showmeembarko/embarko.json) can authenticate `/tasks/refresh`.
3. Live deployment: **[buildermap.embarko.app](https://buildermap.embarko.app)**

## Project structure

```text
.
├── showmeembarko/                  # Live application (only folder needed at runtime)
│   ├── server.js                   # Node.js HTTP server, API sync, college matching, SSR OG tags
│   ├── package.json                # Start script (`node server.js`, Node >=18)
│   ├── embarko.json                # Embarko app ID & 15-minute /tasks/refresh cron config
│   ├── data/                       # College lookup, regex rules, OSM campus coords & seed snapshot
│   └── public/                     # Frontend (index.html, app.js, style.css, vendor/, d/, w/, *.json)
├── tools/                          # Offline Python & Node scripts for map geometry & geocoding
│   ├── build_*.py                  # India, state, district, sub-district, globe & world builders
│   ├── geocode*.py                 # College-name resolution & OSM Nominatim campus geocoder
│   ├── fetch_photos*.py            # Wikipedia & Wikidata campus image fetchers
│   ├── shot.mjs                    # Zero-dep Chrome DevTools Protocol screenshot harness
│   ├── manual.tsv                  # Hand-curated college normalization rules
│   └── raw/                        # Raw GeoNames, Natural Earth, geoBoundaries & API files
├── docs/screenshots/               # App screenshots embedded in this README
├── research/                       # Challenge competition analysis, crawls & screenshots
└── CONCEPT.md                      # Early product concept & design notes
```
