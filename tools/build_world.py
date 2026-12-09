"""Every country as a 3D-ready map of its states/provinces, for ShowMeEmbarko's per-country view.

Input : raw/ne_10m_admin_1_states_provinces.geojson (Natural Earth admin-1)
        showmeembarko/public/india.json (India's official boundary, used to respect India's map)
Output: showmeembarko/public/w/<ISO3>.json   {n, iso, regions:[{n, code, rings}]}
        showmeembarko/public/w/index.json   [{iso, n, la, lo, regions}]

India's official boundary is respected in every neighbour:
  - provinces whose centre lies inside it (e.g. Gilgit-Baltistan, PoK) are dropped
  - any vertex of a neighbouring province that falls inside it is snapped onto India's outer border
    (this trims Aksai Chin out of Xizang and cleans small mismatches between the two datasets)
India itself is not written here: it keeps its own states → districts data.
"""
import json, math, os, sys, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_map import dp, area

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(HERE, '..', 'showmeembarko', 'public')
OUT = os.path.join(APP, 'w')
os.makedirs(OUT, exist_ok=True)

# ---------- India's official outline ----------
india = json.load(open(os.path.join(APP, 'india.json')))
I_RINGS = [[tuple(p) for p in r] for s in india['states'] for r in s['rings']]
I_BOX = (min(p[0] for r in I_RINGS for p in r), max(p[0] for r in I_RINGS for p in r),
         min(p[1] for r in I_RINGS for p in r), max(p[1] for r in I_RINGS for p in r))

def in_rings(x, y, rings):
    hit = False
    for r in rings:
        c = False
        for (xa, ya), (xb, yb) in zip(r, r[1:] + r[:1]):
            if (ya > y) != (yb > y) and x < (xb - xa) * (y - ya) / (yb - ya) + xa: c = not c
        if c: hit = not hit
    return hit

def in_india(x, y):
    if x < I_BOX[0] or x > I_BOX[1] or y < I_BOX[2] or y > I_BOX[3]: return False
    return in_rings(x, y, I_RINGS)

# India's outer border = state edges with India on one side and not-India on the other
OUTER = []
for r in I_RINGS:
    for a, b in zip(r, r[1:] + r[:1]):
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy) or 1
        nx, ny = -dy / L * 0.05, dx / L * 0.05
        if in_india(mx + nx, my + ny) != in_india(mx - nx, my - ny): OUTER.append((a, b))

def snap(x, y):
    best, bd = (x, y), 1e18
    for (ax, ay), (bx, by) in OUTER:
        dx, dy = bx - ax, by - ay; L = dx * dx + dy * dy
        t = 0 if L == 0 else max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / L))
        px, py = ax + t * dx, ay + t * dy; d = (px - x) ** 2 + (py - y) ** 2
        if d < bd: bd, best = d, (px, py)
    return best

# ---------- provinces ----------
src = json.load(open(os.path.join(HERE, 'raw', 'ne_10m_admin_1_states_provinces.geojson')))['features']
by = collections.defaultdict(list)
names = {}
for f in src:
    p = f['properties']
    iso = p['adm0_a3']
    if iso in ('IND', 'KAS'): continue  # India has its own data; KAS = disputed Kashmir unit, part of India's official map
    if in_india(p['longitude'], p['latitude']): continue  # e.g. Gilgit-Baltistan, PoK
    g = f['geometry']
    if not g: continue
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    by[iso].append((p, [poly[0] for poly in polys]))
    names[iso] = p['admin']

def pname(p):
    return p.get('name_en') or p.get('name') or p.get('admin') or 'Region'

def code_of(p, used):
    cands = [p.get('postal'), (p.get('iso_3166_2') or '').split('-')[-1], ''.join(w[0] for w in pname(p).split() if w[:1].isalpha())[:3]]
    for c in cands:
        c = (c or '').strip().upper()
        if 1 < len(c) <= 4 and c.replace('.', '').isalnum() and c not in used: return c
    base = pname(p)[:3].upper(); c, k = base, 2
    while c in used: c = base[:2] + str(k); k += 1
    return c

index, total = [], 0
for iso, provs in sorted(by.items()):
    lons = [x for _, rs in provs for r in rs for x, _ in r]
    # countries across the antimeridian (Russia, Fiji, NZ islands…) are unwrapped so they stay in one piece
    wrap = max(lons) - min(lons) > 180 and (max([x + 360 if x < 0 else x for x in lons]) - min([x + 360 if x < 0 else x for x in lons])) < max(lons) - min(lons)
    fix = (lambda x: x + 360 if x < 0 else x) if wrap else (lambda x: x)
    all_pts = [(fix(x), y) for _, rs in provs for r in rs for x, y in r]
    ext = max(max(p[0] for p in all_pts) - min(p[0] for p in all_pts), max(p[1] for p in all_pts) - min(p[1] for p in all_pts), 0.05)
    tol = max(0.004, ext * 0.0028)
    min_area = (ext * 0.004) ** 2
    near_india = not (max(p[0] for p in all_pts) < I_BOX[0] - 1 or min(p[0] for p in all_pts) > I_BOX[1] + 1 or max(p[1] for p in all_pts) < I_BOX[2] - 1 or min(p[1] for p in all_pts) > I_BOX[3] + 1)
    used, regions = set(), []
    for p, rs in provs:
        rings = []
        for r in rs:
            pts = [(fix(x), y) for x, y in r]
            if near_india: pts = [snap(x, y) if in_india(x, y) else (x, y) for x, y in pts]
            if abs(area(pts)) < min_area: continue
            s = dp(pts, tol)
            if len(s) >= 4 and abs(area(s)) > min_area * 0.5: rings.append([[round(x, 3), round(y, 3)] for x, y in s])
        if not rings: continue
        c = code_of(p, used); used.add(c)
        regions.append({'n': pname(p), 'code': c, 'rings': rings})
    if not regions: continue
    path = os.path.join(OUT, iso + '.json')
    json.dump({'n': names[iso], 'iso': iso, 'regions': regions}, open(path, 'w'), separators=(',', ':'))
    total += os.path.getsize(path)
    xs = [x for g in regions for r in g['rings'] for x, _ in r]; ys = [y for g in regions for r in g['rings'] for _, y in r]
    index.append({'iso': iso, 'n': names[iso], 'la': round((min(ys) + max(ys)) / 2, 2), 'lo': round(((min(xs) + max(xs)) / 2 + 180) % 360 - 180, 2), 'regions': len(regions)})
json.dump(index, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
print(len(index), 'countries', sum(i['regions'] for i in index), 'regions', total, 'bytes total;',
      'largest', sorted(((os.path.getsize(os.path.join(OUT, i['iso'] + '.json')), i['iso']) for i in index))[-5:])
