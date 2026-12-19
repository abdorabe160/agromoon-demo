import json
TP='data/treatments.json'
def p(reg,trade,active,dose,who,phi,mrl,note=None):
    d=dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
    if note: d['phi_note']=note
    return d
NEW=[
 dict(crop='guava', crop_ar='الجوافة', disease='المن', page=242, kind='حشرات', products=[
   p('3561','كارات زيوت CS%10','Lambda-cyhalothrin','25 سم3/100 لتر ماء','Mod II',6,(None,0.01,None))]),
 dict(crop='guava', crop_ar='الجوافة', disease='حلم صدأ أوراق الجوافة', page=242, kind='أكاروسات', products=[
   p('1748','أجنر SC%20','Abamectin 2% + Spirodiclofen 18%','40 سم3/100 لتر ماء','High Ib',10,(None,0.01,None)),
   p('1672','بيومكتين EC%5','Abamectin','40 سم3/100 لتر ماء','High Ib',7,(None,0.01,None)),
   p('1548','ماجينكو EC%5','Hexythiazox','40 سم3/100 لتر ماء','U',7,(None,0.01,None)),
   p('4435','بيومكتين استرا EC%5','Abamectin','40 سم3/100 لتر ماء','Mod II',7,(None,0.01,None)),
   p('514','أورتس SC%5','Fenpyroximate','50 سم3/100 لتر ماء','Low III',10,(None,0.01,None))]),
 dict(crop='guava', crop_ar='الجوافة', disease='الحلم المبطط على ثمار الجوافة', page=243, kind='أكاروسات', products=[
   p('1748','أجنر SC%20','Abamectin 2% + Spirodiclofen 18%','40 سم3/100 لتر ماء','High Ib',10,(None,0.01,None)),
   p('514','أورتس SC%5','Fenpyroximate','50 سم3/100 لتر ماء','Low III',10,(None,0.01,None)),
   p('1672','بيومكتين EC%5','Abamectin','40 سم3/100 لتر ماء','Mod II',7,(None,0.01,None)),
   p('1548','ماجينكو EC%5','Hexythiazox','40 سم3/100 لتر ماء','U',7,(None,0.01,None)),
   p('3621','مكزوكس أبك WP%10','Hexythiazox','40 سم3/100 لتر ماء','U',7,(None,0.01,None)),
   p('4432','سيبنر - اكستر EC%10','Abamectin','15 سم3/100 لتر ماء','Mod II',10,(None,0.01,None))]),
 dict(crop='guava', crop_ar='الجوافة', disease='تبقع الأوراق', page=243, kind='فطريات', products=[
   p('1192','اميستار توب SC%32.5','Azoxystrobin 20% + Difenoconazole 12.5%','50 سم3/100 لتر ماء','Low III',7,(2,0.1,None)),
   p('2918','ترولز EW%25','Tebuconazole','50 سم3/100 لتر ماء','U',3,(None,0.02,None)),
   p('3237','لاسيرتا ماكس SC%32.5','Azoxystrobin 20% + Difenoconazole 12.5%','50 سم3/100 لتر ماء','Low III',14,(2,0.1,None))]),
 dict(crop='pomegranate', crop_ar='الرمان', disease='المن', page=244, kind='حشرات', products=[
   p('3561','كارات زيوت CS%10','Lambda-cyhalothrin','25 سم3/100 لتر ماء (الجرعة لا تقل عن 100 سم/لتر)','Mod II',7,(None,0.01,None)),
   p('3612','بلوف CS%5','Lambda-cyhalothrin','40 سم3/100 لتر ماء','Mod II',7,(None,0.01,None))]),
 dict(crop='pomegranate', crop_ar='الرمان', disease='البق الدقيقي', page=244, kind='حشرات', products=[
   p('3823','ليابورا SC%10','Lambda-cyhalothrin','25 سم3/100 لتر ماء','Mod II',10,(None,0.01,None)),
   p('4318','اوجيف WP%10','Lambda-cyhalothrin','25 سم3/100 لتر ماء','Mod II',10,(None,0.01,None))]),
 dict(crop='pomegranate', crop_ar='الرمان', disease='أبو دقيق الرمان', page=245, kind='حشرات', products=[
   p('1634','الفازد EC%10','Alpha-cypermethrin','60 سم3/100 لتر ماء','Mod II',3,(None,0.05,None)),
   p('2365','ايم النصر EC%10','Alpha-cypermethrin','65 سم3/100 لتر ماء','Mod II',7,(None,0.05,None)),
   p('1245','دايل (دى اف) DF%6.4','Bacillus thuringiensis','200 جم/فدان','U',0,(None,0.01,None),'الجدول مبيذكرش فترة أمان'),
   p('4041','لبرين EC%5','Lambda-cyhalothrin','200 سم3/100 لتر ماء','Mod II',15,(None,0.01,None)),
   p('2022','كاربولت النصر EC%2.5','Lambda-cyhalothrin','400 سم3/فدان','Mod II',10,(None,0.01,None))]),
 dict(crop='apple', crop_ar='التفاح', disease='حفار ساق التفاح', page=246, kind='حشرات', products=[
   p('4278','فلويس EC%10','Bifenthrin','110 سم3/100 لتر ماء','Mod II',10,(None,0.01,None))]),
 dict(crop='apple', crop_ar='التفاح', disease='من التفاح الصوفى', page=246, kind='حشرات', products=[
   p('2352','كنوز SC%24','Sulfoxaflor','175 سم3/فدان','U',5,(0.5,0.4,0.3))]),
]
d=json.load(open(TP)); ents=d['entries']
have={(e['crop'],e['disease'],e['page']) for e in ents}
added=0
for n in NEW:
    if (n['crop'],n['disease'],n['page']) in have: print('skip',n['crop'],n['disease']); continue
    ents.append(n); added+=1
json.dump(d, open(TP,'w'), ensure_ascii=False, indent=1); open(TP,'a').write('\n')
print('added',added,'total',len(ents),'lines',sum(len(e['products']) for e in ents),'crops',len({e['crop'] for e in ents}))
