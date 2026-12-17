// أجرو مون — نموذج توضيحي | site.js
(function () {
  "use strict";

  // قائمة الموبايل: قائمة جانبية (ستارة + زرار إغلاق + Esc + التركيز جواها)
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    var header = nav.closest(".site-header") || document.body;
    var scrim = document.createElement("div");
    scrim.className = "nav-scrim";
    header.appendChild(scrim);
    var close = document.createElement("button");
    close.type = "button";
    close.className = "nav-close";
    close.setAttribute("aria-label", "إغلاق القائمة");
    close.innerHTML = "&times;";
    nav.insertBefore(close, nav.firstChild);
    var mobile = window.matchMedia("(max-width:879px)");

    var setOpen = function (open) {
      var was = nav.classList.contains("open");
      nav.classList.toggle("open", open);
      document.body.classList.toggle("nav-open", open);
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) (nav.querySelector("a.active") || nav.querySelector("a")).focus();
      else if (was) toggle.focus();
    };

    toggle.addEventListener("click", function () { setOpen(!nav.classList.contains("open")); });
    close.addEventListener("click", function () { setOpen(false); });
    scrim.addEventListener("click", function () { setOpen(false); });
    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") setOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (!nav.classList.contains("open")) return;
      if (e.key === "Escape") { setOpen(false); return; }
      if (e.key !== "Tab") return;
      var f = nav.querySelectorAll("a, button"), first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    var reset = function () { if (!mobile.matches && nav.classList.contains("open")) setOpen(false); };
    if (mobile.addEventListener) mobile.addEventListener("change", reset); else mobile.addListener(reset);
  }

  // نموذج التواصل — توضيحي فقط، لا يُرسل أي بيانات
  var form = document.getElementById("contact-form");
  var status = document.getElementById("form-status");
  if (form && status) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = (form.querySelector("#f-name") || {}).value || "";
      var phone = (form.querySelector("#f-phone") || {}).value || "";
      var msg = (form.querySelector("#f-msg") || {}).value || "";

      if (!name.trim() || !phone.trim() || !msg.trim()) {
        status.textContent = "اكتب الاسم ورقم الموبايل والرسالة الأول.";
        status.style.background = "#fbf1e2";
        status.style.color = "#6b4a1c";
        status.style.borderColor = "#f0e2c8";
        status.classList.add("show");
        return;
      }

      status.textContent =
        "شكرًا يا " + name.trim() + ". هذا نموذج توضيحي، ولم تُرسل الرسالة إلى أي جهة. للتواصل الفعلي استخدم زر واتساب.";
      status.style.background = "";
      status.style.color = "";
      status.style.borderColor = "";
      status.classList.add("show");
      form.reset();
    });
  }

  // ظهور هادئ عند التمرير — بيتقفل لو الجهاز بيقلل الحركة
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var targets = document.querySelectorAll(".section .wrap > *, .card, .why-item");
  if (!reduce && "IntersectionObserver" in window && targets.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });
    Array.prototype.forEach.call(targets, function (el) {
      el.classList.add("reveal");
      io.observe(el);
    });
  }
})();
