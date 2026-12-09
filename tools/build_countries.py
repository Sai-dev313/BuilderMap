"""All country outlines (Natural Earth 110m) for the globe hover/click and the per-country 3D view.
India is left out: it uses the official boundary. Output: showmeembarko/public/countries.json"""
import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
fs = json.load(open(os.path.join(HERE, 'raw', 'ne_110m_countries.geojson')))['features']
out = []
for f in fs:
    p = f['properties']
    if p['NAME'] == 'India': continue
    g = f['geometry']; polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    rings = [[[round(x, 2), round(y, 2)] for x, y in poly[0]] for poly in polys]  # outer rings only
    out.append({'n': p['NAME'], 'iso': p['ADM0_A3'], 'la': round(p['LABEL_Y'], 2), 'lo': round(p['LABEL_X'], 2), 'rings': rings})
path = os.path.join(HERE, '..', 'showmeembarko', 'public', 'countries.json')
json.dump(out, open(path, 'w'), separators=(',', ':'))
print(len(out), 'countries', os.path.getsize(path), 'bytes')
