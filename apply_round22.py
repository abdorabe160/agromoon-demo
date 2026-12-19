import json
TP='data/treatments.json'
def p(reg,trade,active,dose,who,phi,mrl,note=None):
    d=dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
    if note: d['phi_note']=note
    return d
M='سم3/100 لتر ماء'; G='جم/100 لتر ماء'
peach=[
 ('العنكبوت الأحمر',257,'أكاروسات',[
   p('3278','أسينابير بلس SC%24','Chlorfenapyr','60 '+M,'Mod II',15,(0.01,0.01,None)),
   p('2912','بستبير SC%36','Chlorfenapyr','40 '+M,'Mod II',10,(0.01,0.01,None)),
   p('1850','سبيرو SC%24','Spirodiclofen','30 '+M,'U',3,(1,2,2)),
   p('1420','شانجر سوير SC%24','Chlorfenapyr','60 '+M,'Mod II',10,(0.01,0.01,None)),
   p('1673','صن فبنير SC%24','Chlorfenapyr','60 '+M,'Mod II',7,(0.01,0.01,None)),
   p('2836','كلوروشين SC%36','Chlorfenapyr','50 '+M,'Mod II',7,(0.01,0.01,None)),
   p('2203','هاى بوينت EC%10','Abamectin 1% + Hexythiazox 9%','25 '+M,'Mod II',7,(0.09,0.02,0.03)),
   p('3686','بيدرو SC%36','Chlorfenapyr','40 '+M,'Mod II',10,(0.01,0.01,None)),
   p('3717','جيتلى اس SC%24','Spirodiclofen','30 '+M,'U',5,(1,2,2)),
   p('4416','جار جانت SC%24','Spirodiclofen','30 '+M,'U',5,(1,2,2)),
   p('3820','فانتس - اكسترا SC%24','Chlorfenapyr','60 '+M,'Mod II',15,(0.01,0.01,None))]),
 ('البياض الدقيقى',258,'فطريات',[
   p('3104','انثيكتوس WP%16','Dithianon 12% + Pyraclostrobin 4%','150 '+G,'Low III',14,(None,0.5,0.3)),
   p('2961','بوست SC%30','Pyraclostrobin 5% + Thiophanate-methyl 25%','50 '+M,'U',5,(2.5,0.3,0.3)),
   p('3384','باشمول WG%38','Boscalid 25% + Pyraclostrobin 13%','50 '+G,'U',15,(3.5,5,3)),
   p('2918','ترولز EW%25','Tebuconazole','50 '+M,'U',10,(1,0.6,2)),
   p('2150','فنجابرو EW%45','Prochloraz','75 '+M,'Low III',5,(None,0.05,None)),
   p('2735','كلوب WP%50','Difenoconazole 6% + Thiophanate-methyl 44%','60 '+G,'Low III',3,(2.5,0.5,0.5)),
   p('1581','ليدر EC%45','Prochloraz','75 '+M,'Low III',7,(None,0.05,None)),
   p('2761','ميجال WG%80','Azoxystrobin','16 '+G,'U',7,(1.5,2,2)),
   p('3378','نيو اكس WG%50','Boscalid','100 '+G,'U',60,(3.5,5,3)),
   p('3410','فيلبستا WG%75','Tebuconazole 50% + Trifloxystrobin 25%','25 '+G,'Mod II',15,(1,0.6,2)),
   p('3923','اكس ستار SC%22.5','Picoxystrobin','50 '+M,'U',70,(None,None,None)),
   p('3976','ميجال بلس WG%80','Azoxystrobin','15 '+G,'U',70,(1.5,2,2)),
   p('4701','كانزا مكس SC%50','Thiophanate-methyl 40% + Pyraclostrobin 10%','30 '+M,'U',70,(3,2,None))]),
 ('العفن البنى',259,'فطريات',[
   p('4595','باور - اكس EC%46','Prochloraz 10% + Propiconazole 6%','50 '+M,'Low III',21,(None,0.05,4))]),
 ('صدأ الخوخ',259,'فطريات',[
   p('1604','مايتونيل EC%25','Myclobutanil','25 '+M,'U',7,(2,0.5,3)),
   p('4495','راست - اند SC%28','Azoxystrobin 20% + Cyproconazole 8%','50 '+M,'Mod II',70,(1.5,2,2))]),
 ('تجعد أوراق الخوخ',260,'فطريات',[
   p('375','شامبيون WP%77','Copper hydroxide','180 '+G,'Mod II',12,(None,5,None))]),
]
NEW=[dict(crop='peach', crop_ar='الخوخ', disease=d, page=pg, kind=k, products=pr) for d,pg,k,pr in peach]
NEW.append(dict(crop='apricot', crop_ar='المشمش', disease='البياض الدقيقى', page=261, kind='فطريات', products=[
   p('974','ايمنت EW%12.5','Tetraconazole','25 '+M,'U',14,(None,0.1,None)),
   p('2317','توبكول EC%10','Penconazole','25 '+M,'U',7,(None,0.1,None)),
   p('2677','ليبرا EW%12.5','Tetraconazole','25 '+M,'U',10,(None,0.1,None)),
   p('4495','راست - اند SC%28','Azoxystrobin 20% + Cyproconazole 8%','40 '+M,'Mod II',8,(1.5,2,2))]))
d=json.load(open(TP)); ents=d['entries']
have={(e['crop'],e['disease'],e['page']) for e in ents}
added=0
for n in NEW:
    if (n['crop'],n['disease'],n['page']) in have: print('skip',n['crop'],n['disease']); continue
    ents.append(n); added+=1
json.dump(d, open(TP,'w'), ensure_ascii=False, indent=1); open(TP,'a').write('\n')
print('added',added,'total',len(ents),'lines',sum(len(e['products']) for e in ents),'crops',len({e['crop'] for e in ents}))
print('banana:',[(e['disease'],e['page']) for e in ents if e['crop']=='banana'])
