import json
TP='data/treatments.json'
M='سم3/100 لتر ماء'; G='جم/100 لتر ماء'; F='سم3/فدان'; FG='جم/فدان'; L='لتر/فدان'; KG='كجم/فدان'
def p(reg,trade,active,dose,who,phi,mrl):
    return dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
NEW=[]
NEW.append(dict(crop='roselle', crop_ar='الكركدية', disease='البياض الدقيقى', page=40, kind='أمراض فطرية', products=[
 p('4339','فينجر EW %45','Prochloraz','75 '+M,'Low III',14,(None,0.15,None)),
]))
NEW.append(dict(crop='rice', crop_ar='الأرز', disease='الديدان الدموية (فى الأرز المشتل)', page=41, kind='حشرات', products=[
 p('1703','أكستر كاب GR%10','Ethoprophos','3 '+KG,'Mod II',100,(None,0.02,None)),
 p('2758','ايشركاب GR %10','Ethoprophos','3 '+KG,'Mod II',100,(None,0.02,None)),
 p('3613','ميريتان - اس GR %10','Ethoprophos','3 '+KG,'Mod II',100,(None,0.02,None)),
 p('1430','ميريتان GR% 10','Ethoprophos','3 '+KG,'Mod II',100,(None,0.02,None)),
]))
NEW.append(dict(crop='rice', crop_ar='الأرز', disease='اللفحة', page=42, kind='أمراض فطرية', products=[
 p('3226','سانتا - رول EC% 40','Isoprothiolane','400 '+F+' (رشتين)','Low III',30,(None,5,None)),
 p('535','فوجى - وان EC% 40','Isoprothiolane','400 '+F+' (رشتين)','Low III',30,(None,5,None)),
 p('3442','فرياكو SC %40','Tricyclazole','200 '+F,'Mod II',30,(None,0.01,3)),
 p('1581','ليدر EC% 45','Prochloraz','400 '+M,'Low III',30,(None,1,None)),
 p('2157','نصرسيلازول WP%75','Tricyclazole','100 '+FG+' (رشتين)','Mod II',30,(None,0.01,3)),
 p('197','بيم WP%75','Tricyclazole','100 '+FG+' (رشتين)','Mod II',35,(None,0.01,3)),
 p('2817','دك كب جولد SL %23.5','Copper sulfate pentahydrate','1 '+L,'Mod II',30,(None,10,None)),
]))
NEW.append(dict(crop='rice', crop_ar='الأرز', disease='التفحم الكاذب', page=42, kind='أمراض فطرية', products=[
 p('602','كوبرال WP% 84.3','Copper oxychloride','1 كجم/فدان','Mod II',16,(None,10,None)),
]))
NEW.append(dict(crop='rice', crop_ar='الأرز', disease='عفن القدم واستطالة البادرات (الباكنا)', page=43, kind='أمراض فطرية', products=[
 p('4118','بوناكن FS %6','Tebuconazole','0.6 سم3/كجم تقاوى','U',120,(1.5,1.5,None)),
 p('2931','دريفت FS %11','Azoxystrobin 6.6% + Fludioxonil 1.1% + Metalaxyl-M 3.3%','1.5 سم3/كجم تقاوى','Low III',70,(5,5,5)),
]))
NEW.append(dict(crop='rice', crop_ar='الأرز', disease='ابياض القمه النيماتودى', page=44, kind='نيماتودا', products=[
 p('4600','كرنيكل بلس EC%75','Fosthiazate','2 '+L+' (رش بعد الزراعة مباشرة)','Mod II',None,(None,0.02,None)),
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
