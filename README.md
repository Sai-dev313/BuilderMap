# Builder Map (`#DeployWithEmbarko`)

An interactive 3D globe and drill-down map of every student and college participating in the **Embarko Student Challenge** (`#DeployWithEmbarko`).

Spin the dotted 3D globe, dive into India (or any other participating country), drill down through **states/provinces → districts & sub-districts → street-level campus pins**, search for any college or builder, explore live challenge metrics, and generate shareable builder cards.

---

## Repository Structure

Only the **`showmeembarko/`** directory is required to run the live web application. The other folders hold offline data-generation scripts and challenge research.

```text
.
├── showmeembarko/          # Live Node.js application (zero npm dependencies)
│   ├── server.js           # Single-process HTTP server, API proxy/cache & SSR meta tags
│   ├── package.json        # Node >=18 entry point (`npm start`)
│   ├── embarko.json        # Embarko platform config & 15-minute refresh cron schedule
│   ├── data/               # Prebuilt lookup & fallback datasets used by server.js
│   │   ├── colleges.json   # Normalized college-name -> canonical college/city/state/coords
│   │   ├── rules.json      # Regex fallback rules for matching unseen college spellings
│   │   ├── campus.json     # Refined campus coordinates from OpenStreetMap (Nominatim)
│   │   └── seed.json       # Bundled fallback snapshot if upstream API is unreachable
│   └── public/             # Static frontend served directly by server.js
│       ├── index.html      # App shell, HUD, search bar, leaderboard panel & card modal
│       ├── app.js          # Three.js globe/3D extrusion + MapLibre GL street map + UI logic
│       ├── style.css       # Paper-and-ink theme & responsive mobile/desktop layout
│       ├── india.json      # Official India state polygons
│       ├── globe.json      # Dotted-globe land grid & country centroids
│       ├── countries.json  # 110m Natural Earth country outlines for globe interaction
│       ├── d/              # Per-state India district & sub-district GeoJSON-derived JSONs
│       ├── w/              # Per-country admin-1 (states/provinces) JSONs & index
│       └── vendor/         # Vendored client libs (Three.js, OrbitControls, GSAP, MapLibre GL)
├── tools/                  # Offline Python & Node scripts to build map & college data
│   ├── build_map.py        # Builds public/india.json & tools/places.json from GeoNames + India districts
│   ├── build_districts.py  # Splits India districts into public/d/<state>.json
│   ├── build_subdistricts.py # Attaches tehsil/mandal/taluka boundaries to public/d/*.json
│   ├── build_countries.py  # Builds public/countries.json (Natural Earth 110m, excluding India)
│   ├── build_globe.py      # Builds Fibonacci-sphere dotted globe data (public/globe.json)
│   ├── build_world.py      # Builds public/w/<ISO3>.json respecting India's official boundaries
│   ├── geocode.py          # Maps messy college strings via manual.tsv + places.json -> data/colleges.json
│   ├── geocode_campuses.py # Resolves real campus lat/lng via OpenStreetMap Nominatim -> data/campus.json
│   ├── fetch_photos.py     # Fetches campus photos via Wikipedia MediaWiki API
│   ├── fetch_photos_wikidata.py # Augments campus photos via Wikidata P18 / Wikimedia Commons
│   ├── shot.mjs            # Headless Chrome CDP screenshot harness (no npm deps)
│   ├── manual.tsv          # Hand-curated regex -> canonical college & place overrides
│   └── raw/                # Raw GeoNames, Natural Earth, geoBoundaries, and API dumps
├── research/               # Competition analysis, crawl data, and reference screenshots
├── CONCEPT.md              # Initial product concept and architecture notes
└── Deploy With Embarko — Student Challenge · Embarko.html (+ _files/)
```

---

## How the Project Works

### 1. Backend & Data Pipeline (`showmeembarko/server.js`)

The browser cannot query Embarko's challenge APIs directly because of cross-origin restrictions, and raw participant entries contain thousands of free-text college spellings (e.g., `"lpu"`, `"svvv"`, typos, abbreviations). `server.js` solves both in a single Node.js process with **zero external npm dependencies**:

1. **Snapshot Loading & Fallback**
   - On startup, `server.js` loads a cached snapshot from `DATA_DIR/snapshot.json` (defaults to `showmeembarko/.data/snapshot.json`), falling back to the bundled `data/seed.json` if none exists.
2. **Scheduled & Lazy Refresh (`/tasks/refresh`)**
   - `embarko.json` configures Embarko to hit `GET /tasks/refresh` every 15 minutes (`*/15 * * * *`, `Asia/Kolkata`) authenticated with `Authorization: Bearer <CRON_SECRET>`.
   - If the cached snapshot is older than 30 minutes (`STALE_MS`), incoming `/api/data` requests also trigger a background refresh lazily.
   - `refresh()` fetches three upstream endpoints from `https://embarko.ai/api/challenge`:
     - `/leaderboard` — registered builders, college text, submission flag, post count, and referral count.
     - `/community?page=N` — submitted app URLs (`*.embarko.app`), cities, social post platforms, and submission timestamps (incremental pagination, with a full re-scan every 2 hours).
     - `/activity` — live registration feed merged into the activity ticker.
