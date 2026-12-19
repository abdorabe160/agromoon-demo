import json
TP='data/treatments.json'
M='سم3/100 لتر ماء'; G='جم/100 لتر ماء'; F='سم3/فدان'; FG='جم/فدان'
def p(reg,trade,active,dose,who,phi,mrl):
    return dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
NEW=[]
NEW.append(dict(crop='cotton', crop_ar='القطن', disease='ديدان اللوز', page=35, kind='حشرات', products=[
 p('1593','أجرستار EC%5','Lambda cyhalothrin','375 '+F,'Mod II',30,(None,0.2,0.05)),
 p('1426','أكسنت EC%1.9','Emamectin benzoate','200 '+F,'Low III',30,(0.002,0.01,0.025)),
 p('1239','إكسون EC%5','Lambda cyhalothrin','375 '+F,'Mod II',None,(None,0.2,0.05)),
 p('1634','النازد EC%10','Alpha cypermethrin','250 '+F,'Mod II',35,(None,0.2,0.5)),
 p('1042','الفاسبير EC%10','Alpha cypermethrin','250 '+F,'Mod II',None,(None,0.2,0.5)),
 p('2011','اندروس WG%5.7','Emamectin benzoate','80 '+FG,'Mod II',30,(0.002,0.01,0.025)),
 p('2365','إيم النصر EC% 10','Alpha-cypermethrin','250 '+F,'Mod II',14,(None,0.2,0.5)),
 p('1172','ايكون EC %2.5','Lambda-cyhalothrin','750 '+F,'Mod II',21,(None,0.2,0.05)),
 p('1237','باشا EC%1.9','Emamectin benzoate','300 '+F,'Low III',30,(0.002,0.01,0.025)),
 p('2495','دولف إكس EC%5','Lambda-cyhalothrin','375 '+F,'Mod II',30,(None,0.2,0.05)),
 p('3516','ريدكود EC %1.9','Emamectin benzoate','300 '+F,'Low III',60,(0.002,0.01,0.025)),
 p('844','سباركيل EC%25','Cypermethrin','250 '+F,'Mod II',None,(None,0.2,0.5)),
 p('845','سوير الفا EC%10','Alpha cypermethrin','250 '+F,'Mod II',None,(None,0.2,0.5)),
 p('478','سيبركو EC%20','Cypermethrin','300 '+F,'Mod II',None,(None,0.2,0.5)),
 p('2196','كاترون EC%5','Lambda-cyhalothrin','375 '+F,'Mod II',30,(None,0.2,0.05)),
 p('2022','كاريوت النصر EC%2.5','Lambda-cyhalothrin','750 '+F,'Mod II',None,(None,0.2,0.05)),
 p('1680','كشروشين EC%2.5','Deltamethrin','350 '+F,'U',30,(None,0.02,0.04)),
 p('3108','كاريوت النصر جولد EC%5','Lambda-cyhalothrin','375 '+F,'Mod II',90,(None,0.2,0.05)),
 p('2791','كامفال EC %15','Indoxacarb','100 '+F,'Mod II',60,(1,0.01,2)),
 p('1743','ليداشرين EC%5','Lambda-cyhalothrin','375 '+F,'Mod II',30,(None,0.2,0.05)),
 p('1973','نصرثرين EC%25','Cypermethrin','250 '+F,'Mod II',14,(None,0.2,0.5)),
 p('2571','نصرثرين سوير EC%10','Cypermethrin','600 '+F,'Low III',14,(None,0.2,0.1)),
 p('4240','ميتازون SC %24','Metaflumizone','300 '+F,'U',45,(None,0.05,None)),
]))
NEW.append(dict(crop='cotton', crop_ar='القطن', disease='العنكبوت الأحمر', page=38, kind='أكاروسات', products=[
 p('1159','أورنس سوير EC%5','Fenpyroxinate','50 '+M,'Low III',None,(None,0.01,0.1)),
 p('1020','بيرمكتين EC% 1.8','Abamectin','40 '+M,'Mod II',22,(0.01,0.01,0.02)),
 p('1420','شانجر سوير SC% 24','Chlorfenapyr','60 '+M,'Mod II',90,(None,0.02,None)),
 p('466','فريتميك EC% 1.8','Abamectin','40 '+M,'Mod II',None,(0.01,0.01,0.02)),
 p('1986','كوتوكور SC% 24','Spirodiclofen','30 '+M,'U',75,(None,0.02,None)),
 p('4435','بيومكتين - اكسترا EC %5','Abamectin','20 '+M,'Mod II',50,(0.01,0.01,0.02)),
 p('3820','فانتس اكستر SC% 24','Chlorfenapyr','60 '+M,'Mod II',90,(None,0.02,None)),
 p('4432','سيبنر - اكسترا EC %10','Abamectin','15 '+M,'Mod II',90,(0.01,0.01,0.02)),
 p('4802','سفيرال EC %1.8','Abamectin','40 '+M,'Mod II',60,(0.01,0.01,0.02)),
]))
NEW.append(dict(crop='cotton', crop_ar='القطن', disease='أعفان الجذور وموت البادرات', page=39, kind='أمراض فطرية', products=[
 p('764','ماكسيم إكس إل FS %3.5','Fludioxonil 2.5% + Metalaxyl M 1%','2 سم3/كجم تقاوى','U',None,(0.05,0.01,0.05)),
 p('1045','مون كت WP % 25','Flutolanil','2 جم/كجم تقاوى','U',None,(None,0.01,0.02)),
 p('4208','فلودو - زد FS %5','Fludioxonil 2.5% + Metalaxyl-M 2.5%','1 سم3/كجم تقاوى','U',180,(0.05,0.01,0.05)),
 p('2149','اليفن FS %10','Fludioxonil 4% + Tebuconazole 6%','1 سم3/كجم تقاوى','U',180,(0.05,0.01,0.05)),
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
