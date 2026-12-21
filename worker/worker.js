// أجرو مون — قراءة احتياطية بموديل رؤية خارجي (Google Gemini)
// بيستقبل multipart/form-data: image (ملف صورة) + crop (اسم المحصول بالعربي)
// وبيرجع JSON بالمخطط الثابت اللي الصفحة بتفهمه.
//
// المفتاح بيبقى secret في الـWorker:  wrangler secret put GEMINI_API_KEY
// مفيش أي مفتاح في الكود ولا في الريبو.

// فهرس أمراض المحصول من دليل لجنة المبيدات (data/treatments.json) — نسخة مصغّرة جوّه الـWorker
// عشان بوابة الفهرس تشتغل حتى لو الصفحة مبعتناش قائمة المرشحين.
const GUIDE_INDEX = {"القمح":["المن","التفحم السائب فى القمح","البياض الدقيقى فى القمح","الصدأ الأصفر المخطط"],"الفول البلدي":["المن","العنكبوت الأحمر","التبقع البني"],"الطماطم":["الذبابة البيضاء","المن","دودة ورق القطن","العنكبوت الأحمر","الندوة المبكرة البدرية","الندوة المتأخرة","حشرة توتا أبسليوتا","ديدان ثمار الطماطم","صانعات الأنفاق (جنس ليرومايزا)","أعفان الثمار","أعفان الجذور وموت البادرات","البياض الدقيقى","أمراض التربة","نيماتودا تعقد الجذور"],"البطاطس":["الحفار","الذبابة البيضاء","المن","دودة درنات البطاطس (فى الحقل)","دودة ورق القطن","العنكبوت الأحمر","القشرة السوداء (فطريات التربة)","أعفان الجذور وموت البادرات","الذبول الفيوزاريومى","العفن الابيض الاسكليوتينى","العفن الجاف","الندوة المبكرة البدرية","الندوة المتأخرة","نيماتودا تعقد الجذور"],"الفلفل":["التربس","الذبابة البيضاء","المن","دودة ورق القطن","العنكبوت الأحمر","البياض الدقيقى"],"الخيار":["الذبابة البيضاء","المن","دودة ورق القطن","صانعات الأنفاق","العنكبوت الأحمر","أعفان الثمار","أعفان الجذور وموت البادرات","البياض الدقيقى","البياض الزغبى","لفحة الساق الصمغية"],"العنب":["البق الدقيقي","ذباب الفاكهة","التربس","دودة ثمار العنب","العنكبوت الأحمر","أعفان الثمار","البياض الدقيقى","البياض الزغبى","نيماتودا تعقد الجذور"],"البصل":["التربس","البياض الزغبى","العفن الأبيض","اللطعة الأرجوانية","مرض الجذر القرنفلى"],"الثوم":["التربس","أكاروس جفاف رؤوس الثوم","البياض الزغبى","مرض الصدأ فى الثوم"],"الباذنجان":["العفن الرمادى","الذبابة البيضاء"],"البطيخ":["العنكبوت الأحمر","البياض الزغبى","لفحة الساق الصمغية"],"الفراولة":["دودة ورق القطن","أعفان الثمار","البياض الدقيقى","مرض عفن الجذور","تبقع الأوراق","العنكبوت الأحمر"],"الذرة الشامية":["دودة الحشد الخريفية","الدودة القارضة","دودة ورق القطن","ثاقبات الذرة","أعفان الجذور وموت البادرات"],"الأرز":["اللفحة","الديدان الدموية (فى الأرز المشتل)","التفحم الكاذب","عفن القدم واستطالة البادرات (الباكنا)","ابياض القمه النيماتودى"],"القطن":["الذبابة البيضاء","المن","الإحفار","الدبابة البيضاء","دودة ورق القطن (فقس حديث)","دودة ورق القطن","ديدان اللوز","العنكبوت الأحمر","أعفان الجذور وموت البادرات"],"قصب السكر":["دودة القصب الكبرى"],"الموز":["نيماتودا تعقد الجذور"],"الموالح":["الحشرات القشرية","ذباب الفاكهة","صانعات الأنفاق","أكاروس الموالح البنى","أكاروس الموالح الأحمر","أكاروس صدأ الموالح","الأشنات","التصمغ","أعفان الثمار بعد الجمع","نيماتودا التدهور البطئ (في الأشجار المثمرة)","نيماتودا التدهور البطئ (في الغرس الحديث)","عفن السرة (البرتقال)"],"المانجو":["البق الدقيقى","الحشرات القشرية","ذباب الفاكهة","البياض الدقيقى","لفحة الأزهار الأنثراكنوز","العفن الهبابى"],"البامية":["دودة اللوز الشوكية","دودة ورق القطن","الذبابة البيضاء","العنكبوت الأحمر","نيماتودا تعقد الجذور"],"الكوسة":["نيماتودا تعقد الجذور","الذبابة البيضاء","البياض الدقيقى"],"القرع العسلى":["البياض الدقيقى","البياض الزغبى"],"كوسة اللب":["دودة ورق القطن"],"بطيخ اللب":["المن","دودة ورق القطن","الذبابة البيضاء","العنكبوت الأحمر","البياض الدقيقى","لفحة الساق الصمغية","البياض الزغبى"],"الشمام":["البياض الدقيقى","لفحة الساق الصمغية"],"الكانتالوب":["دودة ورق القطن","الذبابة البيضاء","ذباب المقات","العنكبوت الأحمر","البياض الدقيقى","البياض الزغبى","أعفان الجذور وموت البادرات","لفحة الساق الصمغية"],"الشهد":["الذبابة البيضاء","البياض الدقيقى","البياض الزغبى"],"الفاصوليا":["صانعات الأنفاق","المن","العنكبوت الأحمر","الصدأ","تبقع الأوراق","أعفان الجذور وموت البادرات"],"الكرنب":["دودة ورق القطن","الذبابة البيضاء","المن","أبو دقيق الكرنب","الفراشة ذات الظهر الماسى","العنكبوت الأحمر","البياض الزغبى","البياض الدقيقى","أعفان الجذور وموت البادرات"],"القرنبيط":["دودة ورق القطن","الذبابة البيضاء","العفن الأبيض الأسكلروتينى"],"الخرشوف":["دودة ورق القطن"],"السبانخ":["دودة ورق القطن"],"الزراعات المحمية":["نيماتودا التربة (معقمات)","نيماتودا التربة (مكافحة)"],"المسطحات الخضراء":["آفات المسطحات الخضراء","تبقع أوراق"],"النخيل":["سوسة النخيل الحمراء","أكاروس غبار النخيل"],"نخيل السايكس":["ابو دقيق السايكس"],"الزيتون":["الحشرات القشرية","دودة أوراق الزيتون","تبقع الأوراق"],"الجوافة":["الحشرة القشرية الرخوة (البولفيناريا)","المن","حلم صدأ أوراق الجوافة","الحلم المبطط على ثمار الجوافة","تبقع الأوراق"],"الرمان":["المن","البق الدقيقي","أبو دقيق الرمان"],"التفاح":["حفار ساق التفاح","من التفاح الصوفى","الأكاروس الأحمر الأوروبى (البيض الشتوى)","الأكاروس الأحمر الأوروبى (الأطوار المتحركة)","العنكبوت الأحمر","البياض الدقيقى","الجرب"],"الكمثرى":["الحشرات القشرية","الأشنات","اللفحة النارية"],"الخوخ":["ذباب الفاكهة","العنكبوت الأحمر","البياض الدقيقى","العفن البنى","صدأ الخوخ","تجعد أوراق الخوخ"],"المشمش":["البياض الدقيقى"],"الحبوب المخزونة":["حشرات الحبوب المخزونة"],"التمور المخزونة":["حشرات التمور المخزونة"],"القواقع":["القواقع"],"بنجر السكر":["خنفساء البنجر السلحفائية","دودة ورق القطن","صانعات الأنفاق","ذبابة أوراق البنجر","تبقع الأوراق","نيماتودا تعقد الجذور"],"البرسيم":["دودة ورق القطن"],"الكركدية":["البياض الدقيقى"],"الفول السودانى":["العنكبوت الأحمر","أعفان الجذور وموت البادرات","تبقع الأوراق","أعفان الثمار","نيماتودا تعقد الجذور"],"السمسم":["العفن الفحمى","أعفان الجذور وموت البادرات"],"دوار الشمس":["البياض الدقيقى","أعفان الجذور وموت البادرات"],"فول الصويا":["العنكبوت الأحمر"],"البطاطا":["دودة ورق القطن","الذبابة البيضاء","العنكبوت الأحمر","أعفان الجذور"],"الجزر":["العنكبوت الأحمر","البياض الدقيقى","نيماتودا تعقد الجذور"],"اللفت":["المن"],"اللوبيا":["المن","دودة قرون اللوبيا","الذبابة البيضاء","العنكبوت الأحمر"],"البسلة":["دودة ورق القطن","البياض الدقيقى","الصدأ","لفحة الأسكوكيتا"],"البروكلى":["ابو دقيق الكرنب","دودة ورق القطن"],"الخس":["دودة ورق القطن"],"المبانى فى الريف والحضر":["النمل الأبيض"],"الحقول والمزارع وحدائق الفاكهة":["الفئران"]};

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
    safe_steps: { type: "array", items: { type: "string" } }
  },
  required: ["crop", "problem", "type", "confidence", "visual_signs", "needs_another_photo", "safe_steps"]
};

