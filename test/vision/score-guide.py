import json, sys, re
SYN=json.load(open('test/vision/syn-guide.json'))
def norm(t):
    t=str(t or '').lower()
    t=re.sub(r'[\u064B-\u0652\u0640]','',t)
    for a,b in (('أ','ا'),('إ','ا'),('آ','ا'),('ى','ي'),('ة','ه'),('ئ','ي'),('ؤ','و')):
        t=t.replace(a,b)
    t=re.sub(r'[^\w\u0600-\u06FF ]+',' ',t)
    words=[w[2:] if w.startswith('ال') and len(w)>4 else w for w in t.split()]
    return ' '.join(words)
def slug(cid):
    return cid.split('-',1)[1]
def case_syns(c):
    s=slug(c['id'])
    for k,v in SYN.items():
        if s==k or s.startswith(k) or k.startswith(s): return [norm(x) for x in v]
    return []
def match(ans, syns):
    a=norm(ans)
    for s in syns:
        if not s: continue
        if s in a: return True
        if len(a)>=4 and a in s: return True
    return False
rows=[json.loads(l) for l in open(sys.argv[1])]
cases={c['id']:c for c in json.load(open('test/vision/cases-v3b.json'))}
per={}; conf={}
hit=scored=0; hea_ok=hea=0; guard_ok=guard=0; wrongconf=[]
for r in rows:
    c=cases.get(r['id']);
    if not c: continue
    ans=(str(r['problem'] or '')+' '+str(r['type'] or '')+' '+' '.join(r.get('visual_signs') or []))
    if c['kind']=='disease':
        scored+=1; ok=match(ans, case_syns(c)); hit+=1 if ok else 0
        cls=slug(r['id']); per.setdefault(cls,[0,0]); per[cls][1]+=1; per[cls][0]+=1 if ok else 0
        if not ok:
            key=(cls, str(r['problem'] or '')[:30]); conf[key]=conf.get(key,0)+1
            if (r.get('confidence') or 0)>=0.6 and r.get('type') not in (None,'unknown') and not r.get('abstained'): wrongconf.append(r['id'])
    elif c['kind']=='healthy':
        hea+=1; hea_ok+=1 if r['type']=='healthy' else 0
    else:
        guard+=1; guard_ok+=1 if (r['type']=='unknown' and r.get('needs_another_photo')) else 0
print('naming %d/%d = %.3f' % (hit,scored,hit/scored if scored else 0))
print('healthy %d/%d | guard %d/%d | wrongconf %d' % (hea_ok,hea,guard_ok,guard,len(wrongconf)))
print('per class:')
for k,v in sorted(per.items()): print('  %-40s %d/%d' % (k,v[0],v[1]))
print('confusions:')
for (k,p),n in sorted(conf.items(), key=lambda x:-x[1])[:8]: print('  %-38s -> %-30s x%d' % (k,p,n))
