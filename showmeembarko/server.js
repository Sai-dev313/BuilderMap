// Builder Map: a live map of everyone in the Embarko Student Challenge.
// One Node process, no dependencies. Embarko calls /tasks/refresh every 15 minutes (see embarko.json).
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PORT = Number(process.env.PORT) || 8080;
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, '.data');
const SNAP = path.join(DATA_DIR, 'snapshot.json');
const SRC = 'https://embarko.ai/api/challenge';
const UA = 'BuilderMap/1.0 (+https://buildermap.embarko.app)';
const STALE_MS = 30 * 60 * 1000;      // refresh lazily if the cron hasn't run for 30 min
const FULL_MS = 2 * 60 * 60 * 1000;   // re-read every community page every 2 hours

fs.mkdirSync(DATA_DIR, { recursive: true });
const COLLEGES = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'colleges.json'), 'utf8'));
const RULES = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'rules.json'), 'utf8'))
  .map(r => Object.assign(r, { rx: new RegExp(r.re) }));

// ---------- college text -> place (must match tools/geocode.py norm) ----------
function norm(s) {
  s = String(s || '').toLowerCase().replace(/&/g, ' and ');
  s = s.replace(/[^a-z0-9 ]+/g, ' ');
  s = s.replace(/\b(insitute|institue|instiute|intitute|inst)\b/g, 'institute');
  s = s.replace(/\b(engg|engineerig|enginnering|engineeing)\b/g, 'engineering');
  s = s.replace(/\b(univ|universty|univeristy|unversity)\b/g, 'university');
  s = s.replace(/\b(clg|colleg|collage)\b/g, 'college');
  s = s.replace(/\b(tech|techonology|technolgy|tecnology)\b/g, 'technology');
  return s.replace(/\s+/g, ' ').trim();
}
function place(collegeText) {
  const n = norm(collegeText);
  if (!n) return null;
  const hit = COLLEGES[n];
  if (hit) return hit;
  for (const r of RULES) {
    if (r.rx.test(n)) return r.mode ? null : r;
  }
  return null;
}
function slug(s) {
  return String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'college';
}

// ---------- snapshot ----------
let snap = null;
let model = null;          // { json, gz, etag }
let refreshing = null;

function loadSnapshot() {
  try { snap = JSON.parse(fs.readFileSync(SNAP, 'utf8')); }
  catch { snap = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'seed.json'), 'utf8')); saveSnapshot(); }
}
function saveSnapshot() {
  const tmp = SNAP + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(snap));
  fs.renameSync(tmp, SNAP);
}

async function getJSON(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 20000);
  try {
    const r = await fetch(url, { headers: { 'user-agent': UA, accept: 'application/json' }, signal: ctl.signal });
    if (!r.ok) throw new Error(url + ' -> HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

async function refresh() {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    const started = Date.now();
    const lb = await getJSON(SRC + '/leaderboard');
    if (!lb || !Array.isArray(lb.rows) || lb.rows.length < 100) throw new Error('leaderboard looks wrong; keeping last snapshot');
    const rows = lb.rows.map(r => ({ id: r.id, name: r.name, college: r.college, submitted: !!r.submitted, posts: r.posts | 0, referrals: r.referrals | 0 }));

    // community: newest first, 24 per page. Stop at the first page we already fully know, unless a full pass is due.
    const known = new Map((snap.community.items || []).map(i => [i.id, i]));
    const full = !snap.lastFullAt || Date.now() - Date.parse(snap.lastFullAt) > FULL_MS;
    const fresh = new Map();
    let total = snap.community.total, waiting = snap.community.waiting;
    for (let p = 1; p <= 80; p++) {
      const d = await getJSON(SRC + '/community?page=' + p);
      const items = d.items || [];
      if (p === 1) { total = d.total ?? total; waiting = d.waiting ?? waiting; }
      if (!items.length) break;
      let allKnown = true;
      for (const i of items) {
        if (!known.has(i.id)) allKnown = false;
        fresh.set(i.id, { id: i.id, appUrl: i.appUrl || null, city: i.city || '', platforms: (i.posts || []).map(x => x.platform), submittedAt: i.submittedAt || null });
      }
      if (allKnown && !full) break;
    }
    const merged = full ? fresh : new Map([...known, ...fresh]);

    let activity = snap.activity || [];
    try {
      const a = await getJSON(SRC + '/activity');
      activity = mergeActivity(activity, a.items || []);
    } catch { /* optional */ }

    snap = {
      fetchedAt: new Date().toISOString(),
      lastFullAt: full ? new Date().toISOString() : snap.lastFullAt,
      registered: lb.registered || rows.length,
      rows,
      community: { total, waiting, items: [...merged.values()] },
      activity,
    };
    saveSnapshot();
    build();
    return `ok: ${rows.length} people, ${merged.size} submissions, ${full ? 'full' : 'incremental'} pass in ${Date.now() - started} ms`;
  })();
  try { return await refreshing; } finally { refreshing = null; }
}

