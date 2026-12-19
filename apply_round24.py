import json
TP='data/treatments.json'
def p(reg,trade,active,dose,who,phi,mrl,note=None):
    d=dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
    if note: d['phi_note']=note
    return d
M='سم3/100 لتر ماء'; G='جم/100 لتر ماء'; F='سم3/فدان'; FG='جم/فدان'
beetle=[
 ('1762','إيماكس SG%5','Emamectin benzoate','150 '+FG,'Mod II',3,(None,0.01,None)),
 ('3354','إيمافيل ME %4','Emamectin benzoate','35 '+M,'Mod II',7,(None,0.01,None)),
 ('1329','رادينت SC %12','Spinetoram','100 '+F,'U',10,(0.75,0.05,0.01)),
 ('1947','أمازون SG %5.7','Emamectin benzoate','120 '+FG,'Mod II',7,(None,0.01,None)),
 ('3303','روبيك WP %50','Acetamiprid 22.7% + Bifenthrin 27.3%','25 '+M,'Mod II',12,(None,0.01,None)),
 ('2646','إيبزو WG %30','Indoxacarb','60 '+FG,'Mod II',7,(0.3,0.01,None)),
 ('4823','ريناتول EC %5','Lambda-cyhalothrin','350 '+F,'Mod II',10,(0.02,0.01,0.01)),
 ('4658','جابا هيلز SG %5','Emamectin benzoate','150 '+FG,'Mod II',15,(None,0.01,None)),
 ('4761','ايبزو بلس WG %30','Indoxacarb','60 '+FG,'Mod II',10,(0.3,0.01,None)),
 ('4812','روبيك اكسترا WP %50','Acetamiprid 22.7% + Bifenthrin 27.3%','25 '+M,'Mod II',12,(None,0.01,None)),
]
worm=[
 ('2406','أنهود SC%36','Methoxyfenozide 30% + Spinetoram 6%','125 '+F,'U',7,(0.5,0.3,0.3)),
 ('1394','إكيو EC%10','Novaluron','60 '+M,'U',3,(None,0.01,None)),
 ('1947','أمازون SG%5.7','Emamectin benzoate','80 '+FG,'Mod II',10,(None,0.01,None)),
 ('4576','بلادت داى باك WG %5.7','Emamectin benzoate','80 '+FG,'Mod II',60,(None,0.01,None)),
 ('1948','أوبال EC%5.7','Emamectin benzoate','100 '+F,'Mod II',7,(None,0.01,None)),
 ('2001','أوكسي SC%15','Indoxacarb','100 '+F,'Mod II',7,(0.3,0.01,None)),
 ('3661','اتاكليم WG%5.7','Emamectin benzoate','80 '+FG,'Mod II',7,(None,0.01,None)),
 ('3941','برى لارفه WP%25','Diflubenzuron','75 '+G,'U',60,(None,0.05,None)),
 ('3960','ماينوزان SC%24','Methoxyfenozide','37.5 '+M,'U',10,(0.5,0.3,0.3)),
 ('2009','مجروكارب SC%15','Indoxacarb','25 '+M,'Mod II',3,(0.3,0.01,None)),
 ('4212','بيرانا SC%24','Methoxyfenozide','37.5 '+M,'U',60,(0.5,0.3,0.3)),
 ('3303','روبيك WP%50','Acetamiprid 22.7% + Bifenthrin 27.3%','25 '+M,'Mod II',12,(None,0.01,None)),
 ('4812','روبيك اكسترا WP%50','Acetamiprid 22.7% + Bifenthrin 27.3%','25 '+M,'Mod II',12,(None,0.01,None)),
 ('4816','دريم لاين EC%11.2','Acetamiprid 6.4% + Emamectin benzoate 4.8%','70 '+F,'Mod II',12,(None,0.01,None)),
 ('4576','أوركيد WG%5.7','Emamectin benzoate','80 '+FG,'Mod II',60,(None,0.01,None)),
 ('2109','سيجا توب EC%5','Lufenuron','160 '+F,'U',60,(None,0.02,None)),
 ('2912','بستيمير SC%36','Chlorfenapyr','150 '+F,'Mod II',60,(None,0.02,None)),
 ('4660','مترجين SC%22','Metaflumizone','100 '+M,'U',60,(None,0.02,None)),
 ('4553','كربوناتا SC%15','Indoxacarb','25 '+M,'Mod II',60,(0.3,0.01,None)),
 ('2093','افوست WG%30','Indoxacarb','60 '+FG,'Mod II',60,(0.3,0.01,None)),
 ('3055','براجيك SC%15','Indoxacarb','25 '+M,'Mod II',60,(0.3,0.01,None)),
 ('4761','ايبزو بلس WG%30','Indoxacarb','60 '+FG,'Mod II',60,(0.3,0.01,None)),
 ('2646','ايبزو WG%30','Indoxacarb','60 '+FG,'Mod II',60,(0.3,0.01,None)),
 ('4254','زوركال WG%9.1','Emamectin benzoate','50 '+FG,'Mod II',60,(None,0.01,None)),
 ('4408','سيديو - اكسترا WG%5.7','Emamectin benzoate','60 '+FG,'Mod II',60,(None,0.01,None)),
 ('1957','أونر EC%5','Lufenuron','160 '+F,'U',7,(None,0.02,None)),
 ('2466','ايندوميكس WG%30','Indoxacarb','60 '+FG,'Mod II',7,(0.3,0.01,None)),
 ('1180','بيليو EC%50','Pyridalyl','50 '+M,'U',7,(None,0.01,None)),
 ('1362','داينامو SG%5','Emamectin benzoate','20 '+G,'Med II',5,(None,0.01,None)),
 ('1962','دفلوكس SC%48','Diflubenzuron','125 '+F,'U',7,(None,0.05,None)),
 ('1101','ديميانز SC%48','Diflubenzuron','125 '+F,'U',3,(None,0.05,None)),
 ('2438','رانو SC%24','Methoxyfenozide','37.5 '+M,'U',3,(0.5,0.3,0.3)),
 ('1052','زنثر SC%24','Methoxyfenozide','37.5 '+M,'U',3,(0.5,0.3,0.3)),
 ('1732','روكسي EC%10','Novaluron','60 '+M,'U',7,(None,0.01,None)),
 ('1606','سايمكس EC%5','Lufenuron','160 '+F,'U',3,(None,0.02,None)),
 ('1420','شانجر سوير SC%24','Chlorfenapyr','50 '+M,'Med II',10,(None,0.01,None)),
 ('2122','فانتس SC%24','Chlorfenapyr','150 '+F,'Med II',7,(None,0.01,None)),
 ('1597','فلاكس SC%15','Indoxacarb','105 '+F,'Med II',3,(0.3,0.01,None)),
 ('4551','فلاكس اكستر SC%15','Indoxacarb','105 '+F,'Med II',60,(0.3,0.01,None)),
 ('2390','فيرارى EC%5','Lufenuron','160 '+F,'U',14,(None,0.02,None)),
 ('1098','فيرتو SC%5','Chromafenozide','400 '+F,'U',5,(None,0.01,None)),
 ('2493','كاستلو EC%10','Lufenuron','80 '+F,'U',7,(None,0.02,None)),
 ('4672','كاستلو بنتا EC%10','Lufenuron','80 '+F,'U',60,(None,0.02,None)),
 ('2815','كانجلودا SC%15','Indoxacarb','25 '+M,'Med II',7,(0.3,0.01,None)),
 ('2575','كان كون SC%40','Triflumuron','120 '+F,'U',7,(None,0.05,None)),
 ('1325','كليفرون EC%5','Lufenuron','160 '+F,'U',3,(None,0.02,None)),
 ('609','ماتش EC%5','Lufenuron','160 '+F,'U',14,(None,0.02,None)),
 ('2344','ماجيك سمارت EC%5','Lufenuron','160 '+F,'U',7,(None,0.02,None)),
 ('1073','نومولت SC%15','Teflubenzuron','50 '+M,'U',28,(None,0.01,None)),
 ('3070','سوير اكس SC%15','Indoxacarb','25 '+M,'Mod II',10,(0.3,0.01,None)),
 ('1583','سيديو WG%5.7','Emamectin benzoate','60 '+FG,'Mod II',7,(None,0.01,None)),
 ('4134','دامشو SC%48','Diflubenzuron','125 '+F,'U',60,(None,0.05,None)),
 ('4340','زيندرون EC%20','Lufenuron','40 '+F,'U',60,(None,0.02,None)),
 ('4227','رافجير EC%20','Lufenuron','40 '+F,'U',60,(None,0.02,None)),
 ('4288','كان ديثلو SC%30','Indoxacarb','15 '+M,'Mod II',60,(0.3,0.01,None)),
 ('3424','ستريونج SC%30','Indoxacarb','12.5 '+M,'Mod II',7,(0.3,0.01,None)),
 ('4563','ملسا بجوان SC%9.75','Indoxacarb 4.5% + Novaluron 5.25%','30 '+M,'Mod II',60,(0.3,0.01,None)),
 ('4689','جوماليف WG %5.7','Emamectin benzoate','80 '+FG,'Med II',60,(None,0.01,None)),
 ('4634','نماسام WG %5.7','Emamectin benzoate','80 '+FG,'Med II',60,(None,0.01,None)),
 ('4602','جوستوف WG %5.7','Emamectin benzoate','80 '+FG,'Med II',60,(None,0.01,None)),
 ('4758','كوليكنن اى اكس ME %2.2','Emamectin benzoate','20 '+M,'Med II',60,(None,0.01,None)),
]
NEW=[
 dict(crop='sugar_beet', crop_ar='بنجر السكر', disease='خنفساء البنجر السلحفائية', page=20, kind='حشرات', products=[p(*x) for x in beetle]),
 dict(crop='sugar_beet', crop_ar='بنجر السكر', disease='دودة ورق القطن', page=21, kind='حشرات', products=[p(*x) for x in worm]),
 dict(crop='sugar_beet', crop_ar='بنجر السكر', disease='صانعات الأنفاق', page=24, kind='حشرات', products=[
   p('3853','أباميت EC%1.8','Abamectin','40 '+M,'Mod II',7,(0.01,0.01,None))]),
]
d=json.load(open(TP)); ents=d['entries']
have={(e['crop'],e['disease'],e['page']) for e in ents}
added=0
for n in NEW:
    if (n['crop'],n['disease'],n['page']) in have: print('skip',n['crop'],n['disease']); continue
    ents.append(n); added+=1
json.dump(d, open(TP,'w'), ensure_ascii=False, indent=1); open(TP,'a').write('\n')
print('added',added,'total',len(ents),'lines',sum(len(e['products']) for e in ents),'crops',len({e['crop'] for e in ents}))
