import json
TP='data/treatments.json'
M='سم3/100 لتر ماء'; G='جم/100 لتر ماء'
def p(reg,trade,active,dose,who,phi,mrl):
    return dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
NEW=[]
NEW.append(dict(crop='lettuce', crop_ar='الخس', disease='دودة ورق القطن', page=188, kind='حشرات', products=[
 p('3303','روبيك WP %50','Acetamiprid 22.7% + Bifenthrin 27.3%','25 '+G,'Mod II',None,(None,1.5,3)),
 p('3368','دوجما EC %7.5','Acetamiprid 5% + Bifenthrin 2.5%','100 '+M,'Mod II',7,(None,1.5,3)),
 p('4982','دوجما بلس EC %7.5','Acetamiprid 5% + Bifenthrin 2.5%','100 '+M,'Mod II',7,(None,1.5,3)),
]))
NEW.append(dict(crop='spinach', crop_ar='السبانخ', disease='دودة ورق القطن', page=189, kind='حشرات', products=[
 p('3303','روبيك WP %50','Acetamiprid 22.7% + Bifenthrin 27.3%','25 '+G,'Mod II',None,(None,0.6,3)),
 p('4551','فلاكـس - اكسترا SC % 15','Indoxacarb','25 '+M,'Mod II',5,(None,0.01,14)),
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
