// أجرو مون | service worker
// مهمته دلوقتي: يخلي الموقع قابل للتثبيت كتطبيق، ويخدم الصفحات من الكاش لو الشبكة وقعت.
// مفيش push هنا: مفيش سيرفر دفع لحد ما نتفق على الخدمة اللي هنستخدمها.
// OneSignal web push SDK — لازم يتحمّل في أول الـ worker عشان يستقبل الـ push
try {
  importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");
} catch (e) {
  /* لو الـ CDN مش متاح، الكاش والتثبيت بيفضلوا شغالين */
}

// نفس قاعدة تقييم الرش اللي الصفحة بتستخدمها — ملف واحد للاتنين
try {
  importScripts("./assets/js/spray.js");
} catch (e) {
  /* لو الملف مش متاح، فيه نص بديل تحت */
}

var CACHE = "agromoon-v122";
// الموديلات ومحرك التشغيل (حوالي 30 ميجا) في كاش لوحدها: تحديث الموقع ما يمسحهاش، والنسخة القديمة من ملف بتتمسح لما الجديدة تتحفظ.
var HEAVY_CACHE = "agromoon-heavy";
var SHELL = [
  "./",
  "./index.html",
  "./products.html",
  "./products/am-phosphorus.html",
  "./products/am-balanced-20-20-20-te.html",
  "./products/am-potassium-10-10-45.html",
  "./products/salinity-treatment.html",
  "./diagnose.html",
  "./about.html",
  "./contact.html",
  "./privacy.html",
  "./assets/css/style.css?v=20261218-01",
  "./assets/css/diagnosis.css?v=20261219-01",
  "./assets/js/site.js",
  "./assets/js/diagnose.js?v=20261229-01",
  "./data/diagnose.json?v=20261229-01",
  "./data/book-reference.json?v=20261219-02",
  "./data/treatment-guide.json?v=20261216-01",
  "./data/treatments.json?v=20261224-01",
  "./data/disease-knowledge.json?v=20261219-79",
  "./data/book-gate.json?v=20261229-01",
  "./data/known-unregistered.json?v=20261225-01",
  "./guide.html",
  "./assets/audio/kn-signs.mp3",
  "./assets/audio/kn-timing.mp3",
  "./assets/audio/kn-conditions.mp3",
  "./assets/audio/kn-cultural.mp3",
  "./assets/audio/kn-control.mp3",
  "./assets/audio/kn-undocumented.mp3",
  "./assets/audio/kn-sources.mp3",
  "./assets/js/guide.js?v=20261224-01",
  "./assets/audio/gd-001.mp3",
  "./assets/audio/gd-002.mp3",
  "./assets/audio/gd-003.mp3",
  "./assets/audio/gd-004.mp3",
  "./model/plantdoc-dinov2s/labels.json?v=6",
  "./model/maize-health/labels.json?v=1",
  "./assets/js/spray.js?v=20261216-03",
  "./assets/js/weather.js?v=20261216-03",
  "./assets/js/pwa.js",
  "./assets/img/logo-mark.png",
  "./assets/img/hero-agromoon.webp",
  "./assets/img/products/am-phosphorus.jpg",
  "./assets/img/products/am-balanced-20-20-20-te-1kg.jpg",
  "./assets/img/products/am-balanced-20-20-20-te-25kg.jpg",
  "./assets/img/products/am-potassium-10-10-45.jpg",
  "./assets/img/products/salinity-treatment.jpg",
  "./assets/img/icon-192.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(SHELL).catch(function () {
        /* لو عنصر واحد فشل، التسجيل بيكمل عادي */
      });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        return k === CACHE || k === HEAVY_CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

// الموديل ومحرك التشغيل ملفات ثابتة كبيرة: من الكاش الأول عشان الفتح التاني
// ما ينزّلش 33 ميجا تاني، وباقي الموقع شبكة أولًا عشان أي تحديث يوصل على طول.
var HEAVY_HOST = "cdn.jsdelivr.net";

function isHeavy(url) {
  return /\.(onnx|wasm)$/.test(url.pathname) || /\/model\//.test(url.pathname);
}

function cacheFirst(req) {
  return caches.match(req).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(HEAVY_CACHE).then(function (cache) {
          return cache.put(req, copy).then(function () { return cache.keys(req, { ignoreSearch: true }); }).then(function (old) {
            return Promise.all(old.map(function (r) { return r.url === req.url ? null : cache.delete(r); }));
          });
        }).catch(function () { /* المساحة خلصت: القراءة شغالة من الشبكة */ });
      }
      return res;
    });
  });
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  var sameOrigin = url.origin === self.location.origin;
  // محرك التشغيل بييجي من jsdelivr — بنكاشه هو كمان، بس مش بنخدم أي أصل تاني برّه الموقع.
  if (!sameOrigin && url.hostname !== HEAVY_HOST) return;
  // اترك طلبات الصوت للمتصفح مباشرة عشان طلبات Range ترجع 206 صح.
  if (req.destination === "audio" || /\/assets\/audio\//.test(url.pathname)) return;

  if (isHeavy(url)) {
    event.respondWith(cacheFirst(req));
    return;
  }

  event.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok) {
        var copy = res.clone();
        caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        return hit || caches.match("./index.html");
      });
    })
  );
});

// الإشعارات بقت من OneSignal — سايبين click هنا كاحتياط لو استخدمنا Web Push مباشر بعدين
self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  var target = (event.notification.data && event.notification.data.url) ||
    new URL("./", self.location.href).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (c.url.indexOf(target) === 0 && "focus" in c) return c.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
      return null;
    })
  );
});


