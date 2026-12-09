"""Per-state district outlines for ShowMeEmbarko's drill-down view.
Writes showmeembarko/public/d/<state-slug>.json, loaded only when a state is opened."""
import json, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_map import NAME_FIX, dp, rings_of, area
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'showmeembarko', 'public', 'd')
os.makedirs(OUT, exist_ok=True)
slug = lambda s: re.sub(r'^-+|-+$', '', re.sub(r'[^a-z0-9]+', '-', s.lower()))
fs = json.load(open(os.path.join(HERE, 'raw', '748915.geojson')))['features']
seen, by = set(), {}
for f in fs:
    p = f['properties']
    if not p.get('district') or not p.get('st_nm'): continue
    sig = json.dumps(f['geometry']['coordinates'])[:400]
    if sig in seen: continue
    seen.add(sig)
    st = NAME_FIX.get(p['st_nm'], p['st_nm'])
    rings = []
    for r in rings_of(f['geometry']):
        if abs(area(r)) < 0.0003: continue
        s = dp([tuple(x) for x in r], 0.0008)
        if len(s) >= 4: rings.append([[round(x, 3), round(y, 3)] for x, y in s])
    if rings: by.setdefault(st, []).append({'n': p['district'].strip(), 'rings': rings})
total = 0
for st, ds in by.items():
    path = os.path.join(OUT, slug(st) + '.json')
    json.dump({'state': st, 'districts': sorted(ds, key=lambda d: d['n'])}, open(path, 'w'), separators=(',', ':'))
    total += os.path.getsize(path)
print(len(by), 'states', sum(len(v) for v in by.values()), 'districts', total, 'bytes')
