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
  }

  function show() {
    if (!bar || dismissedRecently()) return;
    bar.hidden = false;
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
