import json, sys, os, time, mimetypes, urllib.request, uuid
url, cases_path, out_jsonl, limit = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
cases=json.load(open(cases_path,encoding='utf-8'))
kn=json.load(open('data/disease-knowledge.json',encoding='utf-8'))['entries']
def norm(t): return str(t or '').replace('ال','',1).strip()
bycrop={}
for e in kn:
    bycrop.setdefault(norm(e.get('crop_ar')), [])
    d=e.get('disease_ar')
    if d and d not in bycrop[norm(e.get('crop_ar'))]: bycrop[norm(e.get('crop_ar'))].append(d)
def cands_for(crop):
    c=norm(crop)
    for k,v in bycrop.items():
        if k==c or k.startswith(c) or c.startswith(k): return v[:12]
    return []
def post(path, crop, cands):
    b="----agro"+uuid.uuid4().hex
    mime=mimetypes.guess_type(path)[0] or "image/jpeg"
    parts=[("--%s\r\nContent-Disposition: form-data; name=\"crop\"\r\n\r\n%s\r\n"%(b,crop)).encode(),
           ("--%s\r\nContent-Disposition: form-data; name=\"candidates\"\r\n\r\n%s\r\n"%(b,json.dumps(cands,ensure_ascii=False))).encode(),
           ("--%s\r\nContent-Disposition: form-data; name=\"image\"; filename=\"%s\"\r\nContent-Type: %s\r\n\r\n"%(b,os.path.basename(path),mime)).encode()+open(path,'rb').read()+b"\r\n",
           ("--%s--\r\n"%b).encode()]
    req=urllib.request.Request(url,data=b"".join(parts),method="POST")
    req.add_header("Content-Type","multipart/form-data; boundary="+b)
    req.add_header("Origin","https://abdorabe160.github.io")
    req.add_header("User-Agent","Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36")
    req.add_header("Referer","https://abdorabe160.github.io/agromoon-demo/diagnose.html")
    try:
        with urllib.request.urlopen(req,timeout=90) as r: return json.loads(r.read().decode())
    except Exception as e:
        return {"error":str(e)[:120]}
done=set()
if os.path.exists(out_jsonl):
    for l in open(out_jsonl,encoding='utf-8'):
        try:
            r=json.loads(l)
            if r.get('type') is not None: done.add(r['id'])
        except Exception: pass
todo=[c for c in cases if c['id'] not in done][:limit]
f=open(out_jsonl,'a',encoding='utf-8')
for c in todo:
    cs=cands_for(c['crop']); js=post(c['file'],c['crop'],cs)
    t=js.get('type'); p=str(js.get('problem') or ''); ts=str(t or '')
    hit=None if c['kind']=='guard' else (t=='healthy' if c['kind']=='healthy' else any(k.lower() in (p+' '+ts+' '+' '.join(js.get('visual_signs') or [])).lower() for k in c.get('family') or []))
    vague = (p in ('','مش واضح')) or (len(p)<=16 and any(w in p for w in ('بقعة','بقع','تغير لون','اصفرار','مشكلة')))
    ab = t in (None,'unknown') or js.get('needs_another_photo') or vague
    row={"id":c['id'],"kind":c['kind'],"expect":c['expect'],"type":t,"confidence":js.get('confidence'),"problem":p,
         "needs_another_photo":js.get('needs_another_photo'),"alternatives":js.get('alternatives'),"scored":hit is not None,"hit":hit,"abstained":ab,"cands":len(cs),"error":js.get('error')}
    f.write(json.dumps(row,ensure_ascii=False)+"\n"); f.flush()
    print(row['id'][:30], t, js.get('confidence'), hit, p[:35], '| cands', len(cs), flush=True)
    time.sleep(1.5)
print('remaining', len([c for c in cases if c['id'] not in done])-len(todo))