const CANDS_BLOCK = `
قائمة أسماء الأمراض والآفات المسجلة للمحصول ده في دليل التوصيات (اختار منها لو ممكن):
%LIST%
`;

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
- problem = الاسم المختار. alternatives = أقرب ٢ إلى ٣ أسماء تانية لنفس المحصول مرتبة بالأقرب.
- لو مفيش اسم بيطابق العلامات: type=unknown، problem="مش واضح"، confidence أصغر من 0.3، needs_another_photo=true.
- confidence: من 0.85 لـ0.95 لو فيه علامتين مميزتين واضحتين أو أكتر؛ من 0.65 لـ0.8 لعلامة قوية واحدة؛ من 0.45 لـ0.6 لو العلامات موحية بس؛ أقل من 0.45 يعني مش متأكد — وساعتها حوّلها لـ«مش واضح».
- visual_signs: من ٢ لـ٤ نقاط من الصورة نفسها، وفيها العلامة اللي بتحسم الاسم.
- safe_steps: من ٢ لـ٥ خطوات آمنة عملية. ممنوع أي اسم مبيد أو جرعة أو مادة كيميائية؛ قل «راجع مهندس زراعي أو ملصق العبوة».
- crop: المحصول اللي شايفه فعلًا في الصورة.

## قواعد تفريق مهمة
- للعنب: انتفاخات على السطح العلوي وتحت الورقة زغب أبيض أو لبني كثيف = أكاروس الحلم (pest). بقع صفراء باهتة على العلوي مع زغب رمادي أو أبيض على السفلي = البياض الزغبي (fungal). الاتنين مش سليمة.
- احمرار أو اصفرار بين العروق من غير بقع ولا نقط سودا ≠ عفن أسود؛ ده فيروس التفاف أو نقص بوتاسيوم أو شيخوخة — واذكر إن التأكيد محتاج فحص أو مهندس.
- أي تغيّر لون منتشر بين العروق ≠ بقعة مرضية. البقعة ليها حدود وحافة.
%CHECK%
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

