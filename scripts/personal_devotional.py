"""
Personal devotionals: 52 weeks for men and 52 weeks for ladies, for every season of life.

  python3 -I scripts/personal_devotional.py men NASB_JSON            check only
  python3 -I scripts/personal_devotional.py men NASB_JSON --write    check, then write src/portal/member/menData.js
  python3 -I scripts/personal_devotional.py ladies --refs            print every reference, one per line

Content lives in scripts/men and scripts/ladies (weeks1.py to weeks4.py, plus extras.py).
NASB_JSON maps each reference to its NASB 1995 text (fetched from Bible Gateway).
Checks: 52 weeks of 7 days, day 1 is the week's passage, every reference has NASB text,
each key verse and every quote in curly double quotes matches the NASB 1995 word for word,
no daily verse repeats or overlaps another anywhere in the year, no repeated title, question or sentence,
every question ends with a question mark, nothing assumes a spouse or children (every season of life),
the season guide points at real weeks, and no dashes, straight double quotes, or symbols.
"""
import json, os, re, sys, importlib.util

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KINDS = {'men': ('MEN', 'menData.js', 'Devotional for men'), 'ladies': ('LADIES', 'ladiesData.js', 'Devotional for ladies')}

def load(kind, name):
    spec = importlib.util.spec_from_file_location(f'{kind}_{name}', os.path.join(ROOT, 'scripts', kind, name + '.py'))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m

def parse(ref):
    m = re.match(r'^(.+?) (\d+)(?::(\d+)(?:-(\d+))?)?$', ref)
    if not m: raise ValueError(ref)
    book, ch = m.group(1), int(m.group(2))
    a = int(m.group(3)) if m.group(3) else 1
    z = int(m.group(4)) if m.group(4) else (a if m.group(3) else 999)
    return book, ch, a, z

norm = lambda s: re.sub(r'\s+', ' ', re.sub(r'[^a-z0-9 ]', ' ', s.lower().replace('’', '').replace("'", ''))).strip()

# Every season of life: single, married, widowed, divorced, with or without kids.
# A sentence may only speak of a spouse or children if it makes room for those who don't have one.
# Scripture quoted in curly quotes is exempt.
ASSUME = re.compile(r'\byour (wife|husband|spouse|kids|children|marriage|sons|daughters|grandkids)\b', re.I)
OPEN = re.compile(r'\b(if|whether|or|any|some of you|for some)\b', re.I)

def check(WEEKS, EX, nasb):
    P = []
    if len(WEEKS) != 52: P.append(f'{len(WEEKS)} weeks, not 52')
    seen_q, seen_s, seen_t, spans = {}, {}, {}, []
    for n, w in enumerate(WEEKS, 1):
        tag = f'week {n} ({w["title"]})'
        if w['title'] in seen_t: P.append(f'{tag}: repeated title')
        seen_t[w['title']] = n
        if len(w['days']) != 7: P.append(f'{tag}: {len(w["days"])} days')
        if w['days'][0][0] != w['passage']: P.append(f'{tag}: day 1 is not the passage')
        refs = [r for r, _ in w['days']]
        for r in refs + [w['key'][0]]:
            if nasb is not None and not nasb.get(r): P.append(f'{tag}: no NASB text for {r}')
        for r in refs:
            b, c, a, z = parse(r)
            for (r2, n2, b2, c2, a2, z2) in spans:
                if b == b2 and c == c2 and a <= z2 and a2 <= z:
                    P.append(f'{tag}: {r} repeats or overlaps {r2} in week {n2}')
            spans.append((r, n, b, c, a, z))
        kr, kq = w['key']
        kb, kc, ka, kz = parse(kr)
        if not any(parse(r)[0] == kb and parse(r)[1] == kc and parse(r)[2] <= ka and kz <= parse(r)[3] for r in refs):
            P.append(f'{tag}: key verse {kr} is not one of the week\'s readings')
        if nasb is not None:
            week_text = ' '.join(nasb.get(r, '') for r in refs + [kr])
            if norm(kq) not in norm(nasb.get(kr, '')): P.append(f'{tag}: key verse not exact in {kr}: {kq}')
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
    for title, _, picks in EX.SEASONS:
        for t in picks:
            if t not in seen_t: P.append(f'season guide "{title}" points at a week that does not exist: {t}')
    texts = [EX.INTRO, EX.CARE] + EX.HOW + [x for p in EX.HABITS for x in p] + [x for s in EX.SEASONS for x in s[:2]]
    for w in WEEKS:
        texts += [w['title'], w['devo'], w['try_'], w['pray'], w.get('note', '')] + [q for _, q in w['days']]
    for t in texts:
        if re.search(r'[–—]|\s-\s|[&#@*%$|<>]', t): P.append(f'dash or symbol: {t[:80]}')
        if '"' in t: P.append(f'straight double quote: {t[:80]}')
        for s in re.split(r'(?<=[.!?])\s+', t):
            if ASSUME.search(re.sub(r'“.+?”', '', s)) and not OPEN.search(s): P.append(f'assumes a spouse or kids: {s[:100]}')
    return P, seen_t

