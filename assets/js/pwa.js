// أجرو مون — نموذج توضيحي | تسجيل الـ service worker + دعوة التثبيت بهدوء
(function () {
  "use strict";

  var KEY = "agromoon_install_dismissed";
  var QUIET_DAYS = 14;

  var script = document.currentScript;
  var swUrl = (script && script.getAttribute("data-sw")) || "sw.js";
  var bar = document.getElementById("install-bar");
  var goBtn = document.getElementById("install-go");
  var laterBtn = document.getElementById("install-later");
  var deferred = null;

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register(swUrl, { scope: "./" }).catch(function () {
        /* التسجيل بيفشل بهدوء — الموقع بيفضل شغال عادي */
      });
    });
  }

  function dismissedRecently() {
    try {
      var t = Number(window.localStorage.getItem(KEY)) || 0;
      return Date.now() - t < QUIET_DAYS * 24 * 60 * 60 * 1000;
    } catch (e) {
      return false;
    }
  }

  function hide() {
    if (bar) bar.hidden = true;
    document.body.classList.remove("has-install-bar");
  }

  function show() {
    if (!bar || dismissedRecently()) return;
    bar.hidden = false;
    document.body.classList.add("has-install-bar");
  }

  // كروم/أندرويد: بيبعت الحدث لما الموقع يبقى قابل للتثبيت
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferred = e;
    // مش على طول عند التحميل — بنستنى شوية والمستخدم يبقى اتفرج على الصفحة
    window.setTimeout(show, 6000);
  });

  if (goBtn) {
    goBtn.addEventListener("click", function () {
      if (!deferred) return;
      deferred.prompt();
      var choice = deferred.userChoice;
      deferred = null;
      hide();
      if (choice && choice.then) {
        choice.then(function () {}).catch(function () {});
      }
    });
  }

  if (laterBtn) {
    laterBtn.addEventListener("click", function () {
      try { window.localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
      hide();
    });
  }

  window.addEventListener("appinstalled", function () {
    try { window.localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
    hide();
  });

  // آيفون/آيباد: مفيش beforeinstallprompt، فبنشرح خطوات المشاركة بهدوء
  var standalone = (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
    window.navigator.standalone === true;
  var isIOS = /iPad|iPhone|iPod/.test(window.navigator.userAgent);
  if (bar && isIOS && !standalone && !dismissedRecently()) {
    var line = bar.querySelector(".install-text span");
    if (line) line.textContent = "على الآيفون: زرار المشاركة ← إضافة إلى الشاشة الرئيسية.";
    if (goBtn) goBtn.hidden = true;
    window.setTimeout(show, 6000);
  }
})();

/* ---- تنبيهات OneSignal: زرار في الصفحة، مفيش طلب إذن على التحميل ---- */
(function () {
  var card = document.getElementById("notify-card");
  if (!card) return;
  var go = document.getElementById("notify-go");
  var off = document.getElementById("notify-off");
  var state = document.getElementById("notify-state");

  function paint(OS) {
    card.hidden = false;
    var perm = (window.Notification && window.Notification.permission) || "default";
    var optedIn = !!(OS && OS.User && OS.User.PushSubscription && OS.User.PushSubscription.optedIn);
    if (perm === "denied") {
      if (state) state.textContent = "التنبيهات مرفوضة من إعدادات المتصفح للموقع ده. لو حابب تفعّلها، اسمح بالإشعارات من إعدادات الموقع.";
      if (go) go.hidden = true;
      if (off) off.hidden = true;
      return;
    }
    if (perm === "granted" && optedIn) {
      if (state) state.textContent = "التنبيهات شغّالة كل ١٠ دقايق على الجهاز ده والتطبيق مفتوح. تقدر توقفها في أي وقت.";
      if (go) go.hidden = true;
      if (off) off.hidden = false;
      return;
    }
    if (go) { go.hidden = false; go.disabled = false; }
    if (off) off.hidden = true;
  }

  window.OneSignalDeferred = window.OneSignalDeferred || [];
  window.OneSignalDeferred.push(function (OneSignal) {
    paint(OneSignal);
    try {
      OneSignal.Notifications.addEventListener("permissionChange", function () { paint(OneSignal); });
      OneSignal.User.PushSubscription.addEventListener("change", function () { paint(OneSignal); });
    } catch (e) {}
  });

  if (go) {
    go.addEventListener("click", function () {
      go.disabled = true;
      // إذن المتصفح نفسه — التنبيه المحلي كل 10 دقايق بيعتمد عليه
      if (window.Notification && window.Notification.permission === "default") {
        try { window.Notification.requestPermission(); } catch (e) {}
      }
      window.OneSignalDeferred.push(async function (OneSignal) {
        try { await OneSignal.Notifications.requestPermission(); } catch (e) {}
        go.disabled = false;
        paint(OneSignal);
      });
    });
  }
  if (off) {
    off.addEventListener("click", function () {
      window.OneSignalDeferred.push(async function (OneSignal) {
        try { await OneSignal.User.PushSubscription.optOut(); } catch (e) {}
        paint(OneSignal);
      });
    });
  }
})();


/* ---- تنبيه الجو كل 10 دقايق + وسم المدينة للمشترك في OneSignal ---- */
(function () {
  if (!("serviceWorker" in navigator)) return;
  var state = document.getElementById("notify-state");
  var goBtn = document.getElementById("notify-go");

  // نفس الست مدن وبنفس الترتيب اللي في assets/js/weather.js
  var CITIES = [
    { name: "القاهرة", lat: 30.0444, lon: 31.2357 },
    { name: "الإسكندرية", lat: 31.2001, lon: 29.9187 },
    { name: "طنطا", lat: 30.7865, lon: 31.0004 },
    { name: "المنصورة", lat: 31.0409, lon: 31.3785 },
    { name: "أسيوط", lat: 27.1809, lon: 31.1837 },
    { name: "الأقصر", lat: 25.6872, lon: 32.6396 }
  ];

  function city() {
    var i = 0;
    try {
      var v = window.localStorage.getItem("agromoon_city");
      if (v !== null) i = Number(v);
    } catch (e) {}
    if (!(i >= 0 && i < CITIES.length)) i = 0;
    return CITIES[i];
  }

  // الوسم بيتبع اختيار الزائر — ولو مفيش اختيار، القاهرة
  function syncCityTag() {
    window.OneSignalDeferred = window.OneSignalDeferred || [];
    window.OneSignalDeferred.push(function (OneSignal) {
      try {
        OneSignal.User.addTag("city", city().name);
      } catch (e) {}
    });
  }

  function hhmm() {
    try {
      return new Date().toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit" });
    } catch (e) {
      return new Date().toTimeString().slice(0, 5);
    }
  }

  function tick(force) {
    navigator.serviceWorker.ready.then(function (reg) {
      var sw = reg.active || navigator.serviceWorker.controller;
      if (!sw) return;
      var ch = new MessageChannel();
      ch.port1.onmessage = function (ev) {
        var d = ev.data || {};
        if (d.error) return;
        var r = d.result || {};
        if (!r.shown) return;
        if (state && goBtn && goBtn.hidden) {
          state.textContent = "آخر تنبيه بالجو اتبعت " + hhmm() + " · الجاي بعد ١٠ دقايق";
        }
      };
      sw.postMessage({ type: "weather-tick", force: !!force, city: city() }, [ch.port2]);
    }).catch(function () {});
  }

  window.addEventListener("load", function () {
    window.setTimeout(function () { syncCityTag(); tick(false); }, 3000);
    window.setTimeout(syncCityTag, 9000); // بعد ما الـ SDK يخلص تسجيل
  });

  // نبضة كل دقيقة: الـ worker بيحسب بنفسه إذا عدّى 10 دقايق
  window.setInterval(function () { tick(false); }, 60 * 1000);

  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) tick(false);
  });

  // تغيير المدينة: يتحدث الوسم ويتحدث الـ worker فورًا
  document.addEventListener("change", function (e) {
    if (!e.target || e.target.id !== "city-select") return;
    window.setTimeout(function () { syncCityTag(); tick(false); }, 300);
  }, true);
})();
