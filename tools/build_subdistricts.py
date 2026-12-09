"""Adds sub-districts (tehsils / mandals / talukas) to each state's district file.

Input : raw/ind_adm3.geojson  (geoBoundaries IND ADM3, ODbL, sourced from lgdirectory.gov.in)
        showmeembarko/public/d/<state>.json (official district outlines, from build_districts.py)
Output: the same d/<state>.json files, each district gaining "subs": [{n, rings, lx, ly}]
Each sub-district is assigned to the district that contains its label point. Only the inner lines are
drawn on the map (the district's own official outline stays the outer border).
"""
import json, os, re, sys, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_map import dp, area

HERE = os.path.dirname(os.path.abspath(__file__))
DDIR = os.path.join(HERE, '..', 'showmeembarko', 'public', 'd')

def inside(x, y, rings):
    hit = False
    for r in rings:
        c = False
        for (xa, ya), (xb, yb) in zip(r, r[1:] + r[:1]):
            if (ya > y) != (yb > y) and x < (xb - xa) * (y - ya) / (yb - ya) + xa: c = not c
        if c: hit = not hit
    return hit

def label_point(rings):
    """A point well inside the largest ring: centroid if inside, else the best of a small grid."""
    r = max(rings, key=lambda r: abs(area(r)))
    A = cx = cy = 0
    for (x0, y0), (x1, y1) in zip(r, r[1:] + r[:1]):
        f = x0 * y1 - x1 * y0; A += f; cx += (x0 + x1) * f; cy += (y0 + y1) * f
    if abs(A) > 1e-12:
        cx /= 3 * A; cy /= 3 * A
        if inside(cx, cy, [r]): return cx, cy
    xs = [p[0] for p in r]; ys = [p[1] for p in r]
    best = (xs[0], ys[0]); bd = -1
    for i in range(1, 12):
        for j in range(1, 12):
            x = min(xs) + (max(xs) - min(xs)) * i / 12; y = min(ys) + (max(ys) - min(ys)) * j / 12
            if not inside(x, y, [r]): continue
            d = min((x - a) ** 2 + (y - b) ** 2 for a, b in r[::3])
            if d > bd: bd, best = d, (x, y)
    return best

subs = []
for f in json.load(open(os.path.join(HERE, 'raw', 'ind_adm3.geojson')))['features']:
    g = f['geometry']
    if not g: continue
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    rings = [[(round(x, 4), round(y, 4)) for x, y in p[0]] for p in polys]
    rings = [r for r in rings if abs(area(r)) > 1e-5]
    if not rings: continue
    name = re.sub(r'\s*\((Pt|Part)\)\s*$', '', f['properties'].get('shapeName') or '').strip()
    lx, ly = label_point(rings)
    xs = [p[0] for r in rings for p in r]; ys = [p[1] for r in rings for p in r]
    subs.append({'n': name, 'rings': rings, 'lx': lx, 'ly': ly, 'box': (min(xs), max(xs), min(ys), max(ys))})
print('sub-districts', len(subs))

total = 0; placed = 0
for path in sorted(glob.glob(os.path.join(DDIR, '*.json'))):
    data = json.load(open(path))
    for d in data['districts']:
        drings = [[tuple(p) for p in r] for r in d['rings']]
        xs = [p[0] for r in drings for p in r]; ys = [p[1] for r in drings for p in r]
        box = (min(xs), max(xs), min(ys), max(ys))
        mine = []
        for s in subs:
            if s['lx'] < box[0] or s['lx'] > box[1] or s['ly'] < box[2] or s['ly'] > box[3]: continue
            if not inside(s['lx'], s['ly'], drings): continue
            rr = []
            for r in s['rings']:
                q = dp(r, 0.0012)
                if len(q) >= 4: rr.append([[round(x, 3), round(y, 3)] for x, y in q])
            if rr: mine.append({'n': s['n'], 'lx': round(s['lx'], 3), 'ly': round(s['ly'], 3), 'rings': rr})
        if len(mine) > 1: d['subs'] = mine; placed += len(mine)
        else: d.pop('subs', None)
    json.dump(data, open(path, 'w'), separators=(',', ':'))
    total += os.path.getsize(path)
print('placed', placed, 'sub-districts; district files total', total, 'bytes')
