/* Builder Map v7 · a floating 3D India of every builder in the Embarko Student Challenge
   Globe → any country (states/provinces) → [India: districts] → college territories → names.
   Three.js renders the scene, OrbitControls gives damped zoom/pan/rotate, GSAP choreographs every move. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';

const gsap = window.gsap;
const REF = 'https://embarko.ai/challenge?cref=RADARAA4R';
const DEADLINE = Date.parse('2026-11-30T10:30:00Z'); // 30 Nov, 4:00 PM IST
const HOST = location.host || 'buildermap.embarko.app';
const RAD = Math.PI / 180, S = 100, R = 100; // world units per radian; globe radius matches the map scale
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n || 0).toLocaleString('en-IN');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, t) => { const x = clamp((t - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const normq = s => String(s || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const isDesk = () => innerWidth >= 900;
const PY = lat => -Math.log(Math.tan(Math.PI / 4 + lat * RAD / 2));
const METRIC = { all: 'reg', sub: 'sub', post: 'post' };
const UNIT = { reg: 'builders', sub: 'submitted', post: 'posted' };
const SMALL = new Set(['of', 'and', 'the', 'for', 'in', 'at', 'de', '&']);
const AV = [['#2bb3a3', '#1f6fb2'], ['#3fb67a', '#1d7d55'], ['#8b5cf6', '#5034c4'], ['#a3a83a', '#5f6e1f'], ['#d17a45', '#8a3f1f'], ['#3b82f6', '#1e3fa8'], ['#d9468f', '#8f2563'], ['#e0574f', '#962c2c'], ['#14a3c7', '#1d5f9c'], ['#c79a2e', '#7a5a12']];
const ST_CODE = { 'Andaman and Nicobar Islands': 'AN', 'Andhra Pradesh': 'AP', 'Arunachal Pradesh': 'AR', 'Assam': 'AS', 'Bihar': 'BR', 'Chandigarh': 'CH', 'Chhattisgarh': 'CG', 'Dadra & Nagar Haveli and Daman & Diu': 'DN', 'Delhi': 'DL', 'Goa': 'GA', 'Gujarat': 'GJ', 'Haryana': 'HR', 'Himachal Pradesh': 'HP', 'Jammu and Kashmir': 'JK', 'Jharkhand': 'JH', 'Karnataka': 'KA', 'Kerala': 'KL', 'Ladakh': 'LA', 'Lakshadweep': 'LD', 'Madhya Pradesh': 'MP', 'Maharashtra': 'MH', 'Manipur': 'MN', 'Meghalaya': 'ML', 'Mizoram': 'MZ', 'Nagaland': 'NL', 'Odisha': 'OD', 'Puducherry': 'PY', 'Punjab': 'PB', 'Rajasthan': 'RJ', 'Sikkim': 'SK', 'Tamil Nadu': 'TN', 'Telangana': 'TG', 'Tripura': 'TR', 'Uttar Pradesh': 'UP', 'Uttarakhand': 'UK', 'West Bengal': 'WB' };
// sequential colour scales, light = few, deep = many (one hue per metric)
const RAMPS = {
  reg: ['#f7eed5', '#efd897', '#e3bb58', '#cc962c', '#a8741c'],
  sub: ['#e3f4ec', '#ade0c7', '#66c398', '#38a173', '#22784f'],
  post: ['#e9eafb', '#bfc1f4', '#9195ea', '#6468d6', '#4549b3'],
};
const RAMP_C = Object.fromEntries(Object.entries(RAMPS).map(([k, v]) => [k, v.map(c => new THREE.Color(c))]));
const ZERO = new THREE.Color('#fbfaf6');
function ramp(key, t) {
  const st = RAMP_C[key], x = clamp(t, 0, 1) * (st.length - 1), i = Math.min(st.length - 2, Math.floor(x));
  return st[i].clone().lerp(st[i + 1], x - i);
}
const WORLD = [ // places named on the globe
  ['North America', 48, -102, 1], ['South America', -14, -58, 1], ['Europe', 52, 15, 1], ['Africa', 6, 20, 1], ['Asia', 50, 92, 1], ['Australia', -25, 134, 1], ['Antarctica', -78, 20, 1],
  ['USA', 38, -98, 0], ['Canada', 60, -108, 0], ['Mexico', 23, -102, 0], ['Brazil', -9, -52, 0], ['Argentina', -36, -65, 0], ['UK', 54, -2, 0], ['France', 46.5, 2, 0], ['Germany', 51, 10, 0],
  ['Russia', 62, 100, 0], ['China', 34, 104, 0], ['Japan', 37, 138, 0], ['Indonesia', -2, 118, 0], ['Saudi Arabia', 24, 45, 0], ['Egypt', 26, 30, 0], ['South Africa', -29, 24, 0],
  ['Kenya', 0.5, 38, 0], ['Pakistan', 30, 69, 0], ['Nepal', 28.2, 84, 0], ['Bangladesh', 23.8, 90.3, 0], ['Sri Lanka', 7.8, 80.7, 0], ['UAE', 24, 54, 0], ['Malaysia', 4, 102, 0],
];
const IC = {
  users: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.6 3.3-5.5 6.5-5.5s5.9 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.7c2 .7 3.2 2.5 3.5 5.3"/></svg>',
  cap: '<svg viewBox="0 0 24 24"><path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11v5c3 2.5 9 2.5 12 0v-5"/></svg>',
  map: '<svg viewBox="0 0 24 24"><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2z"/><path d="M9 4v14M15 6v14"/></svg>',
  card: '<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="3"/><circle cx="12" cy="10" r="3"/><path d="M8 17c.7-1.8 2.2-2.7 4-2.7s3.3.9 4 2.7"/></svg>',
  dl: '<svg viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  ok: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg>',
  up: '<svg viewBox="0 0 24 24"><path d="M12 19V6M6.5 11.5 12 6l5.5 5.5"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
  pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
  trophy: '<svg viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>',
  crown: '<svg class="crown" viewBox="0 0 24 18"><path d="M2 15 4 4l5 5 3-7 3 7 5-5 2 11z" fill="currentColor" stroke="none"/></svg>',
  share: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>',
  copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  back: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
  ext: '<svg viewBox="0 0 24 24"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
};

// ---------------- app state ----------------
let DATA = null, GEO = null, GJ = null, WORLDC = [], WINDEX = [], NAME2ISO = new Map(), CUR = null, REGIONS = [], hoverCountry = -1, PEOPLE = [], PERSON = new Map(), STATES = [], COLLEGES = [], INDIA = [], ABROAD = [], STATE_BY = new Map(), BY_ID = new Map();
let phase = 'globe';            // globe → diving → india
let view = 'india';             // india | state | district | college
let selState = null, selDist = null, sel = null, flashName = null, hoverObj = null;
let layer = 'all', tab = 'states', navToken = 0, journeyId = 0;
let spinT = 0, tiltT = 0.5, spin = 0, tilt = 0.5, spinVel = 0, tiltVel = 0, globeDrag = null, lastGlobeTouch = performance.now() + 5000; // hold India in view for a few seconds before the idle spin
let gZoom = 1, gZoomS = 1, pinch = null; const gptrs = new Map(); // globe zoom (1 = default, smaller = closer)
const vo = { x: 0, y: 0 };      // camera view offset (px) so content sits beside panels
const key = () => METRIC[layer];

// ---------------- three.js scene ----------------
const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, 0.02, 6000);
const controls = new OrbitControls(camera, canvas);
Object.assign(controls, { enableDamping: true, dampingFactor: 0.16, screenSpacePanning: false, zoomToCursor: false, zoomSpeed: 0.55, rotateSpeed: 0.45, panSpeed: 0.7, minDistance: 2.5, maxDistance: 260, minPolarAngle: 0.1, maxPolarAngle: 1.22, enabled: false });
controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };

scene.add(new THREE.HemisphereLight(0xffffff, 0xd9d3c4, 1.35));
const sun = new THREE.DirectionalLight(0xffffff, 1.9);
sun.position.set(-55, 130, 75);
sun.castShadow = true;
sun.shadow.mapSize.set(isDesk() ? 2048 : 1024, isDesk() ? 2048 : 1024);
Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 20, far: 400 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun);
const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.ShadowMaterial({ color: 0x1a1916, opacity: 0 }));
shadowPlane.rotation.x = -Math.PI / 2; shadowPlane.position.y = -10; shadowPlane.receiveShadow = true; shadowPlane.visible = false;
scene.add(shadowPlane);

const globe = new THREE.Group(); globe.position.set(0, -R, 0); scene.add(globe);
const earth = new THREE.Group(); globe.add(earth);
const india = new THREE.Group(); india.visible = false; scene.add(india);
const distGroup = new THREE.Group(); india.add(distGroup);
const cellGroup = new THREE.Group(); india.add(cellGroup);
const qIndia = new THREE.Quaternion(); // globe base orientation (starts with India facing up)
const qTop = (lat, lon) => { const u = sphereVec(lat, lon), e = new THREE.Vector3(-Math.sin(lon * RAD), 0, -Math.cos(lon * RAD)), n = new THREE.Vector3(-Math.sin(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD), Math.sin(lat * RAD) * Math.sin(lon * RAD)); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(e, u, n.negate())).invert(); };
let globeMats = [], stateMeshes = [], DISTS = [], distMeshes = [], CELLS = [], cellMeshes = [], globeBody = null;

function dotTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 28, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const sphereVec = (lat, lon) => new THREE.Vector3(Math.cos(lat * RAD) * Math.cos(lon * RAD), Math.sin(lat * RAD), -Math.cos(lat * RAD) * Math.sin(lon * RAD));
const dotTex = dotTexture();
function pointsOf(arr, color, size, opacity, r = R * 1.003) {
  const pos = new Float32Array(arr.length / 2 * 3);
  for (let i = 0; i < arr.length; i += 2) { const v = sphereVec(arr[i], arr[i + 1]).multiplyScalar(r); pos.set([v.x, v.y, v.z], i / 2 * 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color, size, map: dotTex, transparent: true, opacity, depthWrite: false, alphaTest: 0.05, sizeAttenuation: true });
  mat.userData.base = opacity; globeMats.push(mat);
  const pts = new THREE.Points(geo, mat); pts.renderOrder = 2; // always after the sphere body
  return pts;
}
// the globe is a real map: land, sea and country borders painted onto the sphere (India from its official boundary)
const EARTH = { cv: null, tex: null };
function paintEarth(hl = -1) {
  const W = EARTH.cv.width, H = EARTH.cv.height, g = EARTH.cv.getContext('2d');
  const X = lo => (lo + 180) / 360 * W, Y = la => (90 - la) / 180 * H;
  const sea = g.createLinearGradient(0, 0, 0, H); sea.addColorStop(0, '#e4e9ea'); sea.addColorStop(0.5, '#edf1f1'); sea.addColorStop(1, '#e4e9ea');
  g.fillStyle = sea; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(26,25,22,.06)'; g.lineWidth = W / 4096; // graticule every 15°
  for (let lo = -180; lo <= 180; lo += 15) { g.beginPath(); g.moveTo(X(lo), 0); g.lineTo(X(lo), H); g.stroke(); }
  for (let la = -75; la <= 75; la += 15) { g.beginPath(); g.moveTo(0, Y(la)); g.lineTo(W, Y(la)); g.stroke(); }
  const have = new Set(ABROAD.map(c => c.st));
  const shape = rings => { g.beginPath(); for (const r of rings) { r.forEach(([lo, la], k) => k ? g.lineTo(X(lo), Y(la)) : g.moveTo(X(lo), Y(la))); g.closePath(); } };
  // soft coast shadow, then land
  g.save(); g.shadowColor = 'rgba(26,25,22,.18)'; g.shadowBlur = W / 900; g.fillStyle = '#fbfaf6';
  for (const w of WORLDC) { shape(w.rings); g.fill(); }
  g.restore();
  WORLDC.forEach((w, k) => {
    shape(w.rings);
    g.fillStyle = k === hl ? '#e2bb5c' : have.has(w.n) ? '#f2dea6' : '#fbfaf6'; g.fill();
    g.strokeStyle = k === hl ? '#8a6a20' : 'rgba(26,25,22,.32)'; g.lineWidth = (k === hl ? 2.4 : 1.1) * W / 4096; g.stroke();
  });
  // India on top, in gold, with its states lightly drawn
  // India on top in gold: one solid shape with only its outer border (states are drawn together so no inner lines show)
  g.fillStyle = '#e8c56a'; g.strokeStyle = '#8a6a20'; g.lineWidth = 3.2 * W / 4096; g.lineJoin = 'round';
  g.beginPath(); for (const s of GEO.states) for (const r of s.rings) { r.forEach(([lo, la], k) => k ? g.lineTo(X(lo), Y(la)) : g.moveTo(X(lo), Y(la))); g.closePath(); }
  g.stroke(); g.fill('nonzero');
  if (EARTH.tex) EARTH.tex.needsUpdate = true;
}
function buildGlobe(gj) {
  EARTH.cv = document.createElement('canvas'); EARTH.cv.width = isDesk() ? 4096 : 2048; EARTH.cv.height = EARTH.cv.width / 2;
  paintEarth();
  EARTH.tex = new THREE.CanvasTexture(EARTH.cv); EARTH.tex.colorSpace = THREE.SRGBColorSpace; EARTH.tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const body = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 96), new THREE.MeshStandardMaterial({ map: EARTH.tex, roughness: 0.95, transparent: true, opacity: 1 }));
  body.material.userData.base = 1; globeMats.push(body.material); body.renderOrder = 1; globeBody = body;
  earth.add(body);
  // rotate so India's centre faces +Y (up) with north pointing to -Z, matching the flat map
  const lat = 22.5, lon = 82.5;
  const u = sphereVec(lat, lon);
  const e = new THREE.Vector3(-Math.sin(lon * RAD), 0, -Math.cos(lon * RAD));
  const n = new THREE.Vector3(-Math.sin(lat * RAD) * Math.cos(lon * RAD), Math.cos(lat * RAD), Math.sin(lat * RAD) * Math.sin(lon * RAD));
  qIndia.setFromRotationMatrix(new THREE.Matrix4().makeBasis(e, u, n.clone().negate())).invert();
  setGlobeRot();
}
let hlTimer = 0;
function lightCountry(k) { // hovered / chosen country glows gold on the globe
  if (k === hoverCountry || !EARTH.cv) return;
  hoverCountry = k;
  cancelAnimationFrame(hlTimer); hlTimer = requestAnimationFrame(() => paintEarth(k));
}
function buildAbroadDots() { // builders outside India glow gold on the globe
  const arr = []; for (const c of ABROAD) arr.push(c.la, c.lo);
  if (arr.length) earth.add(pointsOf(arr, 0xb8862a, 2.6, 1, R * 1.004));
}
const yAxis = new THREE.Vector3(0, 1, 0), xAxis = new THREE.Vector3(1, 0, 0), tq = new THREE.Quaternion();
function setGlobeRot() {
  earth.quaternion.copy(qIndia).multiply(tq.setFromAxisAngle(yAxis, spin));
  globe.quaternion.setFromAxisAngle(xAxis, tilt);
}

// ---------------- India map: states ----------------
let CX = 0, CZ = 0, K = 1, WRAP = false, BOUNDS = null;
const wx = lon => (WRAP && lon < 0 ? lon + 360 : lon) * RAD * S * K - CX;
const wz = lat => PY(clamp(lat, -85, 85)) * S * K - CZ;
function makeProj(rings, target) { // centre the country and scale it so every country floats at India's size
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  const lons = rings.flatMap(r => r.map(p => p[0]));
  const wrap = Math.max(...lons) - Math.min(...lons) > 180;
  for (const r of rings) for (const [lo0, la] of r) { const lo = wrap && lo0 < 0 ? lo0 + 360 : lo0, x = lo * RAD * S, z = PY(clamp(la, -84, 84)) * S; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const k = target ? target / Math.max(x1 - x0, z1 - z0) : 1;
  return { CX: (x0 + x1) / 2 * k, CZ: (z0 + z1) / 2 * k, K: k, WRAP: wrap, BOUNDS: { w: (x1 - x0) * k, d: (z1 - z0) * k } };
}
function useProj(p) { CX = p.CX; CZ = p.CZ; K = p.K; WRAP = p.WRAP; BOUNDS = p.BOUNDS; }
const stateH = () => 1.0; // every region is the same thin slab: colour carries the data, like a real map
const distH = () => 0.7;
const cellH = () => 0.4; // college pieces sit on the district
const selH = o => clamp(Math.sqrt(Math.max(0.01, (o.bb.max.x - o.bb.min.x) * (o.bb.max.z - o.bb.min.z))) * 0.04, 0.04, 0.7); // thin at any zoom, like a printed map

const extrude = (rings, cap, side) => extrudeWorld(rings.map(r => r.map(([lo, la]) => [wx(lo), wz(la)])), cap, side);
function extrudeWorld(polys, cap, side) {
  const shapes = polys.map(r => new THREE.Shape(r.map(([x, z]) => new THREE.Vector2(x, -z))));
  const g = new THREE.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: false, curveSegments: 1 });
  g.rotateX(-Math.PI / 2); g.computeBoundingBox();
  const mesh = new THREE.Mesh(g, [cap, side]);
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.scale.y = 0.01;
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(g, 35), new THREE.LineBasicMaterial({ color: 0x1a1916, transparent: true, opacity: 0.2 }));
  mesh.add(edges);
  return { mesh, edges, bb: g.boundingBox.clone() };
}
function centroid(rings) {
  let best = rings[0], bestA = 0;
  for (const r of rings) { let a = 0; for (let i = 0; i < r.length - 1; i++) a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; if (Math.abs(a) > bestA) { bestA = Math.abs(a); best = r; } }
  // area-weighted centroid of the largest ring keeps names inside odd shapes
  let A = 0, cx = 0, cz = 0;
  for (let i = 0; i < best.length - 1; i++) {
    const x0 = wx(best[i][0]), z0 = wz(best[i][1]), x1 = wx(best[i + 1][0]), z1 = wz(best[i + 1][1]), f = x0 * z1 - x1 * z0;
    A += f; cx += (x0 + x1) * f; cz += (z0 + z1) * f;
  }
  if (Math.abs(A) < 1e-9) { cx = 0; cz = 0; for (const [lo, la] of best) { cx += wx(lo); cz += wz(la); } return { cx: cx / best.length, cz: cz / best.length, area: bestA }; }
  return { cx: cx / (3 * A), cz: cz / (3 * A), area: bestA };
}
const inGroup = new THREE.Group(); india.add(inGroup);
function buildStates(geo) {
  const proj = makeProj(geo.states.flatMap(s => s.rings), 0); useProj(proj);
  STATES = geo.states.map(s => {
    const cap = new THREE.MeshStandardMaterial({ color: ZERO, roughness: 0.92 });
    const side = new THREE.MeshStandardMaterial({ color: 0xe9e5da, roughness: 1 });
    const { mesh, edges, bb } = extrude(s.rings, cap, side);
    inGroup.add(mesh);
    const c = centroid(s.rings);
    const st = { kind: 'state', name: s.name, id: slug(s.name), code: ST_CODE[s.name] || s.name.slice(0, 2).toUpperCase(), rings: s.rings, mesh, cap, side, edges, cx: c.cx, cz: c.cz, area: c.area, bb, h: 1.2, reg: 0, sub: 0, post: 0, list: [] };
    mesh.userData.obj = st;
    return st;
  });
  stateMeshes = STATES.map(s => s.mesh);
  CUR = IN_C = { iso: 'IND', n: 'India', india: true, regions: STATES, proj, group: inGroup, la: 22.5, lo: 82.5 };
  REGIONS = STATES;
}
let IN_C = null;
const COUNTRY = new Map(); // iso → loaded country
async function loadCountry(iso) {
  if (iso === 'IND') return IN_C;
  if (COUNTRY.has(iso)) return COUNTRY.get(iso);
  const meta = WINDEX.find(w => w.iso === iso);
  let data = null;
  try { const r = await fetch(`/w/${iso}.json`); if (r.ok) data = await r.json(); } catch { }
  if (!data) { // no province data: the whole country is one region
    const w = WORLDC.find(w => w.iso === iso); if (!w) return null;
    data = { n: w.n, iso, regions: [{ n: w.n, code: iso.slice(0, 2), rings: w.rings }] };
  }
  const proj = makeProj(data.regions.flatMap(g => g.rings), Math.max(BOUNDS_IN.w, BOUNDS_IN.d));
  const keep = { CX, CZ, K, WRAP, BOUNDS }; useProj(proj);
  const group = new THREE.Group(); group.visible = false; india.add(group);
  const regions = data.regions.map(g => {
    const cap = new THREE.MeshStandardMaterial({ color: ZERO, roughness: 0.92 });
    const side = new THREE.MeshStandardMaterial({ color: 0xe9e5da, roughness: 1 });
    const { mesh, edges, bb } = extrude(g.rings, cap, side);
    group.add(mesh);
    const c = centroid(g.rings);
    const o = { kind: 'state', name: g.n, id: slug(g.n), code: g.code, rings: g.rings, mesh, cap, side, edges, cx: c.cx, cz: c.cz, area: c.area, bb, h: 1.2, reg: 0, sub: 0, post: 0, list: [] };
    mesh.userData.obj = o; return o;
  });
  useProj(keep);
  const ctry = { iso, n: data.n, india: false, regions, proj, group, la: meta ? meta.la : 0, lo: meta ? meta.lo : 0 };
  COUNTRY.set(iso, ctry);
  countryStats(ctry);
  return ctry;
}
function countryStats(ctry) { // which region is each college in, and how many builders per region
  if (ctry.india) return;
  const keep = { CX, CZ, K, WRAP, BOUNDS }; useProj(ctry.proj);
  for (const g of ctry.regions) Object.assign(g, { reg: 0, sub: 0, post: 0, list: [] });
  const fix = lo => ctry.proj.WRAP && lo < 0 ? lo + 360 : lo;
  ctry.colleges = ABROAD.filter(c => NAME2ISO.get(c.st.toLowerCase()) === ctry.iso);
  for (const c of ctry.colleges) {
    let g = ctry.regions.find(o => o.rings.some(r => inRing(fix(c.lo), c.la, r.map(([x, y]) => [fix(x), y]))));
    if (!g) { const x = wx(c.lo), z = wz(c.la); g = ctry.regions.reduce((b, o) => !b || Math.hypot(o.cx - x, o.cz - z) < Math.hypot(b.cx - x, b.cz - z) ? o : b, null); }
    c.region = g; c.iso = ctry.iso; c.x = wx(c.lo); c.z = wz(c.la);
    g.reg += c.reg; g.sub += c.sub; g.post += c.post; g.list.push(c);
  }
  ctry.reg = ctry.regions.reduce((a, g) => a + g.reg, 0); ctry.sub = ctry.regions.reduce((a, g) => a + g.sub, 0); ctry.post = ctry.regions.reduce((a, g) => a + g.post, 0);
  const rk = [...ctry.regions].sort((a, b) => b.reg - a.reg); let last = -1, r = 0;
  rk.forEach((g, i) => { if (g.reg !== last) { r = i + 1; last = g.reg; } g.rank = r; g.h = stateH(g.reg); g.list.sort((a, b) => b.reg - a.reg); });
  useProj(keep);
}
let BOUNDS_IN = null;
function useCountry(ctry) { // show this country's map and make it the one the camera, labels and picking work with
  CUR = ctry; REGIONS = ctry.regions; useProj(ctry.proj);
  for (const c of [IN_C, ...COUNTRY.values()]) c.group.visible = c === ctry;
  stateMeshes = REGIONS.map(o => o.mesh);
  for (const o of REGIONS) { o.mesh.scale.y = 0.01; o.mesh.position.y = 0; o.cap.opacity = o.side.opacity = 1; o.cap.transparent = o.side.transparent = false; o.edges.material.opacity = 0.2; }
  colorRegions(REGIONS, 0);
}
function colorRegions(list, dur = 0.6) { // choropleth by the current metric
  const k = key(), max = Math.max(1, ...list.map(o => o[k]));
  for (const o of list) {
    const c = o[k] ? ramp(k, 0.12 + 0.88 * Math.sqrt(o[k] / max)) : ZERO.clone();
    const sd = c.clone().multiplyScalar(0.88);
    gsap.to(o.cap.color, { r: c.r, g: c.g, b: c.b, duration: dur, ease: 'power2.out' });
    gsap.to(o.side.color, { r: sd.r, g: sd.g, b: sd.b, duration: dur, ease: 'power2.out' });
  }
}

// ---------------- data ----------------
function hash(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function initials(name) { const w = String(name).replace(/[^A-Za-z ]/g, ' ').trim().split(/\s+/).filter(Boolean); return !w.length ? '?' : (w.length === 1 ? w[0][0] : w[0][0] + w[w.length - 1][0]).toUpperCase(); }
function collegeMark(n) {
  const caps = n.split(/\s+/).find(w => /^[A-Z]{2,5}$/.test(w.replace(/[^A-Za-z]/g, '')) && w.length <= 5);
  if (caps) return caps.replace(/[^A-Za-z]/g, '').slice(0, 4);
  return n.split(/\s+/).filter(w => !SMALL.has(w.toLowerCase()) && /[A-Za-z]/.test(w)).map(w => w[0]).join('').slice(0, 3).toUpperCase();
}
const av = (label, seed, cls = '') => { const [a, b] = AV[hash(seed) % AV.length]; return `<span class="av ${cls}" style="--a:${a};--b:${b}">${esc(label)}</span>`; };
const dots3 = n => `<span class="dots3" title="${n} of 3 posts">${[0, 1, 2].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
const rkBadge = r => `<span class="rk ${r <= 3 ? 'r' + r : ''}">${r}</span>`;

function setData(d) {
  DATA = d;
  const keepP = { CX, CZ, K, WRAP, BOUNDS }; if (IN_C) useProj(IN_C.proj);
  const names = new Set(STATES.map(s => s.name));
  COLLEGES = d.colleges.map(c => {
    const words = c.n.replace(/[().,'’-]/g, ' ').split(/\s+/).filter(Boolean);
    return Object.assign(c, {
      india: names.has(c.st), x: wx(c.lo), z: wz(c.la),
      short: c.n.length > 26 ? c.n.slice(0, 24).replace(/\s+\S*$/, '') + '…' : c.n,
      hay: normq(`${c.n} ${c.city} ${c.st}`),
      acr: words.filter(w => !SMALL.has(w.toLowerCase())).map(w => w[0]).join('').toLowerCase(),
      mark: collegeMark(c.n), dist: null,
    });
  });
  INDIA = COLLEGES.filter(c => c.india); ABROAD = COLLEGES.filter(c => !c.india);
  BY_ID = new Map(COLLEGES.map(c => [c.id, c]));
  PEOPLE = []; PERSON = new Map();
  for (const c of COLLEGES) for (const [n, stage, refs, posts, id] of c.ppl) { const p = { id, n, stage, refs, posts, c, hay: normq(n) }; PEOPLE.push(p); if (id) PERSON.set(id, p); }
  // colleges in the same city sit on one spot: fan them out in a sunflower spiral, biggest in the middle
  const spots = new Map();
  for (const c of [...INDIA].sort((a, b) => b.reg - a.reg)) {
    const k = Math.round(c.la * 20) + ',' + Math.round(c.lo * 20);
    const i = spots.get(k) || 0; spots.set(k, i + 1);
    if (i) { const r = 0.42 * Math.sqrt(i), a = i * 2.39996; c.x += r * Math.cos(a); c.z += r * Math.sin(a); }
  }
  const rank = (arr, k, out) => { let last = -1, r = 0; arr.forEach((c, i) => { if (c[k] !== last) { r = i + 1; last = c[k]; } c[out] = r; }); };
  const byReg = [...INDIA].sort((a, b) => b.reg - a.reg);
  rank(byReg, 'reg', 'rkIn');
  STATE_BY = new Map(STATES.map(s => [s.name, Object.assign(s, { reg: 0, sub: 0, post: 0, list: [] })]));
  for (const c of byReg) { const s = STATE_BY.get(c.st); if (s) { s.reg += c.reg; s.sub += c.sub; s.post += c.post; s.list.push(c); } }
  for (const s of STATES) { rank(s.list, 'reg', 'rkSt'); s.h = stateH(s.reg); }
  rank([...STATES].sort((a, b) => b.reg - a.reg), 'reg', 'rank');
  if (sel) sel = BY_ID.get(sel.id) || null;
  if (selState && CUR && CUR.india) selState = STATE_BY.get(selState.name);
  useProj(keepP);
  for (const c of COUNTRY.values()) countryStats(c);
}

// ---------------- camera helpers ----------------
const tmpV = new THREE.Vector3(), tmpW = new THREE.Vector3();
function placeCamera(target, dist, polar, az) {
  camera.position.set(target.x + dist * Math.sin(polar) * Math.sin(az), target.y + dist * Math.cos(polar), target.z + dist * Math.sin(polar) * Math.cos(az));
  camera.lookAt(target);
}
function camSph() {
  tmpV.copy(camera.position).sub(controls.target);
  const dist = tmpV.length();
  return { dist, polar: Math.acos(clamp(tmpV.y / dist, -1, 1)), az: Math.atan2(tmpV.x, tmpV.z) };
}
function fitDist(w, d, polar) {
  const tan = Math.tan(camera.fov / 2 * RAD);
  const usableW = (innerWidth - (isDesk() && !$('#panel').hidden ? 440 : 0)) / innerWidth;
  const usableH = isDesk() ? 0.8 : clamp((innerHeight - covered() - topH()) / innerHeight, 0.25, 0.8);
  const projD = d * Math.cos(polar) + Math.min(6, Math.max(w, d) * 0.12);
  return Math.max(w / (2 * tan * camera.aspect * usableW * 0.88), projD / (2 * tan * usableH * 0.88));
}
const indiaView = () => { const polar = 0.72; // top-level view of the current country
   return { target: new THREE.Vector3(0, 3, 0), dist: fitDist(BOUNDS.w, BOUNDS.d, polar), polar, az: 0 }; };
const globeView = () => {
  const tan = Math.tan(camera.fov / 2 * RAD), ext = Math.min(1, camera.aspect);
  return { target: new THREE.Vector3(0, -R, 0), dist: R / (tan * ext * (isDesk() ? 0.52 : 1.02)), polar: 0.62, az: 0 };
};
const globeOffsetY = () => -innerHeight * (isDesk() ? 0.11 : 0.035); // globe sits over the lower half of the headline
function boxView(bb, extra = 1.3, polar = 0.8, minD = 8, maxD = 180, y = 2) {
  const w = Math.max(bb.max.x - bb.min.x, 0.02), d = Math.max(bb.max.z - bb.min.z, 0.02);
  return { target: new THREE.Vector3((bb.min.x + bb.max.x) / 2, y, (bb.min.z + bb.max.z) / 2), dist: clamp(fitDist(w * extra, d * extra, polar), minD, maxD), polar, az: camSph().az };
}
let camTween = null;
function flyTo(v, dur = 1.4, ease = 'power3.inOut') {
  camTween && camTween.kill();
  const a = camSph(), t0 = controls.target.clone();
  let daz = v.az - a.az; daz = Math.atan2(Math.sin(daz), Math.cos(daz));
  const st = { p: 0 };
  controls.enabled = false;
  camTween = gsap.to(st, {
    p: 1, duration: dur, ease,
    onUpdate() {
      const p = st.p;
      controls.target.lerpVectors(t0, v.target, p);
      placeCamera(controls.target, Math.exp(lerp(Math.log(a.dist), Math.log(v.dist), p)), lerp(a.polar, v.polar, p), a.az + daz * p);
    },
    onComplete() { if (phase === 'india') controls.enabled = true; camTween = null; },
  });
}
function setViewOffset(x, y, dur = 0.8) { gsap.to(vo, { x, y, duration: dur, ease: 'power3.inOut' }); }
function panelOffset() { // keep the map centred in the part of the screen that is not covered
  if ($('#panel').hidden) return { x: 0, y: 0 };
  return isDesk() ? { x: 210, y: 0 } : { x: 0, y: (covered() - topH()) / 2 };
}

// ---------------- the dive: globe → floating India ----------------
let diveTl = null, diveTo = null, afterGlobe = null;
function buildDive(ctry = CUR) {
  const g = globeView(), iv = indiaView();
  const st = { p: 0, t0: 0, q0: new THREE.Quaternion(), q1: qTop(ctry.la, ctry.lo) };
  diveTl = gsap.timeline({ paused: true, onComplete: enterIndia, onReverseComplete: () => { gZoom = gZoomS = st.zoom || 1; qIndia.copy(st.q0); spin = spinT = 0; tiltT = tilt; lastGlobeTouch = performance.now() + 4000; lightCountry(-1); enterGlobe(); } });
  diveTl.to(st, {
    p: 1, duration: 2.7, ease: 'power2.inOut',
    onStart() { st.q0.copy(earth.quaternion); st.t0 = tilt; st.zoom = gZoomS; },
    onUpdate() {
      const p = st.p, turn = smooth(0, 0.42, p);
      earth.quaternion.slerpQuaternions(st.q0, st.q1, turn); tilt = lerp(st.t0, 0, turn); globe.quaternion.setFromAxisAngle(xAxis, tilt);
      const k = smooth(0.15, 1, p);
      controls.target.lerpVectors(g.target, iv.target, k);
      placeCamera(controls.target, Math.exp(lerp(Math.log(g.dist * (st.zoom || 1)), Math.log(iv.dist), smooth(0.1, 1, p))), lerp(g.polar, iv.polar, k), 0);
      const fade = 1 - smooth(0.55, 0.84, p);
      for (const m of globeMats) m.opacity = m.userData.base * fade;
      globe.visible = fade > 0.001;
      india.visible = p > 0.48;
      const ia = smooth(0.52, 0.8, p);
      for (const s of REGIONS) { s.cap.transparent = s.side.transparent = ia < 1; s.cap.opacity = s.side.opacity = ia; s.edges.material.opacity = 0.2 * ia; }
      shadowPlane.material.opacity = 0.13 * smooth(0.7, 1, p);
      shadowPlane.visible = p > 0.6; // the floor would otherwise cut through the globe
      gl.style.opacity = 1 - smooth(0.05, 0.3, p);
    },
  }, 0);
  diveTl.to('#hero', { autoAlpha: 0, y: -40, duration: 0.6, ease: 'power2.in' }, 0);
  diveTl.to('#gcta', { autoAlpha: 0, y: 30, duration: 0.5, ease: 'power2.in' }, 0);
  diveTl.to(vo, { y: 0, duration: 1.7, ease: 'power2.inOut' }, 0.2);
  diveTl.add(() => riseStates(diveTl.reversed()), 1.55);
  diveTl.to(['#ctl'], { autoAlpha: 1, y: 0, duration: 0.6, ease: 'power3.out' }, 2.1);
}
function riseStates(reverse) {
  const order = [...REGIONS].sort((a, b) => b.reg - a.reg);
  order.forEach((s, i) => gsap.to(s.mesh.scale, { y: reverse ? 0.01 : s.h, duration: reverse ? 0.45 : 1.2, ease: reverse ? 'power2.in' : 'expo.out', delay: reverse ? 0 : i * 0.03, overwrite: true }));
}
async function dive(fast = false, iso = 'IND') {
  if (phase !== 'globe') return;
  if (typeof fast === 'string') { iso = fast; fast = false; }
  phase = 'diving'; document.body.classList.remove('phase-globe');
  hideTip();
  const ctry = await loadCountry(iso);
  if (!ctry) { phase = 'globe'; document.body.classList.add('phase-globe'); return toast('No map for this country yet'); }
  lightCountry(WORLDC.findIndex(w => w.iso === iso));
  gsap.killTweensOf('#gcta'); gsap.killTweensOf('#gcta > *');
  gsap.killTweensOf('#hero > *'); gsap.killTweensOf('#hero'); // stop any leftover fades before the dive takes over
  useCountry(ctry); diveTl && diveTl.kill(); buildDive(ctry);
  diveTl.timeScale(fast ? 2 : 1).play();
}
function enterIndia() {
  phase = 'india'; view = 'india';
  document.body.classList.add('phase-india');
  gsap.set('#gcta', { autoAlpha: 0 });
  controls.target.copy(indiaView().target);
  setZoomRange(indiaView());
  controls.enabled = true;
  for (const s of REGIONS) { s.cap.transparent = s.side.transparent = false; s.cap.opacity = s.side.opacity = 1; }
  renderCrumbs(); buildLabels(); renderLegend();
  setTimeout(() => ensureStreet().catch(() => {}), 1200); // warm up the street map so the first district opens quickly
  lbLimit = 20; openPanel('peek'); CUR.india ? renderHome() : renderCountry(CUR);
  if (location.pathname === '/' && !CUR.india) go('/x/' + CUR.iso.toLowerCase(), `${CUR.n} · Builder Map`);
  if (pendingRoute) { const r = pendingRoute; pendingRoute = null; r(); }
}
function backToGlobe() { journeyId++;
  if (phase !== 'india') return;
  closePanel(); resetToIndia(true);
  phase = 'diving'; document.body.classList.remove('phase-india');
  controls.enabled = false; clearLabels();
  flyTo(indiaView(), 0.6);
  setTimeout(() => { diveTl.timeScale(1.5).reverse(); }, 620);
  go('/', 'Builder Map · Embarko Student Challenge');
}
function enterGlobe() {
  phase = 'globe'; document.body.classList.add('phase-globe');
  if (afterGlobe) { const f = afterGlobe; afterGlobe = null; setTimeout(f, 150); return; } // passing through: keep the hero hidden
  gsap.killTweensOf('#hero'); gsap.killTweensOf('#gcta');
  gsap.set(['#hero > *', '#gcta > *'], { autoAlpha: 1, y: 0 }); // finish any entrance fade the dive cut short
  gsap.fromTo('#gcta', { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power3.out' });
  gl.style.opacity = 1;
  gsap.fromTo('#hero', { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.8, ease: 'power3.out' });
}

// ---------------- drill-down: state → districts → colleges ----------------
const DCACHE = new Map();
async function loadDistricts(s) {
  if (DCACHE.has(s.id)) return DCACHE.get(s.id);
  let ds = [];
  try { const r = await fetch(`/d/${s.id}.json`); if (r.ok) ds = (await r.json()).districts; } catch { }
  if (!ds.length) ds = [{ n: s.name, rings: s.rings }];
  DCACHE.set(s.id, ds); return ds;
}
function inRing(lo, la, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > la) !== (yj > la) && lo < (xj - xi) * (la - yi) / (yj - yi) + xi) c = !c; } return c; }
function buildDistricts(s, ds) {
  clearDistricts(true);
  DISTS = ds.map(d => {
    const cap = new THREE.MeshStandardMaterial({ color: ZERO, roughness: 0.92 });
    const side = new THREE.MeshStandardMaterial({ color: 0xe9e5da, roughness: 1 });
    const { mesh, edges, bb } = extrude(d.rings, cap, side);
    edges.material.opacity = 0.32;
    distGroup.add(mesh);
    const c = centroid(d.rings);
    const o = { kind: 'district', name: d.n, id: slug(d.n), state: s, rings: d.rings, mesh, cap, side, edges, bb, cx: c.cx, cz: c.cz, area: c.area, reg: 0, sub: 0, post: 0, list: [], h: 0.7, subs: d.subs || null };
    mesh.userData.obj = o; return o;
  });
  distMeshes = DISTS.map(d => d.mesh);
  // which district is each college in? (point-in-polygon on its real coordinates, nearest centroid as fallback)
  for (const c of s.list) {
    let hit = DISTS.find(d => d.rings.some(r => inRing(c.lo, c.la, r)));
    if (!hit) { const x = wx(c.lo), z = wz(c.la); hit = DISTS.reduce((b, d) => !b || Math.hypot(d.cx - x, d.cz - z) < Math.hypot(b.cx - x, b.cz - z) ? d : b, null); }
    c.dist = hit; hit.reg += c.reg; hit.sub += c.sub; hit.post += c.post; hit.list.push(c);
  }
  for (const d of DISTS) { d.h = distH(d.reg); d.list.sort((a, b) => b.reg - a.reg); }
  const rk = [...DISTS].sort((a, b) => b.reg - a.reg); rk.forEach((d, i) => d.rank = i + 1);
  colorRegions(DISTS, 0);
  rk.forEach((d, i) => gsap.to(d.mesh.scale, { y: d.h, duration: 1, ease: 'expo.out', delay: 0.25 + i * 0.025 }));
}
function clearDistricts(now) {
  const meshes = distMeshes; DISTS = []; distMeshes = [];
  for (const m of meshes) {
    const kill = () => { distGroup.remove(m); m.geometry.dispose(); m.children[0].geometry.dispose(); };
    if (now) kill(); else gsap.to(m.scale, { y: 0.01, duration: 0.4, ease: 'power2.in', onComplete: kill });
  }
}
const MUTED = new THREE.Color('#efece4'), MUTED2 = new THREE.Color('#e6e2d7');
function mute(o, on = true, dur = 0.7) { // context regions: a quiet, solid paper map with clear borders
  const c = on ? MUTED : null;
  if (c) { gsap.to(o.cap.color, { r: c.r, g: c.g, b: c.b, duration: dur }); gsap.to(o.side.color, { r: MUTED2.r, g: MUTED2.g, b: MUTED2.b, duration: dur }); }
  fadeMats(o, 1, dur); gsap.to(o.edges.material, { opacity: on ? 0.28 : (o.kind === 'district' ? 0.32 : 0.2), duration: dur });
}
function fadeMats(o, op, dur = 0.7) {
  const mats = [o.cap, o.side];
  if (op < 1) mats.forEach(m => { if (!m.transparent) { m.transparent = true; m.needsUpdate = true; } });
  gsap.to(mats, { opacity: op, duration: dur, ease: 'power2.out', overwrite: 'auto', onComplete() { if (op >= 1) mats.forEach(m => { m.transparent = false; m.needsUpdate = true; }); } });
  gsap.to(o.edges.material, { opacity: (o.kind === 'district' ? 0.32 : 0.2) * op, duration: dur });
}

async function selectState(s, opts = {}) {
  if (!s || phase !== 'india') return;
  const token = ++navToken;
  streetHide();
  sel = null; selDist = null; selState = s; view = 'state'; flashName = null; ring && clearRing();
  dropCells();
  const keepBase = !CUR.india; // other countries: the province itself stays as the base for its colleges
  for (const o of REGIONS) {
    const on = o === s;
    gsap.to(o.mesh.scale, { y: on ? (keepBase ? selH(o) : 0.01) : 0.12, duration: 0.8, ease: 'power3.inOut', overwrite: true });
    gsap.to(o.mesh.position, { y: 0, duration: 0.6 });
    if (on) fadeMats(o, keepBase ? 1 : 0); else mute(o);
  }
  lbLimit = 20; openPanel('half');
  if (!CUR.india) { // other countries: a province splits straight into its colleges
    clearDistricts(true);
    const d = { kind: 'district', name: s.name, id: s.id, state: s, rings: s.rings, bb: s.bb, cx: s.cx, cz: s.cz, area: s.area, list: s.list, reg: s.reg, sub: s.sub, post: s.post, rank: s.rank, h: 0.6, mesh: s.mesh, cap: s.cap, side: s.side, edges: s.edges, single: true };
    selDist = d; view = 'district';
    buildCells(d); streetShow(d, opts.quiet ? 0 : 1300); renderDistrict(d); renderCrumbs(); buildLabels();
    { const sv = boxView(s.bb, 1.08, 0.5, 0.2, 170, 0.6); setZoomRange(sv); if (!opts.quiet) flyTo(sv, 1.5); }
    return;
  }
  { const sv = boxView(s.bb, 1.08, 0.66, 0.5, 170, 1); setZoomRange(sv); if (!opts.quiet) flyTo(sv, 1.5); }
  const ds = await loadDistricts(s);
  if (token !== navToken) return;
  clearSubs(); buildDistricts(s, ds);
  renderState(s); renderCrumbs(); buildLabels();
  if (opts.push !== false) go('/s/' + s.id, `${s.name} · Builder Map`);
}
function selectDistrict(d, opts = {}) {
  if (!d) return;
  navToken++;
  sel = null; selDist = d; view = 'district'; ring && clearRing();
  for (const o of DISTS) { // the chosen district stays as the base; its colleges sit on it
    const on = o === d;
    gsap.to(o.mesh.scale, { y: on ? selH(o) : Math.min(0.3, selH(d) * 0.6), duration: 0.7, ease: 'power3.inOut', overwrite: true });
    gsap.to(o.mesh.position, { y: 0, duration: 0.5 });
    if (on) { fadeMats(o, 1); const p = new THREE.Color('#f5e7bf'), q = new THREE.Color('#e3cf98'); gsap.to(o.cap.color, { r: p.r, g: p.g, b: p.b, duration: 0.7 }); gsap.to(o.side.color, { r: q.r, g: q.g, b: q.b, duration: 0.7 }); gsap.to(o.edges.material, { opacity: 0.7, duration: 0.7 }); } else mute(o);
  }
  drawSubs(d);
  buildCells(d);
  lbLimit = 20; openPanel('half'); renderDistrict(d);
  const dv = boxView(d.bb, 1.06, 0.5, 0.2, 140, selH(d)); setZoomRange(dv); // seen from above, like a map, filling the screen
  if (!opts.quiet) flyTo(dv, 1.4);
  streetShow(d, opts.quiet ? 0 : 1100); // the real street map takes over (claim it first so no 3D pins become tappable)
  renderCrumbs(); buildLabels();
}
async function selectCollege(c, opts = {}) {
  if (!c) return;
  if (!c.india) {
    if (!c.region || !CUR || CUR.india || c.iso !== CUR.iso) { sel = c; openPanel('half', true); renderCollege(c); return; }
    if (!selDist || selDist.state !== c.region) await selectState(c.region, { push: false, quiet: true });
  } else {
    const s = STATE_BY.get(c.st);
    if (selState !== s || !DISTS.length) await selectState(s, { push: false, quiet: true });
    if (selState !== s) return;
    if (selDist !== c.dist) selectDistrict(c.dist, { quiet: true });
  }
  sel = c; view = 'college';
  markSelected(); pplLimit = 30; openPanel('half', true); renderCollege(c);
  if (STREET.on || STREET.pending) { streetFocus(c, opts.fast); renderCrumbs(); if (opts.push !== false) go('/c/' + c.id, `${c.n} · Builder Map`); return; }
  const cell = c.cell, dv = boxView(selDist.bb, 1.06, 0.5, 0.2, 140, 0.4); // fly close to the college's pin
  flyTo({ target: new THREE.Vector3(cell ? cell.cx : c.x, cell ? cell.base : 1, cell ? cell.cz : c.z), dist: Math.max(0.4, dv.dist * 0.28), polar: 0.5, az: camSph().az }, opts.fast ? 1.2 : 1.3);
  renderCrumbs(); buildLabels();
  if (opts.push !== false) go('/c/' + c.id, `${c.n} · Builder Map`);
}
function resetToIndia(silent) {
  navToken++; streetHide();
  sel = null; selState = null; selDist = null; flashName = null; view = 'india'; ring && clearRing();
  dropCells(); clearDistricts();
  for (const o of REGIONS) {
    gsap.to(o.mesh.scale, { y: o.h, duration: 0.9, ease: 'power3.inOut', overwrite: true, delay: 0.15 });
    gsap.to(o.mesh.position, { y: 0, duration: 0.6 });
    fadeMats(o, 1, 0.9);
  }
  colorRegions(REGIONS, 0.9); clearSubs();
  setZoomRange(indiaView());
  if (!silent) { flyTo(indiaView(), 1.4); renderCrumbs(); buildLabels(); }
}
function toIndia() { journeyId++;
  resetToIndia();
  lbLimit = 20; openPanel('peek');
  if (CUR.india) { renderHome(); go('/', 'Builder Map · Embarko Student Challenge'); }
  else { renderCountry(CUR); go('/x/' + CUR.iso.toLowerCase(), `${CUR.n} · Builder Map`); }
}
function back() { journeyId++;
  if (view === 'college') { sel = null; markSelected(); if (selDist.single) { const s = selDist.state; selState = null; selectState(s); } else selectDistrict(selDist); }
  else if (view === 'district' && selDist && selDist.single) toIndia();
  else if (view === 'district') { const s = selState; selState = null; selectState(s); }
  else if (view === 'state') toIndia();
  else closePanel();
}

// ---------------- colleges as territories: each district is split between its colleges ----------------
// Every college gets the part of the district closest to it (a Voronoi cell clipped to the district),
// so colleges read exactly like states and districts: coloured, raised and named in place.
const polyArea = p => { let a = 0; for (let i = 0; i < p.length; i++) { const [x0, z0] = p[i], [x1, z1] = p[(i + 1) % p.length]; a += x0 * z1 - x1 * z0; } return a / 2; };
function clipHalf(poly, ax, az, bx, bz) { // keep the side of the a|b bisector that holds a
  const mx = (ax + bx) / 2, mz = (az + bz) / 2, nx = bx - ax, nz = bz - az, f = p => (p[0] - mx) * nx + (p[1] - mz) * nz;
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length], fp = f(p), fq = f(q);
    if (fp <= 0) out.push(p);
    if ((fp <= 0) !== (fq <= 0)) { const t = fp / (fp - fq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
  }
  return out;
}
function clipConvex(subject, clip) { // Sutherland–Hodgman: any polygon clipped by a convex one
  let out = subject; const sgn = Math.sign(polyArea(clip)) || 1;
  for (let i = 0; i < clip.length && out.length; i++) {
    const a = clip[i], b = clip[(i + 1) % clip.length], ex = b[0] - a[0], ez = b[1] - a[1];
    const ins = p => sgn * (ex * (p[1] - a[1]) - ez * (p[0] - a[0])) >= 0;
    const inp = out; out = [];
    for (let j = 0; j < inp.length; j++) {
      const p = inp[j], q = inp[(j + 1) % inp.length], pi = ins(p), qi = ins(q);
      if (pi) out.push(p);
      if (pi !== qi) { const dx = q[0] - p[0], dz = q[1] - p[1], den = dx * ez - dz * ex; if (Math.abs(den) > 1e-12) { const t = ((a[0] - p[0]) * ez - (a[1] - p[1]) * ex) / den; out.push([p[0] + dx * t, p[1] + dz * t]); } }
    }
  }
  return out;
}
let subLines = null;
function clearSubs() { if (subLines) { distGroup.remove(subLines); subLines.geometry.dispose(); subLines = null; } }
function drawSubs(d) { // inner lines of the tehsils / mandals, clipped to the district
  clearSubs();
  if (!d.subs || d.single) return;
  const outer = d.rings, top = selH(d) + 0.012, pos = [];
  for (const sd of d.subs) for (const r of sd.rings) for (let i = 0; i < r.length - 1; i++) {
    const [a, b] = [r[i], r[i + 1]];
    if (!outer.some(o => inRing((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, o))) continue; // keep only lines inside the district
    pos.push(wx(a[0]), top, wz(a[1]), wx(b[0]), top, wz(b[1]));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  subLines = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x1a1916, transparent: true, opacity: 0 }));
  distGroup.add(subLines);
  gsap.to(subLines.material, { opacity: 0.5, duration: 0.8, delay: 0.4 });
  for (const sd of d.subs) { sd.x = wx(sd.lx); sd.z = wz(sd.ly); sd.wr = sd.rings.map(r => r.map(([lo, la]) => [wx(lo), wz(la)])); }
}
function buildCells(d) { // a pin for every college at its real location on the district map
  dropCells(true);
  const list = d.list.slice(0, 300); if (!list.length) return;
  const rings = d.rings.map(r => r.map(([lo, la]) => [wx(lo), wz(la)]));
  const inside = (x, z) => rings.some(r => inPoly(x, z, r));
  const D = Math.sqrt(rings.reduce((a, r) => a + Math.abs(polyArea(r)), 0)); d.area = D * D;
  // each college sits in the tehsil/mandal that contains its town; colleges in the same town spread across that area
  const subOf = (x, z) => d.subs && !d.single ? d.subs.find(sd => sd.wr && sd.wr.some(r => inPoly(x, z, r))) : null;
  const groups = new Map();
  for (const c of list) { const x = wx(c.lo), z = wz(c.la), sd = subOf(x, z), k = sd ? sd.n : Math.round(c.la * 100) + ',' + Math.round(c.lo * 100); if (!groups.has(k)) groups.set(k, { sd, x, z, list: [] }); groups.get(k).list.push(c); }
  const pos = new Map();
  for (const g of groups.values()) {
    const area = g.sd ? g.sd.wr.reduce((a, r) => a + Math.abs(polyArea(r)), 0) : D * D * 0.02;
    const cx = g.list.length > 1 && g.sd ? g.sd.x : g.x, cz = g.list.length > 1 && g.sd ? g.sd.z : g.z;
    const step = Math.max(Math.sqrt(area / Math.max(1, g.list.length)) * 0.5, 0.012);
    const inArea = (x, z) => g.sd ? g.sd.wr.some(r => inPoly(x, z, r)) : inside(x, z);
    g.list.forEach((c, i) => {
      let x = cx + (i ? step * Math.sqrt(i) * Math.cos(i * 2.39996) : 0), z = cz + (i ? step * Math.sqrt(i) * Math.sin(i * 2.39996) : 0);
      for (let t = 0; t < 25 && !inArea(x, z); t++) { x += (cx - x) * 0.25; z += (cz - z) * 0.25; }
      pos.set(c, [x, z, g.sd ? g.sd.n : '']);
    });
  }
  CELLS = list.map(c => {
    let [x, z, area] = pos.get(c);
    for (let t = 0; t < 25 && !inside(x, z); t++) { x += (d.cx - x) * 0.2; z += (d.cz - z) * 0.2; }
    const o = { kind: 'college', c, name: c.n, cx: x, cz: z, base: 0, reg: c.reg, sub: c.sub, post: c.post, area };
    c.cell = o; return o;
  });
  cellMeshes = [];
}
function markSelected() { buildLabels(); }
function relayout() {
  const k = key();
  if (view === 'india') colorRegions(REGIONS);
  if (DISTS.length) colorRegions(DISTS);
  renderLegend(); buildLabels(); if (STREET.on) streetData();
}
function dropCells(now) {
  for (const o of CELLS) o.c.cell = null;
  CELLS = []; cellMeshes = [];
}

// ---------------- labels pinned to 3D points ----------------
const labelsEl = $('#labels'), gl = $('#glabels');
let labels = [];   // { el, pos, pri, w, h, anchor(): y, clickable }
function clearLabels() { for (const l of labels) l.el.remove(); labels = []; }
function addLabel(html, pos, pri, cls, onClick) {
  const el = document.createElement('div'); el.className = 'lbl ' + cls; el.innerHTML = html; el.style.opacity = 0;
  if (onClick) el.addEventListener('click', () => { journeyId++; onClick(); });
  labelsEl.appendChild(el);
  const l = { el, pos, pri, w: el.offsetWidth, h: el.offsetHeight, shown: false, clickable: !!onClick };
  labels.push(l); return l;
}
let pinsAt = 0;
function buildLabels() { pinsAt = performance.now();
  clearLabels();
  if (phase !== 'india') return;
  if (view === 'india') {
    // short state codes sit inside their states
    for (const s of REGIONS) { const l = addLabel(esc(s.code), new THREE.Vector3(s.cx, 0, s.cz), s.area + s.reg * 0.01, 'pn code', () => selectState(s)); l.region = s; l.inside = true; }
  } else if (view === 'state') {
    for (const d of DISTS) { const l = addLabel(esc(d.name), new THREE.Vector3(d.cx, 0, d.cz), d.area + d.reg * 0.002, 'pn sm' + (d.reg ? '' : ' faint'), () => selectDistrict(d)); l.region = d; l.inside = true; }
  } else if (STREET.on || STREET.pending) { /* the street map draws its own names */ } else {
    const k = key(), max = Math.max(1, ...CELLS.map(o => o.c[k]));
    if (selDist && selDist.subs && !selDist.single) for (const sd of selDist.subs) { const l = addLabel(esc(sd.n), new THREE.Vector3(sd.x, 0, sd.z), 1, 'pn area', null); l.region = selDist; l.area = true; l.sub = sd; }
    for (const o of DISTS) if (o !== selDist) { const l = addLabel(esc(o.name), new THREE.Vector3(o.cx, 0, o.cz), 0.5, 'pn ctx', null); l.region = o; l.inside = true; }
    for (const o of CELLS) {
      const on = o.c === sel, col = o.c[k] ? '#' + ramp(k, 0.35 + 0.65 * Math.sqrt(o.c[k] / max)).getHexString(THREE.SRGBColorSpace) : '#b9b7ae';
      const name = o.c.n.length > 30 ? o.c.short : o.c.n;
      const l = addLabel(`<span class="pt">${esc(name)}${on ? ` <b>${fmt(o.c[k])}</b>` : ''}</span><i class="pi" style="--pc:${on ? '#1a1916' : col}">${IC.pin}</i>`,
        new THREE.Vector3(o.cx, 0, o.cz), on ? 1e9 : o.c[k] * 1000 + o.c.reg, 'pinl' + (on ? ' on' : '') + (sel && !on ? ' dim' : ''), on ? null : () => { if (performance.now() - pinsAt > 700) selectCollege(o.c); });
      l.pin = o; l.el.style.setProperty('--d', (Math.min(30, CELLS.indexOf(o)) * 25) + 'ms');
    }
  }
}
let ring = null; // the selected college's builders, orbiting its territory
function clearRing() { if (!ring) return; for (const it of ring.items) it.el.remove(); ring = null; }
function buildNameRing() { /* names now live in the panel list */ }
function buildNameRingOld(c) {
  clearRing();
  const list = c.ppl.slice(0, isDesk() ? 14 : 9);
  ring = { c, items: list.map(([n, st], i) => { const el = document.createElement('div'); el.className = `lbl nm s${st}${n === flashName ? ' flash' : ''}`; el.innerHTML = `<i></i>${esc(n)}`; el.style.opacity = 0; labelsEl.appendChild(el); return { el, i, w: el.offsetWidth, h: el.offsetHeight }; }) };
  gsap.fromTo(ring.items.map(it => it.el), { scale: 0.4 }, { scale: 1, duration: 0.6, stagger: 0.04, ease: 'back.out(2)', delay: 0.9 });
}
const projV = new THREE.Vector3();
function toScreen(v, local = true) {
  projV.copy(v); if (local) projV.add(india.position);
  projV.project(camera);
  return { x: (projV.x + 1) / 2 * innerWidth, y: (1 - projV.y) / 2 * innerHeight, z: projV.z };
}
let uiCache = { t: 0, r: [] };
function uiRects() {
  return ['.nav', '.beta', '#crumbs', '#search', '#ctl', '#panel', '#legend'].map(q => $(q)).filter(e => e && !e.hidden && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0').map(e => e.getBoundingClientRect());
}
function updateLabels(now) {
  if (!labels.length && !ring) return;
  if (now - uiCache.t > 300) uiCache = { t: now, r: uiRects() };
  const boxes = [];
  const hit = b => boxes.some(o => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
  const uiHit = b => uiCache.r.some(r => b.x0 < r.right && b.x1 > r.left && b.y0 < r.bottom && b.y1 > r.top);
  if (ring && ring.c.cell) {
    const cell = ring.c.cell, top = cell.mesh.scale.y + cell.mesh.position.y;
    const rad = clamp(Math.sqrt(cell.area) * 0.6, 0.6, 4.5), t = now * 0.00025, az = camSph().az;
    for (const it of ring.items) {
      const a = t + it.i / ring.items.length * Math.PI * 2;
      const sp = toScreen(tmpV.set(cell.cx + Math.cos(a) * rad, top + rad * 0.5, cell.cz + Math.sin(a) * rad));
      const depth = (Math.sin(a) * Math.cos(az) + Math.cos(a) * Math.sin(az) + 1) / 2; // 1 = nearest the camera
      const b = { x0: sp.x - it.w / 2, x1: sp.x + it.w / 2, y0: sp.y - it.h / 2, y1: sp.y + it.h / 2 };
      const sc = 0.82 + 0.25 * depth, op = sp.z < 1 && !uiHit(b) ? 0.35 + 0.65 * depth : 0;
      it.el.style.transform = `translate(${(sp.x - it.w / 2).toFixed(1)}px, ${(sp.y - it.h / 2).toFixed(1)}px) scale(${sc.toFixed(3)})`;
      it.el.style.opacity = op.toFixed(2); it.el.style.zIndex = Math.round(depth * 100);
      boxes.push(b);
    }
  }
  const sorted = [...labels].sort((a, b) => b.pri - a.pri);
  const top = selDist ? selDist.mesh.scale.y + selDist.mesh.position.y + 0.01 : 0;
  for (const l of sorted) if (l.area) l.pri = -1; // area names give way to pins and college names
  sorted.sort((a, b) => b.pri - a.pri);
  for (const l of sorted) {
    if (l.pin) { // pin tip sits exactly on the college's location; its name shows when there is room
      l.pos.y = top; l.pin.base = top;
      const sp = toScreen(l.pos), on = l.el.classList.contains('on');
      if (!l.sz) { // measure the three layouts once: name above, to the right, to the left of the pin
        l.sz = {};
        for (const m of ['up', 'sr', 'sl', 'dn']) { l.el.classList.remove('up', 'sr', 'sl', 'dn'); l.el.classList.add(m); l.sz[m] = [l.el.offsetWidth, l.el.offsetHeight]; }
        l.el.classList.remove('bare');
      }
      const icon = { x0: sp.x - 6, x1: sp.x + 6, y0: sp.y - 20, y1: sp.y - 2 };
      const vis = sp.z < 1 && sp.x > -40 && sp.x < innerWidth + 40 && !uiHit(icon);
      const box = m => { const [w, h] = l.sz[m]; const x0 = m === 'up' ? sp.x - w / 2 : m === 'sr' ? sp.x - 11 : sp.x - w + 11; if (m === 'dn') return { x0: sp.x - w / 2, x1: sp.x + w / 2, y0: sp.y + 1, y1: sp.y - 26 + h, m, ay: sp.y - 26 };
        return m === 'up' ? { x0, x1: x0 + w, y0: sp.y - h, y1: sp.y - 22, m } : m === 'sr' ? { x0: sp.x + 9, x1: x0 + w, y0: sp.y - h, y1: sp.y - 10, m, ax: x0 } : { x0, x1: sp.x - 9, y0: sp.y - h, y1: sp.y - 10, m, ax: x0 }; }; // name boxes exclude the pin itself
      let choice = null;
      if (vis) for (const m of on ? ['up'] : ['up', 'dn', 'sr', 'sl']) { const b = box(m); if (on || (!hit(b) && !uiHit(b))) { choice = b; break; } }
      if (vis) boxes.push(choice || icon);
      const lay = choice ? choice.m : 'up', bb = choice || box('up');
      l.el.classList.remove('up', 'sr', 'sl', 'dn'); l.el.classList.add(lay);
      l.el.classList.toggle('bare', !choice); l.el.style.zIndex = on ? 30 : choice ? 20 : 1;
      l.el.style.transform = `translate(${(bb.ax ?? bb.x0).toFixed(1)}px, ${(bb.ay ?? bb.y0).toFixed(1)}px)`;
      if (vis !== l.shown) { l.shown = vis; l.el.style.opacity = vis ? 1 : 0; l.el.style.pointerEvents = vis && l.clickable ? 'auto' : 'none'; }
      continue;
    }
    const m = l.region.mesh, y = m.scale.y + m.position.y + (l.above ? Math.max(0.5, (l.region.r || 0.5) * 2.2) : l.near ? (l.region.r || 0.3) * 0.6 : 0.02);
    if (l.area) l.inside = true;
    l.pos.y = y;
    const sp = toScreen(l.pos);
    const b = l.inside ? { x0: sp.x - l.w / 2 - 5, x1: sp.x + l.w / 2 + 5, y0: sp.y - l.h / 2 - 2, y1: sp.y + l.h / 2 + 2 } : { x0: sp.x - l.w / 2 - 3, x1: sp.x + l.w / 2 + 3, y0: sp.y - l.h - 8, y1: sp.y - 4 };
    const growing = m.scale.y < 0.02 && !l.above && !l.area && !l.el.classList.contains('ctx');
    let fits = true;
    if (l.inside) { // only show a name if it fits within its own region on screen
      const bb = l.region.bb, a = toScreen(tmpW.set(bb.min.x, y, l.pos.z)), c = toScreen(tmpW.set(bb.max.x, y, l.pos.z));
      fits = l.w < Math.abs(c.x - a.x) * 0.95;
    }
    const ok = fits && sp.z < 1 && !growing && sp.x > -50 && sp.x < innerWidth + 50 && !uiHit(b) && (l.el.classList.contains('sel') || !hit(b));
    if (ok) { boxes.push(b); l.el.style.transform = l.inside ? `translate(${(sp.x - l.w / 2).toFixed(1)}px, ${(sp.y - l.h / 2).toFixed(1)}px)` : `translate(${(sp.x - l.w / 2).toFixed(1)}px, ${(sp.y - l.h - 6).toFixed(1)}px)`; }
    if (ok !== l.shown) { l.shown = ok; l.el.style.opacity = ok ? 1 : 0; l.el.style.pointerEvents = ok && l.clickable ? 'auto' : 'none'; }
  }
}
let gLabels = [];
function abroadByCountry() {
  const m = new Map();
  for (const c of ABROAD) { const g = m.get(c.st) || { n: 0, sub: 0, list: [] }; g.n += c.reg; g.sub += c.sub; g.list.push(c); m.set(c.st, g); }
  return m;
}
function buildGlobeLabels() {
  gl.innerHTML = '';
  const abroad = abroadByCountry();
  const at = n => { const c = (GJ.countries || []).find(x => x.n === n); return c ? [c.la, c.lo] : null; };
  const items = WORLD.filter(([, , , big]) => big).map(([n, la, lo]) => ({ n, la, lo, cls: 'gl cont', html: esc(n.toUpperCase()), pri: 2 }));
  items.push({ n: 'India', la: 23, lo: 79, cls: 'gl tag india', html: `INDIA <b>${fmt(DATA.totals.placed)}</b>`, click: () => dive(), pri: 1e9 });
  // every other country gets its name in place; the ones with builders get a gold tag
  for (const w of WORLDC) {
    const g = abroad.get(w.n), size = w.area || 0;
    if (g) items.push({ n: w.n, la: w.la, lo: w.lo, cls: 'gl tag', html: `${esc(w.n.toUpperCase())} <b>${fmt(g.n)}</b>`, click: () => dive(w.iso), pri: 1e8 + g.n });
    else items.push({ n: w.n, la: w.la, lo: w.lo, cls: 'gl cn' + (size > 300 ? ' big' : ''), html: esc(w.n), click: () => dive(w.iso), pri: 10 + size });
  }
  for (const [n, g] of abroad) if (!WORLDC.some(w => w.n === n)) { const p = at(n) || [g.list[0].la, g.list[0].lo]; items.push({ n, la: p[0], lo: p[1], cls: 'gl tag', html: `${esc(n.toUpperCase())} <b>${fmt(g.n)}</b>`, pri: 1e8 }); }
  const pri = (c, it) => it.pri;
  gLabels = items.map(it => {
    const el = document.createElement(it.click ? 'button' : 'div'); el.className = it.cls; el.innerHTML = it.html; gl.appendChild(el);
    if (it.click) el.addEventListener('click', e => { e.stopPropagation(); it.click(); });
    return { el, pri: pri(it.cls, it), click: !!it.click, v: sphereVec(it.la, it.lo).multiplyScalar(R * 1.012), w: el.offsetWidth, h: el.offsetHeight };
  }).sort((a, b) => b.pri - a.pri);
}
const gC = new THREE.Vector3(), nV = new THREE.Vector3(), cV = new THREE.Vector3();
function updateGlobeLabels() {
  if (!globe.visible || phase === 'india') return;
  earth.updateWorldMatrix(true, false);
  globe.getWorldPosition(gC);
  const boxes = [];
  for (const l of gLabels) {
    tmpW.copy(l.v).applyMatrix4(earth.matrixWorld);
    const f = nV.copy(tmpW).sub(gC).normalize().dot(cV.copy(camera.position).sub(tmpW).normalize());
    const sp = toScreen(tmpW, false);
    const b = { x0: sp.x - l.w / 2 - 4, x1: sp.x + l.w / 2 + 4, y0: sp.y - l.h / 2 - 2, y1: sp.y + l.h / 2 + 2 };
    const clash = f > 0.1 && boxes.some(o => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
    if (f > 0.1 && !clash) boxes.push(b);
    const op = clash ? 0 : smooth(0.1, 0.4, f);
    l.el.style.opacity = op.toFixed(2);
    l.el.style.pointerEvents = l.click && op > 0.5 && phase === 'globe' ? 'auto' : 'none';
    l.el.style.transform = `translate(${(sp.x - l.w / 2).toFixed(1)}px, ${(sp.y - l.h / 2).toFixed(1)}px) scale(${(0.85 + 0.15 * op).toFixed(3)})`;
  }
}
// what is under the pointer on the globe? (only India dives in)
const inPoly = (lo, la, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > la) !== (yj > la) && lo < (xj - xi) * (la - yi) / (yj - yi) + xi) c = !c; } return c; };
function globeLatLon(x, y) {
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const h = globeBody && ray.intersectObject(globeBody, false)[0];
  if (!h) return null;
  const p = earth.worldToLocal(h.point.clone()).normalize();
  return { la: Math.asin(clamp(p.y, -1, 1)) / RAD, lo: Math.atan2(-p.z, p.x) / RAD };
}
function countryAt(x, y) { // index into WORLDC of the country under the pointer (India handled separately), or -1
  const g = globeLatLon(x, y); if (!g) return -1;
  for (let i = 0; i < WORLDC.length; i++) { const w = WORLDC[i]; if (g.lo < w.x0 || g.lo > w.x1 || g.la < w.y0 || g.la > w.y1) continue; if (w.rings.some(r => inPoly(g.lo, g.la, r))) return i; }
  return -1;
}
function onIndia(x, y) {
  const g = globeLatLon(x, y); if (!g) return false;
  const tol = isDesk() ? 0.8 : 1.6;
  for (const [dl, dn] of [[0, 0], [tol, 0], [-tol, 0], [0, tol], [0, -tol]])
    for (const s of GEO.states) if (s.rings.some(r => inPoly(g.lo + dn, g.la + dl, r))) return true;
  return false;
}