function mergeActivity(old, items) {
  const seen = new Set(old.map(a => a.text + a.at));
  const out = old.slice();
  for (const i of items) if (!seen.has(i.text + i.at)) out.push({ text: i.text, at: i.at });
  out.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return out.slice(0, 40);
}

// ---------- the model the page draws ----------
function build() {
  const sub = new Map(snap.community.items.map(i => [i.id, i]));
  // apps submitted by more than one person are copies / placeholders: never promote them
  const urlCount = new Map();
  for (const i of snap.community.items) if (i.appUrl) urlCount.set(i.appUrl, (urlCount.get(i.appUrl) || 0) + 1);

  // Bulk-created accounts ("Ubuntu1", "Ubuntu2", … all at one college) would fake a college's rank.
  // A name made of one word + a number, shared by 5+ accounts, is left off the map.
  const famRx = /^\s*([A-Za-z][A-Za-z ._-]*?)\s*\d+\s*\.?\s*$/;
  const fam = new Map();
  for (const r of snap.rows) { const m = famRx.exec(r.name || ''); if (m) { const k = m[1].toLowerCase(); fam.set(k, (fam.get(k) || 0) + 1); } }
  const isBulk = r => { const m = famRx.exec(r.name || ''); return !!m && fam.get(m[1].toLowerCase()) >= 5; };

  const colleges = new Map();
  let placed = 0, unplaced = 0, hidden = 0;
  const submittedColleges = new Set();
  let posts = 0;
  const referrers = [];

  for (const r of snap.rows) {
    posts += r.posts;
    // same rule as Embarko's own counter: distinct college text (trimmed, case-insensitive) among submitted entries
    const ck = String(r.college || '').trim().toLowerCase();
    if (r.submitted && ck) submittedColleges.add(ck);
    if (isBulk(r)) { hidden++; continue; }
    const s = sub.get(r.id);
    const stage = r.posts > 0 ? 2 : r.submitted ? 1 : 0;
    const p = place(r.college);
    const refRec = r.referrals > 0 ? { n: r.name, r: r.referrals, c: p ? p.canon : (r.college || '').trim(), st: stage, p: r.posts } : null;
    if (refRec) referrers.push(refRec);
    if (!p) { unplaced++; continue; }
    placed++;
    const key = p.canon + '|' + p.state;
    let c = colleges.get(key);
    if (!c) {
      c = { id: '', n: p.canon, city: p.city || '', st: p.state, la: p.lat, lo: p.lng, reg: 0, sub: 0, post: 0, refs: 0, ppl: [], apps: [] };
      colleges.set(key, c);
    }
    c.reg++; if (stage >= 1) c.sub++; if (stage === 2) c.post++; c.refs += r.referrals;
    c.ppl.push([r.name, stage, r.referrals, r.posts, r.id]);
    if (refRec) refRec._c = c;
    if (s && s.appUrl && urlCount.get(s.appUrl) === 1 && /^https:\/\/[a-z0-9-]+\.embarko\.app\/?$/i.test(s.appUrl)) {
      c.apps.push([s.appUrl.replace(/\/$/, ''), r.name]);
      c.ppl[c.ppl.length - 1][5] = s.appUrl.replace(/\/$/, ''); // this builder's own live app
    }
  }
  // stable unique slugs
  const used = new Set();
  const list = [...colleges.values()].sort((a, b) => b.reg - a.reg || a.n.localeCompare(b.n));
  for (const c of list) {
    let id = slug(c.n);
    if (used.has(id)) id = slug(c.n + ' ' + (c.city || c.st));
    let k = 2; const base = id;
    while (used.has(id)) id = base + '-' + k++;
    used.add(id); c.id = id;
    c.ppl.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }
  let campus = {}; try { campus = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'campus.json'), 'utf8')); } catch { }
  for (const c of list) { const cp = campus[c.id]; if (cp) c.campus = [cp[0], cp[1]]; } // real campus location from OpenStreetMap
  referrers.sort((a, b) => b.r - a.r);
  for (const r of referrers) { r.id = r._c ? r._c.id : null; delete r._c; }

  // live ticker: newest submissions + newest registrations from Embarko's feed
  const nameById = new Map(snap.rows.map(r => [r.id, r]));
  const ticker = [];
  for (const i of [...snap.community.items].sort((a, b) => String(b.submittedAt).localeCompare(String(a.submittedAt))).slice(0, 25)) {
    const r = nameById.get(i.id); if (!r || isBulk(r)) continue;
    const p = place(r.college);
    ticker.push({ t: 'ship', who: r.name, where: p ? p.canon : '', at: i.submittedAt });
  }
  for (const a of snap.activity || []) ticker.push({ t: 'join', text: a.text, at: a.at });
  ticker.sort((a, b) => String(b.at).localeCompare(String(a.at)));

  const out = {
    updatedAt: snap.fetchedAt,
    totals: {
      registered: snap.registered,
      submitted: snap.community.total || snap.community.items.length,
      posts,
      colleges: submittedColleges.size,
      listed: snap.rows.length,
      placed, unplaced, hidden,
      onMap: { reg: placed, sub: list.reduce((a, c) => a + c.sub, 0), post: list.reduce((a, c) => a + c.post, 0) },
      collegesOnMap: list.length,
    },
    colleges: list,
    referrers: referrers.slice(0, 50),
    ticker: ticker.slice(0, 30),
  };
  const json = Buffer.from(JSON.stringify(out));
  model = { json, gz: zlib.gzipSync(json, { level: 9 }), etag: '"' + snap.fetchedAt + '"', byId: new Map(list.map(c => [c.id, c])),
    byPerson: new Map(list.flatMap(c => c.ppl.map(p => [p[4], { n: p[0], stage: p[1], c }]))) };
}

