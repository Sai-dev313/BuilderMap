"""Map free-text college names to a canonical college + city/state/lat/lng.

Order of resolution for each normalized college string:
  1. manual.tsv  (regex  |  canonical name  |  place)   -- hand-curated, first match wins
  2. a place name found inside the string (gazetteer, longest/most populous wins)
  3. the city the person typed on the community submission form (submitters only)
  4. unplaced
Writes showmeembarko/data/colleges.json (used by the server for both seed + live data).
"""
import json, os, re, collections, sys, difflib

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, 'raw')
OUT = os.path.join(HERE, '..', 'showmeembarko', 'data', 'colleges.json')

STOP_PLACE = set('''
university college institute school academy technology engineering science sciences arts commerce management
national international government govt public private central state india indian new old north south east west
sri shri sree saint st mount model memorial global city valley nagar pur puram vidya vidyalaya mandir
amity christ jain rama krishna ganga gandhi nehru indira rajiv lakshmi laxmi sai durga shiva shiv hindu
royal heritage modern standard city pioneer excel nirma ramaiah reva presidency acharya oxford cambridge
anna crescent sathyabama bharath bharat vels hindustan karunya kalinga gitam lovely chitkara galgotias
sharda bennett manipal symbiosis nmims vignan vardhaman malla reddy narayana chaitanya gokaraju vasavi
mahindra jntu osmania kakatiya andhra madras bombay calcutta poona sagar kalam mangalam saugor sigma simga ambedkar
'''.split())

def norm(s):
    s = (s or '').lower().replace('&', ' and ')
    s = re.sub(r'[^a-z0-9 ]+', ' ', s)
    s = re.sub(r'\b(insitute|institue|instiute|intitute|inst)\b', 'institute', s)
    s = re.sub(r'\b(engg|engineerig|enginnering|engineeing)\b', 'engineering', s)
    s = re.sub(r'\b(univ|universty|univeristy|unversity)\b', 'university', s)
    s = re.sub(r'\b(clg|colleg|collage)\b', 'college', s)
    s = re.sub(r'\b(tech|techonology|technolgy|tecnology)\b', 'technology', s)
    return re.sub(r'\s+', ' ', s).strip()

def load_places():
    places = json.load(open(os.path.join(HERE, 'places.json')))
    by_name = {}
    for p in places:
        names = {norm(p['name'])} | {norm(a) for a in p['alt'] if 3 <= len(a) <= 30}
        for n in names:
            if not n or n in STOP_PLACE or len(n) < 4:
                continue
            if n not in by_name or by_name[n]['pop'] < p['pop']:
                by_name[n] = p
    return places, by_name

def load_manual():
    rules = []
    path = os.path.join(HERE, 'manual.tsv')
    if os.path.exists(path):
        for line in open(path, encoding='utf-8'):
            line = line.rstrip('\n')
            if not line.strip() or line.startswith('#'):
                continue
            parts = [x.strip() for x in line.split(' | ')]
            if len(parts) < 3:
                print('bad manual line', line, file=sys.stderr); continue
            rules.append((re.compile(parts[0]), parts[1], parts[2]))
    return rules

def find_place(s, by_name, min_pop=15000):
    words = s.split()
    best = None
    for n in range(3, 0, -1):
        for i in range(len(words) - n + 1):
            cand = ' '.join(words[i:i + n])
            p = by_name.get(cand)
            if p and (p['pop'] >= min_pop or n > 1):
                score = (n, p['pop'])
                if best is None or score > best[0]:
                    best = (score, p)
    return best[1] if best else None

def resolve_place(text, by_name):
    """Manual 'place' field: 'City' or 'City, State' or 'lat,lng,State'."""
    m = re.match(r'^(-?\d+\.?\d*),\s*(-?\d+\.?\d*),\s*(.+)$', text)
    if m:
        lat, lng = float(m.group(1)), float(m.group(2))
        near = min(PLACES, key=lambda q: (q['lat'] - lat) ** 2 + (q['lng'] - lng) ** 2)
        close = (near['lat'] - lat) ** 2 + (near['lng'] - lng) ** 2 < 0.15 ** 2
        return {'name': near['name'] if close else '', 'lat': lat, 'lng': lng, 'state': m.group(3), 'pop': 0}
    city = norm(text.split(',')[0])
    p = by_name.get(city)
    if p is None:
        # allow small/STOP places when named explicitly
        for q in PLACES:
            if norm(q['name']) == city:
                p = q; break
    return p

