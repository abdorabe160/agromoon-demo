import json, sys
KP='data/disease-knowledge.json'; GP='data/book-gate.json'
src=sys.argv[1]
new=json.load(open(src,encoding='utf-8'))
if isinstance(new,dict): new=new.get('entries',[])
k=json.load(open(KP,encoding='utf-8')); ents=k['entries']
idx={(e['crop_ar'],e['disease_ar']):e for e in ents}
add=upd=0
for n in new:
    key=(n['crop_ar'],n['disease_ar'])
    if key in idx:
        idx[key].update(n); upd+=1
    else:
        ents.append(n); idx[key]=n; add+=1
k['updated']='2026-12-19'
json.dump(k, open(KP,'w',encoding='utf-8'), ensure_ascii=False, indent=1); open(KP,'a').write('\n')
g=json.load(open(GP,encoding='utf-8'))
gate=[(c['ar'],e['ar']) for c in g['crops'] for e in c['entries']]
have=set(idx)
def complete(e):
    s = e.get('signs') or []
    c = e.get('cultural')
    ok_c = bool(c) and (isinstance(c,list) and len(c)>0 or isinstance(c,str) and c not in ('غير وثق','غير موثق',''))
    return bool(s) and ok_c and bool(e.get('control_timing')) and bool(e.get('timing'))
comp=[x for x in gate if x in have and complete(idx[x])]
part=[x for x in gate if x in have and not complete(idx[x])]
missing=[x for x in gate if x not in have]
print('added',add,'updated',upd,'total_entries',len(ents))
print('gate',len(gate),'complete',len(comp),'partial',len(part),'missing',len(missing))
if missing: print('next missing:', missing[:6])
