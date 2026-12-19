import json, collections

TP='data/treatments.json'; BR='data/book-reference.json'; BG='data/book-gate.json'

NEW=[
 dict(crop='courgette', crop_ar='الكوسة', disease='نيماتودا تعقد الجذور', page=140, kind='نيماتودا', products=[
   dict(reg='2941', trade='فليبيوم برايم SC%40', active='Fluopyram', dose='250 سم3/فدان', who='U', phi_days=40, mrl=dict(codex=0.5, eu=0.5, epa=None)),
   dict(reg='1616', trade='تريفوجو SC%2', active='Abamectin', dose='2.5 لتر/فدان', who='Mod II', phi_days=4, mrl=dict(codex=0.04, eu=0.03, epa=0.05)),
   dict(reg='4983', trade='أورتوجا هوب GR%15', active='Fosthiazate', dose='9 كجم/فدان', who='Mod II', phi_days=60, mrl=dict(codex=None, eu=0.02, epa=None)),
 ]),
 dict(crop='courgette', crop_ar='الكوسة', disease='الذبابة البيضاء', page=140, kind='حشرات', products=[
   dict(reg='2352', trade='كلورز SC%24', active='Sulfoxaflor', dose='100 سم3/فدان', who='U', phi_days=5, mrl=dict(codex=0.5, eu=0.5, epa=0.4)),
 ]),
 dict(crop='courgette', crop_ar='الكوسة', disease='البياض الدقيقى', page=141, kind='فطريات', products=[
   dict(reg='603', trade='أتش سلفر WP%80', active='Sulfur', dose='250 جم/100 لتر ماء', who='Low III', phi_days=3, mrl=dict(codex=None, eu=None, epa=None)),
   dict(reg='1662', trade='اجروزول EC%10', active='Penconazole', dose='25 سم3/100 لتر ماء', who='U', phi_days=3, mrl=dict(codex=None, eu=0.1, epa=None)),
   dict(reg='2979', trade='سكان إكس EW%35', active='Prochloraz 25% + Tetraconazole 10%', dose='30 سم3/100 لتر ماء', who='Low III', phi_days=7, mrl=dict(codex=None, eu=0.05, epa=0.2)),
 ]),
 dict(crop='pumpkin', crop_ar='القرع العسلى', disease='البياض الدقيقى', page=142, kind='فطريات', products=[
   dict(reg='3912', trade='سكوروك EC%25', active='Difenoconazole', dose='50 سم3/100 لتر ماء', who='U', phi_days=21, mrl=dict(codex=None, eu=0.2, epa=0.7)),
   dict(reg='3832', trade='شوتنج EC%30', active='Difenoconazole 15% + Propiconazole 15%', dose='50 سم3/100 لتر ماء', who='Low III', phi_days=15, mrl=dict(codex=None, eu=0.2, epa=0.7)),
 ]),
 dict(crop='pumpkin', crop_ar='القرع العسلى', disease='البياض الزغبى', page=143, kind='فطريات', products=[
   dict(reg='3977', trade='أورى توب SC%32.5', active='Azoxystrobin 20% + Difenoconazole 12.5%', dose='50 سم3/100 لتر ماء', who='Low III', phi_days=21, mrl=dict(codex=1, eu=0.2, epa=0.3)),
 ]),
 dict(crop='summer_squash', crop_ar='كوسة اللب', disease='دودة ورق القطن', page=143, kind='حشرات', products=[
   dict(reg='3793', trade='ابدون EC%2.3', active='Emamectin benzoate', dose='250 سم3/فدان', who='Mod II', phi_days=1, mrl=dict(codex=0.007, eu=0.007, epa=0.05)),
 ]),
 dict(crop='watermelon', crop_ar='البطيخ', disease='العنكبوت الأحمر', page=144, kind='أكاروسات', products=[
   dict(reg='2418', trade='ترامكتين EC%1.8', active='Abamectin', dose='40 سم3/100 لتر ماء', who='Mod II', phi_days=5, mrl=dict(codex=0.01, eu=0.01, epa=0.005)),
   dict(reg='1788', trade='كاروتس SC%5', active='Fenpyroximate', dose='50 سم3/100 لتر ماء', who='Low III', phi_days=10, mrl=dict(codex=None, eu=0.01, epa=0.1)),
   dict(reg='4960', trade='سيروفازوكس 5%', active='Hexythiazox', dose='40 سم3/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=0.05, eu=0.5, epa=None)),
 ]),
]

d=json.load(open(TP)); ents=d['entries']
have={(e['crop'],e['disease'],e['page']) for e in ents}
added=0
for n in NEW:
    if (n['crop'],n['disease'],n['page']) in have:
        print('skip', n['crop'], n['disease']); continue
    ents.append(n); added+=1
json.dump(d, open(TP,'w'), ensure_ascii=False, indent=1); open(TP,'a').write('\n')

FIX={('Pumpkin','البياض الزغبى'):(142,143,'part2 p54','part2 p55')}
r=json.load(open(BR))
for sec in r['sections']:
    for e in sec.get('entries',[]):
        k=(sec.get('crop_en'), e.get('name_ar'))
        if k in FIX and e.get('page')==FIX[k][0]:
            e['page']=FIX[k][1]
            if e.get('pdf_locator')==FIX[k][2]: e['pdf_locator']=FIX[k][3]
            print('br fixed',k)
json.dump(r, open(BR,'w'), ensure_ascii=False, indent=1); open(BR,'a').write('\n')
g=json.load(open(BG))
for c in g['crops']:
    for e in c.get('entries',[]):
        k=(c.get('en'), e.get('ar'))
        if k in FIX and e.get('page')==FIX[k][0]:
            e['page']=FIX[k][1]; print('bg fixed',k)
json.dump(g, open(BG,'w'), ensure_ascii=False, indent=1); open(BG,'a').write('\n')

print('added',added,'total',len(ents),'lines',sum(len(e['products']) for e in ents),'crops',len({e['crop'] for e in ents}))
print(sorted({e['crop'] for e in ents}))