function promptFor(crop, candidates, check) {
  // التسمية حرة: قائمة مرشحين الدليل مبقتش تتقال للموديل عشان متجبرهوش يختار اسم مش مطابق.
  const cands = "";
  return PROMPT.replace("%CROP%", crop || "غير محدد")
    .replace("%CANDS%", cands)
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
function indexGate(out, candidates) {
  if (!out || out.error) return out;
  if (out.type === "healthy") return out;
  const list = Array.isArray(candidates) ? candidates.filter(Boolean) : [];
  if (!list.length) return out; // الصفحة مبعتتش فهرس المحصول — مفيش مطابقة تتعمل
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
    alternatives: (Array.isArray(raw.alternatives) ? raw.alternatives : []).map((x) => clip(x, 60)).filter(Boolean).slice(0, 3),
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

// مزوّد بديل بدون مفتاح: Workers AI على نفس حساب كلاودفلير (binding اسمه AI).
const CHECK_HEALTHY = `
ملاحظة إضافية: الموديل المحلي في الصفحة رجّح إن الورقة سليمة. مهمتك تتأكد من ده: لو فيه أي علامة إصابة (انتفاخ، زغب، بقع، تغيّر لون) اكتب المشكلة، ومتقولش سليمة غير لو الورقة نضيفة فعلًا من غير أي علامة.`;

async function callWorkersAI(env, mime, b64, crop, check, candidates) {
  const model = env.CF_VISION_MODEL || "@cf/meta/llama-3.2-11b-vision-instruct";
  const res = await env.AI.run(model, {
    messages: [{
      role: "user",
      content: [
        { type: "text", text: promptFor(crop, candidates, check) + "\n\nرجّع JSON فقط بالمفاتيح: crop, problem, type, confidence, visual_signs, needs_another_photo, safe_steps." },
        { type: "image_url", image_url: { url: "data:" + mime + ";base64," + b64 } }
      ]
    }],
    max_tokens: 900
  });
  // Workers AI بيرجع response كنص عادةً، وبعض الموديلات بترجعه object جاهز. قبل كده الرد object كان بيضيع
  // ويطلع "bad_json" للزائر (اتقاست 2 من 13 صورة في تقييم 18 ديسمبر).
  const raw = res && (res.response !== undefined ? res.response : (res.result !== undefined ? res.result : res.description));
  let parsed = null;
  if (raw && typeof raw === "object") {
    parsed = (raw.problem || raw.crop || raw.type) ? raw : parseJsonLoose(JSON.stringify(raw));
  } else {
    parsed = parseJsonLoose(raw);
  }
  if (!parsed) return { error: "bad_json", raw: clip(typeof raw === "string" ? raw : JSON.stringify(raw || ""), 300) };
  const out = normalise(parsed, crop);
  out.guide_match = guideMatch(out.problem, candidates);
  return out;
}

// القراءة الأساسية: Google Gemini. بيرجع { error } لو فشل (سقف/وقت/خطأ/رد مش مفهوم)
// عشان المسار الرئيسي يحوّل على احتياطي Cloudflare.
async function geminiOnce(env, key, mime, b64, crop, check, candidates, timeoutMs, model) {
  const url = "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent";
  const body = {
    contents: [{
      role: "user",
      parts: [
        { text: promptFor(crop, candidates, check) },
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
  out.guide_match = guideMatch(out.problem, candidates);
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
  if (lastGoodModel && list.indexOf(lastGoodModel) >= 0) {
    list = [lastGoodModel].concat(list.filter(function (m) { return m !== lastGoodModel; }));
  }
  return list;
}

// ميزانية الانتظار الكلية لجوجل ~٣٥ ثانية (١٥ + ١٢ + ٨) عشان مهلة الصفحة (٦٠ ثانية) تفضل مريحة.
async function callGemini(env, key, mime, b64, crop, check, candidates) {
  const list = modelList(env);
  const tried = [];
  const timeouts = [Number(env.GEMINI_TIMEOUT_MS) || 15000, Number(env.GEMINI_RETRY_TIMEOUT_MS) || 12000];
  for (let i = 0; i < list.length; i++) {
    const model = list[i];
    const out = await geminiOnce(env, key, mime, b64, crop, check, candidates, timeouts[Math.min(i, timeouts.length - 1)], model);
    if (!out.error) {
      lastGoodModel = model;
      out.model = model;
      out.tried = tried.concat([model]);
      return out;
    }
    tried.push(model + ":" + out.error);
    if (!GEMINI_RETRYABLE.test(out.error)) { out.tried = tried; return out; }
  }
  // محاولة أخيرة قصيرة على آخر موديل في القائمة قبل التحويل للاحتياطي.
  const last = list[list.length - 1];
  await new Promise(function (r) { setTimeout(r, 500); });
  const finalTry = await geminiOnce(env, key, mime, b64, crop, check, candidates, 8000, last);
  if (!finalTry.error) {
    lastGoodModel = last;
    finalTry.model = last;
    finalTry.tried = tried.concat([last]);
    return finalTry;
  }
  tried.push(last + ":" + finalTry.error);
  finalTry.tried = tried;
  return finalTry;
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
    let candidates = [];
    try { candidates = JSON.parse(clip(form.get("candidates") || "", 2000) || "[]"); } catch (e) { candidates = []; }
    if (!Array.isArray(candidates)) candidates = [];
    if (!candidates.length) {
      const key = normAr(crop);
      for (const c of Object.keys(GUIDE_INDEX)) { if (normAr(c) === key) { candidates = GUIDE_INDEX[c].slice(0, 60); break; } }
    }
    const check = String(form.get("check") || "") === "healthy";
    if (!file || typeof file === "string") return json({ error: "missing_image" }, 400, origin);
    if (!/^image\/(jpeg|png|webp)$/.test(file.type || "")) return json({ error: "bad_type" }, 415, origin);
    if (file.size > MAX_BYTES) return json({ error: "too_large" }, 413, origin);

    const key = env.GEMINI_API_KEY;
    const hasCF = Boolean(env.AI);
    if (!key && !hasCF) return json({ error: "server_not_configured" }, 500, origin);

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
      out = await callGemini(env, key, file.type, b64, crop, check, candidates);
      if (out && out.error) { geminiFail = out.error; geminiTried = out.tried || null; out = null; }
    }

    // 2) فشل Gemini (سقف/وقت/خطأ/رد مش مفهوم) → احتياطي Workers AI بنفس الصورة ونفس الـprompt
    if (!out && hasCF) {
      try {
        out = await callWorkersAI(env, file.type, b64, crop, check, candidates);
      } catch (e) {
        return json({ error: "upstream_error", detail: clip(String((e && e.message) || e), 160), gemini: geminiFail || null }, 502, origin);
      }
      if (out && out.error) return json({ error: out.error, gemini: geminiFail || null }, 502, origin);
      if (out) { out.provider = "cloudflare"; out.fallback_from = geminiFail || null; out.tried = geminiTried; }
    }
    if (!out) {
      const code = geminiFail === "gemini_quota" ? "quota_exceeded" : (geminiFail || "upstream_error");
      return json({ error: code }, 502, origin);
    }

    dayCount += 1;
    return json(indexGate(out, candidates), 200, origin);
  }
};
