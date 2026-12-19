import json
TP='data/treatments.json'
F='سم3/فدان'; FG='جم/فدان'
def p(reg,trade,active,dose,who,phi,mrl):
    return dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
NEW=[]
NEW.append(dict(crop='carrot', crop_ar='الجزر', disease='نيماتودا تعقد الجذور', page=117, kind='نيماتودا', products=[
 p('4638','بينكرافت SL %24','Oxamyl','3 لتر/فدان','High Ib',30,(0.01,0.001,0.1)),
]))
NEW.append(dict(crop='turnip', crop_ar='اللفت', disease='المن', page=117, kind='حشرات', products=[
 p('3906','أستبسن WG %70','Acetamiprid','50 '+FG,'Mod II',7,(None,0.01,0.01)),
 p('4233','أستباشو WG %70','Acetamiprid','50 '+FG,'Mod II',15,(None,0.01,0.01)),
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
