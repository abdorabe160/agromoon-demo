import json
TP='data/treatments.json'
NEW=[
 dict(crop='mango', crop_ar='المانجو', disease='العفن الهبابى', page=218, kind='فطريات', products=[
   dict(reg='1256', trade='ستاركوير WP%50', active='Copper oxychloride', dose='300 جم/100 لتر ماء', who='Mod II', phi_days=90, mrl=dict(codex=None, eu=20, epa=None)),
 ]),
]
d=json.load(open(TP)); ents=d['entries']
have={(e['crop'],e['disease'],e['page']) for e in ents}
added=0
for n in NEW:
    if (n['crop'],n['disease'],n['page']) in have: print('skip',n['crop'],n['disease']); continue
    ents.append(n); added+=1
json.dump(d, open(TP,'w'), ensure_ascii=False, indent=1); open(TP,'a').write('\n')
print('added',added,'total',len(ents),'lines',sum(len(e['products']) for e in ents),'crops',len({e['crop'] for e in ents}))
