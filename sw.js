// أجرو مون — نموذج توضيحي | service worker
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

var CACHE = "agromoon-v2";
var SHELL = [
  "./",
  "./index.html",
  "./products.html",
  "./diagnose.html",
  "./about.html",
  "./contact.html",
  "./assets/css/style.css",
  "./assets/js/site.js",
  "./assets/js/weather.js",
  "./assets/js/pwa.js",
  "./assets/img/logo-mark.png",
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
        return k === CACHE ? null : caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

// شبكة أولًا، ولو الشبكة وقعت نرجع للكاش — عشان أي تحديث يوصل على طول
self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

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
var WEATHER_CITY = { name: "طنطا", lat: 30.7865, lon: 31.0004 };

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

function weatherFetch() {
  var u = "https://api.open-meteo.com/v1/forecast?latitude=" + WEATHER_CITY.lat +
    "&longitude=" + WEATHER_CITY.lon +
    "&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code" +
    "&daily=precipitation_probability_max&forecast_days=1&timezone=Africa%2FCairo";
  return fetch(u, { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (j) {
    var c = (j && j.current) || {};
    var rain = (j.daily && j.daily.precipitation_probability_max && j.daily.precipitation_probability_max[0]);
    return {
      temp: Math.round(c.temperature_2m),
      hum: Math.round(c.relative_humidity_2m),
      wind: Math.round(c.wind_speed_10m),
      code: c.weather_code,
      rain: typeof rain === "number" ? rain : 0
    };
  });
}

function weatherTick(force) {
  var now = Date.now();
  return weatherLast().then(function (last) {
    var due = last ? last + WEATHER_EVERY_MS : 0;
    if (!force && last && now < due) {
      return { shown: false, nextDue: due, last: last };
    }
    return weatherFetch().then(function (w) {
      var body = self.AgroMoonSpray
        ? self.AgroMoonSpray.notice(w.temp, w.wind, w.rain, w.code)
        : "أجرو مون: " + w.temp + "° · راجع الجو قبل الرش.";
      var canShow = self.Notification && self.Notification.permission === "granted";
      var show = canShow
        ? self.registration.showNotification("أجرو مون — الجو دلوقتي", {
            body: body,
            icon: "./assets/img/icon-192.png",
            badge: "./assets/img/icon-192.png",
            tag: "agromoon-weather",
            renotify: true,
            lang: "ar",
            dir: "rtl",
            data: { url: new URL("./", self.location.href).href }
          })
        : Promise.resolve(null);
      return show.then(function () {
        return weatherSave(now);
      }).then(function () {
        return { shown: canShow, body: body, nextDue: now + WEATHER_EVERY_MS, last: now };
      });
    });
  });
}

self.addEventListener("message", function (event) {
  var data = event.data || {};
  if (data.type !== "weather-tick") return;
  var port = (event.ports && event.ports[0]) || null;
  event.waitUntil(
    weatherTick(!!data.force).then(function (res) {
      if (port) { try { port.postMessage({ type: "weather-tick-result", result: res }); } catch (e) {} }
      if (event.source && event.source.postMessage) {
        try { event.source.postMessage({ type: "weather-tick-result", result: res }); } catch (e) {}
      }
    }).catch(function (err) {
      if (port) { try { port.postMessage({ type: "weather-tick-result", error: String(err) }); } catch (e) {} }
    })
  );
});
