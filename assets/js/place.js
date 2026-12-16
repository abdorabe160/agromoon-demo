// أجرو مون — تحديد مكان الزائر تلقائيًا
// الترتيب: اختيار يدوي محفوظ ← كاش الجلسة ← IP ← GPS (بإذن) ← القاهرة.
(function (root) {
  "use strict";

  var CAIRO = { name: "القاهرة", lat: 30.06263, lon: 31.24967 };
  // الموقع بيخدم محافظات مصر بس: أي مكان برّه البلد (أو على VPN) بيرجع للقاهرة.
  var EGYPT = { minLat: 22, maxLat: 31.7, minLon: 24.6, maxLon: 36.9 };

  function inEgypt(lat, lon) {
    return typeof lat === "number" && typeof lon === "number" &&
      lat >= EGYPT.minLat && lat <= EGYPT.maxLat && lon >= EGYPT.minLon && lon <= EGYPT.maxLon;
  }
  // 27 محافظة — من data/governorates.json (مولَّد في assets/js/governorates.js)
  var GOVERNORATES = (root.AGRO_GOVERNORATES || []).map(function (g) {
    return { name: g.gov, capital: g.capital, lat: g.lat, lon: g.lon };
  });
  if (!GOVERNORATES.length) GOVERNORATES = [CAIRO];

  var SESSION_KEY = "agromoon_place";
  var MANUAL_KEY = "agromoon_place_manual";
  var LEGACY_KEY = "agromoon_city";

  function manual() {
    try {
      var raw = root.localStorage.getItem(MANUAL_KEY);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && p.name && typeof p.lat === "number" && typeof p.lon === "number") {
          return { name: p.name, lat: p.lat, lon: p.lon, source: "manual" };
        }
      }
      // ترقية من الصيغة القديمة (رقم ترتيب المدينة)
      var legacy = root.localStorage.getItem(LEGACY_KEY);
      if (legacy !== null) {
        var i = Number(legacy);
        if (i >= 0 && i < GOVERNORATES.length) {
          var g = GOVERNORATES[i];
          var place = { name: g.name, lat: g.lat, lon: g.lon, source: "manual" };
          root.localStorage.setItem(MANUAL_KEY, JSON.stringify(place));
          root.localStorage.removeItem(LEGACY_KEY);
          return place;
        }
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
    return withTimeout("https://ipwho.is/?fields=success,city,region,country,country_code,latitude,longitude", 4500)
      .then(function (j) {
        if (!j || j.success === false) throw new Error("ip failed");
        if (typeof j.latitude !== "number" || typeof j.longitude !== "number") throw new Error("no coords");
        if (j.country_code !== "EG" || !inEgypt(j.latitude, j.longitude)) throw new Error("not egypt");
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
        if (!inEgypt(lat, lon)) return reject(new Error("not egypt"));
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
    setManual: function (place) {
      try {
        root.localStorage.setItem(MANUAL_KEY, JSON.stringify({
          name: place.name, lat: place.lat, lon: place.lon
        }));
        root.localStorage.removeItem(LEGACY_KEY);
      } catch (e) {}
      try { root.sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    },
    clearManual: function () {
      try { root.localStorage.removeItem(MANUAL_KEY); root.localStorage.removeItem(LEGACY_KEY); } catch (e) {}
      try { root.sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    },
    governorates: GOVERNORATES,
    cities: GOVERNORATES,
    cairo: CAIRO,
    inEgypt: inEgypt
  };
})(typeof self !== "undefined" ? self : this);
