"""Round 39: merge tools/treatments-verified.json (rows read visually off the book's PDF pages) into data/treatments.json.

- entries: new crop|disease rows, added as delivered, right after the last entry of the same crop.
- updates_to_existing_entries: the full table from the page replaces the entry's products (no registration number is lost).
- confirmed_already_correct / discarded: no change.
"""
import json

TP = 'data/treatments.json'
VP = 'tools/treatments-verified.json'
t = json.load(open(TP, encoding='utf-8'))
v = json.load(open(VP, encoding='utf-8'))
E = t['entries']
key = lambda e: (e['crop_ar'], e['disease'])
idx = {key(e): i for i, e in enumerate(E)}

for u in v['updates_to_existing_entries']:
    cur = E[idx[key(u)]]
    assert cur['page'] == u['page'] and cur['crop'] == u['crop'], key(u)
    lost = {p['reg'] for p in cur['products']} - {p['reg'] for p in u['products']}
    assert not lost, (key(u), lost)
    cur['products'] = u['products']
    cur['pdf_page'] = u['pdf_page']

for n in v['entries']:
    assert key(n) not in {key(e) for e in E}, key(n)
    last = max(i for i, e in enumerate(E) if e['crop_ar'] == n['crop_ar'])
    E.insert(last + 1, n)

t['updated'] = '2026-12-24'
m = v['_meta']['merge']
assert len(E) == m['entries_after'], len(E)
assert sum(len(e['products']) for e in E) == m['products_after']
json.dump(t, open(TP, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('treatments.json:', len(E), 'entries,', sum(len(e['products']) for e in E), 'products')
