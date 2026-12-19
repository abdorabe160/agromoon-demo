import json
TP='data/treatments.json'
def p(reg,trade,active,dose,who,phi,mrl,note=None):
    d=dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
    if note: d['phi_note']=note
    return d
VENT='التهوية لمدة كافية بعد المعاملة'
NEW=[
 dict(crop='stored_grain', crop_ar='الحبوب المخزونة', disease='حشرات الحبوب المخزونة', page=263, kind='حشرات المخازن', products=[
   p('1381','بستوكسين Tab %56','Aluminum phosphide','3 اقراص/م3','FM',0,(0.1,0.05,None),VENT),
   p('1029','بستوكسين Pellets%56','Aluminum phosphide','15 قرص/م3 (وزن الحبة 0.6 جم)','FM',0,(0.1,0.05,None),VENT),
   p('3312','جكت مونيوم Tab %56','Aluminum phosphide','3 اقراص/م3','FM',0,(0.1,0.05,None),VENT),
   p('2425','رويال فوس Tab%56','Aluminum phosphide','3 اقراص/م3','FM',0,(0.1,0.05,None),VENT),
   p('1195','سانفوس Tab%56','Aluminum phosphide','3 اقراص/م3','FM',0,(0.1,0.05,None),VENT),
   p('1667','سويرفوس Tab%56','Aluminum phosphide','3 اقراص/م3','FM',0,(0.1,0.05,None),VENT),
   p('1463','ايكوفيوم Gas%100','Phosphine 2% + CO2 98%','50 جم/م3 فراغ','FM',0,(0.1,0.05,None),VENT),
   p('445','فوستوكسين Tab%56','Aluminum phosphide','3 اقراص/م3','FM',0,(0.1,0.05,None),VENT),
   p('1530','فوسفيد النصر Tab%56','Aluminum phosphide','3 اقراص/م3','FM',0,(0.1,0.05,None),VENT),
   p('275','ماجتوكسين Tab%66','Magnesium phosphide','3 اقراص/م3','FM',0,(0.1,0.05,None),VENT)]),
 dict(crop='stored_dates', crop_ar='التمور المخزونة', disease='حشرات التمور المخزونة', page=264, kind='حشرات المخازن', products=[
   p('1463','ايكوفيوم Gas%100','Phosphine 2% + CO2 98%','50 جم/م3 فراغ','FM',0,(0.1,0.05,None),VENT)]),
 dict(crop='snails', crop_ar='القواقع', disease='القواقع', page=266, kind='رخويات', products=[
   p('1203','جاستروتوكسى GR%5','Metaldehyde','2 كجم/فدان (نثر)','Low III',0,(None,None,None),'الجدول مبيذكرش فترة أمان'),
   p('4504','فانديرك GR%15','Metaldehyde','500 جم/فدان','Mod II',3,(None,None,None)),
   p('4670','ليماجرام RB%3','Metaldehyde','3 كجم/فدان','Mod II',14,(None,None,None)),
   p('4820','سنيل توكس GR%6','Metaldehyde','2 كجم/فدان','Mod II',7,(None,None,None))]),
]
d=json.load(open(TP)); ents=d['entries']
have={(e['crop'],e['disease'],e['page']) for e in ents}
added=0
for n in NEW:
    if (n['crop'],n['disease'],n['page']) in have: print('skip',n['crop'],n['disease']); continue
    ents.append(n); added+=1
json.dump(d, open(TP,'w'), ensure_ascii=False, indent=1); open(TP,'a').write('\n')
print('added',added,'total',len(ents),'lines',sum(len(e['products']) for e in ents),'crops',len({e['crop'] for e in ents}))
