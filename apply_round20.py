import json
TP='data/treatments.json'
def p(reg,trade,active,dose,who,phi,mrl,note=None):
    d=dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
    if note: d['phi_note']=note
    return d
M='سم3/100 لتر ماء'; G='جم/100 لتر ماء'
apple=[
 ('الأكاروس الأحمر الأوروبى (البيض الشتوى)',247,'أكاروسات',[
   p('1811','ابروش SC%5','Fenpyroximate','50 '+M,'Mod II',30,(0.3,0.03,0.3)),
   p('174','كرد أويل EC%95','Mineral oil','1.5 لتر/100 لتر ماء','U',10,(None,0.01,None)),
   p('4521','جوبس SC%20','Etoxazole','15 '+M,'U',14,(0.2,0.07,0.07))]),
 ('الأكاروس الأحمر الأوروبى (الأطوار المتحركة)',248,'أكاروسات',[
   p('2073','دانيسرابا SC%20','Cyflumetofen','40 '+M,'U',7,(0.3,0.4,None)),
   p('3344','كانرفل SC%24','Spirodiclofen','30 '+M,'U',7,(2.4,0.8,0.8)),
   p('2100','اكاروتين EC%15','Pyridaben','150 '+M,'Low III',15,(0.5,0.9,None)),
   p('2233','مينوهكسا EC%10','Hexythiazox','50 '+M,'U',7,(0.4,1,0.4))]),
 ('العنكبوت الأحمر',249,'أكاروسات',[
   p('1175','اجروميك EC%1.8','Abamectin','50 '+M,'Mod II',9,(0.02,0.01,None)),
   p('1286','أرو EC%1.8','Abamectin','40 '+M,'Mod II',9,(0.02,0.01,None)),
   p('2017','اكارى زد EC%5','Fenpyroximate','50 '+M,'Low III',3,(0.3,0.3,0.3)),
   p('1159','أورتس سوبر EC%5','Fenpyroximate','50 '+M,'Low III',14,(0.3,0.3,0.3)),
   p('2876','سينوبيست EW%15','Pyridaben','100 '+M,'Low III',7,(0.5,0.5,None)),
   p('2041','سبيروتكس SC%24','Spirodiclofen','30 '+M,'U',7,(2.4,0.8,0.8)),
   p('2532','سولو SC%24','Bifenazate','70 '+M,'U',7,(1.2,7.0,None)),
   p('2835','فاير مايت WP%10','Hexythiazox','20 '+M,'U',10,(0.4,1,0.4)),
   p('1986','كونتور SC%24','Spirodiclofen','30 '+M,'U',7,(2.4,0.8,0.8)),
   p('3089','كلوين وان SC%11','Etoxazole','25 '+M,'U',3,(0.2,0.07,0.07)),
   p('3047','كلوفرين SC%40','Spirodiclofen','15 '+M,'U',7,(2.4,0.8,0.8)),
   p('3496','استرا مكتين EC%5','Abamectin','25 '+M,'Mod II',7,(0.02,0.03,0.01)),
   p('3499','نيمتون EC%1.8','Abamectin','50 '+M,'Mod II',7,(0.02,0.03,0.01)),
   p('3721','سيفلو SC%20','Etoxazole','12.5 '+M,'U',14,(0.2,0.07,0.07)),
   p('3505','سبيروم ايك SC%24','Spirodiclofen','30 '+M,'U',3,(2.4,0.8,0.8)),
   p('4399','بيرلا SC%20','Etoxazole','12.5 '+M,'U',12,(0.2,0.07,0.07)),
   p('1930','ديفا EW%1.8','Abamectin','40 '+M,'Mod II',8,(0.02,0.03,0.01)),
   p('4439','كونكور - بلس SC%24','Spirodiclofen','30 '+M,'U',10,(2.4,0.8,0.8)),
   p('4644','أنتيف SC%24','Spirodiclofen','30 '+M,'U',7,(2.4,0.8,0.8)),
   p('4736','وادروك SC%20','Etoxazole','12.5 '+M,'U',12,(0.2,0.07,0.07))]),
 ('البياض الدقيقى',250,'فطريات',[
   p('3035','اجروهاس EC%10','Penconazole','25 '+M,'U',7,(None,0.2,0.2)),
   p('1401','بينكو EC%10','Penconazole','25 '+M,'U',7,(None,0.2,0.2)),
   p('1054','تريفيمين EC%15','Triflumizole','17.5 '+M,'Low III',7,(0.5,0.5,None)),
   p('247','توبسين ام WP%70','Thiophanate-methyl','65 '+G,'U',3,(2,0.5,None)),
   p('1906','تومبكس EW%25','Tebuconazole','50 '+M,'U',10,(0.05,0.3,1)),
   p('2080','سوريل كزد WP%95','Sulfur','10 '+G+' (دهان الجذوع)','Low III',30,(None,None,None)),
   p('2294','سيفرون WG%50','Kresoxim-methyl','50 '+G,'U',3,(0.5,0.2,0.2)),
   p('3335','سيزر سيف SC%30','Kresoxim-methyl','50 '+M,'U',7,(0.5,0.2,0.2)),
   p('2648','فانجو WG%50','Pyraclostrobin','50 '+G,'U',7,(1.5,0.5,0.5)),
   p('4612','فانجو بيتا WG%50','Pyraclostrobin','50 '+G,'U',7,(1.5,0.5,0.5)),
   p('3111','كانزا بير WG%38','Boscalid 25% + Pyraclostrobin 13%','30 '+G,'U',7,(3,2,2)),
   p('2671','كاسو WG%50','Kresoxim-methyl','50 '+G,'U',15,(0.5,0.2,0.2)),
   p('1319','كراون EC%25','Propiconazole','15 '+M,'U',8,(None,0.15,None)),
   p('2735','كلوب WP%50','Difenoconazole 6% + Thiophanate-methyl 44%','60 '+G,'Low III',10,(1,0.8,None)),
   p('2556','ميجانوب WP%70','Thiophanate-methyl','65 '+G,'U',7,(2,0.5,None)),
   p('597','ميكروشول سيبشبال WG%80','Sulfur','250 '+G,'Low III',7,(None,None,None)),
   p('1023','هستا WP%70','Thiophanate-methyl','65 '+G,'U',8,(2,0.5,None)),
   p('2989','سلفرزد WG%80','Sulfur','200 '+G,'Low III',3,(None,None,None)),
   p('1437','مونتورو EC%30','Difenoconazole 15% + Propiconazole 15%','40 '+M,'Low III',10,(1,0.8,None)),
   p('3722','بيكول EC%25','Propiconazole','15 '+M,'U',70,(None,0.15,None)),
   p('3857','هوركان بلس EC%25','Pyraclostrobin','30 '+M,'U',70,(1.5,0.5,0.5)),
   p('3867','فانجو اكسترا WG%50','Pyraclostrobin','50 '+G,'U',70,(1.5,0.5,0.5)),
   p('4012','إكس فاكتور SC%50','Azoxystrobin 20% + Fluazinam 30%','40 '+M,'U',70,(None,0.01,None)),
   p('4113','مونتورو - اكس ال EC%50','Difenoconazole 25% + Propiconazole 25%','20 '+M,'Low III',70,(1,0.8,None)),
   p('4901','بولد فرى WG%50','Kresoxim-methyl','50 '+G,'U',70,(0.5,0.2,0.2)),
   p('4694','أجرونتلت EC%25','Propiconazole','15 '+M,'U',70,(None,0.15,None)),
   p('4956','الناريد WG%38','Boscalid 25.2% + Pyraclostrobin 12.8%','30 '+G,'U',70,(3,2,2))]),
]
NEW=[dict(crop='apple', crop_ar='التفاح', disease=d, page=pg, kind=k, products=pr) for d,pg,k,pr in apple]
d=json.load(open(TP)); ents=d['entries']
have={(e['crop'],e['disease'],e['page']) for e in ents}
added=0
for n in NEW:
    if (n['crop'],n['disease'],n['page']) in have: print('skip',n['crop'],n['disease']); continue
    ents.append(n); added+=1
json.dump(d, open(TP,'w'), ensure_ascii=False, indent=1); open(TP,'a').write('\n')
print('added',added,'total',len(ents),'lines',sum(len(e['products']) for e in ents),'crops',len({e['crop'] for e in ents}))
