// أجرو مون — قراءة احتياطية بموديل رؤية خارجي (Google Gemini)
// بيستقبل multipart/form-data: image (ملف صورة) + crop (اسم المحصول بالعربي)
// وبيرجع JSON بالمخطط الثابت اللي الصفحة بتفهمه.
//
// المفتاح بيبقى secret في الـWorker:  wrangler secret put GEMINI_API_KEY
// مفيش أي مفتاح في الكود ولا في الريبو.

// فهرس أمراض المحصول من دليل لجنة المبيدات (data/treatments.json) — نسخة مصغّرة جوّه الـWorker
// عشان بوابة الفهرس تشتغل حتى لو الصفحة مبعتناش قائمة المرشحين.
const CROP_LISTS = {"wheat":{"book":["المن","التفحم السائب فى القمح","البياض الدقيقى فى القمح","الصدأ الأصفر المخطط","أمراض الفيوزاريوم فى القمح","أعفان الجذور وموت البادرات"],"known":[]},"rice":{"book":["اللفحة","الديدان الدموية (فى الأرز المشتل)","التفحم الكاذب","عفن القدم واستطالة البادرات (الباكنا)","ابياض القمه النيماتودى"],"known":[]},"onion":{"book":["التربس","البياض الزغبى","العفن الأبيض","اللطعة الأرجوانية","مرض الجذر القرنفلى"],"known":["العفن الأسود في البصل"]},"tomato":{"book":["الذبابة البيضاء","المن","دودة ورق القطن","العنكبوت الأحمر","الندوة المبكرة البدرية","الندوة المتأخرة","حشرة توتا أبسليوتا","ديدان ثمار الطماطم","صانعات الأنفاق (جنس ليرومايزا)","أعفان الثمار","أعفان الجذور وموت البادرات","البياض الدقيقى","أمراض التربة","نيماتودا تعقد الجذور","الدودة القارضة"],"known":["سبتوريا الطماطم","التبقع البكتيري في الطماطم","الذبول البكتيري في الطماطم"]},"potato":{"book":["الحفار","الذبابة البيضاء","المن","دودة درنات البطاطس (فى الحقل)","دودة ورق القطن","العنكبوت الأحمر","القشرة السوداء (فطريات التربة)","أعفان الجذور وموت البادرات","الذبول الفيوزاريومى","العفن الابيض الاسكليوتينى","العفن الجاف","الندوة المبكرة البدرية","الندوة المتأخرة","نيماتودا تعقد الجذور","الدودة القارضة"],"known":["الجرب العادي في البطاطس"]},"cucumber":{"book":["الذبابة البيضاء","المن","دودة ورق القطن","صانعات الأنفاق","العنكبوت الأحمر","أعفان الثمار","أعفان الجذور وموت البادرات","البياض الدقيقى","البياض الزغبى","لفحة الساق الصمغية","ذباب المقات"],"known":[]},"pepper":{"book":["التربس","الذبابة البيضاء","المن","دودة ورق القطن","العنكبوت الأحمر","البياض الدقيقى"],"known":["التبقع البكتيري في الفلفل"]},"citrus":{"book":["الحشرات القشرية","ذباب الفاكهة","صانعات الأنفاق","أكاروس الموالح البنى","أكاروس الموالح الأحمر","أكاروس صدأ الموالح","الأشنات","التصمغ","أعفان الثمار بعد الجمع","نيماتودا التدهور البطئ (في الأشجار المثمرة)","نيماتودا التدهور البطئ (في الغرس الحديث)","عفن السرة (البرتقال)"],"known":[]},"grape":{"book":["البق الدقيقي","ذباب الفاكهة","التربس","دودة ثمار العنب","العنكبوت الأحمر","أعفان الثمار","البياض الدقيقى","البياض الزغبى","نيماتودا تعقد الجذور"],"known":["العفن الأسود في العنب"]},"apple":{"book":["حفار ساق التفاح","من التفاح الصوفى","الأكاروس الأحمر الأوروبى (البيض الشتوى)","الأكاروس الأحمر الأوروبى (الأطوار المتحركة)","العنكبوت الأحمر","البياض الدقيقى","الجرب"],"known":[]},"corn":{"book":["دودة الحشد الخريفية","الدودة القارضة","دودة ورق القطن","ثاقبات الذرة","أعفان الجذور وموت البادرات"],"known":["صدأ الذرة","التبقع الرمادي في الذرة"]},"peach":{"book":["ذباب الفاكهة","العنكبوت الأحمر","البياض الدقيقى","العفن البنى","صدأ الخوخ","تجعد أوراق الخوخ"],"known":[]},"strawberry":{"book":["دودة ورق القطن","أعفان الثمار","البياض الدقيقى","مرض عفن الجذور","تبقع الأوراق","العنكبوت الأحمر"],"known":[]},"soybean":{"book":["العنكبوت الأحمر"],"known":[]},"squash":{"book":["نيماتودا تعقد الجذور","الذبابة البيضاء","البياض الدقيقى","البياض الزغبى"],"known":[]},"cotton":{"book":["الذبابة البيضاء","المن","الإحفار","الدبابة البيضاء","دودة ورق القطن (فقس حديث)","دودة ورق القطن","ديدان اللوز","العنكبوت الأحمر","أعفان الجذور وموت البادرات"],"known":[]},"faba":{"book":["المن","العنكبوت الأحمر","التبقع البني"],"known":[]},"clover":{"book":["دودة ورق القطن"],"known":[]},"sugarcane":{"book":["دودة القصب الكبرى","التفحم السوطى","الحشرة القشرية الرخوة"],"known":[]},"beet":{"book":["خنفساء البنجر السلحفائية","دودة ورق القطن","صانعات الأنفاق","ذبابة أوراق البنجر","تبقع الأوراق","نيماتودا تعقد الجذور"],"known":[]},"sesame":{"book":["العفن الفحمى","أعفان الجذور وموت البادرات"],"known":[]},"groundnut":{"book":["العنكبوت الأحمر","أعفان الجذور وموت البادرات","تبقع الأوراق","أعفان الثمار","نيماتودا تعقد الجذور"],"known":[]},"sunflower":{"book":["البياض الدقيقى","أعفان الجذور وموت البادرات"],"known":[]},"roselle":{"book":["البياض الدقيقى"],"known":[]},"garlic":{"book":["التربس","أكاروس جفاف رؤوس الثوم","البياض الزغبى","مرض الصدأ فى الثوم"],"known":[]},"eggplant":{"book":["العفن الرمادى","الذبابة البيضاء","العنكبوت الأحمر"],"known":[]},"okra":{"book":["دودة اللوز الشوكية","دودة ورق القطن","الذبابة البيضاء","العنكبوت الأحمر","نيماتودا تعقد الجذور"],"known":[]},"commonbean":{"book":["صانعات الأنفاق","المن","العنكبوت الأحمر","الصدأ","تبقع الأوراق","أعفان الجذور وموت البادرات"],"known":[]},"pea":{"book":["دودة ورق القطن","البياض الدقيقى","الصدأ","لفحة الأسكوكيتا"],"known":[]},"cowpea":{"book":["المن","دودة قرون اللوبيا","الذبابة البيضاء","العنكبوت الأحمر"],"known":[]},"spinach":{"book":["دودة ورق القطن"],"known":[]},"lettuce":{"book":["دودة ورق القطن"],"known":[]},"cabbage":{"book":["دودة ورق القطن","الذبابة البيضاء","المن","أبو دقيق الكرنب","الفراشة ذات الظهر الماسى","العنكبوت الأحمر","البياض الزغبى","البياض الدقيقى","أعفان الجذور وموت البادرات"],"known":[]},"carrot":{"book":["العنكبوت الأحمر","البياض الدقيقى","نيماتودا تعقد الجذور"],"known":[]},"sweetpotato":{"book":["دودة ورق القطن","الذبابة البيضاء","العنكبوت الأحمر","أعفان الجذور","نيماتودا التقرح"],"known":[]},"broccoli":{"book":["ابو دقيق الكرنب","دودة ورق القطن"],"known":[]},"cauliflower":{"book":["دودة ورق القطن","الذبابة البيضاء","العفن الأبيض الأسكلروتينى"],"known":[]},"turnip":{"book":["المن"],"known":[]},"watermelon":{"book":["العنكبوت الأحمر","البياض الزغبى","لفحة الساق الصمغية","البياض الدقيقى"],"known":[]},"melon":{"book":["البياض الدقيقى","لفحة الساق الصمغية"],"known":[]},"mango":{"book":["البق الدقيقى","الحشرات القشرية","ذباب الفاكهة","البياض الدقيقى","لفحة الأزهار الأنثراكنوز","العفن الهبابى"],"known":[]},"palm":{"book":["سوسة النخيل الحمراء","أكاروس غبار النخيل"],"known":[]},"olive":{"book":["الحشرات القشرية","دودة أوراق الزيتون","تبقع الأوراق"],"known":["ذبول الفرتيسيليوم في الزيتون"]},"pomegranate":{"book":["المن","البق الدقيقي","أبو دقيق الرمان"],"known":[]},"pear":{"book":["الحشرات القشرية","الأشنات","اللفحة النارية"],"known":[]},"banana":{"book":["نيماتودا تعقد الجذور"],"known":[]},"apricot":{"book":["البياض الدقيقى"],"known":[]},"guava":{"book":["الحشرة القشرية الرخوة (البولفيناريا)","المن","حلم صدأ أوراق الجوافة","الحلم المبطط على ثمار الجوافة","تبقع الأوراق"],"known":[]}};
const CROP_IDS = {"قمح":"wheat","أرز":"rice","بصل":"onion","طماطم":"tomato","بطاطس":"potato","خيار وكنتالوب":"cucumber","فلفل":"pepper","خضر ورقية":"leafy","موالح":"citrus","عنب":"grape","أشجار فاكهة مثمرة":"fruittrees","تفاح":"apple","كرز":"cherry","ذرة":"corn","خوخ":"peach","فراولة":"strawberry","توت العليق":"raspberry","فول صويا":"soybean","بلوبيري":"blueberry","كوسة وقرع":"squash","القطن":"cotton","الفول البلدي":"faba","البرسيم (علف)":"clover","قصب السكر":"sugarcane","بنجر السكر":"beet","السمسم":"sesame","الفول السوداني":"groundnut","عباد الشمس":"sunflower","الكركدية":"roselle","الثوم":"garlic","الباذنجان":"eggplant","البامية":"okra","الفاصوليا":"commonbean","البسلة":"pea","اللوبيا":"cowpea","السبانخ":"spinach","الخس":"lettuce","الكرنب":"cabbage","الجزر":"carrot","البطاطا":"sweetpotato","القلقاس":"taro","البروكلي":"broccoli","القرنبيط":"cauliflower","اللفت":"turnip","الملوخية":"molokhia","البطيخ":"watermelon","الشمام":"melon","المانجو":"mango","النخيل":"palm","الزيتون":"olive","الرمان":"pomegranate","الكمثرى":"pear","الموز":"banana","المشمش":"apricot","الجوافة":"guava","التين":"fig","الحمص":"chickpea","العدس":"lentil","الشعير":"barley","الذرة الرفيعة":"sorghum","الجوجوبا":"jojoba","المورينجا":"moringa"};
const FOCUS = {"hints":{"tomato":["الندوة المتأخرة: بقع شكلها مشبعة مية بتكبر بسرعة وتبقى بقع بني بنفسجي شكلها دهني، وتحت الورقة ممكن تلاقي حلقة نمو أبيض رمادي حوالين البقعة.","الندوة المبكرة البدرية: بقع جلدية فيها حلقات متداخلة زي الهدف، وبتظهر على الورق الأقدم (اللي تحت) الأول.","حشرة توتا أبسليوتا: أنفاق ومساحات شفافة غير منتظمة جوه الورقة (اليرقة بتاكل من جوه والقشرة سليمة)، وجواها براز أسود باين."],"potato":["الندوة المتأخرة: بقع صغيرة مشبعة مية حواليها نسيج مصفر، بتكبر بسرعة وتبقى بني لأسود بنفسجي، وتحت الورقة على أطراف البقعة نمو أبيض.","الندوة المبكرة البدرية: بقع فيها حلقات متداخلة زي الهدف، بتبدأ على أقدم ورق، والورق المصاب بشدة بيصفر ويقع."],"cucumber":["البياض الزغبى: بقع صغيرة زاوية لونها أخضر باهت لأصفر محصورة بين العروق، وفي الجو الرطب الوش التحتاني بيتغطى بنمو أبيض لبنفسجي.","البياض الدقيقى: نمو أبيض زي البودرة على سطح الورقة بيكبر ويغطيها، والورق بيبهت ويصفر وبعدين يبني وينشف زي الورق.","لفحة الساق الصمغية: الإصابة بتبدأ من حافة الورقة كمساحة مشبعة مية حواليها هالة صفرا، وبعدين تدخل جوه الورقة على شكل حرف V لونه أصفر بني؛ وعلى الساق تقرحات بتشقق وتطلع صمغ لونه كهرماني محمر."],"pepper":["البياض الدقيقى: نمو أبيض زي البودرة على الوش التحتاني للورقة، وعلى الوش اللي فوق بقع صفرا أو بنية متفرقة، والورق المصاب بيقع.","التبقع البكتيري في الفلفل: بقع صغيرة زاوية بتبدأ على الوش التحتاني مشبعة مية وبعدين تبني (حوالي نص سنتي)، وعلى الثمرة بقع بنية بارزة متشققة خشنة."],"citrus":["أكاروس الموالح: تنقيط باهت على الوش اللي فوق للورقة، وفي الإصابة الشديدة بيتحول لمساحات ناشفة ميتة؛ والضرر بيزيد مع الحر والجفاف وعطش الشجر.","الحشرات القشرية: حشرات ثابتة شكلها بقع أو نتوءات صغيرة دايرية أو بيضاوية على القلف أو الورق أو الثمرة؛ والإصابة بتعمل اصفرار وتساقط ورق، وأنواع منها بتفرز مادة عسلية لزجة يطلع عليها عفن أسود (هباب)."]},"weather":{"tomato":["الندوة المتأخرة: بتزيد لما الرطوبة تبقى فوق ٩٠٪ مع جو معتدل (حوالي ١٦–٢٦ درجة) لفترة طويلة، ومع المطر أو الرش بالرشاشات.","الندوة المبكرة البدرية: محتاجة بلل على الورق؛ الضرر بيزيد لو الجو فضل بارد ورطب كام يوم بعد مطر، وبتقف في الجو الحر الجاف."],"potato":["الندوة المتأخرة: الرطوبة فوق ٩٠٪ مع متوسط حرارة حوالي ١٠–٢٦ درجة بيشجعوها، والجو البارد الرطب.","الندوة المبكرة البدرية: الجو الدافي مع البلل من الندى أو المطر أو الرش بيشجعوا العدوى."],"cucumber":["البياض الزغبى: المطر والندى والجو البارد والرش بالرشاشات بيشجعوه.","البياض الدقيقى: بيزيد مع رطوبة ٥٠–٩٠٪ وحرارة معتدلة ونمو خضري قوي.","لفحة الساق الصمغية: الجراثيم محتاجة سطح مبلول ساعة أو أكتر، والرطوبة العالية والضوء الضعيف وحرارة ٢٠–٢٨ درجة بيزودوها."],"pepper":["البياض الدقيقى: بيصيب في مدى حرارة واسع (١٨–٣٣ درجة) سواء الرطوبة عالية أو واطية.","التبقع البكتيري في الفلفل: بيزيد مع الرطوبة العالية والبلل على سطح النبات، والأعراض بتظهر أسرع من ٢٠ درجة وطالع."],"citrus":["أكاروس الموالح: الضرر بيزيد لما الشجر عطشان والجو حر وجاف."]},"rules":{"tomato":[{"id":"tomato-late-blight","names":["الندوة المتأخرة"],"lookalikes":["tomato-early-blight"],"favours":["humid","mild"],"against":[]},{"id":"tomato-early-blight","names":["الندوة المبكرة البدرية"],"lookalikes":["tomato-late-blight"],"favours":["humid","cold"],"against":["hot_dry"]},{"id":"tomato-powdery-mildew","names":["البياض الدقيقى"],"lookalikes":[],"favours":[],"against":[]},{"id":"tomato-tuta","names":["حشرة توتا أبسليوتا"],"lookalikes":[],"favours":[],"against":[]}],"potato":[{"id":"potato-late-blight","names":["الندوة المتأخرة"],"lookalikes":["potato-early-blight"],"favours":["humid","mild","cold"],"against":[]},{"id":"potato-early-blight","names":["الندوة المبكرة البدرية"],"lookalikes":["potato-late-blight"],"favours":["humid"],"against":[]}],"cucumber":[{"id":"cucumber-downy-mildew","names":["البياض الزغبى"],"lookalikes":["cucumber-powdery-mildew"],"favours":["humid","cold"],"against":[]},{"id":"cucumber-powdery-mildew","names":["البياض الدقيقى"],"lookalikes":["cucumber-downy-mildew"],"favours":["mild"],"against":[]},{"id":"cucumber-gummy-stem-blight","names":["لفحة الساق الصمغية"],"lookalikes":[],"favours":["humid"],"against":[]}],"pepper":[{"id":"pepper-powdery-mildew","names":["البياض الدقيقى"],"lookalikes":["pepper-bacterial-spot"],"favours":["humid","hot_dry","mild"],"against":[]},{"id":"pepper-bacterial-spot","names":["التبقع البكتيري في الفلفل"],"lookalikes":["pepper-powdery-mildew"],"favours":["humid"],"against":["hot_dry"]}],"citrus":[{"id":"citrus-mites","names":["أكاروس صدأ الموالح","أكاروس الموالح البنى","أكاروس الموالح الأحمر"],"lookalikes":[],"favours":["hot_dry"],"against":[]},{"id":"citrus-scale","names":["الحشرات القشرية"],"lookalikes":[],"favours":[],"against":[]}]},"levels":{"high":0.9,"unsure_below":0.6,"treatment_levels":["high"]}};

