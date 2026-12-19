import json
TP='data/treatments.json'
M='سم3/100 لتر ماء'; G='جم/100 لتر ماء'; F='سم3/فدان'; FG='جم/فدان'
def p(reg,trade,active,dose,who,phi,mrl):
    return dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
NEW=[]
NEW.append(dict(crop='sweet_potato', crop_ar='البطاطا', disease='دودة ورق القطن', page=113, kind='حشرات', products=[
 p('3902','أرت كليم WG%5.7','Emamectin benzoate','80 '+FG,'Mod II',10,(0.007,0.02,0.01)),
 p('3775','فيردكت WG%9.1','Emamectin benzoate','50 '+FG,'Mod II',14,(0.007,0.02,0.01)),
 p('3678','سياتس WG%5.7','Emamectin benzoate','60 '+FG,'Mod II',7,(0.007,0.02,0.01)),
 p('3687','بينومكت WG%9.1','Emamectin benzoate','50 '+FG,'Mod II',7,(0.007,0.02,0.01)),
 p('3727','ايمازين WG%9.1','Emamectin benzoate','50 '+FG,'Mod II',7,(0.007,0.02,0.01)),
 p('3931','دوكارب WG%30','Indoxacarb','60 '+FG,'Mod II',7,(0.02,0.02,0.01)),
 p('4005','باندريكا WG%5.7','Emamectin benzoate','60 '+FG,'Mod II',7,(0.007,0.02,0.01)),
 p('4461','ايموزت WG%9.1','Emamectin benzoate','50 '+FG,'Mod II',7,(0.007,0.02,0.01)),
 p('3755','دوكساب WG%30','Indoxacarb','60 '+FG,'Mod II',7,(0.02,0.02,0.01)),
 p('4509','ديكارب SC %30','Indoxacarb','50 '+M,'Mod II',7,(0.02,0.02,0.01)),
 p('4821','كريستور SG %5','Emamectin benzoate','80 '+FG,'Mod II',10,(0.007,0.02,0.01)),
]))
NEW.append(dict(crop='sweet_potato', crop_ar='البطاطا', disease='الذبابة البيضاء', page=114, kind='حشرات', products=[
 p('3684','أستابوند WG %70','Acetamiprid','50 '+FG,'Mod II',5,(0.2,0.01,0.01)),
 p('3729','أستباكلين WG %70','Acetamiprid','20 '+FG,'Mod II',10,(0.2,0.01,0.01)),
 p('3764','ساركت WG %70','Acetamiprid','50 '+FG,'Mod II',10,(0.2,0.01,0.01)),
 p('3824','أستاجريكا WG%70','Acetamiprid','12.5 '+G,'Mod II',7,(0.2,0.01,0.01)),
 p('3870','كرستبرايد بلس WG %70','Acetamiprid','20 '+FG,'Mod II',7,(0.2,0.01,0.01)),
 p('4220','سمبارطور SC %10','Lambda-cyhalothrin','25 '+M,'Mod II',10,(None,0.01,0.02)),
 p('4564','إكسباند SP %20','Acetamiprid','25 '+G,'Mod II',10,(0.2,0.01,0.01)),
]))
NEW.append(dict(crop='sweet_potato', crop_ar='البطاطا', disease='العنكبوت الأحمر', page=115, kind='أكاروسات', products=[
 p('3771','كلوبيرو SC %36','Chlorfenapyr','40 '+M,'Mod II',7,(0.01,0.01,None)),
 p('3641','ديكلان SC %40','Spirodiclofen','15 '+M,'U',7,(None,0.02,None)),
 p('4209','جريشن SC %10','Abamectin','10 '+M,'Mod II',7,(0.005,0.01,0.01)),
 p('4210','بلتيمور SC %10','Abamectin','50 '+F,'Mod II',7,(0.005,0.01,0.01)),
 p('4232','بيجو وان EC %1.8','Abamectin','40 '+M,'Mod II',5,(0.005,0.01,0.01)),
 p('4334','إسبينورا EC %1.8','Abamectin','40 '+M,'Mod II',5,(0.005,0.01,0.01)),
 p('3943','رييافو SC %24','Chlorfenapyr','60 '+M,'Mod II',20,(0.01,0.01,None)),
 p('4508','أوبيك هاير ME %3','Abamectin','30 '+M,'Mod II',5,(0.005,0.01,0.01)),
 p('4669','إيرث EC %5','Abamectin','15 '+M,'Mod II',10,(0.005,0.01,0.01)),
 p('4876','توماجا EC %10.1','Abamectin 1.3% + Bifenthrin 8.8%','75 '+M,'Mod II',10,(0.005,0.01,0.01)),
]))
NEW.append(dict(crop='sweet_potato', crop_ar='البطاطا', disease='أعفان الجذور', page=115, kind='أمراض فطرية', products=[
 p('3749','تانيس EC %25','Difenoconazole','3 سم3/لتر ماء','U',90,(0.6,0.1,4)),
 p('3938','دايفنج SC %40','Difenoconazole','2 سم3/لتر ماء','Low III',7,(0.6,0.1,4)),
]))
NEW.append(dict(crop='carrot', crop_ar='الجزر', disease='العنكبوت الأحمر', page=116, kind='أكاروسات', products=[
 p('3618','كرستابين WP%20','Pyridaben','50 '+M,'Low III',7,(None,0.01,None)),
 p('3633','موردين WP%20','Pyridaben','75 '+M,'Low III',10,(None,0.01,None)),
 p('4106','كليبر WP%70','Pyridaben','30 '+M,'Low III',7,(None,0.01,None)),
 p('4252','مورفوكس SC%40','Spirodiclofen','15 '+M,'Low III',10,(None,0.02,None)),
 p('4732','أوريكا EC%1.8','Abamectin','40 '+M,'Mod II',7,(None,0.01,0.01)),
]))
NEW.append(dict(crop='carrot', crop_ar='الجزر', disease='البياض الدقيقى', page=116, kind='أمراض فطرية', products=[
 p('4192','أزورين SC%25','Azoxystrobin','50 '+M,'Low III',7,(1,1,0.5)),
 p('4879','الاباما WG%75','Tebuconazole 10% + Sulfur 65%','175 '+G,'Low III',7,(0.4,0.4,None)),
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
