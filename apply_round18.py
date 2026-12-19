import json
TP='data/treatments.json'
NEW=[
 dict(crop='date_palm', crop_ar='النخيل', disease='سوسة النخيل الحمراء', page=237, kind='حشرات', products=[
   dict(reg='1468', trade='هاتشى EC%15', active='Tolfenpyrad', dose='3 سم3/1 لتر ماء', who='Mod II', phi_days=7, mrl=dict(codex=None, eu=0.01, epa=None)),
   dict(reg='4642', trade='بالميتو جولد EC%25', active='Citronella oil 5% + Jasmine oil 5% + Mineral oil 15%', dose='60 سم3/1 لتر ماء (حقن)', who='U', phi_days=8, mrl=dict(codex=None, eu=0.01, epa=None)),
 ]),
 dict(crop='date_palm', crop_ar='النخيل', disease='أكاروس غبار النخيل', page=238, kind='أكاروسات', products=[
   dict(reg='1986', trade='كونتور SC%24', active='Spirodiclofen', dose='30 سم3/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=None, eu=0.02, epa=None)),
   dict(reg='4439', trade='كونتور بلس SC%24', active='Spirodiclofen', dose='30 سم3/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=None, eu=0.02, epa=None)),
 ]),
 dict(crop='cycas', crop_ar='نخيل السايكس', disease='ابو دقيق السايكس', page=238, kind='حشرات', products=[
   dict(reg='2493', trade='كاستلو EC%10', active='Lufenuron', dose='80 سم3/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=None, eu=0.01, epa=None)),
   dict(reg='4982', trade='دوجما بلس EC%7.5', active='Acetamiprid 5% + Bifenthrin 2.5%', dose='100 سم3/100 لتر ماء', who='Mod II', phi_days=10, mrl=dict(codex=None, eu=0.01, epa=None)),
 ]),
 dict(crop='olive', crop_ar='الزيتون', disease='الحشرات القشرية', page=239, kind='حشرات', products=[
   dict(reg='237', trade='سوبر مصروانا EC%94', active='Mineral oil', dose='1.5 لتر/100 لتر ماء', who='U', phi_days=12, mrl=dict(codex=None, eu=0.01, epa=None)),
 ]),
 dict(crop='olive', crop_ar='الزيتون', disease='دودة أوراق الزيتون', page=240, kind='حشرات', products=[
   dict(reg='1245', trade='دايل (دى اف) DF%6.4', active='Bacillus thuringiensis', dose='200 جم/فدان', who='U', phi_days=0, phi_note='الجدول مبيذكرش فترة أمان', mrl=dict(codex=None, eu=0.01, epa=None)),
 ]),
 dict(crop='olive', crop_ar='الزيتون', disease='تبقع الأوراق', page=240, kind='فطريات', products=[
   dict(reg='306', trade='نصر كوبر WP%85', active='Copper oxychloride', dose='250 جم/100 لتر ماء', who='Mod II', phi_days=21, mrl=dict(codex=None, eu=30, epa=None)),
 ]),
 dict(crop='guava', crop_ar='الجوافة', disease='الحشرة القشرية الرخوة (البولفيناريا)', page=241, kind='حشرات', products=[
   dict(reg='176', trade='ابوليوم %80 مايونيز', active='Mineral oil', dose='2.5 لتر/100 لتر ماء (رش شتوى)', who='U', phi_days=8, mrl=dict(codex=None, eu=0.01, epa=None)),
   dict(reg='174', trade='كزد اويل EC%95', active='Mineral oil', dose='1.5 لتر/100 لتر ماء (رش صيفى)', who='U', phi_days=12, mrl=dict(codex=None, eu=0.01, epa=None)),
   dict(reg='4377', trade='فريش اويل %80 مايونيز', active='Mineral oil', dose='2.5 لتر/100 لتر ماء (رش شتوى)', who='U', phi_days=8, mrl=dict(codex=None, eu=0.01, epa=None)),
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
