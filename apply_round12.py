import json

TP='data/treatments.json'
NEW=[
 dict(crop='cauliflower', crop_ar='القرنبيط', disease='دودة ورق القطن', page=184, kind='حشرات', products=[
   dict(reg='3827', trade='اجروميكم WG%5.7', active='Emamectin benzoate', dose='60 جم/فدان', who='Mod II', phi_days=7, mrl=dict(codex=None, eu=0.003, epa=0.05)),
   dict(reg='3908', trade='ايمانزو EC%2.3', active='Emamectin benzoate', dose='230 سم3/فدان', who='Mod II', phi_days=7, mrl=dict(codex=None, eu=0.003, epa=0.05)),
   dict(reg='3991', trade='كريزلر WG%5.7', active='Emamectin benzoate', dose='60 جم/فدان', who='Mod II', phi_days=9, mrl=dict(codex=None, eu=0.003, epa=0.05)),
   dict(reg='4037', trade='رايو WG%5.7', active='Emamectin benzoate', dose='60 جم/فدان', who='Mod II', phi_days=7, mrl=dict(codex=None, eu=0.003, epa=0.05)),
   dict(reg='4068', trade='جيتانو WG%5.7', active='Emamectin benzoate', dose='60 جم/فدان', who='Mod II', phi_days=7, mrl=dict(codex=None, eu=0.003, epa=0.05)),
   dict(reg='4453', trade='كواند WG%5.7', active='Emamectin benzoate', dose='60 جم/فدان', who='Mod II', phi_days=10, mrl=dict(codex=None, eu=0.003, epa=0.05)),
   dict(reg='4967', trade='بلندو-اكسترا EW%10', active='Beta-Cyfluthrin', dose='60 سم3/فدان', who='Mod II', phi_days=10, mrl=dict(codex=0.08, eu=0.01, epa=2.5)),
 ]),
 dict(crop='cauliflower', crop_ar='القرنبيط', disease='الذبابة البيضاء', page=185, kind='حشرات', products=[
   dict(reg='3303', trade='روبيك WP%50', active='Acetamiprid 22.7% + Bifenthrin 27.3%', dose='25 جم/100 لتر ماء', who='Mod II', phi_days=10, mrl=dict(codex=0.4, eu=0.06, epa=1.2)),
 ]),
 dict(crop='cauliflower', crop_ar='القرنبيط', disease='العفن الأبيض الأسكلروتينى', page=186, kind='فطريات', products=[
   dict(reg='4271', trade='بوجاتى SC%50', active='Fluazinam', dose='50 سم3/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=None, eu=0.01, epa=0.01)),
 ]),
 dict(crop='artichoke', crop_ar='الخرشوف', disease='دودة ورق القطن', page=187, kind='حشرات', products=[
   dict(reg='4436', trade='ايجى سيكت EC%5', active='Lambda-Cyhalothrin', dose='200 سم3/فدان', who='Mod II', phi_days=15, mrl=dict(codex=None, eu=0.15, epa=None)),
 ]),
]
d=json.load(open(TP)); ents=d['entries']
have={(e['crop'],e['disease'],e['page']) for e in ents}
added=0
for n in NEW:
    if (n['crop'],n['disease'],n['page']) in have:
        print('skip',n['crop'],n['disease']); continue
    ents.append(n); added+=1
json.dump(d, open(TP,'w'), ensure_ascii=False, indent=1); open(TP,'a').write('\n')
print('added',added,'total',len(ents),'lines',sum(len(e['products']) for e in ents),'crops',len({e['crop'] for e in ents}))
