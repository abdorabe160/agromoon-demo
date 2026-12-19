import json
TP='data/treatments.json'
NEW=[
 dict(crop='citrus', crop_ar='الموالح', disease='عفن السرة (البرتقال)', page=212, kind='فطريات', products=[
   dict(reg='2113', trade='ديبيرو EC%30', active='Difenoconazole 15% + Propiconazole 15%', dose='40 سم3/100 لتر ماء', who='Low III', phi_days=15, mrl=dict(codex=0.6, eu=0.6, epa=0.68)),
   dict(reg='1274', trade='هيبو كوفر SC%62', active='Copper hydroxide', dose='125 سم3/100 لتر ماء', who='Mod II', phi_days=7, mrl=dict(codex=None, eu=20, epa=None)),
   dict(reg='4956', trade='اماريد WG%38', active='Boscalid 25.2% + Pyraclostrobin 12.8%', dose='50 جم/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=2, eu=2, epa=2)),
 ]),
]
d=json.load(open(TP)); ents=d['entries']
have={(e['crop'],e['disease'],e['page']) for e in ents}
added=0
for n in NEW:
    if (n['crop'],n['disease'],n['page']) in have: print('skip',n['crop'],n['disease']); continue
    ents.append(n); added+=1
# تصحيح اسم المحصول: الكتاب بيكتب "المانجو" مش "الماجنو"
for e in ents:
    if e['crop']=='mango' and e['crop_ar']=='الماجنو': e['crop_ar']='المانجو'
json.dump(d, open(TP,'w'), ensure_ascii=False, indent=1); open(TP,'a').write('\n')
print('added',added,'total',len(ents),'lines',sum(len(e['products']) for e in ents),'crops',len({e['crop'] for e in ents}))
