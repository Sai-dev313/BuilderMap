"""Real campus locations from OpenStreetMap (Nominatim), one request per second as its usage policy asks.

Input : JSON list [[id, name, city, state, reg, lat, lng], ...] (argv[1])
Output: showmeembarko/data/campus.json  {college_id: [lat, lng, osm_name]}
A result is kept only if it is an education place (university / college / school / institute)
and lies within 60 km of the college's town, so a wrong match is unlikely.
"""
import json, subprocess, math, os, sys, time, urllib.parse, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'showmeembarko', 'data', 'campus.json')
UA = 'BuilderMapGeocoder/1.0 (community student project, one-off batch)'
EDU_TYPES = {'university', 'college', 'school', 'research_institute', 'training', 'education'}

def km(a, b, c, d):
    p = math.pi / 180
    return 12742 * math.asin(math.sqrt(math.sin((c - a) * p / 2) ** 2 + math.cos(a * p) * math.cos(c * p) * math.sin((d - b) * p / 2) ** 2))

def search(q, india):
    params = {'q': q, 'format': 'jsonv2', 'limit': 5, 'addressdetails': 0}
    if india: params['countrycodes'] = 'in'
    url = 'https://nominatim.openstreetmap.org/search?' + urllib.parse.urlencode(params)
    for k in range(3):
        try:  # curl: this Python build cannot verify HTTPS certificates
            out = subprocess.run(['curl', '-sfL', '--max-time', '25', '-A', UA, url], capture_output=True, check=True).stdout
            return json.loads(out)
        except Exception:
            time.sleep(3 * (k + 1))
    return []

items = json.load(open(sys.argv[1]))
out = json.load(open(OUT)) if os.path.exists(OUT) else {}
done = 0
for cid, name, city, st, reg, lat, lng in items:
    if cid in out: continue
    india = st not in ('Nigeria', 'Malaysia', 'Nepal', 'Pakistan', 'Canada')
    best = None
    for q in [f'{name}, {city}' if city else name, name]:
        for r in search(q, india):
            t = (r.get('type') or '') + ' ' + (r.get('category') or '')
            if not any(e in t for e in EDU_TYPES): continue  # campuses are tagged amenity / building / landuse = education
            d = km(lat, lng, float(r['lat']), float(r['lon']))
            if d <= 60 and (best is None or d < best[0]): best = (d, float(r['lat']), float(r['lon']), r.get('name') or '')
        time.sleep(1.05)
        if best: break
    out[cid] = [round(best[1], 6), round(best[2], 6), best[3]] if best else None
    done += 1
    if done % 25 == 0:
        json.dump(out, open(OUT, 'w')); print(done, 'done,', sum(1 for v in out.values() if v), 'found', flush=True)
json.dump(out, open(OUT, 'w'))
print('total', len(out), 'found', sum(1 for v in out.values() if v))
