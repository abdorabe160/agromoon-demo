// أجرو مون — تحديد مكان الزائر تلقائيًا
// الترتيب: اختيار يدوي محفوظ ← كاش الجلسة ← IP ← GPS (بإذن) ← القاهرة.
(function (root) {
  "use strict";

  var CAIRO = { name: "القاهرة", lat: 30.0444, lon: 31.2357 };
  var CITIES = [
    { name: "القاهرة", lat: 30.0444, lon: 31.2357 },
    { name: "الإسكندرية", lat: 31.2001, lon: 29.9187 },
    { name: "طنطا", lat: 30.7865, lon: 31.0004 },
    { name: "المنصورة", lat: 31.0409, lon: 31.3785 },
    { name: "أسيوط", lat: 27.1809, lon: 31.1837 },
    { name: "الأقصر", lat: 25.6872, lon: 32.6396 }
  ];

  var SESSION_KEY = "agromoon_place";
  var MANUAL_KEY = "agromoon_city";

  function manual() {
    try {
      var v = root.localStorage.getItem(MANUAL_KEY);
      if (v === null) return null;
      var i = Number(v);
      if (i >= 0 && i < CITIES.length) {
        var c = CITIES[i];
        return { name: c.name, lat: c.lat, lon: c.lon, source: "manual" };
      }
    } catch (e) {}
    return null;
  }

  function cached() {
    try {
      var raw = root.sessionStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      var p = JSON.parse(raw);
      if (p && typeof p.lat === "number" && typeof p.lon === "number" && p.name) return p;
    } catch (e) {}
    return null;
  }

  function remember(place) {
    try { root.sessionStorage.setItem(SESSION_KEY, JSON.stringify(place)); } catch (e) {}
  }

  function withTimeout(url, ms) {
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms);
    return fetch(url, ctrl ? { signal: ctrl.signal, cache: "no-store" } : { cache: "no-store" })
      .then(function (r) { return r.json(); })
      .finally(function () { clearTimeout(timer); });
  }

  // 1) IP — بدون مفتاح وبدون إذن
  function byIp() {
    return withTimeout("https://ipwho.is/?fields=success,city,region,country,latitude,longitude", 4500)
      .then(function (j) {
        if (!j || j.success === false) throw new Error("ip failed");
        if (typeof j.latitude !== "number" || typeof j.longitude !== "number") throw new Error("no coords");
        return {
          name: j.city || j.region || "موقعك",
          lat: j.latitude,
          lon: j.longitude,
          source: "ip"
        };
      });
  }

  // 2) GPS بإذن المتصفح + اسم المكان من خدمة عكس الإحداثيات
  function byGps() {
    return new Promise(function (resolve, reject) {
      if (!root.navigator || !root.navigator.geolocation) return reject(new Error("no geolocation"));
      root.navigator.geolocation.getCurrentPosition(function (pos) {
        var lat = pos.coords.latitude, lon = pos.coords.longitude;
        withTimeout("https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=" + lat +
          "&longitude=" + lon + "&localityLanguage=ar", 4500)
          .then(function (j) {
            var name = (j && (j.city || j.locality || j.principalSubdivision)) || "موقعك الحالي";
            resolve({ name: name, lat: lat, lon: lon, source: "gps" });
          })
          .catch(function () {
            resolve({ name: "موقعك الحالي", lat: lat, lon: lon, source: "gps" });
          });
      }, function (err) { reject(err); }, { timeout: 8000, maximumAge: 600000, enableHighAccuracy: false });
    });
  }

  function resolve(cb) {
    var m = manual();
    if (m) return cb(m);
    var c = cached();
    if (c) return cb(c);

    byIp().then(function (p) {
      remember(p); cb(p);
    }).catch(function () {
      byGps().then(function (p) {
        remember(p); cb(p);
      }).catch(function () {
        remember(CAIRO); cb(CAIRO);
      });
    });
  }

  root.AgroMoonPlace = {
    resolve: resolve,
    remember: remember,
    setManual: function (i) {
      try { root.localStorage.setItem(MANUAL_KEY, String(i)); } catch (e) {}
      try { root.sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    },
    clearManual: function () {
      try { root.localStorage.removeItem(MANUAL_KEY); } catch (e) {}
    },
    cities: CITIES,
    cairo: CAIRO
  };
})(typeof self !== "undefined" ? self : this);