/* ------------------------------------------------------------------
   تنبيه الجو كل 10 دقايق — محلي، بيشتغل والتطبيق أو التاب مفتوح.
   الصفحة بتبعت نبضة كل دقيقة، والـ worker بيحسب إذا عدّى 10 دقايق من
   آخر تنبيه فيطلّع إشعار بالجو الحالي. الحالة محفوظة في الكاش، فلو
   الـ worker اتقفل ورجع بيكمّل من نفس المكان.
   لما التطبيق يكون مقفول تمامًا مفيش نبضات، فمفيش تنبيه محلي —
   ده اللي الـ push بيعمله، ولازم سيرفر يبعته.
------------------------------------------------------------------ */
var WEATHER_EVERY_MS = 10 * 60 * 1000;
var WEATHER_AT = "./__weather-last-tick";
// نفس الست مدن اللي في الصفحة (assets/js/weather.js) — الترتيب متطابق
var WEATHER_CITIES = [
  { name: "القاهرة", lat: 30.0444, lon: 31.2357 },
  { name: "الإسكندرية", lat: 31.2001, lon: 29.9187 },
  { name: "طنطا", lat: 30.7865, lon: 31.0004 },
  { name: "المنصورة", lat: 31.0409, lon: 31.3785 },
  { name: "أسيوط", lat: 27.1809, lon: 31.1837 },
  { name: "الأقصر", lat: 25.6872, lon: 32.6396 }
];
var WEATHER_AT_CITY = "./__weather-city";

function weatherLast() {
  return caches.open(CACHE).then(function (cache) {
    return cache.match(WEATHER_AT).then(function (hit) {
      return hit ? hit.text().then(function (t) { return Number(t) || 0; }) : 0;
    });
  });
}

function weatherSave(ts) {
  return caches.open(CACHE).then(function (cache) {
    return cache.put(WEATHER_AT, new Response(String(ts), { headers: { "Content-Type": "text/plain" } }));
  });
}

function citySave(city) {
  return caches.open(CACHE).then(function (cache) {
    return cache.put(WEATHER_AT_CITY, new Response(JSON.stringify(city), { headers: { "Content-Type": "application/json" } }));
  });
}

function cityLast() {
  return caches.open(CACHE).then(function (cache) {
    return cache.match(WEATHER_AT_CITY).then(function (hit) {
      return hit ? hit.json().catch(function () { return null; }) : null;
    });
  });
}

function weatherCity(saved) {
  if (saved && typeof saved.lat === "number" && typeof saved.lon === "number") return saved;
  return WEATHER_CITIES[0];
}

function weatherFetch(city) {
  var u = "https://api.open-meteo.com/v1/forecast?latitude=" + city.lat +
    "&longitude=" + city.lon +
    "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code" +
    "&daily=precipitation_probability_max,sunrise,sunset&forecast_days=1&timezone=Africa%2FCairo";
  return fetch(u, { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
    var c = (j && j.current) || {};
    var rain = (j.daily && j.daily.precipitation_probability_max && j.daily.precipitation_probability_max[0]);
    return {
      temp: Math.round(c.temperature_2m),
      hum: Math.round(c.relative_humidity_2m),
      wind: Math.round(c.wind_speed_10m),
      code: c.weather_code,
      rain: typeof rain === "number" ? rain : 0,
      time: typeof c.time === "string" ? c.time : "",
      sunset: j.daily && j.daily.sunset && j.daily.sunset.length ? j.daily.sunset[0] : ""
    };
  });
}

function weatherTick(force, city) {
  var now = Date.now();
  var cityReady = city ? citySave(city).then(function () { return city; }) : cityLast().then(function (c) { return weatherCity(c); });
  return cityReady.then(function (useCity) {
  return weatherLast().then(function (last) {
    var due = last ? last + WEATHER_EVERY_MS : 0;
    if (!force && last && now < due) {
      return { shown: false, nextDue: due, last: last };
    }
    return weatherFetch(useCity).then(function (w) {
      var core = self.AgroMoonSpray
        ? self.AgroMoonSpray.notice(w.temp, w.wind, w.rain, w.code, { currentTime: w.time, sunset: w.sunset })
        : w.temp + "° · الرش محظور من 12 ظهرًا حتى الغروب، ويُفضّل تأجيله لبعد المغرب.";
      var body = useCity.name + " · " + core;
      var canShow = self.Notification && self.Notification.permission === "granted";
      var show = canShow
        ? self.registration.showNotification("أجرو مون — الجو دلوقتي", {
            body: body,
            icon: "./assets/img/icon-192.png",
            badge: "./assets/img/icon-192.png",
            tag: "agromoon-weather",
            renotify: true,
            silent: false,
            lang: "ar",
            dir: "rtl",
            data: { url: new URL("./", self.location.href).href }
          })
        : Promise.resolve(null);
      return show.then(function () {
        return weatherSave(now);
      }).then(function () {
        return { shown: canShow, body: body, city: useCity.name, nextDue: now + WEATHER_EVERY_MS, last: now };
      });
    });
  });
  });
}

self.addEventListener("message", function (event) {
  var data = event.data || {};
  if (data.type !== "weather-tick") return;
  var port = (event.ports && event.ports[0]) || null;
  event.waitUntil(
    weatherTick(!!data.force, data.city).then(function (res) {
      if (port) { try { port.postMessage({ type: "weather-tick-result", result: res }); } catch (e) {} }
      if (event.source && event.source.postMessage) {
        try { event.source.postMessage({ type: "weather-tick-result", result: res }); } catch (e) {}
      }
    }).catch(function (err) {
      if (port) { try { port.postMessage({ type: "weather-tick-result", error: String(err) }); } catch (e) {} }
    })
  );
});