const ALLOWED_ORIGINS = [
  "https://abdorabe160.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
  "http://localhost:8080",
  "http://127.0.0.1:8080"
];

const MAX_BYTES = 6 * 1024 * 1024; // 6 ميجا بعد التصغير في المتصفح
// 2026-12-21: 3.1-flash-lite بقى بيرجع 503 UNAVAILABLE في 10 من 10 محاولات (سعة عند جوجل، مش حصة)،
// و3.5-flash-lite على نفس المفتاح بيرد عادي. الافتراضي اتحوّل عشان كده.
const MODEL_DEFAULT = "gemini-3.5-flash-lite";
// قائمة الموديلات بالترتيب، الأفضل الأول. أي اسم هنا لازم يكون اتشاف بيرد 200 على المفتاح ده.
// 3.5-flash-lite: رد 200. 3.1-flash-lite: رد 200 النهاردة قبل ما يقع في 503. أسماء تانية زي
// gemini-3.1-flash و gemini-2.5-flash-lite رجّعت 404، فمش موجودة هنا.
const MODELS_DEFAULT = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
// آخر موديل رد بنجاح في نفس الـisolate: بنبدأ بيه المرة الجاية عشان ما نمشيش القائمة كلها كل صورة.
let lastGoodModel = null;
const DAILY_CAP = 200; // سقف أمان يومي (يتعدل من env للتجربة)
const PER_IP_HOURLY = 20; // يتعدل من env للتجربة

