import json, collections

TP = 'data/treatments.json'
BR = 'data/book-reference.json'
BG = 'data/book-gate.json'

NEW = [
 # ---------------- pepper / الفلفل ----------------
 dict(crop='pepper', crop_ar='الفلفل', disease='الذبابة البيضاء', page=119, kind='حشرات', products=[
   dict(reg='1003', trade='اكثار WG%25', active='Thiamethoxam', dose='80 جم/فدان (صبون)', who='U', phi_days=7, mrl=dict(codex=0.7, eu=0.7, epa=0.25)),
   dict(reg='3085', trade='كوكس SC%24', active='Spiromesifen', dose='240 سم3/فدان', who='U', phi_days=7, mrl=dict(codex=0.5, eu=0.5, epa=0.45)),
   dict(reg='4480', trade='جات فاست - اكسترا SC%12', active='Abamectin 2% + Thiamethoxam 10%', dose='200 سم3/فدان (صبون)', who='Mod II', phi_days=7, mrl=dict(codex=0.09, eu=0.03, epa=0.02)),
 ]),
 dict(crop='pepper', crop_ar='الفلفل', disease='المن', page=119, kind='حشرات', products=[
   dict(reg='2362', trade='سوبر توكس SC%48', active='Clothianidin', dose='200 سم3/فدان (صبون)', who='U', phi_days=5, mrl=dict(codex=0.5, eu=0.04, epa=0.8)),
   dict(reg='1402', trade='شينوك SC%35', active='Imidacloprid', dose='75 سم3/100 لتر ماء (صبون)', who='Mod II', phi_days=8, mrl=dict(codex=1, eu=0.9, epa=1)),
   dict(reg='4764', trade='أشلى - بلس WG%40', active='Dinotefuran', dose='25 جم/100 لتر ماء (صبون)', who='U', phi_days=5, mrl=dict(codex=0.5, eu=0.01, epa=None)),
 ]),
 dict(crop='pepper', crop_ar='الفلفل', disease='دودة ورق القطن', page=120, kind='حشرات', products=[
   dict(reg='4077', trade='سوبر توكس سيبثيال SC%37', active='Bifenthrin 24.7% + Clothianidin 12.3%', dose='200 سم3/فدان (الصبون)', who='Mod II', phi_days=10, mrl=dict(codex=0.5, eu=0.5, epa=0.5)),
 ]),
 dict(crop='pepper', crop_ar='الفلفل', disease='العنكبوت الأحمر', page=120, kind='أكاروسات', products=[
   dict(reg='3616', trade='بيمازيت SC%24', active='Bifenazate', dose='60 سم3/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=2, eu=3, epa=2)),
   dict(reg='4917', trade='فاست مايت WG%50', active='Bifenazate', dose='35 جم/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=2, eu=3, epa=2)),
 ]),
 dict(crop='pepper', crop_ar='الفلفل', disease='البياض الدقيقى', page=121, kind='فطريات', products=[
   dict(reg='2564', trade='اتربو WP%80', active='Tebuconazole', dose='20 جم/100 لتر ماء', who='Low III', phi_days=4, mrl=dict(codex=1, eu=0.6, epa=1.3)),
   dict(reg='1856', trade='اوين SC%72', active='Chlorothalonil', dose='250 سم3/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=7, eu=0.01, epa=6)),
   dict(reg='2395', trade='باستيل SC%56', active='Azoxystrobin 6% + Chlorothalonil 50%', dose='250 سم3/100 لتر ماء', who='U', phi_days=10, mrl=dict(codex=3, eu=3, epa=3)),
 ]),
 # ---------------- cucumber / الخيار ----------------
 dict(crop='cucumber', crop_ar='الخيار', disease='صانعات الأنفاق', page=128, kind='حشرات', products=[
   dict(reg='2137', trade='سيمو WG%25', active='Thiamethoxam', dose='80 جم/فدان (صبون)', who='U', phi_days=7, mrl=dict(codex=0.5, eu=0.01, epa=0.5)),
   dict(reg='975', trade='رومكتين EC%1.8', active='Abamectin', dose='30 سم3/100 لتر ماء', who='Mod II', phi_days=3, mrl=dict(codex=0.03, eu=0.04, epa=0.05)),
   dict(reg='1647', trade='ليكس WG%25', active='Thiamethoxam', dose='60 جم/فدان (صبون)', who='U', phi_days=7, mrl=dict(codex=0.5, eu=0.01, epa=0.5)),
 ]),
 dict(crop='cucumber', crop_ar='الخيار', disease='العنكبوت الأحمر', page=129, kind='أكاروسات', products=[
   dict(reg='1899', trade='ابازين EC%1.8', active='Abamectin', dose='50 سم3/100 لتر ماء', who='Mod II', phi_days=3, mrl=dict(codex=0.03, eu=0.04, epa=0.05)),
   dict(reg='1093', trade='ابالون EC%1.8', active='Abamectin', dose='40 سم3/100 لتر ماء', who='Mod II', phi_days=7, mrl=dict(codex=0.03, eu=0.04, epa=0.05)),
   dict(reg='1648', trade='برنس EC%10', active='Hexythiazox', dose='20 سم3/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=0.05, eu=0.5, epa=None)),
 ]),
 dict(crop='cucumber', crop_ar='الخيار', disease='أعفان الثمار', page=131, kind='فطريات', products=[
   dict(reg='1735', trade='بيروس SC%40', active='Pyrimethanil', dose='100 سم3/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=0.7, eu=0.7, epa=None)),
   dict(reg='3471', trade='فالتيرا WG%62.5', active='Cyprodinil 37.5% + Fludioxonil 25%', dose='60 جم/100 لتر ماء', who='Low III', phi_days=7, mrl=dict(codex=0.5, eu=0.5, epa=0.7)),
   dict(reg='3905', trade='مون سنشين SC%50', active='Fluopyram 25% + Trifloxystrobin 25%', dose='250 سم3/فدان', who='Low III', phi_days=7, mrl=dict(codex=0.5, eu=0.6, epa=None)),
 ]),
 dict(crop='cucumber', crop_ar='الخيار', disease='أعفان الجذور وموت البادرات', page=132, kind='فطريات', products=[
   dict(reg='3458', trade='بيرسيكت SL%36', active='Hymexazol', dose='1 سم3/لتر ماء (سقاية بالشتل)', who='U', phi_days=45, mrl=dict(codex=None, eu=0.02, epa=None)),
   dict(reg='2474', trade='بريميام SC%39.1', active='Azoxystrobin 28.2% + Metalaxyl-M 10.9%', dose='650 سم3/فدان', who='Mod II', phi_days=45, mrl=dict(codex=0.5, eu=1, epa=0.3)),
   dict(reg='1898', trade='بينك اس SL%30', active='Hymexazol', dose='1 سم3/لتر ماء', who='U', phi_days=45, mrl=dict(codex=None, eu=0.02, epa=None)),
 ]),
 dict(crop='cucumber', crop_ar='الخيار', disease='البياض الدقيقى', page=134, kind='فطريات', products=[
   dict(reg='3390', trade='أودمي WG%75', active='Trifloxystrobin 25% + Tebuconazole 50%', dose='125 جم/فدان', who='Mod II', phi_days=7, mrl=dict(codex=0.3, eu=0.3, epa=0.5)),
   dict(reg='1083', trade='باندل SC%8', active='Sulfur', dose='300 سم3/100 لتر ماء', who='Low III', phi_days=3, mrl=dict(codex=None, eu=None, epa=None)),
   dict(reg='1054', trade='تريفيمين EC%15', active='Triflumizole', dose='25 سم3/100 لتر ماء', who='Low III', phi_days=5, mrl=dict(codex=0.5, eu=0.2, epa=0.5)),
 ]),
 dict(crop='cucumber', crop_ar='الخيار', disease='البياض الزغبى', page=136, kind='فطريات', products=[
   dict(reg='3397', trade='أستيوفريم WP%80', active='Fosetyl Aluminium', dose='250 جم/100 لتر ماء', who='U', phi_days=7, mrl=dict(codex=60, eu=80, epa=None)),
   dict(reg='4818', trade='بروماس WP%80', active='Fosetyl Aluminium', dose='250 جم/100 لتر ماء', who='U', phi_days=5, mrl=dict(codex=60, eu=80, epa=None)),
   dict(reg='3461', trade='لامارتوب WG%50', active='Azoxystrobin', dose='25 جم/100 لتر ماء', who='U', phi_days=3, mrl=dict(codex=1, eu=1, epa=0.3)),
 ]),
 dict(crop='cucumber', crop_ar='الخيار', disease='لفحة الساق الصمغية', page=139, kind='فطريات', products=[
   dict(reg='1335', trade='داكوئيل SC%72', active='Chlorothalonil', dose='250 سم3/100 لتر ماء', who='U', phi_days=3, mrl=dict(codex=3, eu=5, epa=5)),
   dict(reg='945', trade='سكور EC%25', active='Difenoconazole', dose='50 سم3/100 لتر ماء', who='U', phi_days=0, phi_note='الجدول مبيذكرش فترة أمان', mrl=dict(codex=0.2, eu=0.3, epa=0.7)),
   dict(reg='1924', trade='كلوروكال WP%75', active='Chlorothalonil', dose='250 جم/100 لتر ماء', who='U', phi_days=5, mrl=dict(codex=3, eu=5, epa=5)),
 ]),
 # ---------------- grape / العنب ----------------
 dict(crop='grape', crop_ar='العنب', disease='دودة ثمار العنب', page=221, kind='حشرات', products=[
   dict(reg='2308', trade='بينزا فاست EC%2.3', active='Emamectin benzoate', dose='40 سم3/100 لتر ماء', who='Low III', phi_days=7, phi_note='10 أيام للأوراق و7 أيام للثمار', mrl=dict(codex=0.03, eu=0.05, epa=0.03)),
   dict(reg='1057', trade='تريسر SC%24', active='Spinosad', dose='20 سم3/100 لتر ماء', who='U', phi_days=15, mrl=dict(codex=0.5, eu=0.5, epa=0.5)),
   dict(reg='1052', trade='رندر SC%24', active='Methoxyfenozide', dose='25 سم3/100 لتر ماء', who='U', phi_days=7, phi_note='7 أيام للأوراق و7 أيام للثمار', mrl=dict(codex=1, eu=1, epa=1)),
 ]),
 dict(crop='grape', crop_ar='العنب', disease='العنكبوت الأحمر', page=223, kind='أكاروسات', products=[
   dict(reg='2624', trade='اكس مايت SC%24', active='Chlorfenapyr', dose='60 سم3/100 لتر ماء', who='Mod II', phi_days=10, phi_note='15 يومًا للأوراق و10 أيام للثمار', mrl=dict(codex=None, eu=0.01, epa=None)),
   dict(reg='1159', trade='أورتس سوبر EC%5', active='Fenpyroximate', dose='50 سم3/100 لتر ماء', who='Low III', phi_days=14, mrl=dict(codex=0.1, eu=0.3, epa=1)),
   dict(reg='2532', trade='سولو SC%24', active='Bifenazate', dose='70 سم3/100 لتر ماء', who='U', phi_days=3, phi_note='7 أيام للأوراق و3 أيام للثمار', mrl=dict(codex=0.7, eu=0.7, epa=0.75)),
 ]),
 dict(crop='grape', crop_ar='العنب', disease='أعفان الثمار', page=224, kind='فطريات', products=[
   dict(reg='1083', trade='باندل SC%8', active='Sulfur', dose='125 سم3/100 لتر ماء', who='U', phi_days=1, phi_note='يوم للأوراق وثمار', mrl=dict(codex=None, eu=None, epa=None)),
   dict(reg='2046', trade='بروكتس WG%50', active='Fenpyrazamine', dose='50 جم/100 لتر ماء', who='Low III', phi_days=3, phi_note='10 أيام للأوراق و3 أيام للثمار', mrl=dict(codex=None, eu=3, epa=3)),
   dict(reg='1123', trade='بيدليز WG%38', active='Boscalid 25.2% + Pyraclostrobin 12.8%', dose='50 جم/100 لتر ماء', who='U', phi_days=15, mrl=dict(codex=5, eu=5, epa=8.5)),
 ]),
 dict(crop='grape', crop_ar='العنب', disease='البياض الدقيقى', page=226, kind='فطريات', products=[
   dict(reg='603', trade='أتش سلفر WP%80', active='Sulfur', dose='250 جم/100 لتر ماء', who='Low III', phi_days=5, mrl=dict(codex=None, eu=None, epa=None)),
   dict(reg='2744', trade='أرفيكا SC%30', active='Boscalid 20% + Kresoxim-methyl 10%', dose='50 سم3/100 لتر ماء', who='U', phi_days=10, phi_note='15 يومًا للأوراق و10 أيام للثمار', mrl=dict(codex=5, eu=5, epa=8.5)),
   dict(reg='2730', trade='افوسان جولد WP%70', active='Thiophanate-methyl', dose='80 جم/100 لتر ماء', who='U', phi_days=10, phi_note='15 يومًا للأوراق و10 أيام للثمار', mrl=dict(codex=None, eu=0.1, epa=5)),
 ]),
 dict(crop='grape', crop_ar='العنب', disease='البياض الزغبى', page=232, kind='فطريات', products=[
   dict(reg='1792', trade='أزوستار SC%25', active='Azoxystrobin', dose='50 سم3/100 لتر ماء', who='U', phi_days=3, phi_note='12 يومًا للأوراق و3 أيام للثمار', mrl=dict(codex=2, eu=3, epa=2)),
   dict(reg='1756', trade='افدال ماكو 80 WP%80', active='Mancozeb', dose='250 جم/100 لتر ماء', who='U', phi_days=3, phi_note='15 يومًا للأوراق و3 أيام للثمار', mrl=dict(codex=5, eu=5, epa=1.5)),
   dict(reg='546', trade='كروبـات نحاس WP%73.2', active='Copper oxychloride 67.7% + Dimethomorph 6%', dose='150 جم/100 لتر ماء', who='Mod II', phi_days=1, phi_note='20 يومًا للأوراق ويوم للثمار', mrl=dict(codex=None, eu=50, epa=None)),
 ]),
 dict(crop='grape', crop_ar='العنب', disease='نيماتودا تعقد الجذور', page=236, kind='نيماتودا', products=[
   dict(reg='3371', trade='أوكسا فورس SL%24', active='Oxamyl', dose='5 لتر/فدان (رشتين)', who='High Ib', phi_days=60, phi_note='60 يومًا للأوراق وثمار', mrl=dict(codex=None, eu=0.01, epa=None)),
   dict(reg='1677', trade='جويبتراكس GR%10', active='Fosthiazate', dose='12.5 كجم/فدان', who='Mod II', phi_days=45, phi_note='45 يومًا للأوراق وثمار', mrl=dict(codex=None, eu=0.02, epa=None)),
   dict(reg='2373', trade='كرينكل EC%75', active='Fosthiazate', dose='2.5 لتر/فدان (رشتين)', who='Mod II', phi_days=60, phi_note='60 يومًا للأوراق وثمار', mrl=dict(codex=None, eu=0.02, epa=None)),
 ]),
]

d = json.load(open(TP))
ents = d['entries']
have = {(e['crop'], e['disease'], e['page']) for e in ents}
added = 0
for n in NEW:
    if (n['crop'], n['disease'], n['page']) in have:
        print('skip existing', n['crop'], n['disease']); continue
    ents.append(n); added += 1
json.dump(d, open(TP, 'w'), ensure_ascii=False, indent=1)
open(TP, 'a').write('\n')

FIX = {('Pepper', 'الذبابة البيضاء'): (118, 119, 'part2 p30', 'part2 p31'),
       ('Cucumber', 'أعفان الجذور وموت البادرات'): (131, 132, 'part2 p43', 'part2 p44'),
       ('Grape', 'البياض الزغبى'): (231, 232, 'part3 p42', 'part3 p43')}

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
for crop in ('pepper', 'cucumber', 'grape'):
    print(crop, [(e['disease'], e['page'], len(e['products'])) for e in ents if e['crop'] == crop])
