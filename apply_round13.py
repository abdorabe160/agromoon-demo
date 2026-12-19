import json
TP='data/treatments.json'
NEW=[
 dict(crop='spinach', crop_ar='السبانخ', disease='دودة ورق القطن', page=189, kind='حشرات', products=[
   dict(reg='3303', trade='روبيك WP%50', active='Acetamiprid 22.7% + Bifenthrin 27.3%', dose='25 جم/100 لتر ماء', who='Mod II', phi_days=0, phi_note='الجدول مبيذكرش فترة أمان', mrl=dict(codex=None, eu=0.6, epa=3)),
   dict(reg='4551', trade='فلاكـس-اكسترا SC%15', active='Indoxacarb', dose='25 سم3/100 لتر ماء', who='Mod II', phi_days=5, mrl=dict(codex=None, eu=0.01, epa=14)),
 ]),
 dict(crop='strawberry', crop_ar='الفراولة', disease='العنكبوت الأحمر', page=191, kind='أكاروسات', products=[
   dict(reg='1691', trade='جرميك جولد SC%8.4', active='Abamectin', dose='60 سم3/فدان', who='Mod II', phi_days=10, mrl=dict(codex=0.15, eu=0.15, epa=0.05)),
   dict(reg='2935', trade='اكارى نيل WP%20', active='Pyridaben', dose='100 جم/100 لتر ماء', who='Mod II', phi_days=3, mrl=dict(codex=None, eu=0.05, epa=2.5)),
   dict(reg='1215', trade='أوبيرون SC%24', active='Spiromesifen', dose='40 سم3/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=None, eu=0.02, epa=None)),
   dict(reg='4489', trade='سيدر جولد ماكس SC%20', active='Etoxazole', dose='15 سم3/100 لتر ماء', who='U', phi_days=15, mrl=dict(codex=None, eu=0.01, epa=None)),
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
