"""Build the India state map + a city gazetteer for ShowMeEmbarko.

Inputs (tools/raw):
  748915.geojson  district polygons (udit-001/india-maps-data, official India boundary)
  IN.txt          GeoNames India dump
Outputs:
  showmeembarko/public/india.json   states as simplified polygons [[lon,lat],...]
  tools/places.json                 populated places with lat/lng/state (via point-in-polygon)
"""
import json, math, os, collections, sys

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'raw')
OUT_MAP = os.path.join(HERE, '..', 'showmeembarko', 'public', 'india.json')
OUT_PLACES = os.path.join(HERE, 'places.json')

NAME_FIX = {
    'Andaman & Nicobar': 'Andaman and Nicobar Islands', 'Andaman and Nicobar': 'Andaman and Nicobar Islands',
    'Dadra and Nagar Haveli and Daman and Diu': 'Dadra & Nagar Haveli and Daman & Diu',
    'Delhi': 'Delhi', 'NCT of Delhi': 'Delhi', 'Jammu & Kashmir': 'Jammu and Kashmir',
}

def key(p):
    return (round(p[0], 5), round(p[1], 5))

def rings_of(geom):
    if geom['type'] == 'Polygon':
        return geom['coordinates']
    out = []
    for poly in geom['coordinates']:
        out += poly
    return out

def dissolve(rings):
    """Cancel shared edges between districts, then stitch the remaining edges into rings."""
    cnt = collections.Counter()
    directed = []
    for ring in rings:
        pts = [key(p) for p in ring]
        for a, b in zip(pts, pts[1:]):
            if a == b:
                continue
            cnt[frozenset((a, b))] += 1
            directed.append((a, b))
    nxt = collections.defaultdict(list)
    for a, b in directed:
        if cnt[frozenset((a, b))] == 1:
            nxt[a].append(b)
    out = []
    while nxt:
        start = next(iter(nxt))
        ring = [start]
        cur = start
        while True:
            lst = nxt.get(cur)
            if not lst:
                break
            n = lst.pop()
            if not lst:
                del nxt[cur]
            ring.append(n)
            cur = n
            if cur == start:
                break
        if len(ring) >= 4:
            out.append(ring)
    return out

def dp(pts, tol):
    if len(pts) < 3:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop()
        ax, ay = pts[i]; bx, by = pts[j]
        dx, dy = bx - ax, by - ay
        L = dx * dx + dy * dy
        best, bi = -1, -1
        for k in range(i + 1, j):
            px, py = pts[k]
            if L == 0:
                d = (px - ax) ** 2 + (py - ay) ** 2
            else:
                t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L))
                d = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2
            if d > best:
                best, bi = d, k
        if best > tol * tol:
            keep[bi] = True
            stack += [(i, bi), (bi, j)]
    return [p for p, k in zip(pts, keep) if k]

def area(r):
    return 0.5 * sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:]))

def pip(x, y, ring):
    inside = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            inside = not inside
    return inside

def main():
    src = json.load(open(os.path.join(RAW, '748915.geojson')))
    by_state = collections.defaultdict(list)
    outlines = collections.defaultdict(list)
    seen = set()
    for f in src['features']:
        st = f['properties'].get('st_nm')
        if not st:
            continue
        sig = json.dumps(f['geometry']['coordinates'])
        if sig in seen:
            continue
        seen.add(sig)
        st = NAME_FIX.get(st, st)
        if f['properties'].get('district'):
            by_state[st] += rings_of(f['geometry'])
        else:
            outlines[st] += rings_of(f['geometry'])
    states = []
    full = {}
    for st in sorted(set(by_state) | set(outlines)):
        if outlines.get(st):
            merged = [[key(p) for p in r] for r in outlines[st]]
        else:
            merged = dissolve(by_state[st])
        full[st] = merged
        simp = []
        for r in merged:
            a = abs(area(r))
            if a < 0.0004:          # specks: keep only if island-ish and visible after simplification
                if a < 0.00005:
                    continue
            s = dp(r, 0.004)
            if len(s) < 4:
                s = r if len(r) <= 12 else dp(r, 0.004)
            if len(s) >= 4:
                simp.append([[round(x, 3), round(y, 3)] for x, y in s])
        states.append({'name': st, 'rings': simp})
        print(f'{st:45s} rings {len(merged):4d} -> {len(simp):3d}, pts {sum(len(r) for r in simp)}', file=sys.stderr)
    json.dump({'states': states}, open(OUT_MAP, 'w'), separators=(',', ':'))
    print('map bytes', os.path.getsize(OUT_MAP), file=sys.stderr)

    # gazetteer
    bboxes = {}
    for st, rings in full.items():
        xs = [p[0] for r in rings for p in r]; ys = [p[1] for r in rings for p in r]
        bboxes[st] = (min(xs), max(xs), min(ys), max(ys))
    def state_of(lon, lat):
        for st, (x0, x1, y0, y1) in bboxes.items():
            if x0 <= lon <= x1 and y0 <= lat <= y1:
                hits = sum(pip(lon, lat, r) for r in full[st])
                if hits % 2 == 1:
                    return st
        return None
    places = []
    with open(os.path.join(RAW, 'IN.txt'), encoding='utf-8') as fh:
        for line in fh:
            c = line.rstrip('\n').split('\t')
            if c[6] != 'P':
                continue
            pop = int(c[14] or 0)
            if pop < 5000 and c[7] not in ('PPLA', 'PPLA2', 'PPLC'):
                continue
            lat, lon = float(c[4]), float(c[5])
            st = state_of(lon, lat)
            if not st:
                continue
            alts = [a for a in c[3].split(',') if a and all(ord(ch) < 128 for ch in a)][:12]
            places.append({'name': c[2], 'alt': alts, 'lat': round(lat, 4), 'lng': round(lon, 4), 'pop': pop, 'state': st})
    places.sort(key=lambda p: -p['pop'])
    json.dump(places, open(OUT_PLACES, 'w'))
    print('places', len(places), file=sys.stderr)

if __name__ == '__main__':
    main()
