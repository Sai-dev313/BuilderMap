"""More campus photos from Wikidata (property P18 'image', files on Wikimedia Commons, freely licensed).

Input : JSON list [[id, name, city, state, reg], ...] (argv[1])
Adds to showmeembarko/data/photos.json only colleges that do not have a photo yet.
A match needs: the Wikidata label (or alias) names the same college (core words match both ways,
the town may be extra), the item is an educational institution, and it has an image.
"""
import json, os, re, subprocess, sys, urllib.parse, concurrent.futures as cf

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'showmeembarko', 'data', 'photos.json')
UA = 'BuilderMapBot/1.0 (community student project; one-off batch)'
STOP = {'of', 'and', 'the', 'for', 'in', 'at', 'institute', 'college', 'university', 'technology', 'engineering', 'science',
        'sciences', 'management', 'research', 'school', 'academy', 'deemed', 'be', 'to', 'a', 'group', 'institutions', 'campus'}
EDU = re.compile(r'universit|college|institut|school|academy|educational|polytechnic|vidyapeeth|vishwavidyalaya', re.I)

def get(url):
    try:
        out = subprocess.run(['curl', '-sfL', '--max-time', '25', '-A', UA, url], capture_output=True, check=True).stdout
        return json.loads(out)
    except Exception:
        return None

toks = lambda s: [w for w in re.sub(r'[^a-z0-9 ]', ' ', (s or '').lower()).split() if w]

def same(name, label, town):
    a, b, t = set(toks(name)) - STOP, set(toks(label)) - STOP, set(toks(town))
    return bool(a and b) and a <= b | t and b <= a | t

def lookup(item):
    cid, name, city, st, reg = item
    town = f'{city} {st}'
    d = get('https://www.wikidata.org/w/api.php?' + urllib.parse.urlencode({'action': 'wbsearchentities', 'search': name, 'language': 'en', 'limit': 7, 'format': 'json', 'type': 'item'}))
    cands = [r for r in (d or {}).get('search', []) if same(name, r.get('label', ''), town) or any(same(name, a, town) for a in r.get('aliases', []) or [])]
    cands = [r for r in cands if EDU.search((r.get('description') or '') + ' ' + r.get('label', ''))]
    if not cands: return cid, None
    ids = '|'.join(r['id'] for r in cands[:4])
    e = get('https://www.wikidata.org/w/api.php?' + urllib.parse.urlencode({'action': 'wbgetentities', 'ids': ids, 'props': 'claims|labels|sitelinks/urls', 'languages': 'en', 'format': 'json'}))
    for r in cands[:4]:
        ent = ((e or {}).get('entities') or {}).get(r['id']) or {}
        img = ent.get('claims', {}).get('P18')
        if not img: continue
        f = img[0]['mainsnak'].get('datavalue', {}).get('value')
        if not f: continue
        src = 'https://commons.wikimedia.org/wiki/Special:FilePath/' + urllib.parse.quote(f.replace(' ', '_')) + '?width=800'
        page = 'https://www.wikidata.org/wiki/' + r['id']
        return cid, {'img': src, 'page': page, 'title': r.get('label', '')}
    return cid, None

items = json.load(open(sys.argv[1]))
have = json.load(open(OUT)) if os.path.exists(OUT) else {}
todo = [i for i in items if not have.get(i[0])]
new = 0
with cf.ThreadPoolExecutor(4) as ex:
    for cid, res in ex.map(lookup, todo):
        if res: have[cid] = res; new += 1; print(f'  {cid} → {res["title"]}', flush=True)
json.dump(have, open(OUT, 'w'), indent=0)
print('added', new, 'photos; total', sum(1 for v in have.values() if v))