function isStale() { return !snap || Date.now() - Date.parse(snap.fetchedAt) > STALE_MS; }

// ---------- http ----------
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };
const fileCache = new Map();
function readStatic(rel) {
  if (fileCache.has(rel)) return fileCache.get(rel);
  const full = path.join(PUBLIC, rel);
  if (!full.startsWith(PUBLIC + path.sep)) return null;
  let buf; try { buf = fs.readFileSync(full); } catch { return null; }
  const type = TYPES[path.extname(full)] || 'application/octet-stream';
  const gz = /text|json|svg/.test(type) ? zlib.gzipSync(buf, { level: 9 }) : null;
  const f = { buf, gz, type };
  fileCache.set(rel, f);
  return f;
}
function send(req, res, status, type, buf, gz, headers = {}) {
  const useGz = gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  res.writeHead(status, Object.assign({ 'content-type': type, 'vary': 'accept-encoding', 'x-content-type-options': 'nosniff' }, useGz ? { 'content-encoding': 'gzip' } : {}, headers));
  res.end(req.method === 'HEAD' ? undefined : (useGz ? gz : buf));
}
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function pageFor(req, res, collegeId, personId) {
  const f = readStatic('index.html');
  let html = f.buf.toString('utf8');
  const who = personId && model.byPerson.get(personId);
  const c = who ? who.c : collegeId && model.byId.get(collegeId);
  if (c) {
    const title = who ? `${who.n} is building in #DeployWithEmbarko · Builder Map` : `${c.n} · ${c.reg} builder${c.reg === 1 ? '' : 's'} on the Builder Map`;
    const desc = who
      ? `${who.n} from ${c.n} is one of ${c.reg} builders from their college in the Embarko Student Challenge. Find yourself on the live map.`
      : `${c.n}${c.city ? ', ' + c.city : ''} has ${c.reg} students in the Embarko Student Challenge (${c.sub} shipped an app). Find your college on the live map of #DeployWithEmbarko.`;
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`)
      .replace(/(<meta property="og:title" content=")[^"]*/, '$1' + esc(title))
      .replace(/(<meta name="description" content=")[^"]*/, '$1' + esc(desc))
      .replace(/(<meta property="og:description" content=")[^"]*/, '$1' + esc(desc));
  }
  const buf = Buffer.from(html);
  send(req, res, 200, f.type, buf, zlib.gzipSync(buf), { 'cache-control': 'no-cache' });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const p = decodeURIComponent(url.pathname);

    if (p === '/tasks/refresh') {
      if (!process.env.CRON_SECRET || req.headers.authorization !== 'Bearer ' + process.env.CRON_SECRET) {
        res.writeHead(401, { 'content-type': 'text/plain' }); return res.end('unauthorized');
      }
      const msg = await refresh();
      res.writeHead(200, { 'content-type': 'text/plain' }); return res.end(msg);
    }
    if (p === '/api/data') {
      if (isStale()) refresh().catch(e => console.error('lazy refresh failed:', e.message));
      if (req.headers['if-none-match'] === model.etag) { res.writeHead(304); return res.end(); }
      return send(req, res, 200, 'application/json', model.json, model.gz, { 'cache-control': 'public, max-age=60', etag: model.etag });
    }
    if (p === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('ok ' + snap.fetchedAt); }

    if (p === '/' || p === '/index.html') return pageFor(req, res, null);
    const m = p.match(/^\/c\/([a-z0-9-]+)\/?$/);
    if (m) return pageFor(req, res, m[1]);
    if (/^\/s\/[a-z0-9-]+\/?$/.test(p)) return pageFor(req, res, null);
    if (/^\/x\/[a-z]{3}\/?$/.test(p)) return pageFor(req, res, null);
    const u = p.match(/^\/u\/([a-z0-9]+)\/?$/);
    if (u) return pageFor(req, res, null, u[1]);

    const f = readStatic(p.replace(/^\/+/, ''));
    if (f) return send(req, res, 200, f.type, f.buf, f.gz, { 'cache-control': 'public, max-age=300' });
    res.writeHead(404, { 'content-type': 'text/plain' }); res.end('not found');
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.writeHead(500, { 'content-type': 'text/plain' });
    res.end('error');
  }
});

loadSnapshot();
build();
server.listen(PORT, '0.0.0.0', () => console.log(`Builder Map on :${PORT} · snapshot ${snap.fetchedAt} · ${model.byId.size} colleges`));