def main():
    kind = sys.argv[1]
    const, out, label = KINDS[kind]
    PARTS = [load(kind, f'weeks{i}') for i in range(1, 5)]
    EX = load(kind, 'extras')
    WEEKS = [dict(w, part=i) for i, p in enumerate(PARTS) for w in p.WEEKS]
    refs = sorted({r for w in WEEKS for r in [x for x, _ in w['days']] + [w['key'][0]]})
    if sys.argv[2:] == ['--refs']:
        print('\n'.join(refs)); return
    nasb = None if sys.argv[2] == '--draft' else json.load(open(sys.argv[2], encoding='utf-8'))
    P, num = check(WEEKS, EX, nasb)
    if P:
        print('\n'.join(P)); print(f'{len(P)} problems'); sys.exit(1)
    data = {
        'intro': EX.INTRO, 'how': EX.HOW, 'care': EX.CARE,
        'parts': [{'title': p.PART[0], 'about': p.PART[1]} for p in PARTS],
        'weeks': [{'n': n, 'part': w['part'], 'title': w['title'], 'passage': w['passage'],
                   'key': {'ref': w['key'][0], 'text': w['key'][1]}, 'devo': w['devo'].split('\n\n'),
                   'days': [{'ref': r, 'ask': q} for r, q in w['days']], 'try': w['try_'], 'pray': w['pray'],
                   **({'note': w['note']} if w.get('note') else {})} for n, w in enumerate(WEEKS, 1)],
        'habits': [{'title': a, 'text': b} for a, b in EX.HABITS],
        'seasons': [{'title': a, 'text': b, 'weeks': [num[t] for t in picks]} for a, b, picks in EX.SEASONS],
    }
    if '--write' in sys.argv:
        js = (f'// {label}: 52 weeks, one short reading and question a day.\n'
              f'// Generated by scripts/personal_devotional.py, which checks every reference and quote. Edit scripts/{kind}, not this file.\n\n'
              f'export const {const} = {json.dumps(data, ensure_ascii=False, indent=1)}\n')
        open(os.path.join(ROOT, 'src/portal/member', out), 'w', encoding='utf-8').write(js)
        json.dump(data, open(sys.argv[2].replace('.json', '_data.json'), 'w'), ensure_ascii=False)
    days = sum(len(w['days']) for w in data['weeks'])
    words = sum(len(' '.join(w['devo']).split()) for w in data['weeks'])
    print(f'{kind}: 52 weeks, {days} days, {len(refs)} references, {words} devotional words: all checks passed'
          + (' (draft, verses not checked)' if nasb is None else ''))

if __name__ == '__main__':
    main()
