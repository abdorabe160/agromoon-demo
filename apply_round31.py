import json
TP='data/treatments.json'
M='سم3/100 لتر ماء'; G='جم/100 لتر ماء'; F='سم3/فدان'; FG='جم/فدان'; LT='لتر/فدان'
def p(reg,trade,active,dose,who,phi,mrl):
    return dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
NEW=[]
NEW.append(dict(crop='sunflower', crop_ar='دوار الشمس', disease='البياض الدقيقى', page=59, kind='أمراض فطرية', products=[
 p('4073','كابيتانو WG %80','Captan','150 '+G,'U',21,(None,0.07,0.05)),
 p('4449','سافمورك WG %80','Sulfur','250 '+G,'Low III',10,(None,None,None)),
]))
NEW.append(dict(crop='sunflower', crop_ar='دوار الشمس', disease='أعفان الجذور وموت البادرات', page=59, kind='أمراض فطرية', products=[
 p('4421','دوفيكس بلس SC %50','Azoxystrobin 20% + Tebuconazole 30%','1 سم3/لتر ماء (معاملة تقاوى)','Low III',None,(0.1,0.5,0.5)),
]))
NEW.append(dict(crop='soybean', crop_ar='فول الصويا', disease='العنكبوت الأحمر', page=60, kind='أكاروسات', products=[
 p('1635','اكرماكس EC% 1.8','Abamectin','40 '+M,'Mod II',10,(0.005,0.01,None)),
 p('2369','انتى - مايت WP% 40','Pyridaben','50 '+M,'Low III',10,(None,0.05,None)),
 p('514','أورتس SC% 5','Fenpyroximate','200 '+F,'Low III',12,(None,0.01,None)),
 p('1767','فايجر EC% 97','Mineral oil','4 '+LT,'U',10,(None,0.01,None)),
 p('3022','بلاميك EC% 5','Abamectin','20 '+M,'Mod II',7,(0.005,0.01,None)),
 p('1233','جولد EC% 1.8','Abamectin','40 '+M,'Mod II',10,(0.005,0.01,None)),
 p('2073','دانيسرا SC% 20','Cyflumetofen','30 '+M,'U',7,(None,None,None)),
 p('1039','دايفر EC%97','Mineral oil','4 '+LT,'U',10,(None,0.01,None)),
 p('553','سانميت WP% 20','Pyridaben','100 '+M,'Low III',15,(None,0.05,None)),
 p('237','سوير مصونا EC% 94','Mineral oil','1 لتر/100 لتر ماء','U',12,(None,0.01,None)),
 p('1643','هلب ستار EC% 20','Pyridaben','100 '+M,'Low III',10,(None,0.05,None)),
 p('2741','فيناريست WP %20','Pyridaben','100 '+M,'Low III',15,(None,0.05,None)),
]))
d=json.load(open(TP)); ents=d['entries']
idx={(e['crop'],e['disease']):e for e in ents}
added=merged=0
for n in NEW:
    k=(n['crop'],n['disease'])
    if k in idx:
        e=idx[k]; have={(x['reg'],x['trade']) for x in e['products']}
        new=[x for x in n['products'] if (x['reg'],x['trade']) not in have]
        e['products'].extend(new); merged+=len(new); print('merge',k,'+',len(new))
    else:
        ents.append(n); idx[k]=n; added+=1
json.dump(d, open(TP,'w'), ensure_ascii=False, indent=1); open(TP,'a').write('\n')
print('new entries',added,'merged',merged,'total',len(ents),'lines',sum(len(e['products']) for e in ents),'crops',len({e['crop'] for e in ents}))
