"""College photos from Wikipedia (lead image of the college's own article, via the public MediaWiki API).

Input : a JSON list [[id, name, city, state, reg], ...] (argv[1])
Output: showmeembarko/data/photos.json  {college_id: {img, page, title}}
A photo is used only when the article title closely matches the college name and the
article describes an educational institution, so a wrong match is unlikely.
"""
import json, subprocess, os, re, sys, time, urllib.parse, urllib.request, concurrent.futures as cf

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'showmeembarko', 'data', 'photos.json')
UA = 'BuilderMapBot/1.0 (community student project; contact via site)'
EDU = re.compile(r'universit|college|institut|school|academy|vidyapeeth|vishwavidyalaya|polytechnic|educational|campus', re.I)
STOP = {'of', 'and', 'the', 'for', 'in', 'at', 'institute', 'college', 'university', 'technology', 'engineering', 'science', 'sciences', 'management', 'research'}

def toks(s):
    return [w for w in re.sub(r'[^a-z0-9 ]', ' ', s.lower()).split() if w]

def score(name, title):
    a, b = set(toks(name)), set(toks(title))
    if not a or not b: return 0
    core = (a - STOP) or a
    return len(core & b) / len(core) * 0.7 + len(a & b) / len(a | b) * 0.3

def get(url):
    for k in range(3):
        try:  # curl: this Python build cannot verify HTTPS certificates
            out = subprocess.run(['curl', '-sfL', '--max-time', '25', '-A', UA, url], capture_output=True, check=True).stdout
            return json.loads(out)
        except Exception:
            time.sleep(1.5 * (k + 1))
    return None

def lookup(item):
    cid, name, city, st, reg = item
    q = urllib.parse.urlencode({'action': 'query', 'format': 'json', 'generator': 'search', 'gsrsearch': name, 'gsrlimit': 5,
                                'prop': 'pageimages|description|info', 'piprop': 'thumbnail', 'pithumbsize': 800, 'inprop': 'url'})
    d = get('https://en.wikipedia.org/w/api.php?' + q)
    best = None
    for p in ((d or {}).get('query') or {}).get('pages', {}).values():
        if 'thumbnail' not in p: continue
        desc = p.get('description', '') + ' ' + p['title']
        if not EDU.search(desc): continue
        sc = score(name, p['title'])
        if sc >= 0.75 and (not best or sc > best[0]): best = (sc, p)
    time.sleep(0.15)
    if not best: return cid, None
    p = best[1]
    src = re.sub(r'\?.*$', '', p['thumbnail']['source'])
    return cid, {'img': src, 'page': p['fullurl'], 'title': p['title']}

items = json.load(open(sys.argv[1]))
out = json.load(open(OUT)) if os.path.exists(OUT) else {}
todo = [i for i in items if i[0] not in out]
with cf.ThreadPoolExecutor(4) as ex:
    for cid, res in ex.map(lookup, todo):
        out[cid] = res
json.dump(out, open(OUT, 'w'), indent=0)
hits = {k: v for k, v in out.items() if v}
print(len(items), 'colleges;', len(hits), 'with photos')
for k, v in list(hits.items())[:25]: print(' ', k, '→', v['title'])
