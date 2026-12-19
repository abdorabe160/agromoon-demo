import json
TP='data/treatments.json'
M='سم3/100 لتر ماء'; G='جم/100 لتر ماء'; F='سم3/فدان'; FG='جم/فدان'; KG='كجم/فدان'; KG2='جم/كجم تقاوى'; SG='سم3/كجم تقاوى'
def p(reg,trade,active,dose,who,phi,mrl):
    return dict(reg=reg,trade=trade,active=active,dose=dose,who=who,phi_days=phi,mrl=dict(codex=mrl[0],eu=mrl[1],epa=mrl[2]))
NEW=[]
NEW.append(dict(crop='groundnut', crop_ar='الفول السودانى', disease='العنكبوت الأحمر', page=54, kind='أكاروسات', products=[
 p('976','أبامكس EC %1.8','Abamectin','40 '+M,'Mod II',17,(0.005,0.01,0.01)),
 p('3114','داستر EC %5','Hexythiazox','40 '+M,'U',7,(None,0.01,None)),
]))
NEW.append(dict(crop='groundnut', crop_ar='الفول السودانى', disease='أعفان الجذور وموت البادرات', page=54, kind='أمراض فطرية', products=[
 p('2114','تيراماك WP% 50','Tolfos-methyl','3 '+KG2,'U',100,(None,0.01,None)),
 p('2847','دنتابكس WP% 50','Tolfos-methyl','3 '+KG2,'U',100,(None,0.01,None)),
 p('1490','ريزوميت WP% 50','Tolfos-methyl','3 '+KG2,'U',70,(None,0.01,None)),
 p('764','ماكسيم اكس ال FS% 3.5','Fludioxonil 2.5% + Metalaxyl M 1%','1 '+SG,'U',88,(0.01,0.01,0.2)),
 p('2685','فلوسيم FS% 3.5','Fludioxonil 2.5% + Metalaxyl M 1%','1 '+SG,'U',88,(0.01,0.01,0.2)),
 p('3160','فريجيا FS% 3.5','Fludioxonil 2.5% + Metalaxyl M 1%','1 '+SG,'U',90,(0.01,0.01,0.2)),
 p('3164','سيديكر FS% 11','Azoxystrobin 6.6% + Metalaxyl-M 3% + Fludioxonil 1.1%','1.5 '+SG,'Low III',90,(0.2,0.2,0.2)),
 p('3345','كانزاروت FS% 11','Azoxystrobin 6.6% + Metalaxyl-M 3% + Fludioxonil 1.1%','1.5 '+SG,'Low III',80,(0.2,0.2,0.2)),
 p('3426','كروس فاير FS%3.5','Fludioxonil 2.5% + Metalaxyl-M 1%','1 '+SG,'U',70,(0.01,0.01,0.2)),
 p('4813','كوتسس FS% 3.5','Fludioxonil 2.5% + Metalaxyl-M 1%','1 '+SG,'U',120,(0.01,0.01,0.2)),
 p('3798','بليماچ FS% 11','Azoxystrobin 6.6% + Fludioxonil 1.1% + Metalaxyl-M 3.3%','1.5 '+SG,'Low III',120,(0.2,0.2,0.2)),
 p('4272','الاترادارت SL %30','Hymexazol 25% + Metalaxyl-M 5%','1 '+SG,'U',120,(None,0.05,None)),
 p('4930','كشرو جولد SL %30','Hymexazol 25% + Metalaxyl-M 5%','1 '+SG,'U',120,(None,0.05,None)),
]))
NEW.append(dict(crop='groundnut', crop_ar='الفول السودانى', disease='تبقع الأوراق', page=55, kind='أمراض فطرية', products=[
 p('1958','اميردان ارجى SC %18','Azoxystrobin 10% + Tetraconazole 8%','70 '+M,'U',7,(0.2,0.2,0.2)),
 p('2711','بروك سوير EW % 50','Difenoconazole + Propiconazole','50 '+M,'Low III',50,(None,0.05,0.01)),
 p('4009','برودكاست SC %50','Fluazinam','50 '+M,'U',7,(0.02,0.01,None)),
 p('4321','أوت دوبلس SC % 32','Azoxystrobin 20% + Propiconazole 12%','75 '+M,'Low III',30,(0.2,0.2,0.2)),
 p('3656','تيبوكروس SC% 43','Tebuconazole','35 '+M,'Low III',10,(0.1,0.15,0.15)),
 p('2583','ريوف EC% 25','Difenoconazole','50 '+M,'U',10,(None,0.05,0.01)),
 p('945','سكور EC% 25','Difenoconazole','50 '+M,'U',22,(None,0.05,0.01)),
 p('4847','جرانوال SC % 40','Difenoconazole','40 '+M,'U',30,(None,0.05,0.01)),
 p('1501','كيرف EC% 25','Difenoconazole','50 '+M,'U',7,(None,0.05,0.01)),
 p('4630','كيرف بيتا EC% 25','Difenoconazole','50 '+M,'U',7,(None,0.05,0.01)),
 p('3385','ريكون SC % 28','Azoxystrobin 20% + Cyproconazole 8%','75 '+M,'Mod II',30,(0.2,0.2,0.2)),
]))
NEW.append(dict(crop='groundnut', crop_ar='الفول السودانى', disease='أعفان الثمار', page=56, kind='أمراض فطرية', products=[
 p('1376','بانير SC % 50','Chlorothalonil','7.5 لتر/فدان','U',10,(0.1,0.1,0.3)),
 p('1045','مون كت WP %25','Flutolanil','400 '+FG,'U',40,(None,0.01,0.5)),
]))
NEW.append(dict(crop='groundnut', crop_ar='الفول السودانى', disease='نيماتودا تعقد الجذور', page=56, kind='نيماتودا', products=[
 p('2739','نيمازون GR% 10','Fosthiazate','12.5 '+KG,'Mod II',90,(None,0.05,None)),
 p('3024','فانثير GR% 10','Fosthiazate','12.5 '+KG,'Mod II',120,(None,0.05,None)),
 p('3008','فورمزا GR% 10','Fosthiazate','12.5 '+KG,'Mod II',90,(None,0.05,None)),
 p('4808','آرت نيما GR% 10','Fosthiazate','12.5 '+KG,'Mod II',120,(None,0.05,None)),
]))
NEW.append(dict(crop='sesame', crop_ar='السمسم', disease='العفن الفحمى', page=57, kind='أمراض فطرية', products=[
 p('2149','اليفن FS %10','Fludioxonil 4% + Tebuconazole 6%','1 '+SG,'U',90,(None,0.3,0.02)),
]))
NEW.append(dict(crop='sesame', crop_ar='السمسم', disease='أعفان الجذور وموت البادرات', page=58, kind='أمراض فطرية', products=[
 p('1506','اكومبلكس WP%70','Thiophanate-methyl','2 '+KG2,'U',None,(None,0.1,None)),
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