const SCHEMA = {
  type: "object",
  properties: {
    crop: { type: "string" },
    problem: { type: "string" },
    type: { type: "string", enum: ["fungal", "pest", "deficiency", "stress", "healthy", "unknown"] },
    confidence: { type: "number" },
    visual_signs: { type: "array", items: { type: "string" } },
    needs_another_photo: { type: "boolean" },
    alternatives: { type: "array", items: { type: "string" } },
    alternatives_conf: { type: "array", items: { type: "number" } },
    safe_steps: { type: "array", items: { type: "string" } }
  },
  required: ["crop", "problem", "type", "confidence", "visual_signs", "needs_another_photo", "safe_steps"]
};

const CANDS_BLOCK = `
قائمة أسماء الأمراض والآفات المعروفة للمحصول ده (اختار منها لو ممكن):
%LIST%
`;

// spec 002: علامات مميزة لأهم مشاكل محاصيل التركيز بس، كل سطر من مرجع إرشادي مذكور في data/focus.json.
const FOCUS_BLOCK = `- علامات بتفرّق بين أهم مشاكل المحصول ده (من مراجع إرشادية):
%HINTS%
`;

// spec 002: إجابات المزارع على الأسئلة التلاتة. قيمة مش في القايمة = «مش عارف».
const ANSWER_TEXT = {
  part: { leaves: "الورق", stem: "الساق", fruit: "الثمار", roots: "الجذور" },
  onset: { days: "من يومين تلاتة", week: "من حوالي أسبوع", weeks: "من أكتر من أسبوعين" },
  weather: { humid: "رطوبة أو ندى أو مطر", hot_dry: "حر وجاف", mild: "معتدل", cold: "برد" }
};
const ANSWER_LABEL = { part: "الجزء المصاب", onset: "المشكلة بدأت", weather: "الجو الأيام اللي فاتت" };

