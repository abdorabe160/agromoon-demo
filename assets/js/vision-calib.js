// معايرة قراءة الموديل الخارجي: بتمنع إن اسم عام زي «بقعة بنية» يطلع كتشخيص واثق.
// الدالة نقية (مفيش DOM) عشان تتختبر لوحدها في test/vision/calib-test.js.
(function (root) {
  var SPECIFIC = [
    "بياض", "لفحة", "ندوة", "صدأ", "جرب", "تبقع", "تفحم", "عفن أسود", "عفن رمادى", "عفن أبيض",
    "أنثراكنوز", "انثراكنوز", "ذبول", "تجعد", "تقزم", "تقرح", "تسلخ", "تصمغ", "موت البادرات",
    "عنكبوت", "أكاروس", "اكاروس", "حلم", "من", "تربس", "ذبابة", "دودة", "يرقة", "نيماتودا",
    "فيروس", "بكتيريا", "مغنيسيوم", "حديد", "زنك", "بوتاسيوم", "نيتروجين", "كالسيوم", "منجنيز",
    "سوسة", "بق دقيقى", "بق دقيقي", "قشرية", "قشريه", "جراد", "نطاط", "حفار", "صانعات الأنفاق",
    "لفحة الشمس", "إجهاد مائى", "عطش", "ملوحة", "رياح"
  ];
  var GENERIC_HEAD = [
    "بقع", "بقعة", "بقع بنية", "بقع صفراء", "بقع سوداء", "بقعة بنية", "بقعة صفراء", "بقعة سوداء",
    "عفن", "احمرار", "اصفرار", "تغير لون", "تغيّر لون", "تشوه", "حشرة", "حشرات", "مشكلة",
    "مش واضح", "نقص عنصر", "إجهاد", "اجهاد", "أعراض", "اعراض", "ضرر", "تلف"
  ];

  function norm(s) {
    return String(s == null ? "" : s)
      .replace(/[\u064B-\u0652\u0640]/g, "")
      .replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه")
      .replace(/[«»"'’“”]/g, "")
      .replace(/\s+/g, " ").trim();
  }

  function isGeneric(problem) {
    var p = norm(problem);
    if (!p) return true;
    for (var i = 0; i < SPECIFIC.length; i++) {
      if (p.indexOf(norm(SPECIFIC[i])) >= 0) return false;
    }
    for (var j = 0; j < GENERIC_HEAD.length; j++) {
      var g = norm(GENERIC_HEAD[j]);
      if (p === g || p.indexOf(g) === 0) return true;
    }
    return p.length <= 8;
  }

  // v: {problem, type, confidence, needs_another_photo}
  // opts: {minConf, healthyMin}
  function evaluate(v, opts) {
    v = v || {};
    opts = opts || {};
    var minConf = typeof opts.minConf === "number" ? opts.minConf : 0.45;
    var healthyMin = typeof opts.healthyMin === "number" ? opts.healthyMin : 0.90;
    var raw = Math.max(0, Math.min(1, Number(v.confidence) || 0));
    var type = v.type || "unknown";
    var generic = type !== "healthy" && isGeneric(v.problem);
    var cap = Math.min(minConf - 0.05, 0.40); // سقف أقل من حد «مؤكد» عشان الرسالة تفضل صادقة
    var conf = generic ? Math.min(raw, cap) : raw;
    var needPhoto = Boolean(v.needs_another_photo) || type === "unknown";
    var healthyOk = type === "healthy" && raw >= healthyMin && !v.needs_another_photo;
    var sure = healthyOk || (type !== "healthy" && type !== "unknown" && !generic && conf >= minConf && !v.needs_another_photo);
    return { raw: raw, conf: conf, type: type, generic: generic, needPhoto: needPhoto, sure: sure };
  }

  // نفس OVERRIDES في tools/sync_guide_index.py (بيتأكد منها test/vision/render-vision.test.js): محصول الصفحة ← محاصيل الكتاب.
  var BOOK_CROPS = {
    beet: ["بنجر السكر"], sweetpotato: ["البطاطا"], commonbean: ["الفاصوليا"], palm: ["النخيل"],
    squash: ["الكوسة", "القرع العسلى"], melon: ["الشمام"], cucumber: ["الخيار", "الكانتالوب"]
  };
  // الاسم لازم يطابق اسم الكتاب بالحرف لنفس المحصول. entries = data/treatments.json؛ ما اتحملش = مفيش مطابقة.
  function inBook(entries, cropId, name) {
    entries = entries || [];
    var crops = BOOK_CROPS[cropId] || entries.filter(function (e) { return e.crop === cropId; }).map(function (e) { return e.crop_ar; });
    return entries.some(function (e) { return e.disease === name && crops.indexOf(e.crop_ar) >= 0; });
  }

  // 2026-12-25: الصفحة بتعرض احتمالات بس. العلاج: ثقة عالية + اسم مطابق للكتاب بالحرف، وغير كده «غير مؤكد» (shown = false).
  function decide(v, level, entries, cropId) {
    // رد متعارض أو من غير قراءة ممكن يفضل شايل level القديم.
    if (v.type === "unknown" || v.needs_another_photo) level = "unsure";
    var healthy = v.type === "healthy";
    var treat = level === "high" && !healthy && Boolean(v.index_ok) && inBook(entries, cropId, v.problem);
    var names = level === "unsure" ? [] : [{ name: healthy ? "الورقة سليمة" : v.problem, level: level }].concat(
      (v.alternatives || []).filter(Boolean).slice(0, 2).map(function (a, i) {
        return { name: a, level: (v.alternatives_level || [])[i] || "low" };
      }));
    return { level: level, treat: treat, shown: treat || (healthy && level === "high"), names: names };
  }

  var api = { decide: decide, BOOK_CROPS: BOOK_CROPS, evaluate: evaluate, isGeneric: isGeneric, norm: norm };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.AgroVisionCalib = api;
})(typeof window !== "undefined" ? window : globalThis);
