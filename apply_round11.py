import json

TP='data/treatments.json'; BR='data/book-reference.json'; BG='data/book-gate.json'

NEW=[
 # ---- الفاصوليا ----
 dict(crop='common_bean', crop_ar='الفاصوليا', disease='صانعات الأنفاق', page=163, kind='حشرات', products=[
   dict(reg='1910', trade='تريجارد WP%75', active='Cyromazine', dose='50 جم/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=3, eu=0.05, epa=3)),
 ]),
 dict(crop='common_bean', crop_ar='الفاصوليا', disease='المن', page=164, kind='حشرات', products=[
   dict(reg='1003', trade='اكترا WG%25', active='Thiamethoxam', dose='80 جم/فدان (صبون)', who='U', phi_days=0, phi_note='الجدول مبيذكرش فترة أمان', mrl=dict(codex=0.3, eu=0.04, epa=0.02)),
   dict(reg='2362', trade='سوبرتوكس -1 SC%48', active='Clothianidin', dose='200 سم3/فدان (صبون)', who='U', phi_days=7, mrl=dict(codex=2, eu=0.02, epa=None)),
   dict(reg='1918', trade='موتيب WG%50', active='Pirimicarb', dose='200 جم/فدان', who='Mod II', phi_days=7, mrl=dict(codex=None, eu=0.2, epa=None)),
 ]),
 dict(crop='common_bean', crop_ar='الفاصوليا', disease='العنكبوت الأحمر', page=165, kind='أكاروسات', products=[
   dict(reg='2818', trade='داجر زوم SC%10', active='Etoxazole', dose='25 سم3/100 لتر ماء', who='U', phi_days=15, mrl=dict(codex=None, eu=0.01, epa=None)),
   dict(reg='1019', trade='ماكوبيت WP%10', active='Hexythiazox', dose='20 جم/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=None, eu=0.5, epa=0.4)),
   dict(reg='4006', trade='سابا SC%20', active='Etoxazole', dose='12.5 سم3/100 لتر ماء', who='U', phi_days=14, mrl=dict(codex=None, eu=0.01, epa=None)),
 ]),
 dict(crop='common_bean', crop_ar='الفاصوليا', disease='الصدأ', page=166, kind='فطريات', products=[
   dict(reg='583', trade='دومارت EC%10', active='Tetraconazole', dose='50 سم3/100 لتر ماء', who='U', phi_days=15, mrl=dict(codex=None, eu=0.02, epa=None)),
   dict(reg='2979', trade='سكان إكس EW%35', active='Prochloraz 25% + Tetraconazole 10%', dose='50 سم3/100 لتر ماء', who='Low III', phi_days=10, mrl=dict(codex=None, eu=0.05, epa=0.02)),
   dict(reg='4087', trade='توكو نازول EC%30', active='Difenoconazole 15% + Propiconazole 15%', dose='50 سم3/100 لتر ماء', who='Low III', phi_days=10, mrl=dict(codex=0.05, eu=0.06, epa=0.4)),
 ]),
 dict(crop='common_bean', crop_ar='الفاصوليا', disease='تبقع الأوراق', page=167, kind='فطريات', products=[
   dict(reg='2652', trade='فابريك SC%30', active='Kresoxim-methyl 15% + Tebuconazole 15%', dose='35 سم3/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=None, eu=0.01, epa=0.1)),
 ]),
 dict(crop='common_bean', crop_ar='الفاصوليا', disease='أعفان الجذور وموت البادرات', page=167, kind='فطريات', products=[
   dict(reg='1718', trade='بيوكنترول WP%12 T34', active='Trichoderma asperellum', dose='2 جم/كجم تقاوى', who='U', phi_days=0, phi_note='الجدول مبيذكرش فترة أمان', mrl=dict(codex=None, eu=None, epa=None)),
   dict(reg='1871', trade='هاتريك FS%6', active='Tebuconazole', dose='1 سم3/كجم تقاوى', who='U', phi_days=50, mrl=dict(codex=0.3, eu=2, epa=0.1)),
 ]),
 # ---- الكرنب ----
 dict(crop='cabbage', crop_ar='الكرنب', disease='دودة ورق القطن', page=178, kind='حشرات', products=[
   dict(reg='2262', trade='اكسيوس EC%1.9', active='Emamectin benzoate', dose='250 سم3/فدان', who='Low III', phi_days=10, mrl=dict(codex=None, eu=0.01, epa=0.05)),
   dict(reg='1109', trade='افيرم SG%5', active='Emamectin benzoate', dose='60 جم/فدان', who='Mod II', phi_days=7, mrl=dict(codex=None, eu=0.01, epa=0.05)),
   dict(reg='1329', trade='رادينت SC%12', active='Spinetoram', dose='35 سم3/فدان', who='U', phi_days=3, mrl=dict(codex=0.3, eu=0.05, epa=None)),
 ]),
 dict(crop='cabbage', crop_ar='الكرنب', disease='الذبابة البيضاء', page=179, kind='حشرات', products=[
   dict(reg='4079', trade='انتوكور SP%20', active='Acetamiprid', dose='25 جم/100 لتر ماء', who='Mod II', phi_days=7, mrl=dict(codex=0.4, eu=0.4, epa=1.2)),
 ]),
 dict(crop='cabbage', crop_ar='الكرنب', disease='المن', page=179, kind='حشرات', products=[
   dict(reg='2352', trade='كلورز SC%24', active='Sulfoxaflor', dose='40 سم3/فدان', who='U', phi_days=3, mrl=dict(codex=0.4, eu=0.4, epa=2)),
 ]),
 dict(crop='cabbage', crop_ar='الكرنب', disease='أبو دقيق الكرنب', page=180, kind='حشرات', products=[
   dict(reg='2406', trade='أيهولد SC%36', active='Spinetoram 6% + Methoxyfenozide 30%', dose='100 سم3/فدان', who='U', phi_days=10, mrl=dict(codex=0.3, eu=0.05, epa=0.7)),
   dict(reg='4264', trade='فينوزيد SC%24', active='Methoxyfenozide', dose='25 سم3/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=0.7, eu=0.01, epa=7)),
 ]),
 dict(crop='cabbage', crop_ar='الكرنب', disease='الفراشة ذات الظهر الماسى', page=180, kind='حشرات', products=[
   dict(reg='4122', trade='جرينتون SC%30', active='Chlorfenapyr 20% + Pyriproxyfen 10%', dose='100 سم3/100 لتر ماء', who='Mod II', phi_days=15, mrl=dict(codex=None, eu=0.01, epa=0.7)),
   dict(reg='4199', trade='بيكا SC%30', active='Chlorfenapyr 20% + Pyriproxyfen 10%', dose='100 سم3/100 لتر ماء', who='Mod II', phi_days=10, mrl=dict(codex=None, eu=0.01, epa=0.7)),
 ]),
 dict(crop='cabbage', crop_ar='الكرنب', disease='العنكبوت الأحمر', page=181, kind='أكاروسات', products=[
   dict(reg='4588', trade='اباكروس بلس EC%5', active='Abamectin', dose='20 سم3/100 لتر ماء', who='Mod II', phi_days=0, phi_note='الجدول مبيذكرش فترة أمان', mrl=dict(codex=None, eu=0.01, epa=None)),
 ]),
 dict(crop='cabbage', crop_ar='الكرنب', disease='البياض الزغبى', page=181, kind='فطريات', products=[
   dict(reg='3875', trade='اكوا SC%10', active='Dimethomorph', dose='250 سم3/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=6, eu=6, epa=6)),
   dict(reg='4784', trade='أرجويج WG%50', active='Dimethomorph', dose='50 جم/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=6, eu=6, epa=6)),
 ]),
 dict(crop='cabbage', crop_ar='الكرنب', disease='البياض الدقيقى', page=182, kind='فطريات', products=[
   dict(reg='4419', trade='ريثوب SC%25', active='Pyraclostrobin', dose='50 سم3/100 لتر ماء', who='U', phi_days=8, mrl=dict(codex=0.2, eu=0.4, epa=5)),
   dict(reg='4033', trade='اتش توب WP%70', active='Thiophanate-methyl', dose='65 جم/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=None, eu=0.1, epa=None)),
   dict(reg='4931', trade='فاركويز WG%38', active='Boscalid 25.2% + Pyraclostrobin 12.8%', dose='50 جم/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=5, eu=0.4, epa=5)),
 ]),
 dict(crop='cabbage', crop_ar='الكرنب', disease='أعفان الجذور وموت البادرات', page=182, kind='فطريات', products=[
   dict(reg='3642', trade='تانجى WG%75', active='Tebuconazole 50% + Trifloxystrobin 25%', dose='25 جم/100 لتر ماء', who='Mod II', phi_days=60, mrl=dict(codex=1, eu=0.5, epa=2.5)),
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

FIX={('Cabbage','الذبابة البيضاء'):(178,179,'part2 p90','part2 p91'),
     ('Cabbage','أبو دقيق الكرنب'):(179,180,'part2 p91','part2 p92')}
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
