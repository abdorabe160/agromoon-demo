import json, collections

TP = 'data/treatments.json'
BR = 'data/book-reference.json'
BG = 'data/book-gate.json'

NEW = [
 # ---------------- onion / البصل ----------------
 dict(crop='onion', crop_ar='البصل', disease='البياض الزغبى', page=11, kind='فطريات', products=[
   dict(reg='1713', trade='اكروبات مانكوزيب WG%69', active='Dimethomorph 9% + Mancozeb 60%', dose='250 جم/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=0.6, eu=0.6, epa=0.6)),
   dict(reg='1192', trade='أميستارتوب SC%32.5', active='Azoxystrobin 20% + Difenoconazole 12.5%', dose='300 سم3/فدان', who='Low III', phi_days=10, mrl=dict(codex=0.1, eu=10, epa=1)),
   dict(reg='743', trade='تازولين WP%72', active='Mancozeb 64% + Metalaxyl 8%', dose='250 جم/100 لتر ماء', who='Mod II', phi_days=8, mrl=dict(codex=0.5, eu=1, epa=1.5)),
 ]),
 dict(crop='onion', crop_ar='البصل', disease='العفن الأبيض', page=13, kind='فطريات', products=[
   dict(reg='1715', trade='تراست EW%25', active='Tebuconazole', dose='25 سم3/لتر ماء (غمر الشتلات قبل الزراعة) + 187.5 سم3/100 لتر ماء مرتين بعد 6 و12 أسبوع', who='U', phi_days=15, mrl=dict(codex=0.15, eu=0.15, epa=0.2)),
   dict(reg='2216', trade='تيبوزين EW%25', active='Tebuconazole', dose='100 سم3/100 لتر ماء', who='U', phi_days=30, mrl=dict(codex=0.15, eu=0.15, epa=0.2)),
   dict(reg='3200', trade='ميلدوزول EW%25', active='Tebuconazole', dose='25 سم3/لتر ماء (غمر الشتلات) + 187.5 سم3/100 لتر ماء مرتين بعد 6 و12 أسبوع', who='U', phi_days=10, mrl=dict(codex=0.15, eu=0.15, epa=0.2)),
 ]),
 dict(crop='onion', crop_ar='البصل', disease='اللطعة الأرجوانية', page=15, kind='فطريات', products=[
   dict(reg='2998', trade='اوبن اكسترا SC%72', active='Chlorothalonil', dose='250 سم3/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=1.5, eu=0.01, epa=0.5)),
   dict(reg='2380', trade='فلدوماكس WG%62.5', active='Cyprodinil 37.5% + Fludioxonil 25%', dose='50 جم/100 لتر ماء', who='Low III', phi_days=7, mrl=dict(codex=0.6, eu=0.3, epa=None)),
 ]),
 dict(crop='onion', crop_ar='البصل', disease='مرض الجذر القرنفلى', page=15, kind='فطريات', products=[
   dict(reg='2149', trade='اليشع FS%10', active='Fludioxanil 4% + Tebuconazole 6%', dose='2 سم3/لتر ماء (معاملة شتلات)', who='U', phi_days=120, mrl=dict(codex=0.5, eu=0.5, epa=0.5)),
 ]),
 # ---------------- garlic / الثوم ----------------
 dict(crop='garlic', crop_ar='الثوم', disease='أكاروس جفاف رؤوس الثوم', page=17, kind='أكاروسات', products=[
   dict(reg='3900', trade='تشانس SC%24', active='Chlorfenapyr', dose='60 سم3/100 لتر ماء', who='Mod II', phi_days=30, mrl=dict(codex=0.01, eu=0.02, epa=None)),
   dict(reg='4876', trade='توماجا EC%10.1', active='Abamectin 1.3% + Bifenthrin 8.8%', dose='75 سم3/100 لتر ماء', who='Mod II', phi_days=10, mrl=dict(codex=0.01, eu=0.02, epa=None)),
 ]),
 dict(crop='garlic', crop_ar='الثوم', disease='البياض الزغبى', page=18, kind='فطريات', products=[
   dict(reg='3876', trade='انتزو SC%25', active='Azoxystrobin', dose='50 سم3/100 لتر ماء', who='U', phi_days=3, mrl=dict(codex=5, eu=5, epa=3)),
   dict(reg='3544', trade='دياوكسن WG%70', active='Azoxystrobin 20% + Dimethomorph 50%', dose='200 جم/فدان', who='U', phi_days=7, mrl=dict(codex=5, eu=5, epa=3)),
   dict(reg='3555', trade='سترويين WG%80', active='Azoxystrobin', dose='16 جم/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=5, eu=5, epa=3)),
 ]),
 dict(crop='garlic', crop_ar='الثوم', disease='مرض الصدأ فى الثوم', page=19, kind='فطريات', products=[
   dict(reg='3878', trade='ايجى زول EC%25', active='Propiconazole', dose='200 سم3/فدان', who='U', phi_days=30, mrl=dict(codex=None, eu=0.01, epa=None)),
   dict(reg='3879', trade='تليفريك WG%50', active='Trifloxystrobin', dose='20 جم/100 لتر ماء', who='U', phi_days=21, mrl=dict(codex=None, eu=0.01, epa=None)),
 ]),
 # ---------------- watermelon / البطيخ ----------------
 dict(crop='watermelon', crop_ar='البطيخ', disease='البياض الزغبى', page=147, kind='فطريات', products=[
   dict(reg='3473', trade='افوغيا WG%18.7', active='Dimethomorph 12% + Pyraclostrobin 6.7%', dose='100 جم/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=0.5, eu=0.5, epa=0.5)),
   dict(reg='2131', trade='مافن WG%18.7', active='Dimethomorph 12% + Pyraclostrobin 6.7%', dose='100 جم/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=0.5, eu=0.5, epa=0.5)),
   dict(reg='3276', trade='رينت WG%80', active='Azoxystrobin 22.8% + Dimethomorph 57.2%', dose='30 جم/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=1, eu=1, epa=0.3)),
 ]),
 dict(crop='watermelon', crop_ar='البطيخ', disease='لفحة الساق الصمغية', page=148, kind='فطريات', products=[
   dict(reg='3056', trade='جامورا WG%75', active='Tebuconazole 50% + Trifloxystrobin 25%', dose='30 جم/100 لتر ماء', who='Mod II', phi_days=7, mrl=dict(codex=0.3, eu=0.15, epa=0.4)),
   dict(reg='1433', trade='مورفوس SC%72', active='Chlorothalonil', dose='250 سم3/100 لتر ماء', who='U', phi_days=5, mrl=dict(codex=1, eu=1, epa=5)),
   dict(reg='1651', trade='ريبميك WG%30', active='Dimethomorph 22% + Metalaxyl 8%', dose='150 جم/100 لتر ماء', who='Low III', phi_days=7, mrl=dict(codex=0.2, eu=0.5, epa=0.5)),
 ]),
 # ---------------- strawberry / الفراولة ----------------
 dict(crop='strawberry', crop_ar='الفراولة', disease='أعفان الثمار', page=192, kind='فطريات', products=[
   dict(reg='3450', trade='أودين اكس ال WG%48', active='Dimethomorph 38% + Pyraclostrobin 10%', dose='50 جم/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=0.5, eu=0.7, epa=1.5)),
   dict(reg='2046', trade='بروكتس WG%50', active='Fenpyrazamine', dose='75 جم/100 لتر ماء', who='Low III', phi_days=3, mrl=dict(codex=3, eu=3, epa=3)),
   dict(reg='3549', trade='سيلف WG%62.5', active='Cyprodinil 37.5% + Fludioxonil 25%', dose='75 جم/100 لتر ماء', who='Low III', phi_days=7, mrl=dict(codex=None, eu=0.1, epa=None)),
 ]),
 dict(crop='strawberry', crop_ar='الفراولة', disease='البياض الدقيقى', page=193, kind='فطريات', products=[
   dict(reg='3450', trade='أودين اكس ال WG%48', active='Dimethomorph 38% + Pyraclostrobin 10%', dose='50 جم/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=0.5, eu=0.7, epa=1.5)),
   dict(reg='1610', trade='اكتاميل WP%70', active='Thiophanate methyl', dose='60 جم/100 لتر ماء', who='U', phi_days=3, mrl=dict(codex=None, eu=0.1, epa=7)),
   dict(reg='4503', trade='بايركونا SC%25', active='Pyraclostrobin', dose='50 سم3/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=0.1, eu=0.1, epa=None)),
 ]),
 dict(crop='strawberry', crop_ar='الفراولة', disease='مرض عفن الجذور', page=194, kind='فطريات', products=[
   dict(reg='2950', trade='ايمكاساتون SP%70', active='Hymexazol', dose='100 جم/100 لتر ماء', who='U', phi_days=60, mrl=dict(codex=None, eu=0.05, epa=None)),
   dict(reg='45', trade='الابيت WP%80', active='Fosetyl-Aluminium', dose='150 جم/100 لتر ماء', who='U', phi_days=45, mrl=dict(codex=70, eu=100, epa=None)),
   dict(reg='3958', trade='تريكسام WP%70', active='Hymexazol', dose='100 جم/100 لتر ماء', who='U', phi_days=60, mrl=dict(codex=None, eu=0.05, epa=None)),
 ]),
 dict(crop='strawberry', crop_ar='الفراولة', disease='تبقع الأوراق', page=195, kind='فطريات', products=[
   dict(reg='1502', trade='فولتاكس WG%80', active='Folpet', dose='200 جم/100 لتر ماء', who='U', phi_days=5, mrl=dict(codex=5, eu=0.1, epa=5)),
   dict(reg='1817', trade='كورنيانيو WP%50', active='Captan', dose='200 جم/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=15, eu=0.1, epa=20)),
   dict(reg='4066', trade='دايفونز EC%25', active='Difenoconazole', dose='50 سم3/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=2, eu=2, epa=0.6)),
 ]),
]

d = json.load(open(TP))
ents = d['entries']
have = {(e['crop'], e['disease'], e['page']) for e in ents}
added = 0
for n in NEW:
    key = (n['crop'], n['disease'], n['page'])
    if key in have:
        print('skip existing', key); continue
    ents.append(n); added += 1
json.dump(d, open(TP, 'w'), ensure_ascii=False, indent=1)
open(TP, 'a').write('\n')

# --- page corrections: heading page -> table page ---
FIX = {('Onion', 'اللطعة الأرجوانية'): (14, 15, 'part1 p27', 'part1 p28'),
       ('Garlic', 'البياض الزغبى'): (17, 18, 'part1 p30', 'part1 p31')}

r = json.load(open(BR))
for sec in r['sections']:
    for e in sec.get('entries', []):
        k = (sec.get('crop_en'), e.get('name_ar'))
        if k in FIX and e.get('page') == FIX[k][0]:
            e['page'] = FIX[k][1]
            if e.get('pdf_locator') == FIX[k][2]:
                e['pdf_locator'] = FIX[k][3]
            print('book-reference fixed', k, FIX[k][0], '->', FIX[k][1])
json.dump(r, open(BR, 'w'), ensure_ascii=False, indent=1)
open(BR, 'a').write('\n')

g = json.load(open(BG))
for c in g['crops']:
    for e in c.get('entries', []):
        k = (c.get('en'), e.get('ar'))
        if k in FIX and e.get('page') == FIX[k][0]:
            e['page'] = FIX[k][1]
            print('book-gate fixed', k, FIX[k][0], '->', FIX[k][1])
json.dump(g, open(BG, 'w'), ensure_ascii=False, indent=1)
open(BG, 'a').write('\n')

print('added', added, 'entries; total', len(ents), 'lines', sum(len(e['products']) for e in ents))
c = collections.Counter(e['crop'] for e in ents)
print(len(c), 'crops', dict(sorted(c.items(), key=lambda x: -x[1])))
for crop in ('onion', 'garlic', 'watermelon', 'strawberry'):
    print(crop, [(e['disease'], e['page'], len(e['products'])) for e in ents if e['crop'] == crop])
