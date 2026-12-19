import json
TP='data/treatments.json'
def p(reg,trade,active,dose,who,phi,mrl,note=None):
    d=dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
    if note: d['phi_note']=note
    return d
M='سم3/100 لتر ماء'; G='جم/100 لتر ماء'
scab=[
 ('1602','ابو كاليبس WP%70','Thiophanate-methyl','65 '+G,'U',7,(2,0.5,None)),
 ('2734','اكتاكيدر WP%70','Thiophanate-methyl','65 '+G,'U',7,(2,0.5,None)),
 ('1431','اكوبس SC%50','Kresoxim-methyl','10 '+M,'U',21,(0.5,0.2,0.2)),
 ('1454','الفاكانتين WG%80','Captan','125 '+G,'U',21,(25,10,15)),
 ('3236','اكتشن WP%70','Thiophanate-methyl','65 '+G,'U',7,(2,0.5,None)),
 ('2206','نايو كير WP%70','Thiophanate-methyl','65 '+G,'U',14,(2,0.5,None)),
 ('1508','شيونين WP%70','Thiophanate-methyl','65 '+G,'U',14,(2,0.5,None)),
 ('1847','تروستير EC%25','Difenoconazole','50 '+M,'U',7,(1,0.8,None)),
 ('2930','شوتوب WP%70','Thiophanate-methyl','65 '+G,'U',7,(2,0.5,None)),
 ('2905','شويتل WP%70','Thiophanate-methyl','65 '+G,'U',7,(2,0.5,None)),
 ('2437','شوجرو WP%70','Thiophanate-methyl','65 '+G,'U',7,(2,0.5,None)),
 ('3537','اريو WP%70','Thiophanate-methyl','65 '+G,'U',7,(2,0.5,None)),
 ('3577','إيبرسين WP%70','Thiophanate-methyl','65 '+G,'U',7,(2,0.5,None)),
 ('2140','سيلادش WG%80','Captan','150 '+G,'U',7,(25,10,15)),
 ('2764','سكاب ديل WP%70','Thiophanate-methyl','65 '+G,'U',7,(2,0.5,None)),
 ('2819','فكسين WG%38','Boscalid 25.2% + Pyraclostrobin 12.8%','30 '+G,'U',7,(3,2,2)),
 ('3658','أرزن WP%70','Thiophanate-methyl','65 '+G,'U',7,(2,0.5,None)),
 ('3899','كومبالى WG%38','Boscalid 25.2% + Pyraclostrobin 12.8%','30 '+G,'U',7,(3,2,2)),
 ('1268','سيليت SC%40','Dodine','140 '+M,'Low III',7,(5,0.9,5)),
 ('3011','شوتير SC%30','Boscalid 20% + Pyraclostrobin 10%','40 '+M,'U',10,(3,2,2)),
 ('1694','كابتن اكترا WG%80','Captan','125 '+G,'U',7,(25,10,15)),
 ('3170','كانوبلس WG%80','Captan','150 '+G,'U',10,(25,10,15)),
 ('2132','نوسكيب WG%50','Kresoxim-methyl','10 '+G,'U',21,(0.5,0.2,0.2)),
 ('4099','واشر باور WP%70','Thiophanate-methyl','65 '+G,'U',7,(2,0.5,None)),
 ('4299','أونست WP%70','Thiophanate-methyl','65 '+G,'U',14,(2,0.5,None)),
]
NEW=[
 dict(crop='apple', crop_ar='التفاح', disease='الجرب', page=252, kind='فطريات', products=[p(*x) for x in scab]),
 dict(crop='pear', crop_ar='الكمثرى', disease='الحشرات القشرية', page=254, kind='حشرات', products=[
   p('176','ابوليوم %80 مايونيز','Mineral oil','2.5 لتر/100 لتر ماء','U',8,(None,0.01,None))]),
 dict(crop='pear', crop_ar='الكمثرى', disease='الأشنات', page=254, kind='فطريات', products=[
   p('304','كوبوكس WP%84','Copper oxychloride','500 '+G,'Mod II',10,(None,5,None))]),
 dict(crop='pear', crop_ar='الكمثرى', disease='اللفحة النارية', page=255, kind='بكتيريا', products=[
   p('1375','ستريبتوميسين WP%21.3','Streptomycin sulfate','50 '+G,'U',20,(0.25,None,None)),
   p('2637','نيبروسين WP%6','Kasugamycin','200 '+G,'U',7,(None,0.01,None)),
   p('4245','كاسيمار SL%2','Kasugamycin','600 '+M,'U',10,(None,0.01,None)),
   p('4652','مارشوفيت SC%33.5','Oxine.copper','200 سم3/فدان','Mod II',10,(None,5,None))]),
 dict(crop='peach', crop_ar='الخوخ', disease='ذباب الفاكهة', page=256, kind='حشرات', products=[
   p('1344','كونسرف CB%0.024','Spinosad','500 سم3/4 لتر/فدان (رش جزئى)','U',2,(0.2,0.6,0.2))]),
]
d=json.load(open(TP)); ents=d['entries']
have={(e['crop'],e['disease'],e['page']) for e in ents}
added=0
for n in NEW:
    if (n['crop'],n['disease'],n['page']) in have: print('skip',n['crop'],n['disease']); continue
    ents.append(n); added+=1
json.dump(d, open(TP,'w'), ensure_ascii=False, indent=1); open(TP,'a').write('\n')
print('added',added,'total',len(ents),'lines',sum(len(e['products']) for e in ents),'crops',len({e['crop'] for e in ents}))