const PROMPT = `أنت مساعد تشخيص زراعي لمزارع مصري. الصورة صورة نبات أو ورقة.
المحصول اللي اختاره المزارع: %CROP%
%CANDS%

## المرحلة ١ — بوابة القرار (قبل أي تسمية)
حدد واحد بس من دول قبل ما تسمّي أي مرض:
1) «مش صورة نبات»: شيكارة/منتج/لوجو/QR/تربة/إيد/مبنى/حيوان → type=unknown، problem="الصورة مش ورقة نبات"، confidence أصغر من 0.2، needs_another_photo=true.
2) «سليمة»: مسموح بس لو الورقة نضيفة فعلًا على السطحين — مفيش بقع ولا نقط ولا بثور ولا انتفاخات ولا زغب ولا عفن ولا خطوط ولا تجاعيد غير طبيعية ولا التفاف ولا احمرار/اصفرار بين العروق ولا ثقوب، واللون متساوي. لو فيه أي علامة واحدة، حتى خفيفة أو على جزء صغير، متقولش سليمة.
3) «فيها علامة إصابة»: فيه أي علامة من اللي فوق → كمّل للمرحلة ٢.
4) «مش واضح»: الصورة بعيدة أو مهزوزة أو مش كفاية → type=unknown، problem="مش واضح"، confidence أصغر من 0.3، needs_another_photo=true.

قاعدة حديدية: أي شك = «مش واضح». متقولش «سليمة» ولا اسم مرض من غير دليل بصري تقدر توصفه في visual_signs.

## المرحلة ٢ — التسمية
- لو في قائمة مرشحين فوق: اختار منها بالظبط.
- لو مفيش قائمة: استخدم الاسم المتعارف عليه بالعربي المصري.
- problem = الاسم المختار. alternatives = أقرب ٢ إلى ٣ أسماء تانية لنفس المحصول مرتبة بالأقرب، ومش لازم تكون من القائمة.
- alternatives_conf: رقم ثقة لكل اسم في alternatives بنفس الترتيب، وكل رقم أقل من confidence.
- لو مفيش اسم بيطابق العلامات: type=unknown، problem="مش واضح"، confidence أصغر من 0.3، needs_another_photo=true.
- confidence: من 0.85 لـ0.95 لو فيه علامتين مميزتين واضحتين أو أكتر؛ من 0.65 لـ0.8 لعلامة قوية واحدة؛ من 0.45 لـ0.6 لو العلامات موحية بس؛ أقل من 0.45 يعني مش متأكد — وساعتها حوّلها لـ«مش واضح».
- visual_signs: من ٢ لـ٤ نقاط من الصورة نفسها، وفيها العلامة اللي بتحسم الاسم.
- safe_steps: من ٢ لـ٥ خطوات آمنة عملية. ممنوع أي اسم مبيد أو جرعة أو مادة كيميائية؛ قل «راجع مهندس زراعي أو ملصق العبوة».
- crop: المحصول اللي شايفه فعلًا في الصورة.

## قواعد تفريق مهمة
- للعنب: انتفاخات على السطح العلوي وتحت الورقة زغب أبيض أو لبني كثيف = أكاروس الحلم (pest). بقع صفراء باهتة على العلوي مع زغب رمادي أو أبيض على السفلي = البياض الزغبي (fungal). الاتنين مش سليمة.
- احمرار أو اصفرار بين العروق من غير بقع ولا نقط سودا ≠ عفن أسود؛ ده فيروس التفاف أو نقص بوتاسيوم أو شيخوخة — واذكر إن التأكيد محتاج فحص أو مهندس.
- أي تغيّر لون منتشر بين العروق ≠ بقعة مرضية. البقعة ليها حدود وحافة.
%FOCUS%%ANSWERS%%CHECK%
`;

let dayKey = "";
let dayCount = 0;
const ipHits = new Map();

