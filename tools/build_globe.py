"""Dotted-globe data for ShowMeEmbarko.
- land: evenly spread points (Fibonacci sphere) on land, each tagged with its country (lc)
- countries: names + label points, so the page can mark any country that has builders
- fine: a denser dot grid for small countries that have builders today, so they read clearly
- india: India's own dense grid (from the official boundary)
Output: showmeembarko/public/globe.json"""
import json, math, os
HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(HERE, '..', 'showmeembarko')
countries = json.load(open(os.path.join(HERE, 'raw', 'ne_110m_countries.geojson')))['features']
india = json.load(open(os.path.join(APP, 'public', 'india.json')))

def rings_of(g):
    return g['coordinates'] if g['type'] == 'Polygon' else [r for p in g['coordinates'] for r in p]
def prep(rings):
    out = []
    for r in rings:
        xs = [p[0] for p in r]; ys = [p[1] for p in r]
        out.append((min(xs), max(xs), min(ys), max(ys), r))
    return out
def inside(lon, lat, rings):
    hit = False
    for x0, x1, y0, y1, r in rings:
        if lon < x0 or lon > x1 or lat < y0 or lat > y1: continue
        c = False
        for (xa, ya), (xb, yb) in zip(r, r[1:] + r[:1]):
            if (ya > lat) != (yb > lat) and lon < (xb - xa) * (lat - ya) / (yb - ya) + xa: c = not c
        if c: hit = not hit
    return hit

I = prep([r for s in india['states'] for r in s['rings']])
C = []
for f in countries:
    p = f['properties']
    if p['NAME'] == 'India': continue  # drawn from the official boundary instead
    C.append({'n': p['NAME'], 'la': round(p['LABEL_Y'], 2), 'lo': round(p['LABEL_X'], 2), 'rings': prep(rings_of(f['geometry']))})

# countries that have builders right now (from the college rules)
rules = json.load(open(os.path.join(APP, 'data', 'rules.json')))
have = {r['state'] for r in rules if r.get('state')} & {c['n'] for c in C}

N = 26000
ga = math.pi * (3 - math.sqrt(5))
land, lc, count = [], [], {}
for i in range(N):
    y = 1 - 2 * (i + 0.5) / N
    lat = math.degrees(math.asin(y)); lon = math.degrees((i * ga) % (2 * math.pi)) - 180
    if inside(lon, lat, I): continue
    for k, c in enumerate(C):
        if inside(lon, lat, c['rings']):
            land += [round(lat, 2), round(lon, 2)]; lc.append(k); count[k] = count.get(k, 0) + 1
            break

def grid(rings, step):
    xs = [p[0] for _, _, _, _, r in rings for p in r]; ys = [p[1] for _, _, _, _, r in rings for p in r]
    out, lat = [], min(ys)
    while lat <= max(ys):
        lon = min(xs) + (step / 2 if int(round(lat / step)) % 2 else 0)
        while lon <= max(xs):
            if inside(lon, lat, rings): out += [round(lat, 2), round(lon, 2)]
            lon += step / max(0.3, math.cos(math.radians(lat)))
        lat += step
    return out

fine = {}
for k, c in enumerate(C):
    if c['n'] in have and count.get(k, 0) < 80:
        fine[c['n']] = grid(c['rings'], 0.55)

ind = grid(I, 0.55)
out = os.path.join(APP, 'public', 'globe.json')
json.dump({'land': land, 'lc': lc, 'countries': [{'n': c['n'], 'la': c['la'], 'lo': c['lo']} for c in C], 'fine': fine, 'india': ind},
          open(out, 'w'), separators=(',', ':'))
print('land', len(land) // 2, 'india', len(ind) // 2, 'fine', {k: len(v) // 2 for k, v in fine.items()}, 'bytes', os.path.getsize(out))
