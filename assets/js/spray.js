// أجرو مون — نص تنبيه الرش. نفس قاعدة تقييم الرش الموجودة في assets/js/weather.js
// (sprayAdvice) بنفس الحدود بالظبط، عشان الإشعار والصفحة يقولوا نفس الكلام.
// الحدود: ريح > 20 أو مطر >= 50% أو حرارة > 32 أو < 10 = غير مناسب.
//        ريح > 12 أو مطر >= 25% أو حرارة > 30 أو < 12 = على الحد.
//        غير كده = مناسب.
(function (root) {
  "use strict";

  var CONDITIONS = {
    0: "صافي", 1: "صحو", 2: "غائم جزئيًا", 3: "غائم", 45: "شبورة", 48: "شبورة كثيفة",
    51: "رذاذ خفيف", 53: "رذاذ", 55: "رذاذ كثيف", 56: "رذاذ متجمد", 57: "رذاذ متجمد كثيف",
    61: "مطر خفيف", 63: "مطر", 65: "مطر غزير", 66: "مطر متجمد", 67: "مطر متجمد غزير",
    71: "ثلج خفيف", 73: "ثلج", 75: "ثلج كثيف", 77: "حبيبات ثلجية",
    80: "زخات خفيفة", 81: "زخات مطر", 82: "زخات غزيرة",
    85: "زخات ثلجية", 86: "زخات ثلجية كثيفة",
    95: "عاصفة رعدية", 96: "عاصفة رعدية مع برَد", 99: "عاصفة رعدية شديدة"
  };

  function conditionText(code) {
    return CONDITIONS[code] || "حالة غير معروفة";
  }

  function classify(t, wind, rain) {
    if (wind > 20) return { level: "bad", reason: "wind" };
    if (rain >= 50) return { level: "bad", reason: "rain" };
    if (t > 32) return { level: "bad", reason: "hot" };
    if (t < 10) return { level: "bad", reason: "cold" };
    if (wind > 12) return { level: "caution", reason: "wind" };
    if (rain >= 25) return { level: "caution", reason: "rain" };
    if (t > 30) return { level: "caution", reason: "hot" };
    if (t < 12) return { level: "caution", reason: "cold" };
    return { level: "ok", reason: null };
  }

  function notice(t, wind, rain, code) {
    var c = classify(t, wind, rain);
    var head = Math.round(t) + "° " + conditionText(code);
    var tail;
    if (c.level === "ok") {
      tail = "الجو مناسب للرش دلوقتي، الريح هادية ومفيش مطر متوقع.";
    } else if (c.level === "bad") {
      var why =
        c.reason === "wind" ? "الريح نشطة (" + Math.round(wind) + " كم/س)" :
        c.reason === "rain" ? "فرصة مطر " + Math.round(rain) + "%" :
        c.reason === "hot" ? "الحرارة مرتفعة" :
        "الحرارة منخفضة";
      tail = why + "، الأفضل تأجيل الرش.";
    } else {
      var hint =
        c.reason === "wind" ? "راجع سرعة الريح قبل ما تبدأ" :
        c.reason === "rain" ? "فيه احتمال مطر " + Math.round(rain) + "%، راجع قبل ما تبدأ" :
        c.reason === "hot" ? "الحرارة قريبة من الحد الأعلى، راجع قبل ما تبدأ" :
        "الحرارة أقل من المعتاد، راجع قبل ما تبدأ";
      tail = "الجو على الحد، " + hint + ".";
    }
    return head + " · " + tail;
  }

  var api = { classify: classify, notice: notice, conditionText: conditionText };
  if (typeof module === "object" && module.exports) module.exports = api;
  root.AgroMoonSpray = api;
})(typeof self !== "undefined" ? self : this);