function corsHeaders(origin) {
  const ok = ALLOWED_ORIGINS.includes(origin);
  return {
    "Access-Control-Allow-Origin": ok ? origin : ALLOWED_ORIGINS[0],
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(body, status, origin) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, corsHeaders(origin || ""))
  });
}

function clip(s, max) {
  return String(s == null ? "" : s).replace(/\s+/g, " ").trim().slice(0, max);
}

function promptFor(crop, lists, check) {
  // spec 001: القائمة = أسماء الكتاب + الأمراض المعروفة اللي مالهاش مبيد مسجّل، وبتتقال بس لو المحصول ليه
  // بنود في الكتاب. محصول بره الكتاب → التسمية حرة زي ما كانت.
  const lst = lists && lists.book.length ? lists.book.concat(lists.known) : [];
  const cands = lst.length ? CANDS_BLOCK.replace("%LIST%", lst.map((c) => "- " + clip(c, 60)).join("\n")) : "";
  const ans = (lists && lists.answers) || {};
  const keys = Object.keys(ANSWER_TEXT).filter((k) => ans[k]);
  const wx = ans.weather && lists && FOCUS.weather[lists.id];
  const answers = keys.length ? "\n## إجابات المزارع (استخدمها بس عشان ترجّح بين أسماء متقاربة؛ العلامات اللي في الصورة ليها الأولوية دايمًا)\n" +
    keys.map((k) => "- " + ANSWER_LABEL[k] + ": " + ANSWER_TEXT[k][ans[k]] + (k === "weather" && ans.weather_auto ? " (متاخد من الطقس تلقائيًا)" : "")).join("\n") + "\n" +
    (wx ? "الظروف اللي بتشجع كل مشكلة (من مراجع إرشادية):\n" + wx.map((w) => "  - " + w).join("\n") + "\n" : "") : "";
  const hints = lists && FOCUS.hints[lists.id];
  const focus = hints ? FOCUS_BLOCK.replace("%HINTS%", hints.map((h) => "  - " + h).join("\n")) : "";
  return PROMPT.replace("%CROP%", crop || "غير محدد")
    .replace("%CANDS%", cands)
    .replace("%FOCUS%", focus)
    .replace("%ANSWERS%", answers)
    .replace("%CHECK%", check ? CHECK_HEALTHY : "");
}


// حارس أدلة ثابت في السيرفر: الاسم العام مش تشخيص، حتى لو الموديل تجاهل التعليمات.
// الصورة لوحدها عمرها ما تطلع توصية مبيد من غير اسم محدد + علامات كفاية.
const GENERIC_HEADS = ["بقع", "بقعة", "عفن", "احمرار", "اصفرار", "تغير لون", "تغيّر لون", "تشوه", "ذبول", "حشرة", "حشرات", "مشكلة", "مش واضح", "نقص عنصر", "اجهاد", "إجهاد", "اعراض", "أعراض", "ضرر", "تلف"];

function looksGeneric(problem) {
  const p = String(problem || "").replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").trim();
  if (!p) return true;
  const specific = ["بياض", "لفحة", "ندوة", "صدأ", "جرب", "تبقع", "تفحم", "عفن اسود", "عفن رمادى", "انثراكنوز", "تجعد", "تقزم", "تقرح", "تصمغ", "عنكبوت", "اكاروس", "حلم", "تربس", "ذبابه", "ذبابة", "دوده", "دودة", "نيماتودا", "فيروس", "بكتيريا", "سوسه", "سوسة", "قشريه", "قشرية", "حفار", "من "];
  for (const k of specific) if (p.indexOf(k) >= 0) return false;
  for (const g of GENERIC_HEADS) {
    const gn = g.replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
    if (p === gn || p.indexOf(gn) === 0) return true;
  }
  return p.length <= 8;
}

function enforceEvidence(out) {
  if (!out || out.error) return out;
  if (out.type === "healthy") return out;
  if (looksGeneric(out.problem)) {
    return Object.assign({}, out, {
      problem: "مش واضح — الأدلة في الصورة مش كفاية",
      type: "unknown",
      confidence: Math.min(Number(out.confidence) || 0, 0.35),
      needs_another_photo: true
    });
  }
  return out;
}

// خطوات آمنة عامة: بتُستخدم بدل أي توصية علاج لما الاسم مش مطابق لفهرس أمراض المحصول.
const SAFE_GENERIC = [
  "شيل الأجزاء المصابة واتخلص منها بعيد عن الحقل (متستخدمهاش في الكومبوست).",
  "مترشش أي مبيد قبل ما يتأكد السبب — الرش العشوائي بيكلف وبيضر.",
  "باعد بين النباتات وحسّن التهوية، وقلل رطوبة الورق وقت الري.",
  "صوّر الورقة المصابة تاني عن قرب في نور طبيعي، أو ورّي الصورة لمهندس زراعة قريب."
];

// أسماء بديلة: نفس المرض باسم مختلف بين كلام الموديل وأسماء دليل لجنة المبيدات.
// ممنوع هنا أي تحويل بين مرضين مختلفين — بس اختلاف تسمية.
const ALIASES = [
  ["لفحه متاخره", "الندوة المتاخرة"],
  ["لفحه متاخر", "الندوة المتاخرة"],
  ["لفحه مبكره", "الندوة المبكرة البدرية"],
  // 2026-12-24: صيغ رجّعها الموديل لنفس الندوة في قياس PlantDoc (الطماطم ص 81 و84، البطاطس ص 102 و106 في الكتاب).
  ["بياض متاخر", "الندوة المتاخرة"],
  ["بياض مبكر", "الندوة المبكرة البدرية"],
  ["بقعه متاخره", "الندوة المتاخرة"],
  ["بقعه مبكره", "الندوة المبكرة البدرية"],
  ["لطعه مبكره", "الندوة المبكرة البدرية"],
  ["لطخه مبكره", "الندوة المبكرة البدرية"],
  ["التبقع الهدفى", "الندوة المبكرة البدرية"],
  ["تبقع هدفى", "الندوة المبكرة البدرية"],
  ["تبقع اوراق التفاح", "الجرب"],
  ["جرب تفاح", "الجرب"],
  ["بياض زغبى", "البياض الزغبى"],
  ["بياض دقيقى", "البياض الدقيقى"]
];

function applyAlias(problem) {
  const p = normAr(problem);
  if (!p) return problem;
  for (const [from, to] of ALIASES) {
    const f = normAr(from);
    if (f && (p === f || p.indexOf(f) >= 0)) return to;
  }
  return problem;
}

