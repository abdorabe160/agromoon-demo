import json

TP='data/treatments.json'; BR='data/book-reference.json'; BG='data/book-gate.json'

NEW=[
 # ---- بطيخ اللب ----
 dict(crop='melon', crop_ar='بطيخ اللب', disease='المن', page=149, kind='حشرات', products=[
   dict(reg='3709', trade='بريتيو WG%50', active='Flonicamid', dose='20 جم/100 لتر ماء', who='Mod II', phi_days=5, mrl=dict(codex=0.2, eu=0.4, epa=1.5)),
 ]),
 dict(crop='melon', crop_ar='بطيخ اللب', disease='دودة ورق القطن', page=150, kind='حشرات', products=[
   dict(reg='4129', trade='سبانر CS%4.9', active='Lambda cyhalothrin', dose='200 سم3/فدان', who='Mod II', phi_days=45, mrl=dict(codex=0.05, eu=0.06, epa=0.05)),
 ]),
 dict(crop='melon', crop_ar='بطيخ اللب', disease='الذبابة البيضاء', page=150, kind='حشرات', products=[
   dict(reg='4873', trade='شوتل SP%20', active='Acetamiprid', dose='25 جم/100 لتر ماء', who='Mod II', phi_days=10, mrl=dict(codex=0.2, eu=0.08, epa=0.5)),
 ]),
 dict(crop='melon', crop_ar='بطيخ اللب', disease='العنكبوت الأحمر', page=151, kind='أكاروسات', products=[
   dict(reg='4578', trade='أرت زوستر EC%5', active='Abamectin', dose='15 سم3/100 لتر ماء', who='Mod II', phi_days=7, mrl=dict(codex=0.01, eu=0.01, epa=0.005)),
 ]),
 dict(crop='melon', crop_ar='بطيخ اللب', disease='البياض الدقيقى', page=151, kind='فطريات', products=[
   dict(reg='3732', trade='أزوتوب SC%32.5', active='Azoxystrobin 20% + Difenoconazole 12.5%', dose='75 سم3/100 لتر ماء', who='Low III', phi_days=10, mrl=dict(codex=1, eu=0.2, epa=0.3)),
 ]),
 dict(crop='melon', crop_ar='بطيخ اللب', disease='لفحة الساق الصمغية', page=152, kind='فطريات', products=[
   dict(reg='4663', trade='كانزا ستبل SC%56', active='Azoxystrobin 6% + Chlorothalonil 50%', dose='250 سم3/100 لتر ماء', who='U', phi_days=15, mrl=dict(codex=1, eu=1, epa=0.3)),
   dict(reg='4783', trade='الترا مون SC%48', active='Azoxystrobin 8% + Chlorothalonil 40%', dose='850 سم3/100 لتر ماء', who='U', phi_days=15, mrl=dict(codex=1, eu=1, epa=0.3)),
 ]),
 dict(crop='melon', crop_ar='بطيخ اللب', disease='البياض الزغبى', page=152, kind='فطريات', products=[
   dict(reg='4335', trade='فلنس SC%56', active='Azoxystrobin 6% + Chlorothalonil 50%', dose='250 سم3/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=1, eu=1, epa=0.3)),
   dict(reg='4425', trade='كانزا مورف WP%72', active='Dimethomorph 12% + Mancozeb 60%', dose='250 جم/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=0.5, eu=0.5, epa=0.2)),
   dict(reg='4796', trade='ارت زوكس SC%25', active='Azoxystrobin', dose='50 سم3/100 لتر ماء', who='U', phi_days=15, mrl=dict(codex=1, eu=1, epa=0.3)),
 ]),
 # ---- الشمام ----
 dict(crop='muskmelon', crop_ar='الشمام', disease='البياض الدقيقى', page=153, kind='فطريات', products=[
   dict(reg='3376', trade='تاسك اند WG%50', active='Cymoxanil', dose='50 جم/100 لتر ماء', who='Low III', phi_days=7, mrl=dict(codex=None, eu=0.4, epa=0.05)),
   dict(reg='2402', trade='نيتور SC%22.6', active='Chlorothalonil 16.6% + Tebuconazole 6%', dose='250 سم3/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=2, eu=0.2, epa=0.4)),
 ]),
 dict(crop='muskmelon', crop_ar='الشمام', disease='لفحة الساق الصمغية', page=154, kind='فطريات', products=[
   dict(reg='1856', trade='اوين SC%72', active='Chlorothalonil', dose='250 سم3/100 لتر ماء', who='U', phi_days=3, mrl=dict(codex=2, eu=0.01, epa=5)),
   dict(reg='3607', trade='سافير SC%42.5', active='Chlorothalonil 37.5% + Cymoxanil 5%', dose='300 سم3/100 لتر ماء', who='Low III', phi_days=7, mrl=dict(codex=2, eu=0.4, epa=0.05)),
   dict(reg='3934', trade='فيجن WG%40', active='Boscalid 15% + Chlorothalonil 25%', dose='250 جم/100 لتر ماء', who='Low III', phi_days=10, mrl=dict(codex=2, eu=0.01, epa=5)),
 ]),
 # ---- الكانتالوب ----
 dict(crop='cantaloupe', crop_ar='الكانتالوب', disease='دودة ورق القطن', page=155, kind='حشرات', products=[
   dict(reg='3915', trade='سبورت EW%10', active='Zeta-cypermethrin', dose='125 سم3/فدان', who='Mod II', phi_days=5, mrl=dict(codex=0.2, eu=0.5, epa=0.07)),
 ]),
 dict(crop='cantaloupe', crop_ar='الكانتالوب', disease='الذبابة البيضاء', page=156, kind='حشرات', products=[
   dict(reg='1688', trade='بريمو EC%10', active='Etofenprox', dose='187.5 سم3/فدان', who='U', phi_days=7, mrl=dict(codex=None, eu=0.01, epa=None)),
 ]),
 dict(crop='cantaloupe', crop_ar='الكانتالوب', disease='ذباب المقات', page=156, kind='حشرات', products=[
   dict(reg='1344', trade='كونسرف CB%0.024', active='Spinosad', dose='500 سم3/4 لتر ماء', who='U', phi_days=1, mrl=dict(codex=0.2, eu=0.3, epa=0.3)),
 ]),
 dict(crop='cantaloupe', crop_ar='الكانتالوب', disease='العنكبوت الأحمر', page=157, kind='أكاروسات', products=[
   dict(reg='1892', trade='دايمت WP%10', active='Hexythiazox', dose='20 جم/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=None, eu=0.05, epa=0.5)),
   dict(reg='2569', trade='ميكرونيت اس WP%80', active='Sulfur', dose='500 جم/100 لتر ماء', who='Low III', phi_days=0, phi_note='الجدول مبيذكرش فترة أمان', mrl=dict(codex=None, eu=None, epa=None)),
   dict(reg='3089', trade='كلوين وان SC%11', active='Etoxazole', dose='25 سم3/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=None, eu=0.05, epa=0.2)),
 ]),
 dict(crop='cantaloupe', crop_ar='الكانتالوب', disease='البياض الدقيقى', page=158, kind='فطريات', products=[
   dict(reg='2733', trade='أجرى سلفكس WG%80', active='Sulfur', dose='250 جم/100 لتر ماء', who='Low III', phi_days=14, mrl=dict(codex=None, eu=None, epa=None)),
   dict(reg='295', trade='توباس EC%10', active='Penconazole', dose='25 سم3/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=None, eu=0.1, epa=None)),
   dict(reg='3543', trade='سترابو SC%45', active='Dimethomorph 30% + Pyraclostrobin 15%', dose='50 سم3/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=0.5, eu=0.5, epa=0.5)),
 ]),
 dict(crop='cantaloupe', crop_ar='الكانتالوب', disease='البياض الزغبى', page=158, kind='فطريات', products=[
   dict(reg='2468', trade='زومبكس بلص SC%28', active='Azoxystrobin 20% + Cyproconazole 8%', dose='300 سم3/فدان', who='Mod II', phi_days=7, mrl=dict(codex=1, eu=0.05, epa=0.3)),
   dict(reg='1706', trade='ديسست SC%32.5', active='Azoxystrobin 20% + Difenoconazole 12.5%', dose='200 سم3/فدان', who='Low III', phi_days=7, mrl=dict(codex=1, eu=0.2, epa=0.3)),
   dict(reg='4766', trade='رينت - اكسترا WG%80', active='Azoxystrobin 22.8% + Dimethomorph 57.2%', dose='30 جم/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=1, eu=0.5, epa=0.5)),
 ]),
 dict(crop='cantaloupe', crop_ar='الكانتالوب', disease='أعفان الجذور وموت البادرات', page=159, kind='فطريات', products=[
   dict(reg='1236', trade='بيونفورم SE%39', active='Azoxystrobin 28.2% + Metalaxyl-M 10.8%', dose='650 سم3/فدان', who='Mod II', phi_days=7, mrl=dict(codex=1, eu=0.01, epa=0.3)),
 ]),
 dict(crop='cantaloupe', crop_ar='الكانتالوب', disease='لفحة الساق الصمغية', page=160, kind='فطريات', products=[
   dict(reg='2395', trade='باستيل SC%56', active='Azoxystrobin 6% + Chlorothalonil 50%', dose='250 سم3/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=1, eu=0.01, epa=0.3)),
   dict(reg='945', trade='سكور EC%25', active='Difenoconazole', dose='50 سم3/100 لتر ماء', who='U', phi_days=3, mrl=dict(codex=1, eu=0.01, epa=0.3)),
   dict(reg='4066', trade='دايفوزد EC%25', active='Difenoconazole', dose='50 سم3/100 لتر ماء', who='U', phi_days=8, mrl=dict(codex=1, eu=0.2, epa=0.7)),
 ]),
 # ---- الشهد ----
 dict(crop='shahd_melon', crop_ar='الشهد', disease='الذبابة البيضاء', page=161, kind='حشرات', products=[
   dict(reg='3610', trade='اباكين SC%10', active='Abamectin', dose='10 سم3/100 لتر ماء', who='Mod II', phi_days=10, mrl=dict(codex=0.03, eu=0.04, epa=0.005)),
   dict(reg='4119', trade='بروفورم SC%10', active='Abamectin', dose='10 سم3/100 لتر ماء', who='Mod II', phi_days=5, mrl=dict(codex=0.03, eu=0.04, epa=0.005)),
 ]),
 dict(crop='shahd_melon', crop_ar='الشهد', disease='البياض الدقيقى', page=162, kind='فطريات', products=[
   dict(reg='3804', trade='بايتون WG%80', active='Sulfur', dose='250 جم/100 لتر ماء', who='Low III', phi_days=5, mrl=dict(codex=None, eu=None, epa=None)),
   dict(reg='4239', trade='بيربوسكا WG%40', active='Boscalid 26.7% + Pyraclostrobin 13.3%', dose='50 جم/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=3, eu=0.5, epa=1.6)),
   dict(reg='4832', trade='برايليس WG%38', active='Boscalid 25.2% + Pyraclostrobin 12.8%', dose='50 جم/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=3, eu=0.5, epa=1.6)),
 ]),
 dict(crop='shahd_melon', crop_ar='الشهد', disease='البياض الزغبى', page=162, kind='فطريات', products=[
   dict(reg='3909', trade='أوزى EC%25', active='Azoxystrobin', dose='50 سم3/100 لتر ماء', who='U', phi_days=18, mrl=dict(codex=1, eu=1, epa=0.3)),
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

FIX={('Melon (seeded)','دودة ورق القطن'):(149,150,'part2 p61','part2 p62'),
     ('Melon (seeded)','العنكبوت الأحمر'):(150,151,'part2 p62','part2 p63'),
     ('Melon (seeded)','لفحة الساق الصمغية'):(151,152,'part2 p63','part2 p64'),
     ('Cantaloupe','البياض الدقيقى'):(157,158,'part2 p69','part2 p70'),
     ('Shahd melon','البياض الدقيقى'):(161,162,'part2 p73','part2 p74')}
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