// ---------------- street map inside a district (OpenStreetMap via MapLibre, styled in our theme) ----------------
const STREET = { map: null, on: false, pending: 0, d: null, ready: null, shownAt: 0 };
const ml = () => window.maplibregl;
function streetPad() { // keep the district clear of the panel and the top bar
  const top = topH() + 12;
  const p = isDesk() && !panel.hidden ? { top, bottom: 30, left: 30, right: 440 } : { top, bottom: covered() + 16, left: 16, right: 16 };
  const room = innerHeight - p.top - p.bottom; if (room < 120) p.bottom = Math.max(16, innerHeight - p.top - 120); // never squeeze the map to nothing
  return p;
}
async function streetStyle() {
  const st = await fetch('https://tiles.openfreemap.org/styles/positron').then(r => r.json());
  for (const l of st.layers) { // repaint OpenStreetMap in the paper-and-ink palette
    const id = l.id, p = l.paint = l.paint || {};
    if (l.type === 'background') p['background-color'] = '#f5f4f0';
    else if (/water/.test(id) && l.type === 'fill') p['fill-color'] = '#dfe7e9';
    else if (/water/.test(id) && l.type === 'line') p['line-color'] = '#cfdadd';
    else if (/park|wood|grass|landcover/.test(id) && l.type === 'fill') { p['fill-color'] = '#e7ebdc'; p['fill-opacity'] = 0.7; }
    else if (/building/.test(id) && l.type === 'fill') { p['fill-color'] = '#ebe7dc'; p['fill-outline-color'] = '#dcd6c8'; }
    else if (/landuse|residential/.test(id) && l.type === 'fill') p['fill-color'] = '#efece4';
    else if (/boundary/.test(id) && l.type === 'line') p['line-color'] = '#bdb7a8';
    else if (/highway|road|street|bridge|tunnel/.test(id) && l.type === 'line') { if (!/casing/.test(id)) p['line-color'] = /motorway|trunk|primary/.test(id) ? '#f3e2b5' : '#ffffff'; else p['line-color'] = '#ddd6c6'; }
    else if (l.type === 'symbol') { p['text-color'] = /place|city|town|village|suburb/.test(id) ? '#3b3a36' : '#6b6a64'; p['text-halo-color'] = '#f5f4f0'; }
  }
  st.glyphs = 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf';
  return st;
}
function pinImage(fill, stroke, size) { // a location pin, drawn once and tinted
  const c = document.createElement('canvas'), w = size, h = Math.round(size * 1.3); c.width = w * 2; c.height = h * 2;
  const g = c.getContext('2d'); g.scale(2, 2);
  g.beginPath(); g.moveTo(w / 2, h - 1); g.bezierCurveTo(w * 0.1, h * 0.55, 1, h * 0.38, 1, w / 2 - 1 + 0);
  g.arc(w / 2, w / 2, w / 2 - 1, Math.PI, 0); g.bezierCurveTo(w - 1, h * 0.38, w * 0.9, h * 0.55, w / 2, h - 1); g.closePath();
  g.fillStyle = fill; g.fill(); g.lineWidth = 1.6; g.strokeStyle = stroke; g.stroke();
  g.beginPath(); g.arc(w / 2, w / 2, w * 0.18, 0, Math.PI * 2); g.fillStyle = '#fff'; g.fill();
  return { width: w * 2, height: h * 2, data: g.getImageData(0, 0, w * 2, h * 2).data };
}
function ensureStreet() {
  if (STREET.ready) return STREET.ready;
  STREET.ready = (async () => {
    const el = $('#street');
    const map = new (ml().Map)({ container: el, style: await streetStyle(), attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false, maxZoom: 18.5, fadeDuration: 150 });
    map.touchZoomRotate.disableRotation();
    STREET.map = map;
    await new Promise(r => map.once('load', r));
    el.querySelectorAll('.maplibregl-compact-show').forEach(x => x.classList.remove('maplibregl-compact-show'));
    map.addImage('pin', pinImage('#ffffff', '#1a1916', 22), { sdf: false, pixelRatio: 2 });
    map.addImage('pin-sdf', pinImage('#000', '#000', 22), { sdf: true, pixelRatio: 2 });
    map.addSource('mask', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addSource('dist', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addSource('subs', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addSource('colleges', { type: 'geojson', data: { type: 'FeatureCollection', features: [] }, cluster: true, clusterRadius: 42, clusterMaxZoom: 16 });
    map.addSource('selpt', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'mask', type: 'fill', source: 'mask', paint: { 'fill-color': '#f5f4f0', 'fill-opacity': 0.78 } });
    map.addLayer({ id: 'subs', type: 'line', source: 'subs', filter: ['==', ['get', 'kind'], 'line'], paint: { 'line-color': '#9c7a2c', 'line-width': 1.1, 'line-dasharray': [3, 2], 'line-opacity': 0.55 } });
    map.addLayer({ id: 'dist', type: 'line', source: 'dist', paint: { 'line-color': '#b8862a', 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 2.5, 14, 4] } });
    map.addLayer({ id: 'sub-names', type: 'symbol', source: 'subs', layout: { 'symbol-placement': 'point', 'text-field': ['upcase', ['get', 'n']], 'text-font': ['Noto Sans Bold'], 'text-size': 11, 'text-letter-spacing': 0.12, 'text-allow-overlap': false }, paint: { 'text-color': '#8a6a20', 'text-halo-color': '#f5f4f0', 'text-halo-width': 1.5 }, filter: ['==', ['get', 'kind'], 'label'] });
    // nearby colleges group into a numbered bubble that splits apart as you zoom in
    map.addLayer({ id: 'clusters', type: 'circle', source: 'colleges', filter: ['has', 'point_count'], paint: {
      'circle-color': '#e2bb5c', 'circle-stroke-color': '#1a1916', 'circle-stroke-width': 2,
      'circle-radius': ['interpolate', ['linear'], ['get', 'point_count'], 2, 15, 10, 21, 40, 30] } });
    map.addLayer({ id: 'cluster-n', type: 'symbol', source: 'colleges', filter: ['has', 'point_count'], layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-font': ['Noto Sans Bold'], 'text-size': 13, 'text-allow-overlap': true }, paint: { 'text-color': '#1a1916' } });
    map.on('click', 'clusters', async e => { if (performance.now() - (STREET.shownAt || 0) < 700) return;
      const f = e.features[0], z = await map.getSource('colleges').getClusterExpansionZoom(f.properties.cluster_id);
      map.easeTo({ center: f.geometry.coordinates, zoom: z + 0.3, duration: 700, padding: streetPad() });
    });
    map.on('mouseenter', 'clusters', () => map.getCanvas().style.cursor = 'pointer');
    map.on('mouseleave', 'clusters', () => map.getCanvas().style.cursor = '');
    map.addLayer({ id: 'colleges', type: 'symbol', source: 'colleges', filter: ['!', ['has', 'point_count']], layout: {
      'icon-image': 'pin-sdf', 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'icon-size': ['interpolate', ['linear'], ['zoom'], 9, 0.85, 15, 1.25] },
      paint: { 'icon-color': ['get', 'col'], 'icon-opacity': ['case', ['get', 'exact'], 1, 0.75] } });
    map.addLayer({ id: 'college-names', type: 'symbol', source: 'colleges', filter: ['!', ['has', 'point_count']], layout: {
      'text-field': ['get', 'n'], 'text-font': ['Noto Sans Bold'], 'text-size': ['interpolate', ['linear'], ['zoom'], 9, 11, 15, 13.5], 'text-anchor': 'top', 'text-offset': [0, 0.25],
      'text-variable-anchor': ['top', 'bottom', 'left', 'right'], 'text-radial-offset': 0.9, 'text-optional': true, 'text-max-width': 12, 'symbol-sort-key': ['-', 0, ['get', 'v']] },
      paint: { 'text-color': '#1a1916', 'text-halo-color': '#ffffff', 'text-halo-width': 2 } });
    map.addLayer({ id: 'college-sel', type: 'symbol', source: 'selpt', layout: {
      'icon-image': 'pin-sdf', 'icon-anchor': 'bottom', 'icon-allow-overlap': true, 'icon-size': 1.6, 'text-field': ['get', 'n'], 'text-font': ['Noto Sans Bold'], 'text-size': 14, 'text-anchor': 'top', 'text-offset': [0, 0.3], 'text-allow-overlap': true },
      paint: { 'icon-color': '#1a1916', 'text-color': '#1a1916', 'text-halo-color': '#f6ecd2', 'text-halo-width': 3 } });
    map.on('click', 'colleges', e => { // a deliberate tap on a pin only: not while the district is still opening, not at the end of a drag
      if (performance.now() - STREET.shownAt < 900) return;
      const id = e.features[0].properties.id, c = BY_ID.get(id); if (c) { journeyId++; selectCollege(c); }
    });
    map.on('mouseenter', 'colleges', () => map.getCanvas().style.cursor = 'pointer');
    map.on('mouseleave', 'colleges', () => map.getCanvas().style.cursor = '');
    return map;
  })();
  return STREET.ready;
}
const ringsOf = d => d.rings.map(r => { const q = r.map(p => [p[0], p[1]]); if (q[0][0] !== q[q.length - 1][0] || q[0][1] !== q[q.length - 1][1]) q.push(q[0]); return q; });
function streetData() {
  const map = STREET.map, d = STREET.d; if (!map || !d) return;
  const k = key(), list = d.list, max = Math.max(1, ...list.map(c => c[k]));
  // colleges without a known campus sit around their town (shown slightly faded)
  const byTown = new Map();
  const feats = list.map(c => {
    let lo = c.lo, la = c.la, exact = false;
    if (c.campus) { la = c.campus[0]; lo = c.campus[1]; exact = true; }
    else { const t = Math.round(c.la * 50) + ',' + Math.round(c.lo * 50), i = byTown.get(t) || 0; byTown.set(t, i + 1); const r = 0.006 * Math.sqrt(i), a = i * 2.39996; lo += r * Math.cos(a); la += r * Math.sin(a); }
    const col = c[k] ? '#' + ramp(k, 0.35 + 0.65 * Math.sqrt(c[k] / max)).getHexString(THREE.SRGBColorSpace) : '#b9b7ae';
    return { type: 'Feature', geometry: { type: 'Point', coordinates: [lo, la] }, properties: { id: c.id, n: c.n, v: c[k] * 1000 + c.reg, col, exact } };
  });
  map.getSource('colleges').setData({ type: 'FeatureCollection', features: feats });
  STREET.pos = new Map(feats.map(f => [f.properties.id, f.geometry.coordinates]));
}
function streetFit(d, dur = 0) {
  const map = STREET.map; if (!map) return;
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const r of d.rings) for (const [x, y] of r) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  // stay around this district, with room enough that a tall phone screen never forces a zoom-in
  const dx = (x1 - x0) * 2 + 0.1, dy = (y1 - y0) * 2 + 0.1, lock = () => map.setMaxBounds([[x0 - dx, y0 - dy], [x1 + dx, y1 + dy]]);
  map.setMaxBounds(null);
  map.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); // flyTo/easeTo remember their padding; clear it so this fit is exact
  map.fitBounds([[x0, y0], [x1, y1]], { padding: streetPad(), duration: dur, maxZoom: 13 });
  if (dur) map.once('moveend', lock); else lock();
}
function streetClearSel() {
  if (STREET.pop) { STREET.pop.remove(); STREET.pop = null; }
  if (STREET.map && STREET.map.getSource('selpt')) STREET.map.getSource('selpt').setData({ type: 'FeatureCollection', features: [] });
}
async function streetShow(d, delay) {
  if (STREET.on && STREET.d && STREET.d.id === d.id && STREET.d.single === d.single) { // already on this district: just zoom back out to it
    STREET.d = d; streetClearSel(); streetData(); streetFit(d, 1000); buildLabels(); return;
  }
  const token = navToken;
  STREET.pending = 1; STREET.d = d;
  let map; try { map = await ensureStreet(); } catch (e) { console.warn('street map unavailable', e); STREET.pending = 0; buildLabels(); return; }
  if (token !== navToken && !(selDist === d)) return;
  await new Promise(r => setTimeout(r, delay));
  if (selDist !== d) return;
  const el = $('#street'); el.hidden = false; map.resize();
  const world = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
  const subsR = !d.single && d.subs ? d.subs.flatMap(sd => sd.rings) : null;
  if (subsR) { // the mandals are drawn in much more detail than the district outline: build the border from their outer edges
    const close = r => (r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) ? r : [...r, r[0]];
    const outer = [];
    for (const r of subsR) for (let i = 0; i < r.length - 1; i++) {
      const [a, b] = [r[i], r[(i + 1) % r.length]], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
      const nx = -dy / L * 0.004, ny = dx / L * 0.004;
      const inA = subsR.some(q => inRing(mx + nx, my + ny, q)), inB = subsR.some(q => inRing(mx - nx, my - ny, q));
      if (inA !== inB) outer.push([a, b]);
    }
    map.getSource('mask').setData({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [world, ...subsR.map(close)] } });
    map.getSource('dist').setData({ type: 'Feature', geometry: { type: 'MultiLineString', coordinates: outer } });
  } else {
    map.getSource('mask').setData({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [world, ...ringsOf(d)] } });
    map.getSource('dist').setData({ type: 'Feature', geometry: { type: 'Polygon', coordinates: ringsOf(d) } });
  }
  const subs = (d.subs || []).flatMap(sd => [
    ...sd.rings.map(r => ({ type: 'Feature', properties: { kind: 'line' }, geometry: { type: 'LineString', coordinates: r } })),
    { type: 'Feature', properties: { kind: 'label', n: sd.n }, geometry: { type: 'Point', coordinates: [sd.lx, sd.ly] } }]);
  map.getSource('subs').setData({ type: 'FeatureCollection', features: d.single ? [] : subs });
  streetData();
  streetClearSel();
  streetFit(d);
  gsap.fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.6, ease: 'power2.out' });
  STREET.on = true; STREET.pending = 0; STREET.shownAt = performance.now(); buildLabels();
  document.body.classList.add('street');
  if (view === 'college' && sel && (sel.dist === d || sel.region === d.state)) streetFocus(sel, true); // only when a college was already chosen
}
function streetFocus(c, fast) {
  const map = STREET.map; if (!map) return;
  if (!STREET.on) { setTimeout(() => streetFocus(c, fast), 300); return; }
  const at = STREET.pos && STREET.pos.get(c.id); if (!at) return;
  map.getSource('selpt').setData({ type: 'Feature', geometry: { type: 'Point', coordinates: at }, properties: { n: c.n } });
  map.flyTo({ center: at, zoom: c.campus ? 16 : 14, padding: streetPad(), duration: fast ? 900 : 1600, essential: true });
  if (STREET.pop) STREET.pop.remove();
  if (false) { // (college photos removed)
    const div = document.createElement('div'); div.className = 'ppop';
    div.innerHTML = `<img src="${esc(c.img)}" alt=""><b>${esc(c.short)}</b>`;
    STREET.pop = new (ml().Popup)({ closeButton: false, offset: [0, -36], anchor: 'bottom', maxWidth: '220px', className: 'ppop-wrap' }).setLngLat(at).setDOMContent(div).addTo(map);
  }
}
function streetHide() {
  if (!STREET.on && !STREET.pending) return;
  STREET.on = false; STREET.pending = 0; STREET.d = null;
  if (STREET.pop) { STREET.pop.remove(); STREET.pop = null; }
  document.body.classList.remove('street');
  const el = $('#street'); gsap.to(el, { autoAlpha: 0, duration: 0.4, onComplete: () => { el.hidden = true; } });
}