// بوابة الفهرس: الاسم الراجع لازم يتطابق مع أمراض المحصول المسجّلة في دليل التوصيات قبل أي خطوة علاج.
// مفيش تطابق → مفيش توصية مبيد: الاسم اللي قاله الموديل بيفضل ظاهر كاحتمال أولي، والخطوات تبقى آمنة عامة.
// بتطابق على أسماء الكتاب بس: اسم مرض معروف من غير مبيد مسجّل عمره ما يبقى index_ok.
function indexGate(out, book) {
  if (!out || out.error) return out;
  if (out.type === "healthy") return out;
  const list = Array.isArray(book) ? book.filter(Boolean) : [];
  if (!list.length) return out; // المحصول مالوش بنود في الكتاب — مفيش مطابقة تتعمل
  const aliased = applyAlias(out.problem);
  const match = guideMatch(aliased, list) || out.guide_match;
  if (match) {
    return Object.assign({}, out, {
      problem: match,
      guide_match: match,
      index_ok: true,
      safe_steps: out.safe_steps.length ? out.safe_steps : SAFE_GENERIC.slice()
    });
  }
  return Object.assign({}, out, {
    index_ok: false,
    no_guide_entry: true,
    model_guess: clip(out.problem, 120),
    confidence: Math.min(Number(out.confidence) || 0, 0.5),
    needs_another_photo: false,
    safe_steps: SAFE_GENERIC.slice()
  });
}

function readAnswers(form) {
  const a = {};
  for (const k of Object.keys(ANSWER_TEXT)) {
    const v = clip(form.get(k) || "", 20);
    if (Object.prototype.hasOwnProperty.call(ANSWER_TEXT[k], v)) a[k] = v;
  }
  if (a.weather && String(form.get("weather_auto") || "") === "1") a.weather_auto = true;
  return a;
}

// spec 002 R4: لو الموديل محتار بين مشكلتين شبه بعض، وإجابة الجو ضد الأولى (حسب المرجع) ومناسبة للتانية،
// بنقدّم التانية. القواعد كلها من data/focus.json ومعاها مصادرها؛ مفيش تبديل لمحصول بره التركيز.
function ruleFor(rules, name) {
  const p = normAr(applyAlias(name));
  if (!p) return null;
  return rules.find((r) => r.names.some((n) => { const k = normAr(n); return p.includes(k) || (p.length >= 4 && k.includes(p)); })) || null;
}

function tieBreak(out, lists) {
  const w = lists && lists.answers && lists.answers.weather;
  const rules = lists && FOCUS.rules[lists.id];
  if (!out || out.error || !w || !rules || out.type === "healthy") return out;
  const top = ruleFor(rules, out.problem);
  if (!top || !top.against.includes(w)) return out;
  const alts = out.alternatives || [];
  for (let i = 0; i < alts.length; i++) {
    const r = ruleFor(rules, alts[i]);
    if (r && top.lookalikes.includes(r.id) && r.favours.includes(w)) {
      const ac = out.alternatives_conf || [];
      return Object.assign({}, out, { problem: alts[i], alternatives: [out.problem].concat(alts.filter((_, j) => j !== i)),
        alternatives_conf: [out.confidence].concat(ac.filter((_, j) => j !== i)), guide_match: null,
        used_answers: ["weather"], swapped_from: out.problem });
    }
  }
  return out;
}

// spec 002 R3: كلمة الثقة من رقم الموديل الأصلي (قبل ما البوابة تنزّله لـ0.5).
// «غير مؤكد» = مفيش اسم ولا علاج. العلاج بس للمستويات اللي في FOCUS.levels.treatment_levels.
const RANK = { unsure: 0, low: 0, medium: 1, high: 2 };
function word(c, L) { return c >= L.high ? "high" : c >= L.unsure_below ? "medium" : "unsure"; }

function applyLevel(v, modelConf) {
  if (!v || v.error) return v;
  const L = FOCUS.levels;
  const vague = v.type === "unknown" || v.needs_another_photo || normAr(v.problem).startsWith("مش واضح");
  let level = vague ? "unsure" : word(Number(modelConf) || 0, L);
  if (v.swapped_from && level === "high") level = "medium"; // الجو رجّح، مش الصورة
  if (level === "unsure") {
    const o = Object.assign({}, v, { problem: "غير مؤكد", type: "unknown", needs_another_photo: true, alternatives: [],
      alternatives_conf: [], alternatives_level: [], index_ok: false, guide_match: null, model_guess: null,
      raw_guess: v.model_guess || v.problem, level: level, model_confidence: modelConf, safe_steps: SAFE_GENERIC.slice() });
    delete o.no_guide_entry;
    return o;
  }
  const altsLevel = (v.alternatives_conf || []).map((c) => { const w = word(c, L); const k = w === "unsure" ? "low" : w; return RANK[k] > RANK[level] ? level : k; });
  return Object.assign({}, v, { level: level, alternatives_level: altsLevel, model_confidence: modelConf,
    index_ok: Boolean(v.index_ok) && L.treatment_levels.includes(level) });
}

// الصفحة بتبعت crop_id؛ صفحة قديمة متخزنة بتبعت الاسم بس. أي قائمة جاية من العميل مش بتتقرا.
function cropLists(id, label) {
  if (!Object.prototype.hasOwnProperty.call(CROP_LISTS, id)) {
    const key = normAr(label);
    const l = Object.keys(CROP_IDS).find((x) => normAr(x) === key);
    id = l ? CROP_IDS[l] : "";
  }
  return Object.prototype.hasOwnProperty.call(CROP_LISTS, id) ? Object.assign({ id: id }, CROP_LISTS[id]) : { id: "", book: [], known: [] };
}

function normAr(t) {
  return String(t || "").toLowerCase()
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[ئ]/g, "ي").replace(/ؤ/g, "و")
    .replace(/[^\w\u0600-\u06FF ]+/g, " ")
    .split(/\s+/).map((w) => (w.startsWith("ال") && w.length > 4 ? w.slice(2) : w)).join(" ").trim();
}

function guideMatch(problem, candidates) {
  const p = normAr(problem);
  if (!p) return null;
  for (const c of (Array.isArray(candidates) ? candidates : [])) {
    const n = normAr(c);
    if (!n) continue;
    if (p.includes(n) || (p.length >= 4 && n.includes(p))) return c;
  }
  return null;
}

