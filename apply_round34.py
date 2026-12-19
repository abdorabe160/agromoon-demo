import json
TP='data/treatments.json'
M='سم3/100 لتر ماء'; G='جم/100 لتر ماء'; F='سم3/فدان'
def p(reg,trade,active,dose,who,phi,mrl):
    return dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
NEW=[]
NEW.append(dict(crop='cowpea', crop_ar='اللوبيا', disease='المن', page=168, kind='حشرات', products=[
 p('3368','دوجما EC %7.5','Acetamiprid 5% + Bifenthrin 2.5%','50 '+M,'Mod II',10,(0.3,0.3,0.4)),
 p('4982','دوجما بلس EC %7.5','Acetamiprid 5% + Bifenthrin 2.5%','50 '+M,'Mod II',10,(0.3,0.3,0.4)),
]))
NEW.append(dict(crop='cowpea', crop_ar='اللوبيا', disease='دودة قرون اللوبيا', page=169, kind='حشرات', products=[
 p('4310','أورجارثين EC %5','Lambda-cyhalothrin','370 '+F,'Mod II',14,(None,0.05,None)),
 p('4412','ديجلير بلس EC %5','Lambda-cyhalothrin','370 '+F,'Mod II',14,(None,0.05,None)),
]))
NEW.append(dict(crop='cowpea', crop_ar='اللوبيا', disease='الذبابة البيضاء', page=169, kind='حشرات', products=[
 p('4094','ديسبـر WG %20','Dinotefuran','125 '+G+' (صب)','U',14,(None,None,None)),
]))
NEW.append(dict(crop='cowpea', crop_ar='اللوبيا', disease='العنكبوت الأحمر', page=170, kind='أكاروسات', products=[
 p('1420','شانجر سوير SC %24','Chlorfenapyr','60 '+M,'Mod II',None,(None,0.01,None)),
 p('4876','توماجا EC %10.1','Abamectin 1.3% + Bifenthrin 8.8%','75 '+M,'Mod II',30,(0.08,0.08,0.01)),
]))
NEW.append(dict(crop='pea', crop_ar='البسلة', disease='دودة ورق القطن', page=170, kind='حشرات', products=[
 p('1835','ورماتين EC %5','Lufenuron','160 '+F,'U',10,(None,0.02,None)),
]))
NEW.append(dict(crop='pea', crop_ar='البسلة', disease='البياض الدقيقى', page=171, kind='أمراض فطرية', products=[
 p('295','توباس EC %10','Penconazole','25 '+M,'U',14,(None,0.05,None)),
 p('2032','سيفجن WG%80','Sulfur','250 '+G,'Low III',3,(None,None,None)),
 p('2851','ميستك جولد EW %25','Tebuconazole','50 '+G,'U',7,(None,0.02,None)),
 p('4061','جاردور WG %50','Trifloxystrobin','17 '+G,'U',7,(0.09,1.5,None)),
 p('4071','إيزوبريد بلس WG %80','Sulfur','250 '+G,'Low III',15,(None,None,None)),
 p('2652','فابريك SC %30','Kresoxim methyl 15% + Tebuconazole 15%','30 '+M,'U',7,(0.01,None,0.02)),
 p('2906','جرينز WG %50','Trifloxystrobin','20 '+G,'U',7,(0.09,1.5,None)),
 p('4850','تيبوكسيم SC %30','Kresoxim-methyl 15% + Tebuconazole 15%','30 '+M,'U',8,(0.01,None,0.02)),
]))
NEW.append(dict(crop='pea', crop_ar='البسلة', disease='الصدأ', page=172, kind='أمراض فطرية', products=[
 p('1024','شيونفت جيت WG% 80','Sulfur','250 '+G,'Low III',14,(None,None,None)),
 p('2301','داكو إس WG%80','Sulfur','250 '+G,'Low III',3,(None,None,None)),
 p('1505','سلڤاجرو WG%80','Sulfur','200 '+G,'Low III',3,(None,None,None)),
 p('1763','سوڤرفت SC %80','Sulfur','200 '+M,'Low III',3,(None,None,None)),
 p('1529','ميكروسوات WG%80','Sulfur','250 '+G,'Low III',3,(None,None,None)),
 p('604','هلب سلفر DP%98','Sulfur','15 كجم/فدان (تعفير)','Low III',3,(None,None,None)),
]))
NEW.append(dict(crop='pea', crop_ar='البسلة', disease='لفحة الأسكوكيتا', page=172, kind='أمراض فطرية', products=[
 p('86','نيمسبور WP%80','Mancozeb','250 '+G,'U',14,(None,0.1,None)),
 p('3104','إنفكتوس WP %16','Dithianon 12% + Pyraclostrobin 4%','150 '+G,'Low III',7,(0.3,0.6,0.2)),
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
