"""
Couples devotional: 52 weeks for husbands and wives, plus ways to connect and cheap dates.

  python3 -I scripts/couples_devotional.py NASB_JSON           check only
  python3 -I scripts/couples_devotional.py NASB_JSON --write   check, then write src/portal/member/couplesData.js
  python3 -I scripts/couples_devotional.py --refs              print every reference, one per line

NASB_JSON maps each reference to its NASB 1995 text (fetched from Bible Gateway).
Checks: 52 weeks of 7 days, day 1 is the week's passage, every reference has NASB text,
each key verse and every quote in curly double quotes matches the NASB 1995 word for word,
no daily verse repeats or overlaps another anywhere in the year, no repeated question or sentence,
every question ends with a question mark, and no dashes, straight double quotes, or symbols.
"""
import json, os, re, sys, importlib.util

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HERE = os.path.join(ROOT, 'scripts', 'couples')

def load(name):
    spec = importlib.util.spec_from_file_location(name, os.path.join(HERE, name + '.py'))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

PARTS = [load(f'weeks{i}') for i in range(1, 5)]
EX = load('extras')
WEEKS = [dict(w, part=i) for i, p in enumerate(PARTS) for w in p.WEEKS]

def parse(ref):
    m = re.match(r'^(.+?) (\d+)(?::(\d+)(?:-(\d+))?)?$', ref)
    if not m: raise ValueError(ref)
    book, ch = m.group(1), int(m.group(2))
    a = int(m.group(3)) if m.group(3) else 1
    z = int(m.group(4)) if m.group(4) else (a if m.group(3) else 999)
    return book, ch, a, z

def all_refs():
    out = []
    for w in WEEKS:
        out += [r for r, _ in w['days']] + [w['key'][0]]
    return sorted(set(out))

norm = lambda s: re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]', ' ', s.lower().replace('’', '').replace("'", ''))).strip()

def check(nasb):
    P = []
    if len(WEEKS) != 52: P.append(f'{len(WEEKS)} weeks, not 52')
    seen_q, seen_s, seen_t, spans = {}, {}, set(), []
    for n, w in enumerate(WEEKS, 1):
        tag = f'week {n} ({w["title"]})'
        if w['title'] in seen_t: P.append(f'{tag}: repeated title')
        seen_t.add(w['title'])
        if len(w['days']) != 7: P.append(f'{tag}: {len(w["days"])} days')
        if w['days'][0][0] != w['passage']: P.append(f'{tag}: day 1 is not the passage')
        refs = [r for r, _ in w['days']]
        for r in refs + [w['key'][0]]:
            if not nasb.get(r): P.append(f'{tag}: no NASB text for {r}')
        for i, r in enumerate(refs):
            b, c, a, z = parse(r)
            for (r2, n2, b2, c2, a2, z2) in spans:
                if b == b2 and c == c2 and a <= z2 and a2 <= z:
                    P.append(f'{tag}: {r} repeats or overlaps {r2} in week {n2}')
            spans.append((r, n, b, c, a, z))
        week_text = ' '.join(nasb.get(r, '') for r in refs + [w['key'][0]])
        kr, kq = w['key']
        if norm(kq) not in norm(nasb.get(kr, '')): P.append(f'{tag}: key verse not exact in {kr}: {kq}')
        kb, kc, ka, kz = parse(kr)
        if not any(parse(r)[0] == kb and parse(r)[1] == kc and parse(r)[2] <= ka and kz <= parse(r)[3] for r in refs):
            P.append(f'{tag}: key verse {kr} is not one of the week\'s readings')
        prose = '\n'.join([w['devo'], w['try_'], w['pray'], w.get('note', '')] + [q for _, q in w['days']])
        for q in re.findall(r'“(.+?)”', prose):
            if norm(q) not in norm(week_text): P.append(f'{tag}: quote not exact in the week\'s verses: {q}')
        for _, q in w['days']:
            if not q.endswith('?'): P.append(f'{tag}: question without a question mark: {q}')
            k = norm(q)
            if k in seen_q: P.append(f'{tag}: repeated question (week {seen_q[k]}): {q}')
            seen_q[k] = n
        for s in re.split(r'(?<=[.!?])\s+', w['devo']):
            k = norm(s)
            if len(k) > 40:
                if k in seen_s: P.append(f'{tag}: repeated sentence (week {seen_s[k]}): {s}')
                seen_s[k] = n
        words = len(w['devo'].split())
        if not 140 <= words <= 280: P.append(f'{tag}: devotional is {words} words')
    texts = [EX.INTRO, EX.CARE] + EX.HOW + [x for p in EX.CONNECT + EX.ALIVE for x in p] + [i for _, items in EX.DATES for i in items] + [x for g, _ in EX.DATES for x in [g]]
    for w in WEEKS:
        texts += [w['title'], w['devo'], w['try_'], w['pray'], w.get('note', '')] + [q for _, q in w['days']]
    for t in texts:
        if re.search(r'[–—]|\s-\s|[&#@*%$|<>]', t): P.append(f'dash or symbol: {t[:80]}')
        if '"' in t: P.append(f'straight double quote: {t[:80]}')
    return P

def main():
    if sys.argv[1:] == ['--refs']:
        print('\n'.join(all_refs())); return
    nasb = json.load(open(sys.argv[1], encoding='utf-8'))
    P = check(nasb)
    if P:
        print('\n'.join(P)); print(f'{len(P)} problems'); sys.exit(1)
    data = {
        'intro': EX.INTRO, 'how': EX.HOW, 'care': EX.CARE,
        'parts': [{'title': p.PART[0], 'about': p.PART[1]} for p in PARTS],
        'weeks': [{'n': n, 'part': w['part'], 'title': w['title'], 'passage': w['passage'],
                   'key': {'ref': w['key'][0], 'text': w['key'][1]}, 'devo': w['devo'].split('\n\n'),
                   'days': [{'ref': r, 'ask': q} for r, q in w['days']], 'try': w['try_'], 'pray': w['pray'],
                   **({'note': w['note']} if w.get('note') else {})} for n, w in enumerate(WEEKS, 1)],
        'connect': [{'title': a, 'text': b} for a, b in EX.CONNECT],
        'alive': [{'title': a, 'text': b} for a, b in EX.ALIVE],
        'dates': [{'title': g, 'ideas': items} for g, items in EX.DATES],
    }
    days = sum(len(w['days']) for w in data['weeks'])
    if '--write' in sys.argv:
        js = ('// Couples devotional: 52 weeks for husbands and wives.\n'
              '// Generated by scripts/couples_devotional.py, which checks every reference and quote. Edit scripts/couples, not this file.\n\n'
              f'export const COUPLES = {json.dumps(data, ensure_ascii=False, indent=1)}\n')
        open(os.path.join(ROOT, 'src/portal/member/couplesData.js'), 'w', encoding='utf-8').write(js)
        json.dump(data, open(sys.argv[1].replace('.json', '_data.json'), 'w'), ensure_ascii=False)
    words = sum(len(' '.join(w['devo']).split()) for w in data['weeks'])
    print(f'52 weeks, {days} days, {len(all_refs())} references, {words} devotional words: all checks passed')

if __name__ == '__main__':
    main()
