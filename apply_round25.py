import json
TP='data/treatments.json'
M='سم3/100 لتر ماء'; G='جم/100 لتر ماء'; F='سم3/فدان'; FG='جم/فدان'; L='لتر/فدان'
def p(reg,trade,active,dose,who,phi,mrl):
    return dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
fly=[
 ('1233','جولد EC%1.8','Abamectin','40 '+M,'Mod II',7,(None,0.01,0.01)),
 ('466','فريتميك EC%1.8','Abamectin','40 '+M,'Mod II',14,(None,0.01,0.01)),
 ('4466','كروتاپس EC%1.8','Abamectin','40 '+M,'Mod II',7,(None,0.01,0.01)),
 ('4825','باريستك WP%75','Cyromazine','50 '+G,'U',10,(None,0.01,None)),
]
spot=[
 ('974','ايمنت EW%12.5','Tetraconazole','100 '+M,'U',21,(None,0.05,0.05)),
 ('2811','تليسكون ماكس ME %40','Difenoconazole 20% + Propiconazole 20%','40 '+M,'Low III',7,(0.2,0.2,0.3)),
 ('247','توبسين WP%70','Thiophanate-methyl','200 '+FG,'U',7,(None,1.0,0.2)),
 ('2348','دراجون EW%12.5','Tetraconazole','100 '+M,'U',7,(None,0.05,0.05)),
 ('3325','سكارانتس WP%70','Thiophanate-methyl','50 '+G,'U',10,(None,1.0,0.2)),
 ('945','سكور EC%25','Difenoconazole','50 '+M,'U',14,(0.2,0.2,0.3)),
 ('4888','أوشيجون SC%40','Difenoconazole','30 '+M,'U',45,(0.2,0.2,0.3)),
 ('2755','سيكونس EC %30','Difenoconazole 15% + Propiconazole 15%','50 '+M,'Low III',3,(0.2,0.2,0.3)),
 ('360','فوليكور EC%25','Tebuconazole','50 '+M,'U',7,(None,0.05,0.05)),
 ('2469','فينزون EC%50','Difenoconazole 25% + Propiconazole 25%','30 '+M,'Low III',7,(0.2,0.2,0.3)),
 ('4028','سوبر دبيرو EW%50','Difenoconazole 25% + Propiconazole 25%','30 '+M,'Low III',7,(0.2,0.2,0.3)),
 ('4445','كوليند SC %32.5','Azoxystrobin 20% + Difenoconazole 12.5%','75 '+M,'Low III',10,(1,5,0.5)),
 ('1581','ليدر EC%45','Prochloraz','400 '+F,'Low III',7,(None,0.03,None)),
 ('2643','ماسترين SC %32.5','Azoxystrobin 20% + Difenoconazole 12.5%','75 '+M,'Low III',45,(1,5,0.5)),
 ('1900','إيرون WG %48.9','Copper hydroxide 24.4% + Copper oxychloride 24.5%','325 '+G,'Low III',10,(None,5,None)),
 ('2711','بروك سوپر EW %50','Difenoconazole 25% + Propiconazole 25%','30 '+M,'Low III',7,(0.2,0.2,0.3)),
 ('4294','ريفتابو ME %50','Difenoconazole 25% + Propiconazole 25%','30 '+M,'Low III',10,(0.2,0.2,0.3)),
 ('4549','برولسيون EC %30','Difenoconazole 15% + Propiconazole 15%','50 '+M,'Low III',45,(0.2,0.2,0.3)),
 ('4625','ارت سكوب EC%25','Difenoconazole','50 '+M,'U',45,(0.2,0.2,0.3)),
 ('4547','بينشا EC %30','Difenoconazole 15% + Propiconazole 15%','50 '+M,'Low III',45,(0.2,0.2,0.3)),
 ('4451','سوخيا WG %38','Boscalid 25.2% + Pyraclostrobin 12.8%','70 '+M,'U',45,(0.2,0.4,None)),
 ('4679','شاوميال WP %70','Thiophanate-methyl','70 '+M,'U',12,(None,1.0,0.2)),
 ('4592','كانزاسين WP %47','Copper hydroxide 45% + Kasugamycin 2%','500 '+FG,'Low III',45,(None,5,None)),
 ('1803','داينازول EC %25','Difenoconazole','50 '+M,'U',14,(0.2,0.2,0.3)),
 ('4713','هيبار WP %80','Fosetyl-Aluminium','250 '+G,'U',45,(None,1.5,None)),
 ('4822','سيديو - ماكس EC %37','Cyproconazole 8.9% + Pyraclostrobin 28.5%','100 '+F,'Low III',45,(0.05,0.05,None)),
 ('4207','كوميزو WP %70','Thiophanate-methyl','200 '+FG,'U',12,(None,1.0,0.2)),
 ('4294','فور بونج EW %50','Difenoconazole 25% + Propiconazole 25%','30 '+M,'Low III',7,(0.2,0.2,0.3)),
 ('2321','كازومين SL%2','Kasugamycin','250 '+M,'U',7,(None,0.01,None)),
 ('1082','كرانش SP%25.63','Copper Sulfate','500 '+FG,'Mod II',5,(None,5,None)),
 ('1437','مونتورو EC%30','Difenoconazole 15% + Propiconazole 15%','50 '+M,'Low III',3,(0.2,0.2,0.3)),
 ('2802','هوركان EC%25','Pyraclostrobin','200 '+F,'U',7,(0.02,0.2,0.2)),
 ('4374','سترونج - اكس EC %30.4','Pyraclostrobin 18.7% + Propiconazole 11.7%','100 '+F,'Low III',10,(0.02,0.2,0.2)),
 ('3385','ريكون SC %28','Azoxystrobin 20% + Cyproconazole 8%','75 '+M,'Mod II',10,(1,5,0.5)),
 ('4898','مرياندا WP %70','Thiophanate-methyl','200 '+FG,'U',7,(None,1.0,0.2)),
 ('4855','كانزا بيت EC %25','Difenoconazole','50 '+M,'U',10,(0.2,0.2,0.3)),
 ('3179','تسلا-ام WP %70','Thiophanate-methyl','200 '+FG,'U',7,(None,1.0,0.2)),
 ('4767','ويسلف WP %70','Thiophanate-methyl','200 '+FG,'U',10,(None,1.0,0.2)),
 ('2637','نتروسين WP %6','Kasugamycin','100 '+G,'U',7,(None,0.01,None)),
 ('4087','توكو نازول EC %30','Difenoconazole 15% + Propiconazole 15%','200 '+F,'Low III',15,(0.2,0.2,0.3)),
 ('4681','كولوفا EC %50','Difenoconazole 25% + Propiconazole 25%','40 '+M,'Low III',15,(0.2,0.2,0.3)),
 ('4428','أميستار جولد SC%25','Azoxystrobin 12.5% + Difenoconazole 12.5%','360 '+F,'Low III',14,(1,5,0.5)),
 ('4514','نماجينال SC %32.5','Azoxystrobin 20% + Difenoconazole 12.5%','80 '+M,'Low III',7,(1,5,0.5)),
 ('4657','تندرو اكس EC %22.8','Propiconazole 11.4% + Trifloxystrobin 11.4%','250 '+F,'Low III',45,(0.15,0.02,0.3)),
]
nem=[
 ('1099','راجبى CS% 20','Cadusafos','4.5 '+L,'Mod II',70,(None,0.01,None)),
 ('4074','أوكسيل SL %24','Oxamyl','3 '+L+' (رشتين)','High Ib',65,(0.01,0.001,None)),
 ('4111','ماس تود SL %24','Oxamyl','3 '+L+' (رشتين)','High Ib',60,(0.01,0.001,None)),
 ('4446','نيمازوهو EC %1.8','Abamectin','3 '+L,'Mod II',100,(None,0.01,0.01)),
 ('4506','كانزا كيل SL %24','Oxamyl','3 '+L+' (رشتين)','High Ib',90,(0.01,0.001,None)),
 ('3162','كابسول برو CS %30','Fosthiazate','2 '+L,'Mod II',120,(None,0.02,None)),
 ('4905','كونفرس CS % 30','Fosthiazate','2 '+L,'Mod II',120,(None,0.02,None)),
]
NEW=[
 dict(crop='sugar_beet', crop_ar='بنجر السكر', disease='ذبابة أوراق البنجر', page=25, kind='حشرات', products=[p(*x) for x in fly]),
 dict(crop='sugar_beet', crop_ar='بنجر السكر', disease='تبقع الأوراق', page=26, kind='أمراض فطرية', products=[p(*x) for x in spot]),
 dict(crop='sugar_beet', crop_ar='بنجر السكر', disease='نيماتودا تعقد الجذور', page=29, kind='نيماتودا', products=[p(*x) for x in nem]),
]
d=json.load(open(TP)); ents=d['entries']
have={(e['crop'],e['disease'],e['page']) for e in ents}
added=0
for n in NEW:
    if (n['crop'],n['disease'],n['page']) in have: print('skip',n['crop'],n['disease']); continue
    ents.append(n); added+=1
json.dump(d, open(TP,'w'), ensure_ascii=False, indent=1); open(TP,'a').write('\n')
print('added',added,'total',len(ents),'lines',sum(len(e['products']) for e in ents),'crops',len({e['crop'] for e in ents}))
