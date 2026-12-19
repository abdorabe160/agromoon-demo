import json
TP='data/treatments.json'
NEW=[
 dict(crop='protected', crop_ar='الزراعات المحمية', disease='نيماتودا التربة (معقمات)', page=196, kind='نيماتودا', products=[
   dict(reg='1747', trade='أجروميلسون ان اى EC%94.1', active='1,3 Dichloropropene 60.8% + Chloropicrin 33.3%', dose='31.3 سم3/متر2 (تعقيم تربة أراضى مفتوحة)', who='Mod II', phi_days=0, phi_note='الجدول مبيذكرش فترة أمان', mrl=dict(codex=None, eu=0.01, epa=0.05)),
   dict(reg='1965', trade='بلادين EC%94.8', active='Dimethyl disulfide', dose='50 جم/متر2 (تعقيم تربة أراضى مفتوحة)', who='Mod II', phi_days=0, phi_note='الجدول مبيذكرش فترة أمان', mrl=dict(codex=None, eu=0.01, epa=None)),
   dict(reg='1469', trade='سناالى SL%51', active='Metam Sodium', dose='100 سم3/متر2 (تعقيم تربة - صوب)', who='Mod II', phi_days=0, phi_note='الجدول مبيذكرش فترة أمان', mrl=dict(codex=None, eu=0.1, epa=None)),
 ]),
 dict(crop='protected', crop_ar='الزراعات المحمية', disease='نيماتودا التربة (مكافحة)', page=197, kind='نيماتودا', products=[
   dict(reg='594', trade='راجبى GR%10', active='Cadusafos', dose='5 جم/متر2 (الصوب)', who='Mod II', phi_days=0, phi_note='الجدول مبيذكرش فترة أمان', mrl=dict(codex=None, eu=0.01, epa=None)),
   dict(reg='1099', trade='راجبى CS%20', active='Cadusafos', dose='2.5 سم3/متر2 (الصوب)', who='Mod II', phi_days=0, phi_note='الجدول مبيذكرش فترة أمان', mrl=dict(codex=None, eu=0.01, epa=None)),
 ]),
 dict(crop='turf', crop_ar='المسطحات الخضراء', disease='آفات المسطحات الخضراء', page=198, kind='حشرات', products=[
   dict(reg='2495', trade='دولف اكس EC%5', active='Lambda-cyhalothrin', dose='375 سم3/فدان', who='Mod II', phi_days=0, phi_note='الجدول مبيذكرش فترة أمان', mrl=dict(codex=None, eu=None, epa=None)),
   dict(reg='3511', trade='تريو SE%20', active='Etoxazole 10% + Fenpropathrin 10%', dose='50 سم3/100 لتر ماء', who='U', phi_days=0, phi_note='الجدول مبيذكرش فترة أمان', mrl=dict(codex=None, eu=None, epa=None)),
   dict(reg='4674', trade='سكار بلس SC%30', active='Buprofezin 10% + Imidacloprid 20%', dose='200 سم3/فدان', who='Mod II', phi_days=0, phi_note='الجدول مبيذكرش فترة أمان', mrl=dict(codex=None, eu=None, epa=None)),
 ]),
 dict(crop='turf', crop_ar='المسطحات الخضراء', disease='تبقع أوراق', page=198, kind='فطريات', products=[
   dict(reg='2346', trade='هيدواى EC%16.65', active='Azoxystrobin 6.25% + Propiconazole 10.4%', dose='3.75 لتر/فدان', who='U', phi_days=0, phi_note='الجدول مبيذكرش فترة أمان', mrl=dict(codex=None, eu=None, epa=None)),
   dict(reg='1706', trade='ديسنيت SC%32.5', active='Azoxystrobin 20% + Difenoconazole 12.5%', dose='3.75 لتر/فدان', who='Low III', phi_days=0, phi_note='الجدول مبيذكرش فترة أمان', mrl=dict(codex=None, eu=None, epa=None)),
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
