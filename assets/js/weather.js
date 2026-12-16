// أجرو مون — نموذج توضيحي | لوحة الطقس (Open-Meteo، بدون مفتاح)
(function () {
  "use strict";

  // 27 محافظة — نفس الترتيب اللي في القائمة (assets/js/governorates.js)
  var CITIES = (window.AGRO_GOVERNORATES || []).map(function (g) {
    return { name: g.gov, capital: g.capital, lat: g.lat, lon: g.lon };
  });
  if (!CITIES.length) CITIES = [{ name: "القاهرة", capital: "القاهرة", lat: 30.06263, lon: 31.24967 }];

  var CONDITIONS = {
    0: ["صافٍ", "sun"],
    1: ["صحو بوجه عام", "sun"],
    2: ["غائم جزئيًا", "cloud"],
    3: ["غائم", "cloud"],
    45: ["شبورة", "cloud"],
    48: ["شبورة كثيفة", "cloud"],
    51: ["رذاذ خفيف", "rain"],
    53: ["رذاذ", "rain"],
    55: ["رذاذ كثيف", "rain"],
    56: ["رذاذ متجمد", "rain"],
    57: ["رذاذ متجمد كثيف", "rain"],
    61: ["مطر خفيف", "rain"],
    63: ["مطر", "rain"],
    65: ["مطر غزير", "rain"],
    66: ["مطر متجمد", "rain"],
    67: ["مطر متجمد غزير", "rain"],
    71: ["ثلج خفيف", "rain"],
    73: ["ثلج", "rain"],
    75: ["ثلج كثيف", "rain"],
    77: ["حبيبات ثلجية", "rain"],
    80: ["زخات مطر خفيفة", "rain"],
    81: ["زخات مطر", "rain"],
    82: ["زخات مطر غزيرة", "rain"],
    85: ["زخات ثلجية", "rain"],
    86: ["زخات ثلجية كثيفة", "rain"],
    95: ["عاصفة رعدية", "rain"],
    96: ["عاصفة رعدية مع برَد", "rain"],
    99: ["عاصفة رعدية شديدة مع برَد", "rain"]
  };

  var ICONS = {
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/></svg>',
    cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M7 18h9.5a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.5-1.2A3.9 3.9 0 0 0 7 18z"/></svg>',
    rain: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M7 15h9.5a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.5-1.2A3.9 3.9 0 0 0 7 15z"/><path d="M8 18.5l-.8 2M12 18.5l-.8 2M16 18.5l-.8 2"/></svg>'
  };

  var root = document.getElementById("weather");
  if (!root) return;

  var el = {
    select: document.getElementById("city-select"),
    body: root.querySelector(".weather-body"),
    temp: document.getElementById("w-temp"),
    cond: document.getElementById("w-cond"),
    place: document.getElementById("w-place"),
    hum: document.getElementById("w-hum"),
    wind: document.getElementById("w-wind"),
    rain: document.getElementById("w-rain"),
    advice: document.getElementById("w-advice"),
    icon: document.getElementById("w-icon")
  };
  var timeEl = null;
  if (el.place && el.place.parentNode) {
    timeEl = document.createElement("div");
    timeEl.className = "weather-time";
    timeEl.setAttribute("aria-live", "polite");
    el.place.parentNode.appendChild(timeEl);
  }
  var noteEl = root.querySelector(".weather-note");
  if (noteEl) noteEl.textContent = "بيانات مباشرة من Open-Meteo · التوقيت بتوقيت القاهرة · تجنّب الرش وقت الظهيرة والحر الشديد.";

  var stored = null;
  try { stored = window.localStorage.getItem("agromoon_city"); } catch (e) {}
  var current = 0;
  if (stored !== null && CITIES[stored]) current = Number(stored);
  if (el.select) el.select.value = String(current);

  var token = 0;

  function setAdvice(html, warn) {
    el.advice.className = "weather-advice" + (warn ? " warn" : "");
    el.advice.innerHTML = (warn ? ICONS.rain : ICONS.sun) + "<span>" + html + "</span>";
  }

  function sprayAdvice(t, wind, rain, timeInfo) {
    var timing = window.AgroMoonSpray && window.AgroMoonSpray.sprayTime
      ? window.AgroMoonSpray.sprayTime(timeInfo && timeInfo.currentTime, timeInfo && timeInfo.sunset, t)
      : null;
    if (timing && timing.forbidden) {
      var sunsetText = timing.sunsetLabel ? " (الغروب " + timing.sunsetLabel + " بتوقيت القاهرة)" : "";
      setAdvice("الحرارة " + Math.round(t) + "° في وقت الظهيرة، والرش هيتطاير ويتحرق" + sunsetText +
        ". يفضّل تأجيل الرش لبعد المغرب أو لبكرة الصبح.", true);
      return;
    }

    var reasons = [];
    var caution = [];
    var bad = false;

    if (wind > 20) { reasons.push("الرياح نشطة (" + Math.round(wind) + " كم/س) والرش سيتطاير"); bad = true; }
    else if (wind > 12) { caution.push("رياح متوسطة (" + Math.round(wind) + " كم/س)"); }

    if (rain >= 50) { reasons.push("فرصة الأمطار " + '<span dir="ltr">' + Math.round(rain) + "%</span> وقد يُغسل المحلول"); bad = true; }
    else if (rain >= 25) { caution.push("فرصة أمطار " + '<span dir="ltr">' + Math.round(rain) + "%</span>"); }

    if (t > 32) { reasons.push("الحرارة مرتفعة (" + Math.round(t) + "°) والرش سيتبخر سريعًا"); bad = true; }
    else if (t > 30) { caution.push("الحرارة قريبة من الحد الأعلى"); }
    else if (t < 10) { reasons.push("الحرارة منخفضة (" + Math.round(t) + "°) وامتصاص الورقة بطيء"); bad = true; }
    else if (t < 12) { caution.push("الجو بارد نسبيًا"); }

    if (bad) {
      setAdvice("الأفضل تأجيل الرش الآن: " + reasons.join("، ") + ".", true);
      return;
    }
    if (caution.length) {
      setAdvice("الرش ممكن مع حذر: " + caution.join("، ") + ". جرّب مساحة صغيرة أولًا وراقب الورق.", true);
      return;
    }
    setAdvice("الظروف مناسبة للرش الآن من ناحية الطقس. التزم بملصق المستحضر وتجنب فترة المنع اليومية.", false);
  }

  function fail() {
    root.classList.remove("is-loading");
    root.classList.add("is-failed");
    if (el.body) el.body.style.display = "none";
    var note = root.querySelector(".weather-fallback");
    if (!note) {
      note = document.createElement("p");
      note.className = "weather-fallback";
      root.insertBefore(note, root.querySelector(".weather-note"));
    }
    note.textContent = "بيانات الطقس غير متاحة الآن. جرّب تحديث الصفحة أو اختر مدينة أخرى.";
  }

  function render(data, city) {
    var cur = data.current || {};
    var daily = data.daily || {};
    var t = typeof cur.temperature_2m === "number" ? cur.temperature_2m : null;
    if (t === null) return fail();

    var code = cur.weather_code;
    var info = CONDITIONS[code] || ["حالة غير معروفة", "cloud"];
    var rainProb = (daily.precipitation_probability_max || [])[0];
    if (typeof rainProb !== "number") rainProb = 0;
    var wind = typeof cur.wind_speed_10m === "number" ? cur.wind_speed_10m : 0;
    var hum = typeof cur.relative_humidity_2m === "number" ? cur.relative_humidity_2m : null;
    var currentTime = typeof cur.time === "string" ? cur.time : "";
    var sunset = daily.sunset && daily.sunset.length ? daily.sunset[0] : "";

    root.classList.remove("is-loading");
    if (el.body) el.body.style.display = "";
    var stale = root.querySelector(".weather-fallback");
    if (stale) stale.remove();

    el.temp.innerHTML = Math.round(t) + '<span>°</span>';
    el.cond.textContent = info[0];
    el.place.textContent = city.name;
    if (timeEl) {
      var cairoClock = window.AgroMoonSpray && window.AgroMoonSpray.sprayTime
        ? window.AgroMoonSpray.sprayTime(currentTime, sunset).cairoTime
        : "";
      timeEl.textContent = cairoClock ? "بتوقيت القاهرة: " + cairoClock : "التوقيت المحلي للقاهرة";
    }
    if (el.icon) el.icon.innerHTML = ICONS[info[1]];
    el.hum.innerHTML = hum === null ? "—" : '<span dir="ltr">' + Math.round(hum) + "%</span>";
    el.wind.innerHTML = '<span dir="ltr">' + Math.round(wind) + "</span> كم/س";
    el.rain.innerHTML = '<span dir="ltr">' + Math.round(rainProb) + "%</span>";

    sprayAdvice(t, wind, rainProb, { currentTime: currentTime, sunset: sunset });
  }

  function load(idx) {
    var city = CITIES[idx];
    if (!city) return;
    current = idx;
    var my = ++token;
    root.classList.add("is-loading");
    root.classList.remove("is-failed");

    var url = "https://api.open-meteo.com/v1/forecast" +
      "?latitude=" + city.lat + "&longitude=" + city.lon +
      "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code" +
      "&daily=precipitation_probability_max,sunrise,sunset&forecast_days=1&timezone=Africa%2FCairo";

    fetch(url, { headers: { Accept: "application/json" } })
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (data) {
        if (my !== token) return;
        render(data, city);
      })
      .catch(function () {
        if (my !== token) return;
        fail();
      });
  }

  function loadPlace(place) {
    if (!place || typeof place.lat !== "number") return load(current);
    var my = ++token;
    root.classList.add("is-loading");
    root.classList.remove("is-failed");
    var url = "https://api.open-meteo.com/v1/forecast" +
      "?latitude=" + place.lat + "&longitude=" + place.lon +
      "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code" +
      "&daily=precipitation_probability_max,sunrise,sunset&forecast_days=1&timezone=Africa%2FCairo";
    fetch(url, { headers: { Accept: "application/json" } })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (my !== token) return;
        render(data, { name: place.name });
      })
      .catch(function () { if (my === token) fail(); });
  }

  function placeOption(place) {
    if (!el.select) return;
    for (var i = 0; i < CITIES.length; i++) {
      if (CITIES[i].name === place.name || CITIES[i].capital === place.name) {
        el.select.value = String(i); return;
      }
    }
    var opt = document.createElement("option");
    opt.value = "-1";
    opt.textContent = place.name + " — موقعك";
    el.select.insertBefore(opt, el.select.firstChild);
    el.select.value = "-1";
  }

  if (el.select) {
    el.select.addEventListener("change", function () {
      var idx = Number(el.select.value);
      if (!(idx >= 0 && idx < CITIES.length)) return;
      var picked = { name: CITIES[idx].name, lat: CITIES[idx].lat, lon: CITIES[idx].lon };
      if (window.AgroMoonPlace) window.AgroMoonPlace.setManual(picked);
      load(idx);
    });
  }

  // المكان: اختياري المحفوظ ← كاش الجلسة ← IP ← GPS ← القاهرة
  if (window.AgroMoonPlace) {
    window.AgroMoonPlace.resolve(function (place) {
      placeOption(place);
      loadPlace(place);
    });
  } else {
    load(current);
  }
})();
