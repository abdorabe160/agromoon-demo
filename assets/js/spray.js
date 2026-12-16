// أجرو مون — قاعدة وقت الرش والطقس، مشتركة بين بطاقة الجو والإشعار.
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

  function clockMinutes(value) {
    var match = String(value || "").match(/(?:T|^)(\d{1,2}):(\d{2})/);
    if (!match) return null;
    var hour = Number(match[1]);
    var minute = Number(match[2]);
    return hour >= 0 && hour < 24 && minute >= 0 && minute < 60 ? hour * 60 + minute : null;
  }

  function cairoMinutesNow() {
    try {
      var text = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Cairo", hour: "2-digit", minute: "2-digit", hourCycle: "h23"
      }).format(new Date());
      return clockMinutes(text);
    } catch (e) {
      return null;
    }
  }

  function formatClock(minutes) {
    if (minutes === null || minutes === undefined) return "";
    var hour = Math.floor(minutes / 60) % 24;
    var minute = minutes % 60;
    var number = new Intl.NumberFormat("ar-EG", { useGrouping: false, minimumIntegerDigits: 2 });
    var hour12 = hour % 12 || 12;
    return number.format(hour12) + ":" + number.format(minute) + (hour < 12 ? " صباحًا" : " مساءً");
  }

  // منع الرش من الظهر للغروب مش قاعدة مطلقة: مشكلته الحرارة والتبخر،
  // فبيتطبق بس لما الحرارة تعدي الحد. في الشتا الظهر مش سبب لتأجيل الرش.
  var MIDDAY_HOT = 30;

  function sprayTime(currentTime, sunsetTime, temperature) {
    var now = clockMinutes(currentTime);
    if (now === null) now = cairoMinutesNow();
    var sunset = clockMinutes(sunsetTime);
    var midday = now !== null && now >= 12 * 60 && (sunset === null || now < sunset);
    var hot = typeof temperature === "number" && temperature > MIDDAY_HOT;
    return {
      current: now,
      sunset: sunset,
      midday: midday,
      hot: hot,
      forbidden: midday && hot,
      cairoTime: formatClock(now),
      sunsetLabel: formatClock(sunset)
    };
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

  function notice(t, wind, rain, code, timeInfo) {
    var c = classify(t, wind, rain);
    var timing = sprayTime(timeInfo && timeInfo.currentTime, timeInfo && timeInfo.sunset, t);
    var head = Math.round(t) + "° " + conditionText(code);
    var tail;
    if (timing.forbidden) {
      tail = "الحرارة " + Math.round(t) + "° في وقت الظهيرة، والرش هيتطاير ويتحرق" +
        (timing.sunsetLabel ? " قبل الغروب (" + timing.sunsetLabel + " بتوقيت القاهرة)" : "") +
        ". يفضّل تأجيل الرش لبعد المغرب أو لبكرة الصبح.";
    } else if (c.level === "ok") {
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
        c.reason === "wind" ? "الريح متوسطة" :
        c.reason === "rain" ? "فيه احتمال مطر " + Math.round(rain) + "%" :
        c.reason === "hot" ? "الحرارة قريبة من الحد الأعلى" :
        "الحرارة أقل من المعتاد";
      tail = "الجو على الحد، " + hint + ".";
    }
    return head + " · " + tail;
  }

  var api = { classify: classify, notice: notice, conditionText: conditionText, sprayTime: sprayTime, formatClock: formatClock };
  if (typeof module === "object" && module.exports) module.exports = api;
  root.AgroMoonSpray = api;
})(typeof self !== "undefined" ? self : this);