// alternatives وalternatives_conf بنفس الترتيب: الرقم الناقص = 0.
function alts(raw) {
  const names = Array.isArray(raw.alternatives) ? raw.alternatives : [];
  const confs = Array.isArray(raw.alternatives_conf) ? raw.alternatives_conf : [];
  const pairs = names.map((x, i) => [clip(x, 60), Math.max(0, Math.min(1, Number(confs[i]) || 0))]).filter((p) => p[0]).slice(0, 3);
  return { alternatives: pairs.map((p) => p[0]), alternatives_conf: pairs.map((p) => Math.round(p[1] * 100) / 100) };
}

function normalise(raw, cropAsked) {
  const allowedTypes = ["fungal", "pest", "deficiency", "stress", "healthy", "unknown"];
  const signs = Array.isArray(raw.visual_signs) ? raw.visual_signs : [];
  const steps = Array.isArray(raw.safe_steps) ? raw.safe_steps : [];
  let conf = Number(raw.confidence);
  if (!isFinite(conf)) conf = 0;
  if (conf > 1) conf = conf / 100;
  conf = Math.max(0, Math.min(1, conf));
  let problem = clip(raw.problem || "مش واضح", 120);
  let type = allowedTypes.includes(raw.type) ? raw.type : "unknown";
  // تطبيع: رد معناه «مفيش أعراض» = سليمة، مش unknown
  const NO_SYMPTOMS = ["لا توجد أعراض", "لا يوجد أعراض", "مفيش أعراض", "لا أعراض", "بدون أعراض", "لا تظهر أعراض", "سليمة", "صحية", "healthy", "no symptoms"];
  if (type !== "healthy" && conf >= 0.6 && NO_SYMPTOMS.some((k) => problem.toLowerCase().includes(k))) {
    type = "healthy";
    problem = "الورقة سليمة";
  }
  return {
    crop: clip(raw.crop || cropAsked, 60),
    problem: problem,
    type: type,
    confidence: Math.round(conf * 100) / 100,
    visual_signs: signs.map((s) => clip(s, 160)).filter(Boolean).slice(0, 4),
    ...alts(raw),
    needs_another_photo: Boolean(raw.needs_another_photo),
    safe_steps: steps.map((s) => clip(s, 220)).filter(Boolean).slice(0, 5)
  };
}

function parseJsonLoose(text) {
  const t = String(text || "").replace(/```json/gi, "").replace(/```/g, "").trim();
  const a = t.indexOf("{");
  const b = t.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  try {
    return JSON.parse(t.slice(a, b + 1));
  } catch (e) {
    return null;
  }
}

// 2026-12-21: المستخدم طلب إن الحمل كله على جوجل، فالمزوّد الاحتياطي (Workers AI) اتشال من مسار
// التشخيص خلاص: مفيش صورة بتتبعت لأي جهة غير جوجل.
const CHECK_HEALTHY = `
ملاحظة إضافية: الموديل المحلي في الصفحة رجّح إن الورقة سليمة. مهمتك تتأكد من ده: لو فيه أي علامة إصابة (انتفاخ، زغب، بقع، تغيّر لون) اكتب المشكلة، ومتقولش سليمة غير لو الورقة نضيفة فعلًا من غير أي علامة.`;

// القراءة الأساسية: Google Gemini. بيرجع { error } لو فشل (سقف/وقت/خطأ/رد مش مفهوم)
// عشان المسار الرئيسي يحوّل على احتياطي Cloudflare.
async function geminiOnce(env, key, mime, b64, crop, check, lists, timeoutMs, model) {
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent";
  const body = {
    contents: [{
      role: "user",
      parts: [
        { text: promptFor(crop, lists, check) },
        { inline_data: { mime_type: mime, data: b64 } }
      ]
    }],
    generationConfig: {
      temperature: 0.2,
      maxOutputTokens: 900,
      responseMimeType: "application/json",
      responseSchema: SCHEMA
    },
    safetySettings: []
  };
  const ms = timeoutMs;
  const signal = (typeof AbortSignal !== "undefined" && AbortSignal.timeout) ? AbortSignal.timeout(ms) : undefined;
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify(body),
      signal: signal
    });
  } catch (e) {
    const name = String((e && e.name) || "");
    return { error: (name === "TimeoutError" || name === "AbortError") ? "gemini_timeout" : "gemini_unreachable" };
  }
  if (res.status === 429) return { error: "gemini_quota" };
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    return { error: "gemini_http_" + res.status, detail: clip(detail, 200) };
  }
  const data = await res.json().catch(() => null);
  const text = data && data.candidates && data.candidates[0] && data.candidates[0].content &&
    data.candidates[0].content.parts && data.candidates[0].content.parts.map((p) => p.text || "").join("");
  if (!text) return { error: "gemini_empty" };
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    return { error: "gemini_bad_json" };
  }
  const out = enforceEvidence(normalise(parsed, crop));
  out.guide_match = guideMatch(out.problem, lists.book);
  out.provider = "gemini";
  return out;
}

// 503 (زحمة على الموديل) وtimeout وأخطاء الشبكة مؤقتة عادةً: بنعيد محاولة واحدة قبل ما ننزل
// على الموديل الاحتياطي. المحاولة التانية بمهلة أقصر عشان أقصى انتظار كلي يفضل معقول.
// أخطاء بتستاهل نجرب موديل تاني: زحمة (503)، حصة/معدل (429)، موديل مش موجود (404)،
// وقت/شبكة، أو رد مش مفهوم. خطأ في الطلب نفسه (400/401/403) مش هيتحل بموديل تاني.
const GEMINI_RETRYABLE = /^gemini_(quota|http_404|http_429|http_5\d\d|timeout|unreachable|empty|bad_json)$/;

function modelList(env) {
  const raw = String(env.GEMINI_MODELS || "").trim();
  let list = raw ? raw.split(",").map(function (m) { return m.trim(); }).filter(Boolean) : MODELS_DEFAULT.slice();
  if (env.GEMINI_MODEL) list = [env.GEMINI_MODEL].concat(list.filter(function (m) { return m !== env.GEMINI_MODEL; }));
  // 2026-12-23: الموديل الأساسي يفضل الأول دايمًا. lastGoodModel بيرتّب الاحتياطي بس،
  // عشان ما يخليش الـisolate يبدأ بالموديل الأقدم لمجرد إنه نجح مرة.
  const primary = list[0];
  if (lastGoodModel && lastGoodModel !== primary && list.indexOf(lastGoodModel) >= 0) {
    list = [primary, lastGoodModel].concat(list.filter(function (m) { return m !== primary && m !== lastGoodModel; }));
  }
  return list;
}