SMALL = {'of', 'and', 'the', 'for', 'in', 'at', 'de'}
def nice_name(raw):
    """Title-case names typed in all-lower or ALL-CAPS; keep short acronyms upper-case."""
    s = re.sub(r'\s+', ' ', raw).strip(' .,')
    if s != s.lower() and s != s.upper():
        return s
    out = []
    for i, w in enumerate(s.split(' ')):
        lw = w.lower()
        if i and lw in SMALL:
            out.append(lw)
        elif len(w) <= 4 and w.isalpha() and not any(v in lw for v in 'aeiou'):
            out.append(w.upper())
        else:
            out.append(lw[:1].upper() + lw[1:])
    return ' '.join(out)

def main():
    global PLACES
    PLACES, by_name = load_places()
    rules = load_manual()
    lb = json.load(open(os.path.join(RAW, 'leaderboard.json')))['rows']
    comm = json.load(open(os.path.join(RAW, 'community.json')))['items']
    city_of = {c['id']: c.get('city') or '' for c in comm}
    strings = collections.Counter()
    raw_variants = collections.defaultdict(collections.Counter)
    typed_city = collections.defaultdict(collections.Counter)
    for r in lb:
        n = norm(r.get('college'))
        if not n:
            continue
        strings[n] += 1
        raw_variants[n][(r.get('college') or '').strip()] += 1
        if city_of.get(r['id']):
            typed_city[n][norm(city_of[r['id']])] += 1
    out = {}
    how = collections.Counter()
    missing = collections.Counter()
    for s, cnt in strings.items():
        rec = None
        mode = None
        for rx, canon, place in rules:
            if rx.search(s):
                if place in ('-', '~'):
                    mode = place
                    break
                p = resolve_place(place, by_name)
                if p is None:
                    print('manual place not found:', place, file=sys.stderr)
                    break
                rec = dict(canon=canon, city=p['name'], state=p['state'], lat=p['lat'], lng=p['lng'], how='manual')
                break
        if mode == '-':
            missing[s] = cnt; how['unplaced'] += cnt
            continue
        if rec is None:
            p = None if mode == '~' else find_place(s, by_name)
            if p is None and typed_city[s]:
                p = by_name.get(typed_city[s].most_common(1)[0][0])
                h = 'typed-city'
            else:
                h = 'name'
            if p is not None:
                canon = raw_variants[s].most_common(1)[0][0]
                rec = dict(canon=canon, city=p['name'], state=p['state'], lat=p['lat'], lng=p['lng'], how=h)
        if rec is None:
            missing[s] = cnt
            how['unplaced'] += cnt
            continue
        how[rec['how']] += cnt
        out[s] = rec
    tot = sum(strings.values())
    print(f'rows {tot}  strings {len(strings)}  ' + '  '.join(f'{k}={v} ({v*100//tot}%)' for k, v in how.most_common()), file=sys.stderr)
    for rec in out.values():
        if rec['how'] != 'manual':
            rec['canon'] = nice_name(rec['canon'])
    json.dump(out, open(OUT, 'w'), separators=(',', ':'))
    # resolved manual rules, so the live server can place new spellings the same way
    resolved = []
    for rx, canon, place in rules:
        if place in ('-', '~'):
            resolved.append({'re': rx.pattern, 'mode': place})
            continue
        p = resolve_place(place, by_name)
        if p:
            resolved.append({'re': rx.pattern, 'canon': canon, 'city': p['name'],
                             'state': p['state'], 'lat': p['lat'], 'lng': p['lng']})
    json.dump(resolved, open(os.path.join(os.path.dirname(OUT), 'rules.json'), 'w'), separators=(',', ':'))
    with open(os.path.join(HERE, 'unplaced.txt'), 'w') as fh:
        for s, c in missing.most_common():
            fh.write(f'{c}\t{s}\n')

if __name__ == '__main__':
    main()
