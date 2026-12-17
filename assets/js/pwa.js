// أجرو مون — نموذج توضيحي | تسجيل الـ service worker + تنبيهات OneSignal
// شريط التثبيت اللي جوه الصفحة اتشال (2026-12-17): الموقع قابل للتثبيت، والمتصفح نفسه بيعرض إشعار التثبيت العادي بتاعه
(function () {
  "use strict";
  var script = document.currentScript;
  var swUrl = (script && script.getAttribute("data-sw")) || "sw.js";
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register(swUrl, { scope: "./" }).catch(function () {
        /* التسجيل بيفشل بهدوء — الموقع بيفضل شغال عادي */
      });
    });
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

  var FALLBACK = { name: "القاهرة", lat: 30.0444, lon: 31.2357 };
  var place = null;

  function city() {
    return place || (window.AgroMoonPlace ? window.AgroMoonPlace.cairo : FALLBACK);
  }

  function refreshPlace() {
    if (!window.AgroMoonPlace) return;
    window.AgroMoonPlace.resolve(function (p) {
      place = p;
      syncCityTag();
      tick(false);
    });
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
    window.setTimeout(refreshPlace, 1200);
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
    window.setTimeout(refreshPlace, 400);
  }, true);
})();