// 2026-12-23: جوجل بيرجّع 503 على الموديل الأساسي في حوالي نص الطلبات، والكود القديم كان بينزل
// على الموديل الأقدم من أول 503. بقى بيعيد على نفس الموديل بفاصل قصير قبل ما ينزل لغيره،
// ولو الموديلات كلها فشلت بيرجع خطأ واضح للصفحة بدل قراءة ضعيفة.
const RETRY_DELAYS_MS = [1200, 2500];
const ATTEMPTS_FIRST_MODEL = 2; // 2026-12-24: محاولتين بدل ٣ عشان الرد يرجع أسرع (قرار المستخدم)
const ATTEMPTS_OTHER_MODEL = 2;
const BUDGET_MS_DEFAULT = 45000; // مهلة الصفحة ٦٠ ثانية، فبنسيب هامش

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

async function callGemini(env, key, mime, b64, crop, check, lists) {
  const list = modelList(env);
  const tried = [];
  const deadline = Date.now() + (Number(env.GEMINI_BUDGET_MS) || BUDGET_MS_DEFAULT);
  const baseTimeout = Number(env.GEMINI_TIMEOUT_MS) || 15000;
  const retryTimeout = Number(env.GEMINI_RETRY_TIMEOUT_MS) || 12000;
  let lastErr = null;
  let lastModel = null;

  for (let i = 0; i < list.length; i++) {
    const model = list[i];
    const attempts = i === 0 ? ATTEMPTS_FIRST_MODEL : ATTEMPTS_OTHER_MODEL;
    for (let a = 0; a < attempts; a++) {
      const remaining = deadline - Date.now();
      if (remaining < 4000) break;
      const timeoutMs = Math.min(a === 0 ? baseTimeout : retryTimeout, remaining);
      const out = await geminiOnce(env, key, mime, b64, crop, check, lists, timeoutMs, model);
      if (!out.error) {
        lastGoodModel = model;
        out.provider = "gemini";
        out.model = model;
        out.attempts = a + 1;
        out.tried = tried.concat([model]);
        return out;
      }
      lastErr = out;
      lastModel = model;
      tried.push(model + ":" + out.error + (a ? "#" + (a + 1) : ""));
      // 2026-12-23: الأساسي رجّع زحمة (503/مهلة)؟ نصفّر التفضيل عشان الطلب الجاي يبدأ بيه من جديد.
      if (i === 0 && /^gemini_(http_5\d\d|timeout|unreachable)$/.test(out.error)) lastGoodModel = null;
      if (!GEMINI_RETRYABLE.test(out.error)) { out.tried = tried; return out; }
      // الحصة (429) مش هتتحل بإعادة على نفس الموديل: ننزل على اللي بعده على طول.
      if (out.error === "gemini_quota" || out.error === "gemini_http_404") break;
      if (a < attempts - 1) await sleep(RETRY_DELAYS_MS[Math.min(a, RETRY_DELAYS_MS.length - 1)]);
    }
    if (deadline - Date.now() < 4000) break;
  }

  // كل الموديلات فشلت (زحمة/حصة/شبكة): الصفحة لازم تعرض رسالة واضحة، مش قراءة ضعيفة.
  const out = lastErr || { error: "gemini_unreachable" };
  out.model = lastModel;
  out.tried = tried;
  return out;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(origin) });
    }
    if (request.method !== "POST") return json({ error: "method_not_allowed" }, 405, origin);

    // سقف يومي بسيط داخل الـisolate (مش بديل عن سقف الحساب في Google، بس حماية من حلقة غلط في الصفحة)
    const today = new Date().toISOString().slice(0, 10);
    if (today !== dayKey) { dayKey = today; dayCount = 0; ipHits.clear(); }
    if (dayCount >= (Number(env.DAILY_CAP) || DAILY_CAP)) return json({ error: "daily_cap_reached" }, 429, origin);

    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const hour = Math.floor(Date.now() / 3600000);
    const rec = ipHits.get(ip);
    if (rec && rec.hour === hour && rec.n >= (Number(env.PER_IP_HOURLY) || PER_IP_HOURLY)) return json({ error: "rate_limited" }, 429, origin);
    if (!rec || rec.hour !== hour) ipHits.set(ip, { hour: hour, n: 1 });
    else rec.n += 1;

    let form;
    try {
      form = await request.formData();
    } catch (e) {
      return json({ error: "bad_form" }, 400, origin);
    }
    const file = form.get("image");
    const crop = clip(form.get("crop") || "", 40);
    const lists = cropLists(clip(form.get("crop_id") || "", 40), crop);
    lists.answers = readAnswers(form);
    const check = String(form.get("check") || "") === "healthy";
    if (!file || typeof file === "string") return json({ error: "missing_image" }, 400, origin);
    if (!/^image\/(jpeg|png|webp)$/.test(file.type || "")) return json({ error: "bad_type" }, 415, origin);
    if (file.size > MAX_BYTES) return json({ error: "too_large" }, 413, origin);

    const key = env.GEMINI_API_KEY;
    if (!key) return json({ error: "server_not_configured" }, 500, origin);

    const bytes = new Uint8Array(await file.arrayBuffer());
    let b64 = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      b64 += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    b64 = btoa(b64);

    // 1) Gemini أساسي
    let out = null;
    let geminiFail = "";
    let geminiTried = null;
    if (key) {
      out = await callGemini(env, key, file.type, b64, crop, check, lists);
      if (out && out.error) { geminiFail = out.error; geminiTried = out.tried || null; out = null; }
    }

    // 2) كل موديلات جوجل فشلت → مفيش احتياطي تاني. الصفحة بتعرض «مش واضح» + الإرشاد اليدوي على طول.
    if (!out) {
      if (geminiFail === "gemini_quota") return json({ error: "quota_exceeded", tried: geminiTried }, 502, origin);
      return json({ error: "all_models_failed", detail: geminiFail || null, tried: geminiTried }, 502, origin);
    }

    dayCount += 1;
    return json(applyLevel(indexGate(tieBreak(out, lists), lists.book), out.confidence), 200, origin);
  }
};
