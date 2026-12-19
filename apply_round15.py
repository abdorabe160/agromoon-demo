import json
TP='data/treatments.json'
NEW=[
 dict(crop='citrus', crop_ar='الموالح', disease='الأشنات', page=208, kind='فطريات', products=[
   dict(reg='1571', trade='اسيكوب WP%85', active='Copper oxychloride', dose='300 جم/100 لتر ماء', who='Mod II', phi_days=10, mrl=dict(codex=None, eu=20, epa=None)),
   dict(reg='602', trade='كوبرا 4,3 WP%84.3', active='Copper oxychloride', dose='300 جم/100 لتر ماء', who='Mod II', phi_days=20, mrl=dict(codex=None, eu=20, epa=None)),
 ]),
 dict(crop='citrus', crop_ar='الموالح', disease='التصمغ', page=208, kind='فطريات', products=[
   dict(reg='45', trade='الابيت WP%80', active='Fosetyl-Aluminium', dose='250 جم/100 لتر ماء (رش)', who='U', phi_days=75, mrl=dict(codex=None, eu=75, epa=None)),
   dict(reg='1919', trade='فاسترتو WP%80', active='Fosetyl-Aluminium', dose='1 كجم/فدان (دهان)', who='U', phi_days=7, mrl=dict(codex=None, eu=75, epa=None)),
 ]),
 dict(crop='citrus', crop_ar='الموالح', disease='أعفان الثمار بعد الجمع', page=209, kind='فطريات', products=[
   dict(reg='4869', trade='تيتيكاوى SC%50', active='Thiabendazole', dose='900 سم3/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=7, eu=7, epa=10)),
 ]),
 dict(crop='citrus', crop_ar='الموالح', disease='نيماتودا التدهور البطئ (في الأشجار المثمرة)', page=210, kind='نيماتودا', products=[
   dict(reg='594', trade='راجبى GR%10', active='Cadusafos', dose='24 كجم/فدان نثراً على سطح التربة والخبط جيدا والرى بعد المعاملة خلال فبراير ومارس', who='Mod II', phi_days=100, mrl=dict(codex=None, eu=0.01, epa=None)),
   dict(reg='122', trade='فايديت SL%24', active='Oxamyl', dose='4 لتر/فدان (مرتين)', who='High Ib', phi_days=7, mrl=dict(codex=5, eu=0.01, epa=3)),
 ]),
 dict(crop='citrus', crop_ar='الموالح', disease='نيماتودا التدهور البطئ (في الغرس الحديث)', page=211, kind='نيماتودا', products=[
   dict(reg='564', trade='فايديت GR%10', active='Oxamyl', dose='25 كجم/فدان', who='Mod II', phi_days=35, mrl=dict(codex=5, eu=0.01, epa=3)),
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
