// أجرو مون — نموذج توضيحي | site.js
(function () {
  "use strict";

  // قائمة الموبايل
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") {
        nav.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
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
        status.textContent = "اكمل الاسم ورقم الموبايل والرسالة أولًا.";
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
