import json,sys
TP='data/treatments.json'
M='سم3/100 لتر ماء'; G='جم/100 لتر ماء'; F='سم3/فدان'; FG='جم/فدان'; L='لتر/فدان'
def p(reg,trade,active,dose,who,phi,mrl):
    return dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))

NEW=[]
# ===== البرسيم (clover) p30
NEW.append(dict(crop='clover', crop_ar='البرسيم', disease='دودة ورق القطن', page=30, kind='حشرات', products=[
 p('1245','دايبل دى إف DF%6.4','Bacillus thuringiensis','200 '+FG,'U',None,(None,0.01,None)),
]))
# ===== القطن (cotton)
NEW.append(dict(crop='cotton', crop_ar='القطن', disease='الإحفار', page=31, kind='حشرات', products=[
 p('2088','أسيترين النصر EC%4.6','Acetamiprid 1.6% + Lambda-cyhalothrin 3%','250 '+F+' (طعم سم)','Mod II',120,(0.7,0.7,0.6)),
]))
NEW.append(dict(crop='cotton', crop_ar='القطن', disease='الدبابة البيضاء', page=32, kind='حشرات', products=[
 p('538','ابلود SC %25','Buprofezin','600 '+F,'U',None,(None,0.5,0.35)),
 p('4653','ران واي SC %25','Buprofezin','600 '+F,'U',60,(None,0.5,0.35)),
 p('3848','فانوبيرا EC %10','Lambda cyhalothrin','50 '+M,'Mod II',45,(None,0.2,0.05)),
]))
NEW.append(dict(crop='cotton', crop_ar='القطن', disease='المن', page=32, kind='حشرات', products=[
 p('2432','نيوبست SP %20','Acetamiprid','25 '+G,'Mod II',60,(0.7,0.7,0.6)),
 p('4169','أتامن SP %20','Acetamiprid','25 '+G,'Mod II',60,(0.7,0.7,0.6)),
]))
NEW.append(dict(crop='cotton', crop_ar='القطن', disease='دودة ورق القطن (فقس حديث)', page=33, kind='حشرات', products=[
 p('1387','بيوتكت WP%9.4','Bacillus thuringiensis','300 '+FG,'U',None,(None,0.01,None)),
 p('541','بروتكتو WP%9.4','Bacillus thuringiensis','300 '+FG,'U',None,(None,0.01,None)),
]))
NEW.append(dict(crop='cotton', crop_ar='القطن', disease='دودة ورق القطن', page=34, kind='حشرات', products=[
 p('1219','الاسپستن SC % 48','Triflumuron','100 '+F,'U',60,(None,0.2,None)),
 p('2646','ايزو WG %30','Indoxacarb','60 '+FG,'Mod II',60,(1,0.01,2)),
 p('3844','بريكو تنيج WP %10','Lambda-cyhalothrin','50 '+M,'Mod II',60,(None,0.2,0.05)),
 p('1049','توبورون EC %5','Chlorfluazuron','400 '+F,'U',None,(None,0.01,None)),
 p('3604','توبورون - اس EC %5','Chlorfluazuron','200 '+F,'U',60,(None,0.01,None)),
 p('1962','دفلوكس SC% 48','Diflubenzuron','125 '+F,'U',60,(None,0.05,0.2)),
 p('1226','ديميبرون EC%10','Hexaflumuron','200 '+F,'U',None,(None,0.01,None)),
 p('2202','ديميشيرون WP%25','Diflubenzuron','250 '+FG,'U',60,(None,0.05,0.2)),
 p('1101','ديملين SC%48','Diflubenzuron','125 '+F,'U',None,(None,0.05,0.2)),
 p('2966','سكورش EC%10','Hexaflumuron','200 '+F,'U',60,(None,0.01,None)),
 p('2390','فيرارى EC %5','Lufenuron','100 '+F,'U',60,(None,0.02,None)),
 p('2785','كدروسيل EC%5','Lufenuron','100 '+F,'U',60,(None,0.02,None)),
 p('1379','كابريس EC%5','Chlorfluazuron','400 '+F,'U',60,(None,0.01,None)),
 p('1325','كليفرون EC%5','Lufenuron','100 '+F,'U',60,(None,0.02,None)),
 p('1519','كليجرون EC %10','Flufenoxuron','200 '+F,'U',60,(None,0.05,None)),
 p('609','ماتش EC%5','Lufenuron','100 '+F,'U',60,(None,0.02,None)),
 p('2427','نوفو DC %10','Flufenoxuron','200 '+F,'U',10,(None,0.05,None)),
 p('4134','دامشو SC %48','Diflubenzuron','125 '+F,'U',60,(None,0.05,0.2)),
 p('3548','ديميبرون EC%10','Hexaflumuron','300 '+F,'U',60,(None,0.01,None)),
 p('4715','درونز EC %15','Indoxacarb','100 '+F,'Mod II',60,(1,0.01,2)),
 p('4761','ايبزو بلس WG %30','Indoxacarb','60 '+FG,'Mod II',60,(1,0.01,2)),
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
        print('merge',k,'+',len(new),'page kept',e['page'],'newpage',n['page'])
    else:
        ents.append(n); idx[k]=n; added+=1
json.dump(d, open(TP,'w'), ensure_ascii=False, indent=1); open(TP,'a').write('\n')
print('new entries',added,'merged products',merged,'total',len(ents),'lines',sum(len(e['products']) for e in ents),'crops',len({e['crop'] for e in ents}))
