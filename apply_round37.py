import json
TP='data/treatments.json'
def p(reg,trade,active,dose,who,phi,mrl):
    return dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
NEW=[]
NEW.append(dict(crop='banana', crop_ar='الموز', disease='نيماتودا تعقد الجذور', page=262, kind='نيماتودا', products=[
 p('2355','أوكساميتود SL%24','Oxamyl','15 سم3/جورة (مرتين)','High Ib',7,(None,0.01,0.3)),
 p('3044','ايزوكاب GR%10','Ethoprophos','30 جم/جورة (مرتين)','Mod II',7,(0.02,0.02,0.02)),
 p('2941','فيليوم برايم SC %40','Fluopyram','500 سم3/فدان','U',7,(0.8,0.8,1)),
 p('2536','سمارت-ان EC%40','Ethoprophos','10 سم3/جورة (مرتين)','Mod II',7,(0.02,0.02,0.02)),
 p('594','راجبى GR%10','Cadusafos','20 جم/جورة (مرتين)','Mod II',None,(0.01,0.01,0.01)),
 p('1099','راجبى CS%20','Cadusafos','10 سم3/جورة (مرتين)','Mod II',None,(0.01,0.01,0.01)),
 p('2145','روت فورس GR%10','Ethoprophos','30 جم/جورة (على دفعتين)','Mod II',7,(0.02,0.02,0.02)),
 p('3293','زاتيدين GR%10','Fosthiazate','3 جم/جورة','Mod II',3,(None,0.05,None)),
 p('122','فايديت SL%24','Oxamyl','15 سم3/جورة (مرتين)','High Ib',7,(None,0.01,0.3)),
 p('2138','فينا SL%24','Oxamyl','15 سم3/جورة (مرتين)','High Ib',7,(None,0.01,0.3)),
 p('1139','نيماتورين GR%10','Fosthiazate','3 جم/متر2','Mod II',3,(None,0.05,None)),
 p('2111','نيمافاك SL%24','Oxamyl','15 سم3/جورة (مرتين)','High Ib',7,(None,0.01,0.3)),
 p('3093','نيموتارد GR%10','Fosthiazate','12.5 كجم/فدان','Mod II',7,(None,0.05,None)),
 p('3275','كروب نيما CS %5','Abamectin','2.5 لتر/فدان','Mod II',7,(None,0.02,None)),
 p('3831','نيماتيدكس GR%10','Fosthiazate','3 جم/متر2 (مرتين)','Mod II',30,(None,0.05,None)),
 p('4195','كيور - اكس SL%24','Oxamyl','15 سم3/جورة (مرتين)','High Ib',30,(None,0.01,0.3)),
 p('4811','أسيديت SL%24','Oxamyl','15 سم3/جورة (مرتين)','High Ib',30,(None,0.01,0.3)),
 p('4989','أبيون سيرف EC%15','Fosthiazate','10 لتر/فدان','Mod II',30,(None,0.05,None)),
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
