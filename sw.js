// أجرو مون — نموذج توضيحي | service worker
// مهمته دلوقتي: يخلي الموقع قابل للتثبيت كتطبيق، ويخدم الصفحات من الكاش لو الشبكة وقعت.
// مفيش push هنا: مفيش سيرفر دفع لحد ما نتفق على الخدمة اللي هنستخدمها.
// OneSignal web push SDK — لازم يتحمّل في أول الـ worker عشان يستقبل الـ push
try {
  importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");
} catch (e) {
  /* لو الـ CDN مش متاح، الكاش والتثبيت بيفضلوا شغالين */
}

var CACHE = "agromoon-v1";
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
