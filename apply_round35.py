import json
TP='data/treatments.json'
M='سم3/100 لتر ماء'; FG='جم/فدان'; F='سم3/فدان'
def p(reg,trade,active,dose,who,phi,mrl):
    return dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
NEW=[]
NEW.append(dict(crop='broccoli', crop_ar='البروكلى', disease='ابو دقيق الكرنب', page=183, kind='حشرات', products=[
 p('3507','جنابرى SC %24','Methoxyfenozide','35 '+M,'U',7,(3,3,7)),
 p('4223','بانزر SC %24','Methoxyfenozide','37.5 '+M,'U',10,(3,3,7)),
]))
NEW.append(dict(crop='broccoli', crop_ar='البروكلى', disease='دودة ورق القطن', page=184, kind='حشرات', products=[
 p('3827','أرجوكليم WG %5.7','Emamectin benzoate','60 '+FG,'Mod II',7,(None,0.003,0.05)),
 p('3908','ايمانزو EC % 2.3','Emamectin benzoate','230 '+F,'Mod II',7,(None,0.003,0.05)),
 p('3991','كرايزلر WG %5.7','Emamectin benzoate','60 '+FG,'Mod II',9,(None,0.003,0.05)),
 p('4037','رايو WG %5.7','Emamectin benzoate','60 '+FG,'Mod II',7,(None,0.003,0.05)),
 p('4068','جيتانو WG %5.7','Emamectin benzoate','60 '+FG,'Mod II',7,(None,0.003,0.05)),
 p('4453','كواند WG %5.7','Emamectin benzoate','60 '+FG,'Mod II',10,(None,0.003,0.05)),
 p('4967','بندو - اكسترا EW % 10','Beta-Cyfluthrin','60 '+F,'Mod II',10,(0.08,0.01,2.5)),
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