// ---------------- picking, hover, clicks ----------------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pick(x, y) {
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (view === 'district' || view === 'college') return null; // colleges are picked by their pins
  if (view === 'state') { const h = distMeshes.length && ray.intersectObjects(distMeshes, false)[0]; return h ? { district: h.object.userData.obj } : null; }
  const h = ray.intersectObjects(stateMeshes, false)[0];
  return h ? { state: h.object.userData.obj } : null;
}
let down = null, hintShown = false;
canvas.addEventListener('pointerdown', e => { journeyId++;
  down = { x: e.clientX, y: e.clientY, t: performance.now() };
  if (phase === 'globe') {
    try { canvas.setPointerCapture(e.pointerId); } catch { }
    gptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gptrs.size === 1) { globeDrag = { x: e.clientX, y: e.clientY, s: spinT, tl: tiltT, lx: e.clientX, ly: e.clientY, lt: performance.now() }; spinVel = tiltVel = 0; }
    else if (gptrs.size === 2) { const [a, b] = [...gptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: gZoom }; globeDrag = null; down = null; }
  } else canvas.classList.add('dragging');
});
canvas.addEventListener('pointermove', e => {
  if (phase === 'globe') {
    if (gptrs.has(e.pointerId)) gptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && gptrs.size === 2) { const [a, b] = [...gptrs.values()]; gZoom = clamp(pinch.z * pinch.d / Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)), 0.45, 1.35); lastGlobeTouch = performance.now(); return; }
    if (globeDrag) { // drag the globe freely: sideways spins it all the way round, up/down tilts it
      const now = performance.now(), sens = 2.3 / Math.min(innerWidth, innerHeight) * gZoomS; // slower: the globe follows your finger gently
      spinT = globeDrag.s + (e.clientX - globeDrag.x) * sens;
      tiltT = globeDrag.tl + (e.clientY - globeDrag.y) * sens; // no limit: roll it over the poles too
      const dt = Math.max(1, now - globeDrag.lt);
      spinVel = clamp((e.clientX - globeDrag.lx) / dt * sens, -0.004, 0.004); tiltVel = clamp((e.clientY - globeDrag.ly) / dt * sens, -0.004, 0.004); // radians per ms, capped
      globeDrag.lx = e.clientX; globeDrag.ly = e.clientY; globeDrag.lt = now; lastGlobeTouch = now;
      return;
    }
    if (e.pointerType === 'mouse') globeHover(e.clientX, e.clientY);
    return;
  }
  if (phase === 'india' && e.pointerType === 'mouse' && !e.buttons) hover(e.clientX, e.clientY);
});
addEventListener('pointerup', e => {
  canvas.classList.remove('dragging');
  gptrs.delete(e.pointerId);
  if (gptrs.size < 2) pinch = null;
  if (phase === 'globe' && globeDrag && !gptrs.size) globeDrag = null;
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), quick = performance.now() - down.t < 450;
  const onCanvas = e.target === canvas;
  down = null;
  if (moved > 6 || !quick || !onCanvas) return;
  if (phase === 'globe') {
    if (onIndia(e.clientX, e.clientY)) return dive();
    const k = countryAt(e.clientX, e.clientY);
    if (k >= 0) { lightCountry(k); return dive(WORLDC[k].iso); }
    if (!hintShown) { hintShown = true; toast('Tap any country to dive in'); }
    return;
  }
  if (phase !== 'india') return;
  const h = pick(e.clientX, e.clientY);
  if (h && h.college) selectCollege(h.college);
  else if (h && h.district) selectDistrict(h.district);
  else if (h && h.state) selectState(h.state);
});
addEventListener('pointercancel', e => { gptrs.delete(e.pointerId); pinch = null; globeDrag = null; });
canvas.addEventListener('pointerleave', () => { hideTip(); setHover(null); });
function globeHover(x, y) {
  if (onIndia(x, y)) {
    lightCountry(-1);
    $('#tip').innerHTML = `<b>India</b><span>${fmt(DATA.totals.placed)} builders on the map · click to dive in</span>`;
    return showTip(x, y), document.body.classList.add('hovering');
  }
  const k = countryAt(x, y);
  if (k < 0) { lightCountry(-1); return hideTip(); }
  const w = WORLDC[k], g = abroadByCountry().get(w.n);
  lightCountry(k);
  $('#tip').innerHTML = `<b>${esc(w.n)}</b><span>${g ? `${fmt(g.n)} builder${g.n === 1 ? '' : 's'} · ` : 'No builders yet · '}click to dive in</span>`;
  showTip(x, y); document.body.classList.add('hovering');
}
function hover(x, y) {
  const h = pick(x, y), tip = $('#tip'), k = key();
  let obj = null;
  if (h && h.college) { const c = h.college; obj = h.cell; tip.innerHTML = `<b>${esc(c.n)}</b><span>${fmt(c.reg)} builders · ${fmt(c.sub)} submitted · ${fmt(c.post)} posted</span>`; }
  else if (h && h.district) { const d = h.district; obj = d; tip.innerHTML = `<b>${esc(d.name)}</b><span>${fmt(d[k])} ${UNIT[k]} · ${fmt(d.list.length)} college${d.list.length === 1 ? '' : 's'}</span>`; }
  else if (h && h.state && view === 'india') { const s = h.state; obj = s; tip.innerHTML = `<b>${esc(s.name)}</b><span>${fmt(s[k])} ${UNIT[k]} · ${s.reg ? `#${s.rank} in ${esc(CUR.n)} · ` : ''}${fmt(s.list.length)} college${s.list.length === 1 ? '' : 's'}</span>`; }
  else { hideTip(); setHover(null); return; }
  showTip(x, y); setHover(obj); document.body.classList.add('hovering');
}
function setHover(o) { // hover only darkens the outline: nothing moves
  if (hoverObj === o) return;
  if (hoverObj) gsap.to(hoverObj.edges.material, { opacity: hoverObj.kind === 'college' ? (hoverObj.c === sel ? 1 : 0.55) : hoverObj.kind === 'district' ? 0.32 : 0.2, duration: 0.2 });
  hoverObj = o;
  if (o) gsap.to(o.edges.material, { opacity: 1, duration: 0.2 });
}
function showTip(x, y) { const t = $('#tip'); t.style.left = x + 'px'; t.style.top = y + 'px'; t.hidden = false; }
function hideTip() { $('#tip').hidden = true; document.body.classList.remove('hovering'); }

// scroll: on the globe it zooms the globe (no automatic dive); zooming all the way out of India returns to the globe
let wheelAcc = 0, wheelT = 0;
canvas.addEventListener('wheel', () => { zoomIntent = performance.now(); }, { passive: true });
canvas.addEventListener('touchmove', e => { if (e.touches.length === 2) zoomIntent = performance.now(); }, { passive: true });
canvas.addEventListener('wheel', e => {
  const now = performance.now(); if (now - wheelT > 400) wheelAcc = 0; wheelT = now;
  if (phase === 'globe') { e.preventDefault(); e.stopImmediatePropagation(); gZoom = clamp(gZoom * Math.exp(clamp(e.deltaY, -60, 60) * (e.ctrlKey ? 0.006 : 0.0007)), 0.45, 1.35); lastGlobeTouch = now; return; }
  if (phase === 'diving') { e.preventDefault(); e.stopImmediatePropagation(); return; }
  if (view === 'india' && e.deltaY > 0 && camSph().dist >= controls.maxDistance * 0.97) { wheelAcc += e.deltaY; if (wheelAcc > 260) { wheelAcc = 0; backToGlobe(); } }
}, { capture: true, passive: false });

// ---------------- panel: side panel on desktop, bottom sheet on phones ----------------
const panel = $('#panel'), body = $('#panel-body');
let sheet = 'peek', lbLimit = 20, pplLimit = 30;
const topH = () => $('.nav').getBoundingClientRect().bottom;
const peekPx = () => { const t = $('.p-top'); return (t ? t.offsetTop + t.offsetHeight : 150) + 64; };
const sheetPct = st => { const h = panel.offsetHeight || innerHeight * 0.9; return st === 'min' ? 100 : st === 'full' ? 0 : st === 'half' ? 46 : clamp((h - peekPx()) / h * 100, 0, 100); };
function covered() { if (panel.hidden || isDesk()) return 0; const h = panel.offsetHeight || innerHeight * 0.9; return h * (1 - sheetPct(sheet) / 100); }
function setSheet(st, dur = 0.45) {
  if (isDesk() || panel.hidden) return;
  sheet = st; document.body.classList.toggle('sheet-min', st === 'min');
  gsap.to(panel, { yPercent: sheetPct(st), duration: dur, ease: 'power3.out', overwrite: true, onComplete: () => { if (STREET.on && STREET.d) sel && STREET.pos && STREET.pos.get(sel.id) ? streetFocus(sel, true) : streetFit(STREET.d, 500); } });
  const o = panelOffset(); setViewOffset(o.x, o.y); uiCache.t = 0;
}
function openPanel(st, force) { // on phones, a leaderboard the user hid stays hidden; only a college opens it again (force)
  const keepHidden = !isDesk() && sheet === 'min' && !force;
  if (keepHidden) {
    if (panel.hidden) { panel.hidden = false; gsap.set(panel, { yPercent: 100 }); document.body.classList.add('sheet-min'); uiCache.t = 0; }
    return;
  }
  if (panel.hidden) {
    panel.hidden = false;
    if (isDesk()) gsap.fromTo(panel, { x: 440, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.6, ease: 'power3.out' });
    else { sheet = st || 'peek'; document.body.classList.toggle('sheet-min', sheet === 'min'); gsap.fromTo(panel, { yPercent: 100 }, { yPercent: sheetPct(sheet), duration: 0.55, ease: 'power3.out', overwrite: true }); }
    const o = panelOffset(); setViewOffset(o.x, o.y); uiCache.t = 0;
  } else if (st) setSheet(st);
}
function closePanel() {
  if (panel.hidden) return;
  const done = () => { panel.hidden = true; uiCache.t = 0; document.body.classList.remove('sheet-min'); };
  if (isDesk()) gsap.to(panel, { x: 440, autoAlpha: 0, duration: 0.45, ease: 'power3.in', onComplete: done });
  else gsap.to(panel, { yPercent: 100, duration: 0.4, ease: 'power3.in', onComplete: done });
  setViewOffset(0, 0);
}
(() => { // drag the sheet by its handle; a tap steps peek → half → full → peek
  const h = $('#handle'); let y0 = null, p0 = 0, t0 = 0;
  h.addEventListener('pointerdown', e => { if (isDesk()) return; y0 = e.clientY; t0 = performance.now(); p0 = gsap.getProperty(panel, 'yPercent'); try { h.setPointerCapture(e.pointerId); } catch { } });
  h.addEventListener('pointermove', e => { if (y0 == null) return; gsap.set(panel, { yPercent: clamp(p0 + (e.clientY - y0) / panel.offsetHeight * 100, 0, 100) }); });
  const end = e => {
    if (y0 == null) return;
    const dy = e.clientY - y0, v = dy / Math.max(1, performance.now() - t0); y0 = null;
    if (Math.abs(dy) < 6) return setSheet(sheet === 'peek' ? 'half' : sheet === 'half' ? 'full' : 'peek');
    const order = ['full', 'half', 'peek', 'min'];
    if (Math.abs(v) > 0.6) return setSheet(order[clamp(order.indexOf(sheet) + (v > 0 ? 1 : -1), 0, 3)]); // a flick moves one step
    const cur = gsap.getProperty(panel, 'yPercent');
    setSheet(order.reduce((b, o) => Math.abs(sheetPct(o) - cur) < Math.abs(sheetPct(b) - cur) ? o : b, 'half'));
  };
  h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
})();
(() => { // the floating pill: tap it, or swipe it up, to bring the leaderboard back
  const p = $('#sheetpill'); let y0 = null;
  p.addEventListener('pointerdown', e => { y0 = e.clientY; });
  p.addEventListener('pointerup', e => { const dy = y0 == null ? 0 : e.clientY - y0; y0 = null; setSheet(dy < -40 ? 'half' : 'peek'); });
})();
body.addEventListener('click', e => { if (e.target.closest('[data-s],[data-d],[data-tab],[data-act]')) journeyId++;
  const t = e.target.closest('[data-pc],[data-c],[data-s],[data-d],[data-tab],[data-layer],[data-act],[data-ref]');
  if (!t || t.tagName === 'A') return;
  if (t.dataset.pc) { openCard(PERSON.get(t.dataset.pc)); return; }
  if (t.dataset.ref != null) {
    const r = DATA.referrers[+t.dataset.ref];
    if (r && r.id && BY_ID.get(r.id)) { flashName = r.n; goCollege(BY_ID.get(r.id)); } else toast('That college is not on the map yet');
  } else if (t.dataset.c) goCollege(BY_ID.get(t.dataset.c));
  else if (t.dataset.d) selectDistrict(DISTS.find(d => d.id === t.dataset.d));
  else if (t.dataset.s) { if (t.dataset.x) selectState(REGIONS.find(s => s.id === t.dataset.s)); else goState(STATES.find(s => s.id === t.dataset.s)); }
  else if (t.dataset.tab) { tab = t.dataset.tab; lbLimit = 20; renderHome(); }
  else if (t.dataset.layer) setLayer(t.dataset.layer);
  else if (t.dataset.act === 'back') back();
  else if (t.dataset.act === 'share') shareCard(sel);
  else if (t.dataset.act === 'copy') copyLink(sel);
  else if (t.dataset.act === 'more') { const y = body.scrollTop; if (view === 'college') pplLimit += 30; else lbLimit += 20; rerender(); body.scrollTop = y; }
});
function setLayer(l) {
  if (l === layer) return;
  layer = l; relayout();
  if (panel.hidden) return;
  rerender();
}
function rerender() {
  if (view === 'college' && sel) renderCollege(sel);
  else if (view === 'district') renderDistrict(selDist);
  else if (view === 'state') renderState(selState);
  else if (CUR && !CUR.india) renderCountry(CUR);
  else renderHome();
}
function goCountry(iso, then) {
  if (phase === 'globe') { pendingRoute = then || null; return dive(true, iso); }
  if (phase !== 'india') return;
  if (CUR.iso === iso) return then && then();
  afterGlobe = () => { pendingRoute = then || null; dive(true, iso); }; backToGlobe();
}
const wait = ms => new Promise(r => setTimeout(r, ms));
async function journey(c) {
  const id = ++journeyId, alive = () => id === journeyId && phase === 'india';
  if (c.india) {
    const s = STATE_BY.get(c.st); if (!s) return selectCollege(c);
    if (selState !== s || !DISTS.length) { await selectState(s); await wait(2000); if (!alive()) return; }
    if (c.dist && selDist !== c.dist) { selectDistrict(c.dist); await wait(2200); if (!alive()) return; }
  } else if (c.region && CUR && !CUR.india && (!selDist || selDist.state !== c.region)) {
    await selectState(c.region); await wait(2000); if (!alive()) return;
  }
  selectCollege(c);
}
function goCollege(c) { if (!c) return; if (!c.india) { const iso = NAME2ISO.get(c.st.toLowerCase()); if (iso) return goCountry(iso, () => journey(c)); sel = c; openPanel('half', true); renderCollege(c); return; } if (phase === 'india' && !CUR.india) return goCountry('IND', () => journey(c)); if (phase !== 'india') { pendingRoute = () => journey(c); dive(true); } else journey(c); }
function goPerson(p) { if (!p) return; flashName = p.n; goCollege(p.c); setTimeout(() => openCard(p), p.c.india ? (phase === 'india' ? 5200 : 7600) : 2400); }
function goState(s) { if (!s) return; if (phase === 'india' && !CUR.india && STATES.includes(s)) return goCountry('IND', () => selectState(s)); if (phase !== 'india') { pendingRoute = () => selectState(s); dive(true); } else selectState(s); }
let pendingRoute = null;

const backBtn = label => `<button class="back" data-act="back">${IC.back}${esc(label)}</button>`;
const cta = (title, text) => `<div class="cta"><p><b>${title}</b>${text}</p><a class="btn-ink" href="${REF}" target="_blank" rel="noopener">Join</a></div>`;
const stats3 = o => `<div class="stats3"><div class="g"><b>${fmt(o.reg)}</b><span>Builders</span></div><div class="s"><b>${fmt(o.sub)}</b><span>Submitted</span></div><div class="p"><b>${fmt(o.post)}</b><span>Posted</span></div></div>`;
const lbRow = (attr, rank, name, sub, val, unit) => `<li ${attr}><span class="rk${rank <= 3 ? ' m' + rank : ''}">${rank}</span><span class="nm"><b>${esc(name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span><span class="v">${fmt(val)}<small>${unit}</small></span></li>`;
const moreBtn = (shown, total, what) => total > shown ? `<button class="more" data-act="more">Show ${Math.min(what, total - shown)} more</button>` : '';
const byMetric = (arr, k) => [...arr].sort((p, q) => q[k] - p[k] || q.reg - p.reg);
const plural = (n, w) => `${fmt(n)} ${w}${n === 1 ? '' : 's'}`;

function renderHome() { // India's leaderboard: one clear list, three tabs
  const k = key(), u = UNIT[k], t = DATA.totals;
  let rows = '', total = 0;
  if (tab === 'colleges') {
    const arr = byMetric(INDIA, k).filter(c => c[k]); total = arr.length;
    rows = arr.slice(0, lbLimit).map((c, i) => lbRow(`data-c="${c.id}"`, i + 1, c.n, [c.city, c.st].filter(Boolean).join(', '), c[k], u)).join('');
  } else if (tab === 'states') {
    const arr = byMetric(STATES, k).filter(s => s[k]); total = arr.length;
    rows = arr.slice(0, lbLimit).map((s, i) => lbRow(`data-s="${s.id}"`, i + 1, s.name, plural(s.list.length, 'college'), s[k], u)).join('');
  } else {
    const arr = DATA.referrers; total = arr.length;
    rows = arr.slice(0, lbLimit).map((r, i) => lbRow(`data-ref="${i}"`, i + 1, r.n, r.c, r.r, 'referrals')).join('');
  }
  body.innerHTML = `
    <div class="ph"><h2>Leaderboard</h2><p>India · ${plural(t.placed, 'builder')} in ${plural(t.collegesOnMap, 'college')}</p></div>
    <div class="seg tabs" role="tablist">${[['states', 'States'], ['colleges', 'Colleges'], ['students', 'Referrers']].map(([x, l]) => `<button role="tab" data-tab="${x}" aria-selected="${tab === x}">${l}</button>`).join('')}</div>
    <ol class="lb">${rows}</ol>${moreBtn(lbLimit, total, 20)}
    ${cta('Is your college on the map?', 'Every student who joins adds to it.')}
    <details class="about"><summary>About this data</summary><p>From Embarko's public challenge leaderboard, refreshed every 15 minutes. Embarko counts ${fmt(t.registered)} registrations and lists ${fmt(t.listed)} publicly; ${fmt(t.unplaced)} typed a college we couldn't place yet${t.hidden ? `, and ${fmt(t.hidden)} accounts that look bulk-created are left off` : ''}. Names appear exactly as Embarko publishes them.</p></details>`;
}
function renderCountry(ctry) {
  const k = key(), u = UNIT[k];
  const rs = byMetric(ctry.regions.filter(g => g.list.length), k), cs = byMetric(ctry.colleges || [], k);
  body.innerHTML = `
    <div class="ph"><h2>${esc(ctry.n)}</h2><p>${ctry.reg ? `${plural(ctry.reg, 'builder')} in ${plural(cs.length, 'college')}` : 'No builders here yet'}</p></div>
    ${stats3(ctry)}
    ${ctry.reg ? `<h3>Regions <span>tap one on the map</span></h3><ol class="lb">${rs.map((g, i) => lbRow(`data-s="${g.id}" data-x="1"`, i + 1, g.name, plural(g.list.length, 'college'), g[k], u)).join('')}</ol>
    <h3>Colleges</h3><ol class="lb">${cs.slice(0, lbLimit).map((c, i) => lbRow(`data-c="${c.id}"`, i + 1, c.n, c.region ? c.region.name : ctry.n, c[k], u)).join('')}</ol>${moreBtn(lbLimit, cs.length, 20)}`
    : `<p class="empty">Nobody from ${esc(ctry.n)} has joined the Embarko Student Challenge yet. Every builder who joins lights up their region.</p>`}
    ${cta(ctry.reg ? `Grow ${esc(ctry.n)} on the map.` : `Be the first from ${esc(ctry.n)}.`, 'Join the challenge with your classmates.')}`;
}
function renderState(s) {
  const k = key(), u = UNIT[k];
  const ds = byMetric(DISTS.filter(d => d.list.length), k), cs = byMetric(s.list, k);
  body.innerHTML = `
    ${backBtn('India')}
    <div class="ph"><h2>${esc(s.name)}</h2><p>#${s.rank} in India · ${plural(s.list.length, 'college')}</p></div>
    ${stats3(s)}
    <h3>Districts <span>tap one on the map</span></h3>
    <ol class="lb">${ds.map((d, i) => lbRow(`data-d="${d.id}"`, i + 1, d.name, plural(d.list.length, 'college'), d[k], u)).join('')}</ol>
    <h3>Colleges</h3>
    <ol class="lb">${cs.slice(0, lbLimit).map((c, i) => lbRow(`data-c="${c.id}"`, i + 1, c.n, c.city || s.name, c[k], u)).join('')}</ol>${moreBtn(lbLimit, cs.length, 20)}
    ${cta(`Grow ${esc(s.name)} on the map.`, 'Every new registration from your state counts.')}`;
  body.scrollTop = 0;
}
function renderDistrict(d) {
  const k = key(), u = UNIT[k], list = byMetric(d.list, k);
  const parent = d.single ? CUR.n : d.state.name;
  body.innerHTML = `
    ${backBtn(parent)}
    <div class="ph"><h2>${esc(d.name)}</h2><p>${d.reg ? `#${d.rank} in ${esc(parent)} · ` : ''}${plural(list.length, 'college')}</p></div>
    ${stats3(d)}
    ${list.length ? `<h3>Colleges <span>tap one on the map</span></h3><ol class="lb">${list.slice(0, lbLimit).map((c, i) => lbRow(`data-c="${c.id}"`, i + 1, c.n, c.city || d.name, c[k], u)).join('')}</ol>${moreBtn(lbLimit, list.length, 20)}`
    : `<p class="empty">No builders from ${esc(d.name)} yet.</p>`}
    ${cta(`Put ${esc(d.name)} on the map.`, 'Every classmate who joins counts.')}`;
  body.scrollTop = 0;
}
const statusIcons = (st, posts) => `<span class="st"><i class="on r" title="Registered">${IC.ok}</i><i class="${st >= 1 ? 'on ' : ''}s" title="${st >= 1 ? 'Submitted an app' : 'Not submitted yet'}">${IC.up}</i><i class="${st >= 2 ? 'on ' : ''}p" title="${st >= 2 ? `Posted ${Math.min(3, posts || 1)} of 3 videos` : 'No video posted yet'}">${IC.play}</i></span>`;
function peopleRows(c, limit) {
  return c.ppl.slice(0, limit).map(([n, st, refs, posts, id, app]) => `<li class="${n === flashName ? 'flash' : ''}">${av(initials(n), n)}<span class="nm"><b>${esc(n)}</b>${statusIcons(st, posts)}</span><span class="pa">${app ? `<a class="app" href="${esc(app)}" target="_blank" rel="noopener" title="Open ${esc(n)}'s app">App ${IC.ext}</a>` : ''}${id ? `<button class="card" data-pc="${id}" aria-label="${esc(n)}'s builder card" title="Builder card">${IC.card}</button>` : ''}</span></li>`).join('');
}
function renderCollege(c) {
  const s = STATE_BY.get(c.st);
  if (flashName) { const i = c.ppl.findIndex(p => p[0] === flashName); if (i > 0) c.ppl.unshift(c.ppl.splice(i, 1)[0]); }
  const parent = c.dist ? c.dist.name : c.region ? c.region.name : (CUR ? CUR.n : 'India');
  body.innerHTML = `
    ${backBtn(parent)}
    <div class="ph"><h2>${esc(c.n)}</h2><p>${esc([c.city, c.st].filter(Boolean).join(', '))}</p></div>
    ${c.india ? `<div class="chips"><span class="chip gold">#${c.rkIn} in India</span>${s ? `<span class="chip">#${c.rkSt} in ${esc(s.name)}</span>` : ''}</div>` : ''}
    ${stats3(c)}
    <h3>Builders <span>${plural(c.ppl.length, 'builder')}</span></h3>
    <div class="key"><span>${statusIcons(0, 0).replace(/<i class="s".*$/, '</span>')} Registered</span><span><span class="st"><i class="on s">${IC.up}</i></span> Submitted</span><span><span class="st"><i class="on p">${IC.play}</i></span> Posted</span></div>
    <ul class="ppl">${peopleRows(c, pplLimit)}</ul>${moreBtn(pplLimit, c.ppl.length, 30)}
    ${cta(`Bring more from ${esc(c.short)}.`, 'Every classmate who joins counts.')}`;
  body.scrollTop = 0;
}

// ---------------- legend (what the colours mean) + quick metric switch ----------------
function renderLegend() {
  const k = key();
  $('#legend').innerHTML = `<div class="seg">${[['all', 'All', 'reg'], ['sub', 'Submitted', 'sub'], ['post', 'Posted', 'post']].map(([x, l, m]) => `<button data-layer="${x}" aria-pressed="${layer === x}"><i style="background:${RAMPS[m][3]}"></i>${l}</button>`).join('')}</div>
    <div class="scale"><span>Fewer</span><i style="background:linear-gradient(90deg,${RAMPS[k].join(',')})"></i><span>More</span></div>`;
}
$('#legend').addEventListener('click', e => { const b = e.target.closest('[data-layer]'); if (b) setLayer(b.dataset.layer); });

// ---------------- breadcrumbs ----------------
function renderCrumbs() {
  const el = $('#crumbs');
  let html = '';
  const cn = CUR ? CUR.n : 'India', cnt = CUR && !CUR.india ? CUR.reg : DATA.totals.placed;
  if (view === 'india') html += `<span>${esc(cn)}</span>`;
  else if (selDist && selDist.single) {
    html += `<button data-cr="india">${esc(cn)}</button><i>›</i>`;
    if (view === 'district') html += `<span>${esc(selDist.name)}</span>`;
    else html += `<button data-cr="state">${esc(selDist.state.code)}</button><i>›</i><span>${esc(sel.short)}</span>`;
  } else {
    html += `<button data-cr="india">${esc(cn)}</button><i>›</i>`;
    if (view === 'state') html += `<span>${esc(selState.name)}</span>`;
    else {
      html += `<button data-cr="state">${esc(selState.code)}</button><i>›</i>`;
      if (view === 'district') html += `<span>${esc(selDist.name)}</span>`;
      else html += `<button data-cr="district">${esc(selDist.name)}</button><i>›</i><span>${esc(sel.short)}</span>`;
    }
  }
  el.innerHTML = `<div class="crumbs-in">${html}</div>`;
  const inner = el.firstChild; inner.scrollLeft = inner.scrollWidth;
}
$('#crumbs').addEventListener('click', e => { journeyId++;
  const b = e.target.closest('[data-cr]'); if (!b) return;
  const c = b.dataset.cr;
  if (c === 'globe') backToGlobe();
  else if (c === 'india') toIndia();
  else if (c === 'state') { const s = selState; selState = null; selectState(s); }
  else if (c === 'district') selectDistrict(selDist);
});

// ---------------- search ----------------
const q = $('#q'), res = $('#results');
let hits = [], hi = 0;
function search(s) {
  const n = normq(s); if (!n) return [];
  const toks = n.split(' '), out = [];
  for (const c of COLLEGES) {
    if (!toks.every(t => c.hay.includes(t) || c.acr.startsWith(t))) continue;
    let sc = c.reg * 0.002;
    if (c.acr === n.replace(/ /g, '')) sc += 6;
    if (normq(c.n).startsWith(n)) sc += 4;
    if (c.hay.includes(n)) sc += 2;
    out.push({ c, sc });
  }
  for (const st of STATES) if (st.reg && normq(st.name).includes(n)) out.push({ s: st, sc: 5 + st.reg * 0.001 });
  if (n.length >= 3) { let k = 0; for (const p of PEOPLE) { if (p.hay.startsWith(n) || toks.every(t => p.hay.split(' ').some(w => w.startsWith(t)))) { out.push({ p, sc: (p.hay.startsWith(n) ? 3 : 1) + p.stage * 0.1 }); if (++k > 40) break; } } }
  return out.sort((a, b) => b.sc - a.sc).slice(0, 8);
}
function showResults() {
  const v = q.value.trim();
  if (!v) { res.hidden = true; return; }
  hits = search(v); hi = 0;
  res.innerHTML = hits.length ? hits.map((h, i) => h.c
    ? `<li role="option" aria-selected="${i === hi}" data-i="${i}">${av(h.c.mark, h.c.n, 'sm')}<span class="r-main"><div class="r-name">${esc(h.c.n)}</div><div class="r-sub">${esc([h.c.city, h.c.st].filter(Boolean).join(', '))}</div></span><span class="r-n">${fmt(h.c.reg)}</span></li>`
    : h.p ? `<li role="option" aria-selected="${i === hi}" data-i="${i}">${av(initials(h.p.n), h.p.n, 'sm')}<span class="r-main"><div class="r-name">${esc(h.p.n)}</div><div class="r-sub">${esc(h.p.c.short)}</div></span><span class="r-kind">Card</span></li>`
    : `<li role="option" aria-selected="${i === hi}" data-i="${i}">${av(h.s.code, h.s.name, 'sm')}<span class="r-main"><div class="r-name">${esc(h.s.name)}</div><div class="r-sub">${fmt(h.s.list.length)} colleges</div></span><span class="r-kind">State</span><span class="r-n">${fmt(h.s.reg)}</span></li>`).join('')
    : `<li class="r-empty">No college matches “${esc(v)}” yet. Maybe nobody from there has joined. <a href="${REF}" target="_blank" rel="noopener">Be the first →</a></li>`;
  res.hidden = false;
  gsap.fromTo(res, { autoAlpha: 0, y: 8 }, { autoAlpha: 1, y: 0, duration: 0.25, ease: 'power2.out' });
}
function choose(i) { const h = hits[i]; if (!h) return; res.hidden = true; q.value = ''; q.blur(); if (!isDesk()) setSheet('half'); h.c ? goCollege(h.c) : h.p ? goPerson(h.p) : goState(h.s); }
q.addEventListener('input', showResults);
$('#s-cancel').addEventListener('pointerdown', e => { e.preventDefault(); q.value = ''; res.hidden = true; q.blur(); document.body.classList.remove('searching'); });
const vv = window.visualViewport;
function fitSearch() { document.documentElement.style.setProperty('--vvh', (vv ? vv.height : innerHeight) + 'px'); if (document.body.classList.contains('searching')) scrollTo(0, 0); }
if (vv) { vv.addEventListener('resize', fitSearch); vv.addEventListener('scroll', fitSearch); }
q.addEventListener('focus', () => {
  if (!isDesk()) { fitSearch(); document.body.classList.add('searching'); requestAnimationFrame(() => scrollTo(0, 0)); }
  showResults();
});
q.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== q) { document.body.classList.remove('searching'); uiCache.t = 0; } }, 180));
q.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); hi = clamp(hi + (e.key === 'ArrowDown' ? 1 : -1), 0, hits.length - 1); [...res.children].forEach((li, i) => li.setAttribute('aria-selected', i === hi)); }
  else if (e.key === 'Enter') { e.preventDefault(); choose(hi); }
  else if (e.key === 'Escape') { res.hidden = true; q.blur(); }
});
res.addEventListener('pointerdown', e => { const li = e.target.closest('li[data-i]'); if (li) { e.preventDefault(); choose(+li.dataset.i); } });
q.addEventListener('blur', () => setTimeout(() => res.hidden = true, 150));
addEventListener('keydown', e => {
  if (document.activeElement === q) return;
  if (e.key === 'Escape' && !$('#modal').hidden) return closeCard();
  if (e.key === '/') { e.preventDefault(); if (phase === 'globe') dive(); q.focus(); }
  else if (e.key === 'Escape') back();
  else if (e.key === 'r' || e.key === 'R') replay();
  else if (e.key === 'Enter' && phase === 'globe') dive();
});

// ---------------- controls + buttons ----------------
$('#ctl').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || phase !== 'india') return;
  if (b.dataset.z) { const s = camSph(); flyTo({ target: controls.target.clone(), dist: clamp(s.dist * (b.dataset.z === 'in' ? 0.6 : 1.6), controls.minDistance, controls.maxDistance), polar: s.polar, az: s.az }, 0.7, 'power2.inOut'); }
  else if (b.id === 'recenter') reframe();
});
$('#dive').addEventListener('click', () => dive());
$('#home').addEventListener('click', () => { if (phase === 'india') backToGlobe(); else if (phase === 'globe') { gZoom = 1; spinVel = 0; tiltVel = 0; spinT = Math.round(spinT / (Math.PI * 2)) * Math.PI * 2; tiltT = 0.5; lastGlobeTouch = performance.now() + 6000; } });
function reframe() {
  if (STREET.on) return streetFit(selDist);
  if (view === 'india') flyTo(indiaView(), 0.9);
  else if (view === 'state') flyTo(boxView(selState.bb, 1.08, 0.66, 0.5, 170, 1), 0.9);
  else if (selDist) flyTo(boxView(selDist.bb, 1.06, 0.5, 0.2, 140, 0.4), 0.9);
}
function replay() {
  if (phase === 'india') { backToGlobe(); setTimeout(() => dive(), 3000); }
  else if (phase === 'globe') dive();
}

// ---------------- share card (light, like the challenge page) ----------------
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; gsap.fromTo(t, { y: -10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.3 }); clearTimeout(toast.t); toast.t = setTimeout(() => gsap.to(t, { autoAlpha: 0, duration: 0.3, onComplete: () => t.hidden = true }), 2400); }
async function copyLink(c) { const url = `https://${HOST}/c/${c.id}`; try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch { prompt('Copy this link', url); } }
async function makeCard(c) {
  await Promise.all(['800 64px Inter', '700 30px Inter', 'italic 60px "Instrument Serif"'].map(f => document.fonts.load(f).catch(() => 0)));
  const Wc = 1080, Hc = 1350, cv = document.createElement('canvas'); cv.width = Wc; cv.height = Hc;
  const g = cv.getContext('2d');
  g.fillStyle = '#f5f4f0'; g.fillRect(0, 0, Wc, Hc);
  g.fillStyle = 'rgba(26,25,22,.13)'; for (let y = 18; y < Hc; y += 28) for (let x = 18; x < Wc; x += 28) { g.beginPath(); g.arc(x, y, 1.6, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#0c0c0b'; g.fillRect(0, 0, Wc, 64);
  g.fillStyle = '#fff'; g.font = '700 24px Inter'; g.textAlign = 'center'; g.fillText('#DeployWithEmbarko · Embarko Student Challenge', Wc / 2, 42); g.textAlign = 'left';
  g.fillStyle = '#1a1916'; g.font = '800 44px Inter'; g.fillText('Builder', 72, 150);
  const bw = g.measureText('Builder').width; g.font = 'italic 54px "Instrument Serif"'; g.fillText('Map', 72 + bw + 10, 150);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const s of GEO.states) for (const r of s.rings) for (const [lo, la] of r) { const x = lo, y = PY(la) / RAD; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const box = { x0: 200, y0: 200, x1: 880, y1: 760 }, k = Math.min((box.x1 - box.x0) / (x1 - x0), (box.y1 - box.y0) / (y1 - y0));
  const ox = (box.x0 + box.x1) / 2 - (x0 + x1) / 2 * k, oy = (box.y0 + box.y1) / 2 - (y0 + y1) / 2 * k;
  const path = s => { g.beginPath(); for (const r of s.rings) { r.forEach(([lo, la], i) => { const X = lo * k + ox, Y = PY(la) / RAD * k + oy; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); } };
  g.save(); g.shadowColor = 'rgba(26,25,22,.22)'; g.shadowBlur = 50; g.shadowOffsetY = 30; g.fillStyle = '#fff'; for (const s of GEO.states) { path(s); g.fill(); } g.restore();
  for (const s of GEO.states) { path(s); g.fillStyle = s.name === c.st ? '#e2bb5c' : '#ffffff'; g.fill(); g.strokeStyle = 'rgba(26,25,22,.25)'; g.lineWidth = 1.4; g.stroke(); }
  if (c.india) {
    const X = c.lo * k + ox, Y = PY(c.la) / RAD * k + oy;
    g.beginPath(); g.ellipse(X, Y, 16, 7, 0, 0, Math.PI * 2); g.fillStyle = 'rgba(26,25,22,.2)'; g.fill();
    g.fillStyle = '#1a1916'; g.fillRect(X - 7, Y - 90, 14, 90); g.beginPath(); g.ellipse(X, Y - 90, 7, 3.5, 0, 0, Math.PI * 2); g.fillStyle = '#3b3a36'; g.fill();
  }
  let y = 840;
  g.fillStyle = '#c9962b'; g.font = '800 24px Inter';
  g.fillText(c.india ? `#${c.rkIn} IN INDIA  ·  #${c.rkSt} IN ${c.st.toUpperCase()}` : 'BEYOND INDIA', 72, y);
  y += 72; g.fillStyle = '#1a1916'; g.font = '800 64px Inter';
  wrap(g, c.n, Wc - 144).slice(0, 2).forEach(l => { g.fillText(l, 72, y); y += 70; });
  g.fillStyle = '#6b6a64'; g.font = '500 30px Inter'; g.fillText([c.city, c.st].filter(Boolean).join(', '), 72, y - 14);
  y = Math.max(y + 30, 1050);
  [[c.reg, 'BUILDERS', '#b07e1f'], [c.sub, 'SUBMITTED', '#2b8b60'], [c.post, 'POSTED', '#5357c9']].forEach(([v, l, col], i) => {
    const x = 72 + i * 316;
    g.save(); g.shadowColor = 'rgba(26,25,22,.12)'; g.shadowBlur = 30; g.shadowOffsetY = 10; g.fillStyle = '#fff'; rr(g, x, y, 292, 140, 26); g.fill(); g.restore();
    g.fillStyle = col; g.font = '800 70px Inter'; g.fillText(fmt(v), x + 26, y + 82);
    g.fillStyle = '#9b9990'; g.font = '800 19px Inter'; g.fillText(l, x + 28, y + 118);
  });
  g.fillStyle = '#1a1916'; rr(g, 72, Hc - 100, Wc - 144, 64, 32); g.fill();
  g.fillStyle = '#fff'; g.font = '700 26px Inter'; g.textAlign = 'center'; g.fillText(`Find your college → ${HOST}`, Wc / 2, Hc - 58); g.textAlign = 'left';
  return new Promise(r => cv.toBlob(r, 'image/png'));
}
function wrap(g, text, max) { const out = []; let line = ''; for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > max && line) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
async function shareCard(c) {
  toast('Making your card…');
  const blob = await makeCard(c);
  const name = `${c.id}-builder-map.png`, url = `https://${HOST}/c/${c.id}`;
  const text = `${c.n} has ${c.reg} builders in the Embarko Student Challenge. Find your college on the live map: ${url} #DeployWithEmbarko`;
  const file = new File([blob], name, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast('Card saved. Post it with #DeployWithEmbarko');
}

// ---------------- personal builder cards: one for every student, ready for Instagram, WhatsApp, X ----------------
function drawIndia(g, box, stName, c) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const s of GEO.states) for (const r of s.rings) for (const [lo, la] of r) { const y = PY(la) / RAD; x0 = Math.min(x0, lo); x1 = Math.max(x1, lo); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const k = Math.min((box.x1 - box.x0) / (x1 - x0), (box.y1 - box.y0) / (y1 - y0));
  const ox = (box.x0 + box.x1) / 2 - (x0 + x1) / 2 * k, oy = (box.y0 + box.y1) / 2 - (y0 + y1) / 2 * k;
  const P = (lo, la) => [lo * k + ox, PY(la) / RAD * k + oy];
  const path = s => { g.beginPath(); for (const r of s.rings) { r.forEach(([lo, la], i) => { const [X, Y] = P(lo, la); i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); } };
  g.save(); g.shadowColor = 'rgba(26,25,22,.2)'; g.shadowBlur = 46; g.shadowOffsetY = 26; g.fillStyle = '#fff'; for (const s of GEO.states) { path(s); g.fill(); } g.restore();
  const max = Math.max(...STATES.map(s => s.reg));
  for (const s of GEO.states) {
    const st = STATE_BY.get(s.name);
    path(s);
    g.fillStyle = s.name === stName ? '#e3bb58' : st && st.reg ? '#' + ramp('reg', 0.05 + 0.35 * Math.sqrt(st.reg / max)).getHexString(THREE.SRGBColorSpace) : '#ffffff';
    g.fill(); g.strokeStyle = s.name === stName ? '#a8741c' : 'rgba(26,25,22,.22)'; g.lineWidth = s.name === stName ? 2.5 : 1.3; g.stroke();
  }
  if (c && c.india) {
    const [X, Y] = P(c.lo, c.la);
    for (const [r, a] of [[46, .12], [30, .2]]) { g.beginPath(); g.arc(X, Y, r, 0, Math.PI * 2); g.fillStyle = `rgba(26,25,22,${a})`; g.fill(); }
    g.beginPath(); g.moveTo(X, Y); g.bezierCurveTo(X - 26, Y - 34, X - 24, Y - 70, X, Y - 72); g.bezierCurveTo(X + 24, Y - 70, X + 26, Y - 34, X, Y); g.fillStyle = '#1a1916'; g.fill();
    g.beginPath(); g.arc(X, Y - 48, 9, 0, Math.PI * 2); g.fillStyle = '#e3bb58'; g.fill();
    return { X, Y };
  }
  return null;
}
const CHARS = [ // the student picks their own character; nothing is guessed from their name
  ['🧑‍💻', '#ffd84d', 'Coder'], ['👨‍💻', '#7ee0b5', 'Coder'], ['👩‍💻', '#ffb3d1', 'Coder'], ['🦸‍♂️', '#9fb6ff', 'Hero'], ['🦸‍♀️', '#ffb37a', 'Hero'],
  ['🥷', '#c9b6ff', 'Ninja'], ['🤖', '#9fe7ff', 'Bot'], ['👽', '#c6f36b', 'Alien'], ['🐱', '#ffcf9e', 'Cat'], ['🦄', '#f6b6ff', 'Unicorn'],
];
const charFor = p => { const v = +(localStorage.getItem('char:' + p.id) ?? -1); return CHARS[v >= 0 && v < CHARS.length ? v : 0]; };
const QUIPS = [
  ['Registered. Big plans, zero apps… yet. 👀', 'Signed up and vanished. The app is “loading”. ⏳', 'All vibes, no deploy. Yet. 🫠'],
  ['Shipped an app. Posting? Too humble. 🫣', 'Built it, shipped it, ghosted socials. 👻', 'App is live. The video is in witness protection. 🕶️'],
  ['Built it. Shipped it. Posted it. Main character energy. 😎', 'Deploy king of the timeline. 👑', 'Certified not-just-vibes. 🔥'],
];
function stroked(g, text, x, y, fill, stroke, w, shadow) {
  g.lineJoin = 'round'; g.miterLimit = 2;
  if (shadow) { g.fillStyle = shadow; g.strokeStyle = shadow; g.lineWidth = w; g.strokeText(text, x + 8, y + 9); g.fillText(text, x + 8, y + 9); }
  g.strokeStyle = stroke; g.lineWidth = w; g.strokeText(text, x, y); g.fillStyle = fill; g.fillText(text, x, y);
}
function sticker(g, x, y, w, h, rot, bg, fg, text, font) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = '#1a1916'; rr(g, -w / 2 + 6, -h / 2 + 7, w, h, h / 2); g.fill();
  g.fillStyle = bg; rr(g, -w / 2, -h / 2, w, h, h / 2); g.fill();
  g.strokeStyle = '#1a1916'; g.lineWidth = 5; rr(g, -w / 2, -h / 2, w, h, h / 2); g.stroke();
  g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, 3);
  g.restore(); g.textBaseline = 'alphabetic';
}
const IMG = new Map();
function loadImg(src) { // campus photos, loaded once and reused (Wikimedia serves them with CORS so the card can be exported)
  if (!src) return Promise.resolve(null);
  if (!IMG.has(src)) IMG.set(src, new Promise(res => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; setTimeout(() => res(null), 6000); }));
  return IMG.get(src);
}
function polaroid(g, img, cx, cy, w, h, rot, caption) {
  g.save(); g.translate(cx, cy); g.rotate(rot);
  const pad = 14, bot = 50;
  g.fillStyle = '#1a1916'; g.fillRect(-w / 2 + 8, -h / 2 + 10, w, h);
  g.fillStyle = '#fff'; g.fillRect(-w / 2, -h / 2, w, h); g.strokeStyle = '#1a1916'; g.lineWidth = 5; g.strokeRect(-w / 2, -h / 2, w, h);
  const iw = w - pad * 2, ih = h - pad - bot, s = Math.max(iw / img.width, ih / img.height), sw = iw / s, sh = ih / s;
  g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, -w / 2 + pad, -h / 2 + pad, iw, ih);
  g.fillStyle = '#1a1916'; g.font = '800 24px Inter'; g.textAlign = 'center'; g.fillText(caption, 0, h / 2 - 18);
  g.fillStyle = '#ffd84d'; g.globalAlpha = 0.85; g.fillRect(-46, -h / 2 - 16, 92, 30); g.globalAlpha = 1; // a strip of tape
  g.restore();
}
async function makePersonCard(p, format) {
  await Promise.all(['900 120px Inter', '800 40px Inter', '700 30px Inter'].map(f => document.fonts.load(f).catch(() => 0)));
  const story = format === 'story', Wc = 1080, Hc = story ? 1920 : 1350, c = p.c, app = (c.ppl.find(x => x[4] === p.id) || [])[5];
  const [emo, bg] = charFor(p), mid = Wc / 2;
  const cv = document.createElement('canvas'); cv.width = Wc; cv.height = Hc;
  const g = cv.getContext('2d');
  // loud background with halftone dots
  g.fillStyle = bg; g.fillRect(0, 0, Wc, Hc);
  g.fillStyle = 'rgba(26,25,22,.12)'; for (let y = 14; y < Hc; y += 30) for (let x = (y / 30 % 2) * 15 + 14; x < Wc; x += 30) { g.beginPath(); g.arc(x, y, 3.2, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#1a1916'; g.fillRect(0, 0, Wc, 78);
  g.fillStyle = '#fff'; g.font = '800 28px Inter'; g.textAlign = 'center'; g.fillText('EMBARKO STUDENT CHALLENGE  ·  #DEPLOYWITHEMBARKO', mid, 50);
  let y = story ? 330 : 250;
  // character in a chunky sticker circle
  const R0 = story ? 170 : 150;
  g.save(); g.translate(mid, y); g.rotate(-0.06);
  g.fillStyle = '#1a1916'; g.beginPath(); g.arc(10, 12, R0 + 14, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, R0 + 14, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#1a1916'; g.lineWidth = 8; g.stroke();
  g.font = `${Math.round(R0 * 1.25)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textBaseline = 'middle'; g.fillText(emo, 0, 10);
  g.restore(); g.textBaseline = 'alphabetic';
  const photo = null; // college photos removed
  if (photo) { // their campus, pinned to the card like a polaroid
    const pw = story ? 330 : 300, ph = story ? 290 : 260;
    polaroid(g, photo, mid - R0 - pw * 0.42, y + (story ? 40 : 30), pw, ph, -0.12, c.mark + ' 📍');
    g.save(); g.translate(mid, y); g.rotate(-0.06); g.fillStyle = '#1a1916'; g.beginPath(); g.arc(10, 12, R0 + 14, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, R0 + 14, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#1a1916'; g.lineWidth = 8; g.stroke();
    g.font = `${Math.round(R0 * 1.25)}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(emo, 0, 10);
    g.restore(); g.textBaseline = 'alphabetic';
  }
  sticker(g, mid + R0 * 0.95, y - R0 * 0.8, 230, 66, 0.18, '#1a1916', '#ffd84d', p.stage >= 2 ? 'LEGEND' : p.stage >= 1 ? 'SHIPPER' : 'ROOKIE', '900 30px Inter');
  y += R0 + (story ? 190 : 150);
  // the name: big, chunky, wobbly
  let fs = 150; g.font = `900 ${fs}px Inter`; while (g.measureText(p.n.toUpperCase()).width > Wc - 150 && fs > 70) { fs -= 6; g.font = `900 ${fs}px Inter`; }
  g.save(); g.translate(mid, y); g.rotate(-0.035); g.textAlign = 'center';
  stroked(g, p.n.toUpperCase(), 0, 0, '#fff', '#1a1916', 16, '#1a1916');
  g.restore();
  y += story ? 90 : 72;
  // college tag
  g.font = '800 34px Inter'; let cn = c.n; while (g.measureText(cn).width > Wc - 220 && cn.length > 10) cn = cn.slice(0, -2);
  if (cn !== c.n) cn = cn.trim() + '…';
  const tw = g.measureText(cn).width + 70;
  sticker(g, mid, y, tw, 74, 0.02, '#fff', '#1a1916', cn, '800 34px Inter');
  y += story ? 150 : 118;
  // three stamps
  const steps = [['REGISTERED', true, '#ffd84d'], ['SHIPPED', p.stage >= 1, '#7ee0b5'], ['POSTED', p.stage >= 2, '#b7b9ff']];
  steps.forEach(([l, done, col], i) => {
    const x = mid + (i - 1) * 310, rot = [-0.08, 0.05, -0.04][i];
    sticker(g, x, y, 280, 82, rot, done ? col : '#fff', done ? '#1a1916' : '#9b9990', (done ? '✓ ' : '✗ ') + l, '900 30px Inter');
  });
  y += story ? 170 : 128;
  // the quip
  const q = QUIPS[Math.min(2, p.stage)][hash(p.id || p.n) % 3];
  g.fillStyle = '#1a1916'; g.font = `800 ${story ? 46 : 42}px Inter`; g.textAlign = 'center';
  wrap(g, q, Wc - 160).slice(0, 2).forEach((l, i) => g.fillText(l, mid, y + i * (story ? 60 : 54)));
  y += story ? 150 : 118;
  { const loc = '📍 ' + [c.city, c.india ? `#${c.rkIn} college in India` : c.st].filter(Boolean).join(' · ');
    g.font = '800 30px Inter'; sticker(g, mid, y, Math.min(Wc - 140, g.measureText(loc).width + 70), 66, 0.025, '#fff', '#1a1916', loc, '800 30px Inter'); }
  y += story ? 120 : 96;
  if (app) sticker(g, mid, y, Math.min(Wc - 140, (() => { g.font = '800 30px Inter'; return g.measureText('🚀 ' + app.replace(/^https:\/\//, '')).width + 70; })()), 70, -0.02, '#1a1916', '#fff', '🚀 ' + app.replace(/^https:\/\//, ''), '800 30px Inter');
  else if (p.stage < 1) sticker(g, mid, y, 640, 70, -0.02, '#1a1916', '#ffd84d', 'Ship one before 30 Nov. No pressure. 😇', '800 30px Inter');
  // footer
  g.fillStyle = '#1a1916'; rr(g, 70, Hc - (story ? 200 : 118), Wc - 140, 78, 39); g.fill();
  g.fillStyle = '#fff'; g.font = '800 30px Inter'; g.textAlign = 'center'; g.fillText(`Find yourself on the map  →  ${HOST}`, mid, Hc - (story ? 150 : 68));
  g.textAlign = 'left';
  return new Promise(r => cv.toBlob(r, 'image/png'));
}
let cardFor = null, cardFmt = 'post', cardBlob = null, cardUrl = null;
async function renderCardPreview() {
  const img = $('#m-img'); img.style.opacity = 0.35;
  const my = cardFor;
  const blob = await makePersonCard(cardFor, cardFmt);
  if (my !== cardFor) return;
  cardBlob = blob; if (cardUrl) URL.revokeObjectURL(cardUrl); cardUrl = URL.createObjectURL(blob);
  img.src = cardUrl; img.classList.toggle('story', cardFmt === 'story');
  gsap.to(img, { opacity: 1, duration: 0.3 });
}
async function openCard(p) {
  if (!p) return;
  cardFor = p; hideTip();
  const m = $('#modal');
  $('#m-name').textContent = p.n;
  const cur = CHARS.indexOf(charFor(p));
  $('#m-av').innerHTML = CHARS.map(([e, col, l], i) => `<button data-av="${i}" aria-pressed="${i === cur}" aria-label="${l}" style="--c:${col}">${e}</button>`).join('');
  $('#m-sub').textContent = p.c.n;
  m.querySelectorAll('[data-fmt]').forEach(b => b.setAttribute('aria-pressed', b.dataset.fmt === cardFmt));
  m.hidden = false;
  gsap.fromTo(m, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.25 });
  gsap.fromTo('#m-sheet', { y: 40, scale: 0.96 }, { y: 0, scale: 1, duration: 0.45, ease: 'back.out(1.6)' });
  if (p.id) history.replaceState({}, '', '/u/' + p.id);
  await renderCardPreview();
}
function closeCard() { const m = $('#modal'); gsap.to(m, { autoAlpha: 0, duration: 0.2, onComplete: () => { m.hidden = true; } }); }
$('#modal').addEventListener('click', async e => {
  if (e.target.id === 'modal') return closeCard();
  const b = e.target.closest('button'); if (!b) return;
  const p = cardFor, url = `https://${HOST}/u/${p.id}`, name = `${slug(p.n)}-builder-card-${cardFmt}.png`;
  if (b.dataset.av != null) { localStorage.setItem('char:' + p.id, b.dataset.av); $('#m-av').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); return renderCardPreview(); }
  if (b.dataset.fmt) { cardFmt = b.dataset.fmt; $('#modal').querySelectorAll('[data-fmt]').forEach(x => x.setAttribute('aria-pressed', x === b)); renderCardPreview(); }
  else if (b.id === 'm-close') closeCard();
  else if (b.id === 'm-dl') { const a = document.createElement('a'); a.href = cardUrl; a.download = name; a.click(); toast('Card saved. Post it with #DeployWithEmbarko'); }
  else if (b.id === 'm-copy') { try { await navigator.clipboard.writeText(url); toast('Your link is copied'); } catch { prompt('Copy your link', url); } }
  else if (b.id === 'm-share') {
    const text = `I'm on the Builder Map of the Embarko Student Challenge, one of ${fmt(p.c.reg)} builders from ${p.c.n}. Find yourself: ${url} #DeployWithEmbarko`;
    const file = new File([cardBlob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], text }); } catch { } }
    else { try { await navigator.clipboard.writeText(text); } catch { } const a = document.createElement('a'); a.href = cardUrl; a.download = name; a.click(); toast('Card saved and caption copied'); }
  }
});

// ---------------- routing ----------------
function go(path, title) { if (location.pathname !== path) history.pushState({}, '', path); document.title = title; }
function routeNow() {
  const p = location.pathname; let m;
  if ((m = p.match(/^\/u\/([a-z0-9]+)/)) && PERSON.get(m[1])) { const who = PERSON.get(m[1]); return () => { flashName = who.n; journey(who.c); setTimeout(() => openCard(who), 5200); }; }
  if ((m = p.match(/^\/c\/([a-z0-9-]+)/)) && BY_ID.get(m[1])) return () => journey(BY_ID.get(m[1]));
  if ((m = p.match(/^\/s\/([a-z0-9-]+)/))) { const s = STATES.find(s => s.id === m[1]); if (s) return () => selectState(s, { push: false }); }
  return null;
}
addEventListener('popstate', () => { const r = routeNow(); if (phase === 'india') { if (r) r(); else toIndia(); } });

// ---------------- live bits ----------------
function tickBar() {
  const ms = Math.max(0, DEADLINE - Date.now()), d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60;
  $('#bar-cd').textContent = ms ? `${d}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m` : 'closed';
}
function countUp() {
  const o = { k: 0 };
  gsap.to(o, { k: 1, duration: 2.4, ease: 'power3.out', delay: 0.4, onUpdate() {
    document.querySelectorAll('#stats [data-k]').forEach(t => t.querySelector('b').textContent = fmt(Math.round(DATA.totals[t.dataset.k] * o.k)));
    $('#bar-n').textContent = fmt(Math.round(DATA.totals.registered * o.k));
  } });
}
async function poll() {
  try {
    const d = await fetch('/api/data', { cache: 'no-cache' }).then(r => r.json());
    if (d.updatedAt === DATA.updatedAt) return;
    setData(d);
    document.querySelectorAll('#stats [data-k]').forEach(t => t.querySelector('b').textContent = fmt(DATA.totals[t.dataset.k]));
    $('#bar-n').textContent = fmt(DATA.totals.registered);
    if (phase === 'india' && view === 'india') { for (const s of REGIONS) gsap.to(s.mesh.scale, { y: s.h, duration: 1.2, ease: 'power3.inOut' }); colorRegions(REGIONS); buildLabels(); if (!panel.hidden) CUR.india ? renderHome() : renderCountry(CUR); }
  } catch { /* offline: keep what we have */ }
}

// ---------------- render loop ----------------
const heroEl = $('#hero'), tilesEl = $('#gcta');
const clock = new THREE.Clock();
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  uiCache.t = 0;
}
addEventListener('resize', () => {
  resize();
  if (phase === 'globe') { const g = globeView(); controls.target.copy(g.target); placeCamera(g.target, g.dist, g.polar, g.az); vo.y = globeOffsetY(); }
  if (diveTl && phase !== 'diving') { const p = diveTl.progress(); diveTl.kill(); buildDive(CUR); diveTl.progress(p); }
});
function viewBox() { // the area the camera may look at for the current level
  if (view === 'india' || !selState && !selDist) return { x0: -BOUNDS.w / 2, x1: BOUNDS.w / 2, z0: -BOUNDS.d / 2, z1: BOUNDS.d / 2 };
  const bb = (view === 'state' ? selState : selDist).bb;
  return { x0: bb.min.x, x1: bb.max.x, z0: bb.min.z, z1: bb.max.z };
}
function keepInBounds() { // never let a stray swipe or scroll fling the map away
  if (phase !== 'india' || !BOUNDS) return;
  const b = viewBox(), px = (b.x1 - b.x0) * 0.2, pz = (b.z1 - b.z0) * 0.2, t = controls.target;
  const nx = clamp(t.x, b.x0 - px, b.x1 + px), nz = clamp(t.z, b.z0 - pz, b.z1 + pz);
  if (nx !== t.x || nz !== t.z) { camera.position.x += nx - t.x; camera.position.z += nz - t.z; t.x = nx; t.z = nz; }
}
let levelDist = 100, zoomIntent = 0, lastLevelJump = 0;
function setZoomRange(v) {
  levelDist = v.dist;
  const deep = view === 'district' || view === 'college';
  controls.minDistance = deep ? 0.06 : v.dist * 0.3; // inside a district you can zoom until one college fills the screen
  controls.maxDistance = v.dist * 1.6;
  controls.zoomToCursor = deep; // zoom towards the finger / cursor so a crowded city opens up where you point
  controls.zoomSpeed = deep ? 0.9 : 0.55;
  controls.maxPolarAngle = deep ? 1.0 : 1.22;
}
function semanticZoom(now) {
  if (phase !== 'india' || !controls.enabled || now - zoomIntent > 350 || now - lastLevelJump < 1600) return;
  const d = camSph().dist;
  if (d > levelDist * 1.45 && view !== 'india') { lastLevelJump = now; return back(); }
  if (d < levelDist * 0.42 && (view === 'india' || view === 'state')) {
    const vr = { x: innerWidth / 2 - (isDesk() && !panel.hidden ? 210 : 0), y: (topH() + innerHeight - covered()) / 2 };
    const h = pick(vr.x, vr.y);
    if (h && h.state && view === 'india') { lastLevelJump = now; selectState(h.state); }
    else if (h && h.district && view === 'state') { lastLevelJump = now; selectDistrict(h.district); }
  }
}
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, clock.getDelta()), now = performance.now();
  if (phase === 'globe') {
    if (!globeDrag) { // gentle glide after a flick, then a slow idle spin
      const idle = now - lastGlobeTouch > 3000, ms = dt * 1000;
      spinT += spinVel * ms + (idle ? dt * 0.08 : 0); tiltT += tiltVel * ms;
      const decay = Math.pow(0.05, dt); spinVel *= decay; tiltVel *= decay;
      if (idle) { const goal = 0.5 + Math.round((tiltT - 0.5) / (Math.PI * 2)) * Math.PI * 2; tiltT += (goal - tiltT) * dt * 0.5; }
    }
    const f = 1 - Math.exp(-dt * 6); spin += (spinT - spin) * f; tilt += (tiltT - tilt) * f;
    setGlobeRot();
  }
  if (phase === 'globe') {
    gZoomS += (gZoom - gZoomS) * (1 - Math.exp(-dt * 4));
    const g = globeView(); controls.target.copy(g.target); placeCamera(g.target, g.dist * gZoomS, g.polar, 0);
    const near = smooth(0.62, 0.92, gZoomS); // 1 = default view, 0 = zoomed right in
    vo.y = globeOffsetY() * near;
    if (!gsap.isTweening(heroEl)) { heroEl.style.opacity = near.toFixed(3); heroEl.style.pointerEvents = near < 0.3 ? 'none' : ''; }
    if (!gsap.isTweening(tilesEl)) { tilesEl.style.opacity = near.toFixed(3); tilesEl.style.pointerEvents = near < 0.3 ? 'none' : ''; }
  }
  if (controls.enabled) { controls.update(); keepInBounds(); semanticZoom(now); }
  camera.setViewOffset(innerWidth, innerHeight, vo.x, vo.y, innerWidth, innerHeight);
  updateGlobeLabels();
  updateLabels(now);
  renderer.render(scene, camera);
}

// ---------------- boot ----------------
async function boot() {
  $('#join').href = REF;
  gsap.set(['#ctl'], { autoAlpha: 0, y: 14 });
  const [d, geo, gj, wc, wi] = await Promise.all([fetch('/api/data').then(r => r.json()), fetch('/india.json').then(r => r.json()), fetch('/globe.json').then(r => r.json()), fetch('/countries.json').then(r => r.json()), fetch('/w/index.json').then(r => r.json())]);
  GEO = geo; GJ = gj; WINDEX = wi;
  WORLDC = wc.map(w => { const xs = w.rings.flat().map(p => p[0]), ys = w.rings.flat().map(p => p[1]); const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys); return Object.assign(w, { x0, x1, y0, y1, area: (x1 - x0) * (y1 - y0) }); });
  for (const w of [...wc, ...wi]) NAME2ISO.set(w.n.toLowerCase(), w.iso);
  NAME2ISO.set('usa', 'USA'); NAME2ISO.set('united states', 'USA'); NAME2ISO.set('uk', 'GBR'); NAME2ISO.set('uae', 'ARE');
  buildStates(geo); BOUNDS_IN = BOUNDS; setData(d); buildGlobe(gj); buildAbroadDots(); colorRegions(STATES, 0);
  resize();
  const g = globeView(); controls.target.copy(g.target); placeCamera(g.target, g.dist, g.polar, g.az);
  vo.y = globeOffsetY();
  buildDive(IN_C); buildGlobeLabels(); renderLegend();
  tickBar(); setInterval(tickBar, 30000);
  requestAnimationFrame(frame);
  // entrance: loader out, hero words up, tiles float in and keep bobbing
  gsap.to('#loader', { autoAlpha: 0, duration: 0.6, delay: 0.15, onComplete: () => $('#loader').remove() });
  document.body.classList.remove('booting');
  gsap.from('#hero > *', { y: 36, autoAlpha: 0, duration: 1, stagger: 0.09, ease: 'power3.out', delay: 0.25 });
  gsap.from(globe.scale, { x: 0.8, y: 0.8, z: 0.8, duration: 1.8, ease: 'expo.out' });
  gsap.from('#glabels', { autoAlpha: 0, duration: 1.2, delay: 1 });
  gsap.from('#gcta > *', { y: 30, autoAlpha: 0, duration: 0.9, stagger: 0.08, ease: 'power3.out', delay: 0.5 });
  countUp();
  setInterval(poll, 5 * 60 * 1000);
  const xm = location.pathname.match(/^\/x\/([a-z]{3})/);
  if (xm) { setTimeout(() => dive(true, xm[1].toUpperCase()), 600); }
  const r = xm ? null : routeNow(), um = location.pathname.match(/^\/u\/([a-z0-9]+)/), who = um && PERSON.get(um[1]);
  if (who && !who.c.india) setTimeout(() => { flashName = who.n; goCollege(who.c); openCard(who); }, 900);
  else if (r) { pendingRoute = r; setTimeout(() => dive(true), 600); }
}
window.__sme = { dbg: () => ({ pad: streetPad(), cov: covered(), h: STREET.map && STREET.map.getContainer().clientHeight, ph: panel.offsetHeight, yp: gsap.getProperty(panel, 'yPercent'), refit: (STREET.d && streetFit(STREET.d), 1) }), fit: () => { // where the selected region sits on screen vs the free area (debug)
    const o = view === 'state' ? selState : selDist || null; let box = null;
    if (STREET.on && STREET.map && STREET.d) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const r of STREET.d.rings) for (const p of r) { const q = STREET.map.project(p); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } box = { x0, x1, y0, y1, src: 'street' }; }
    else if (o) { const bb = o.bb; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const X of [bb.min.x, bb.max.x]) for (const Z of [bb.min.z, bb.max.z]) { const p = toScreen(tmpW.set(X, 0.5, Z)); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); } box = { x0, x1, y0, y1, src: '3d' }; }
    const free = isDesk() ? { x0: 0, x1: innerWidth - (panel.hidden ? 0 : 430), y0: topH(), y1: innerHeight } : { x0: 0, x1: innerWidth, y0: topH(), y1: innerHeight - covered() };
    const r = v => Math.round(v);
    if (sel && STREET.on && STREET.pos && STREET.pos.get(sel.id)) { const q = STREET.map.project(STREET.pos.get(sel.id)); box = { x0: q.x, x1: q.x, y0: q.y, y1: q.y, src: 'pin' }; }
    return { view, box: box && { x0: r(box.x0), x1: r(box.x1), y0: r(box.y0), y1: r(box.y1), cx: r((box.x0 + box.x1) / 2), cy: r((box.y0 + box.y1) / 2), src: box.src }, free: { ...free, cx: r((free.x0 + free.x1) / 2), cy: r((free.y0 + free.y1) / 2) }, sheet, panelTop: r(panel.getBoundingClientRect().top) };
  }, st: () => ({ phase, view, street: STREET.on, sel: sel && sel.id, dist: selDist && selDist.name, state: selState && selState.name, tab, panel: !panel.hidden, h2: ($('#panel-body h2') || {}).textContent }), back: () => back(), diveTo: iso => dive(iso), region: n => selectState(REGIONS.find(g => g.name === n || g.code === n)), cur: () => CUR && { iso: CUR.iso, n: CUR.n, reg: CUR.reg, regions: REGIONS.length }, card: id => makeCard(BY_ID.get(id)), pcard: (id, f) => makePersonCard(PERSON.get(id) || PEOPLE[0], f), people: () => PEOPLE.slice(0, 5).map(p => p.id), openCard: id => openCard(PERSON.get(id)),  dive: () => dive(), state: id => goState(STATES.find(s => s.id === id)), college: id => goCollege(BY_ID.get(id)), district: n => selectDistrict(DISTS.find(d => d.name === n || d.id === n)), layer: setLayer };
boot().catch(e => { console.error(e); $('#loader').innerHTML = '<p style="color:#6b6a64">Could not load the map. Please refresh.</p>'; });

// lock browser zoom (pinch, ctrl+scroll, ctrl +/-): only the map zooms
addEventListener('gesturestart', e => e.preventDefault(), { passive: false });
addEventListener('gesturechange', e => e.preventDefault(), { passive: false });
addEventListener('wheel', e => { if (e.ctrlKey || e.metaKey) e.preventDefault(); }, { passive: false });
addEventListener('touchmove', e => { if (e.touches.length > 1 && e.target !== canvas && !e.target.closest('#street')) e.preventDefault(); }, { passive: false });
addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && ['+', '=', '-', '0'].includes(e.key)) e.preventDefault(); });
let lastTouchEnd = 0;
addEventListener('touchend', e => { const n = Date.now(); if (n - lastTouchEnd < 300 && e.target !== canvas && !e.target.closest('button, a, input, #street')) e.preventDefault(); lastTouchEnd = n; }, { passive: false });
