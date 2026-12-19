import json
TP='data/treatments.json'
M='سم3/100 لتر ماء'; G='جم/100 لتر ماء'; F='سم3/فدان'; FG='جم/فدان'; KG='كجم/فدان'
def p(reg,trade,active,dose,who,phi,mrl):
    return dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
NEW=[]
NEW.append(dict(crop='maize', crop_ar='الذرة الشامية', disease='الدودة القارضة', page=45, kind='حشرات', products=[
 p('844','سباركيل EC%25','Cypermethrin','250 '+F+' (طعم سام)','Mod II',6,(None,0.3,0.05)),
 p('1705','فيورى EW% 10','Zeta-cypermethrin','100 '+F+' (طعم سام)','Mod II',90,(None,0.3,0.05)),
 p('1799','كيرشين EC% 50','Cypermethrin','100 '+F+' (طعم سام)','Mod II',90,(None,0.3,0.05)),
]))
NEW.append(dict(crop='maize', crop_ar='الذرة الشامية', disease='دودة ورق القطن', page=46, kind='حشرات', products=[
 p('609','ماتش EC%5','Lufenuron','210 '+F,'U',None,(0.01,0.01,None)),
]))
NEW.append(dict(crop='maize', crop_ar='الذرة الشامية', disease='دودة الحشد الخريفية', page=47, kind='حشرات', products=[
 p('2646','ايبزو WG %30','Indoxacarb','60 '+FG,'Mod II',None,(None,0.01,0.02)),
 p('4913','كالار WG %30','Indoxacarb','60 '+FG,'Mod II',7,(None,0.01,0.02)),
 p('2122','فانتس SC% 24','Chlorfenapyr','240 '+F,'Mod II',None,(None,0.01,0.02)),
 p('1583','سيديو WG% 5.7','Emamectin benzoate','80 '+FG,'Mod II',None,(None,0.01,0.02)),
 p('1404','كوردان SC% 20','Chlorantraniliprole','60 '+F,'U',None,(None,0.02,0.04)),
 p('4804','فورتيز FS% 60','Cyantraniliprole','300 سم3/100 جم تقاوى','U',90,(0.01,0.01,None)),
 p('541','بروتكتو WP%9.4','Bacillus thuringiensis','400 '+FG+' (فقس حديث)','U',None,(None,0.01,None)),
 p('3303','روبيك WP %50','Acetamiprid 22.7% + Bifenthrin 27.3%','100 '+FG,'Mod II',None,(0.01,0.01,0.01)),
 p('1329','رادينت SC %12','Spinetoram','65 '+F,'U',28,(0.01,0.01,0.04)),
 p('4225','أوكتوكولود SC %9.75','Indoxacarb 4.5% + Novaluron 5.25%','350 '+F,'Mod II',10,(0.2,0.01,None)),
 p('4264','فينوزيد SC %24','Methoxyfenozide','40 '+M,'U',15,(0.02,0.02,0.05)),
 p('4574','أرميكارب DF % 6.4','Bacillus thuringiensis','400 '+FG,'U',None,(None,0.01,None)),
 p('2495','دولف إكس EC %5','Lambda cyhalothrin','400 '+F,'Mod II',None,(None,0.01,None)),
 p('4810','كوزولو EC %5','Lufenuron','210 '+F,'U',45,(0.01,0.01,None)),
 p('1947','أمازون SG %5.7','Emamectin benzoate','80 '+FG,'Mod II',45,(None,0.01,0.02)),
 p('4928','فزاش EC %5','Lufenuron','160 '+F,'U',45,(0.01,0.01,None)),
]))
NEW.append(dict(crop='maize', crop_ar='الذرة الشامية', disease='ثاقبات الذرة', page=48, kind='حشرات', products=[
 p('1388','تاكومى WG% 20','Flubendiamide','100 '+FG,'U',3,(0.02,0.02,0.03)),
 p('609','ماتش EC %5','Lufenuron','210 '+F,'U',None,(0.01,0.01,None)),
 p('4715','درونز EC %15','Indoxacarb','25 '+M,'Mod II',5,(None,0.01,0.02)),
]))
NEW.append(dict(crop='maize', crop_ar='الذرة الشامية', disease='أعفان الجذور وموت البادرات', page=48, kind='أمراض فطرية', products=[
 p('2149','اليفن FS% 10','Fludioxonil 4% + Tebuconazole 6%','0.8 سم3/كجم تقاوى','U',90,(None,0.01,0.02)),
 p('2489','بريمس الترا FS% 2.5','Triticonazole','2.5 سم3/كجم تقاوى','U',60,(None,0.01,0.01)),
 p('3014','ماكتريك FS% 3.5','Fludioxonil 2.5% + Metalaxyl M 1%','1 سم3/كجم تقاوى','U',90,(None,0.01,0.02)),
 p('3597','ماكسيمو FS %3.5','Fludioxonil 2.5% + Metalaxyl M 1%','1 سم3/كجم تقاوى','U',110,(None,0.01,0.02)),
 p('3438','موريون ام اكس FS %6.25','Fludioxonil 2.5% + Metalaxyl M 3.75%','60 سم3/100 كجم تقاوى','U',90,(None,0.01,0.02)),
 p('3160','فريجيا FS% 3.5','Fludioxonil 2.5% + Metalaxyl M 1%','1 سم3/كجم تقاوى','U',90,(None,0.01,0.02)),
 p('2931','دريفت FS% 11','Azoxystrobin 6.6% + Fludioxonil 1.1% + Metalaxyl-M 3.3%','1.5 سم3/كجم تقاوى','Low III',90,(None,0.01,0.02)),
 p('4924','أوكادرو FS% 11','Azoxystrobin 6.6% + Fludioxonil 1.1% + Metalaxyl-M 3.3%','1.5 سم3/كجم تقاوى','Low III',90,(None,0.01,0.02)),
 p('1586','دفندر SS% 11.1','Copper sulfate anhydrous','5 جم/كجم تقاوى','Low III',90,(None,10,None)),
 p('1871','هاتريك FS% 6','Tebuconazole','1 سم3/كجم تقاوى','U',90,(0.05,0.02,None)),
 p('4430','أجريكا ستار FS%3.5','Fludioxonil 2.5% + Metalaxyl M 1%','1 سم3/كجم تقاوى','U',90,(None,0.01,0.02)),
 p('4413','تيبونيل FS %10','Fludioxonil 4% + Tebuconazole 6%','0.8 سم3/كجم تقاوى','U',100,(None,0.01,0.02)),
 p('764','ماكسيم اكس ال FS% 3.5','Fludioxonil 2.5% + Metalaxyl M 1%','1 سم3/كجم تقاوى','U',None,(None,0.01,0.02)),
 p('1845','جيزمو FS% 6','Tebuconazole','1 سم3/كجم تقاوى','U',90,(0.05,0.02,None)),
 p('2370','كيين FS% 6','Tebuconazole','1 سم3/كجم تقاوى','U',100,(0.05,0.02,None)),
 p('4167','بلنس SC %12.5','Flutriafol','1 سم3/كجم تقاوى','U',90,(0.01,0.01,0.01)),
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