3. **College Normalization & Anti-Spam Filtering (`build()`)**
   - Normalizes college text (`norm()` fixes common typos like `insitute`, `engg`, `univ`, `clg`, `tech`) and resolves it against `data/colleges.json`, falling back to regex rules in `data/rules.json`.
   - Filters out suspected bulk-created placeholder accounts (5+ single-word+number names like `Name1`, `Name2`, ...) from map counts, and suppresses duplicate/copy app URLs submitted by multiple people.
   - Attaches refined OpenStreetMap campus coordinates from `data/campus.json` when available.
   - Compiles the compact JSON payload and pre-compresses it (`gzip` level 9) with an `ETag` for fast delivery on `GET /api/data`.
4. **Deep-Link Routing & Dynamic OpenGraph Tags**
   - Serves `public/index.html` with dynamically injected `<title>`, `description`, `og:title`, and `og:description` metadata for shareable URLs:
     - `/` — Globe & India overview
     - `/c/<college-slug>` — Direct jump to a college
     - `/u/<person-id>` — Direct jump to a builder and their builder card
     - `/s/<state-slug>` — Direct jump to an Indian state
     - `/x/<iso3>` — Direct jump to a country

### 2. Frontend Experience (`showmeembarko/public/app.js`)

The frontend combines **Three.js** (with `OrbitControls` and **GSAP** animations) and **MapLibre GL** in a responsive mobile-first layout:

- **3D Dotted Globe**: Opens with a Fibonacci-sphere dotted globe centered on India, highlighting countries with international builders in gold. Users can drag to spin, pinch/scroll to zoom, or click any country to dive in.
- **3D Extruded Country & State Views**: Diving into India (or any country via `/w/<ISO3>.json`) smoothly transitions into an extruded 3D choropleth map shaded by one of three metrics:
  - **Registered** (gold ramp)
  - **Submitted** (green ramp)
  - **Posts** (indigo ramp)
- **Districts, Sub-Districts & Street Map**: Selecting an Indian state loads its districts (`public/d/<state>.json`), including tehsil/mandal/taluka boundaries. Drilling into a district transitions seamlessly into a **MapLibre GL** street map (styled in the site's paper-and-ink palette using OpenFreeMap Positron vector tiles) with clustered college pins.
- **Search, Leaderboards & Builder Cards**:
  - Instant search across colleges, states, and individual builders.
  - Ranked leaderboards by states, colleges, and top referrers, plus links to live `*.embarko.app` submissions.
  - Canvas-generated downloadable/shareable **Post** and **Story** builder cards for colleges and individual students.

### 3. Offline Data Build Pipeline (`tools/`)

The JSON assets in `showmeembarko/data/` and `showmeembarko/public/` are pre-generated offline from public geographic and API sources:

- **Boundaries**: Built using official India district boundaries (`tools/raw/748915.geojson`), geoBoundaries ADM3 sub-districts (`tools/raw/ind_adm3.geojson`), and Natural Earth 110m/10m world data (`tools/raw/ne_*.geojson`). `build_world.py` clips neighboring country regions to respect India's official boundaries.
- **Geocoding**: `geocode.py` resolves free-text college entries using hand-curated overrides in `tools/manual.tsv`, the GeoNames India gazetteer (`tools/places.json` built from `tools/raw/IN.txt`), and community city entries. `geocode_campuses.py` further refines pin coordinates via OpenStreetMap Nominatim.

---

## Running Locally

### Prerequisites
- **Node.js >= 18** (no `npm install` needed — zero third-party Node dependencies)

### Start the App

```bash
cd showmeembarko
npm start
```

The server starts on **`http://localhost:8080`** (override with `PORT=<port>`).

#### Optional Environment Variables
| Variable | Default | Description |
|---|---|---|
| `PORT` | `8080` | HTTP listening port |
| `DATA_DIR` | `showmeembarko/.data` | Directory where `snapshot.json` is cached |
| `CRON_SECRET` | *(unset)* | Bearer token required by `GET /tasks/refresh` |

#### Health Check
```bash
curl http://localhost:8080/healthz
```

---

## Deploying to Embarko

1. Deploy the `showmeembarko/` directory (which contains `package.json`, `server.js`, `embarko.json`, `data/`, and `public/`).
2. Set `CRON_SECRET` in the deployment environment so Embarko's scheduled job (`embarko.json`) can authenticate calls to `/tasks/refresh` every 15 minutes.
