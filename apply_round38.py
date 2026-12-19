import json, io

TP='data/treatments.json'; GP='data/book-gate.json'
def p(reg,trade,active,dose,who,phi,mrl):
    return dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
NEW=[]
NEW.append(dict(crop='rural_buildings', crop_ar='المبانى فى الريف والحضر', disease='النمل الأبيض', page=265, kind='حشرات',
  note='الكتاب يذكرها كتوصيات مؤقتة',
  products=[
 p('3844','بريكونتيج WP %10','Lambda-cyhalothrin','1 كجم/100 لتر ماء','Mod II',None,(None,None,None)),
 p('2093','أفوسـت WG % 30','Indoxacarb','500 جم/100 لتر ماء','Mod II',None,(None,None,None)),
 p('2161','توب ستار EC % 5','Lambda-cyhalothrin','2 لتر/100 لتر ماء','Mod II',None,(None,None,None)),
]))
NEW.append(dict(crop='farm_rodents', crop_ar='الحقول والمزارع وحدائق الفاكهة', disease='الفئران', page=266, kind='فقاريات', products=[
 p('2195','كيمفوس D % 80','Zinc phosphide','0.7 كجم/فدان','High Ib',None,(None,None,None)),
 p('2251','راتونار D % 80','Zinc phosphide','0.7 كجم/فدان','High Ib',None,(None,None,None)),
 p('2240','سويراتكس D % 80','Zinc phosphide','0.7 كجم/فدان','High Ib',None,(None,None,None)),
 p('157','سوير كابيد كرد %0.005','Bromadiolone','1.85 كجم/فدان','U',None,(None,None,None)),
 p('102','فوسفيد زنك النصر D % 80','Zinc phosphide','0.7 كجم/فدان','High Ib',None,(None,None,None)),
 p('3842','طعم محمل على قمح سليم %0.005','Bromadiolone','1.85 كجم/فدان','U',None,(None,None,None)),
]))

d=json.load(open(TP)); ents=d['entries']
idx={(e['crop'],e['disease']):e for e in ents}
added=merged=0
for n in NEW:
    k=(n['crop'],n['disease'])
    if k in idx:
        e=idx[k]; have={(x['reg'],x['trade']) for x in e['products']}
        new=[x for x in n['products'] if (x['reg'],x['trade']) not in have]
        e['products'].extend(new); merged+=len(new)
    else:
        ents.append(n); idx[k]=n; added+=1
json.dump(d, open(TP,'w'), ensure_ascii=False, indent=1); open(TP,'a').write('\n')
print('treatments: new',added,'merged',merged,'entries',len(ents),'lines',sum(len(e['products']) for e in ents),'crops',len({e['crop'] for e in ents}))

# --- gate normalization ---
g=json.load(open(GP))
crops=g['crops']
by={c['ar']:c for c in crops}
RENAME={'الفول البلدى':'الفول البلدي','الماجنو':'المانجو','الموالح (البرتقال)':'الموالح','المبانى فى الريف والخضر':'المبانى فى الريف والحضر'}
log=[]
for old,new in RENAME.items():
    if old not in by: log.append(('skip',old)); continue
    src=by[old]
    if new in by and new!=old:
        dst=by[new]
        have={(e['ar'],e['page']) for e in dst['entries']}
        for e in src['entries']:
            if (e['ar'],e['page']) not in have:
                dst['entries'].append(e); have.add((e['ar'],e['page']))
        crops.remove(src); log.append(('merged',old,'->',new,len(src['entries'])))
    else:
        src['ar']=new; log.append(('renamed',old,'->',new))
# stored crops: الحاصلات الزراعية المخزونة holds grain + dates entries; keep as container row but mark not a crop? keep as is
by={c['ar']:c for c in crops}
# rural buildings: add white ant entry, fix page for rodents
if 'المبانى فى الريف والحضر' in by:
    c=by['المبانى فى الريف والحضر']
    if not c['entries']: c['entries']=[{'ar':'النمل الأبيض','type':'حشرات','page':265}]
    c['page']=265
if 'الحقول والمزارع وحدائق الفاكهة' in by:
    c=by['الحقول والمزارع وحدائق الفاكهة']
    for e in c['entries']:
        if e['ar']=='الفئران': e['page']=266
g['counts']['crops']=len(crops)
g['counts']['entries']=sum(len(c['entries']) for c in crops)
json.dump(g, open(GP,'w'), ensure_ascii=False, indent=1); open(GP,'a').write('\n')
print('gate:',log)
print('gate counts', g['counts'])
# recheck coverage
have={e['crop_ar'] for e in ents}
miss=[c['ar'] for c in crops if c['ar'] not in have]
print('still missing from gate:', miss)
