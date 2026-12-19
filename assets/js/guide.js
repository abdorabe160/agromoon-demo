// أجرو مون | دليل التوصيات: عرض جدول الكتاب حسب المحصول والمرض.
(function () {
  "use strict";
  var URL_T = "data/treatments.json?v=20261219-12";
  var cropSel = document.getElementById("gd-crop");
  var disSel = document.getElementById("gd-disease");
  var out = document.getElementById("gd-out");
  var count = document.getElementById("gd-count");
  if (!cropSel || !disSel || !out) return;

  function phiText(n) {
    var d = Number(n);
    if (!d) return "";
    if (d === 1) return "يوم واحد";
    if (d === 2) return "يومان";
    if (d >= 3 && d <= 10) return d + " أيام";
    return d + " يومًا";
  }

  function row(p) {
    var r = document.createElement("div");
    r.className = "dx-doc-row";
    var top = document.createElement("div");
    top.className = "dx-doc-name";
    var b = document.createElement("b");
    b.textContent = p.trade;
    var reg = document.createElement("span");
    reg.className = "dx-doc-reg";
    reg.textContent = "تسجيل " + p.reg;
    top.appendChild(b); top.appendChild(reg);
    r.appendChild(top);
    var a = document.createElement("p"); a.className = "dx-doc-meta";
    a.textContent = "المادة الفعالة: " + p.active;
    r.appendChild(a);
    var d = document.createElement("p"); d.className = "dx-doc-meta";
    d.textContent = "الجرعة: " + p.dose;
    r.appendChild(d);
    var t = "فترة الأمان قبل الحصاد: " + (p.phi_days ? phiText(p.phi_days) : (p.phi_note || "مش مكتوبة في جدول الكتاب"));
    if (p.who) t += " · تصنيف السمية: " + p.who;
    var f = document.createElement("p"); f.className = "dx-doc-meta";
    f.textContent = t;
    r.appendChild(f);
    return r;
  }

  function render(entry) {
    out.textContent = "";
    if (!entry) {
      var e = document.createElement("p");
      e.className = "gd-empty";
      e.textContent = "مفيش جدول للاختيار ده في الكتاب، فمفيش توصية معروضة. راجع مهندس زراعي قبل أي رش.";
      out.appendChild(e);
      return;
    }
    var box = document.createElement("div");
    box.className = "dx-doc";
    var h = document.createElement("h3");
    h.textContent = "التوصيات المعتمدة — كتاب لجنة المبيدات ٢٠٢٥";
    box.appendChild(h);
    var sub = document.createElement("p");
    sub.className = "dx-doc-sub";
    sub.textContent = entry.crop_ar + " — " + entry.disease + " — صفحة " + entry.page + " من الكتاب";
    box.appendChild(sub);
    var rows = document.createElement("div");
    rows.className = "dx-doc-rows";
    (entry.products || []).forEach(function (p) { rows.appendChild(row(p)); });
    box.appendChild(rows);
    out.appendChild(box);
  }

  var data = null;

  function fillDiseases() {
    var crop = cropSel.value;
    disSel.textContent = "";
    var list = (data.entries || []).filter(function (e) { return e.crop_ar === crop; });
    list.forEach(function (e) {
      var o = document.createElement("option");
      o.value = e.disease;
      o.textContent = e.disease;
      disSel.appendChild(o);
    });
    disSel.disabled = !list.length;
    pick();
  }

  function pick() {
    var crop = cropSel.value, dis = disSel.value;
    var entry = (data.entries || []).filter(function (e) {
      return e.crop_ar === crop && e.disease === dis;
    })[0] || null;
    render(entry);
    if (count) {
      count.textContent = entry
        ? entry.products.length + " سطر مسجل في جدول الكتاب لده المرض. الجدول الكامل في صفحة " + entry.page + " فيه منتجات مسجلة أكتر من اللي معروضة."
        : "";
    }
  }

  fetch(URL_T, { headers: { Accept: "application/json" } })
    .then(function (r) { return r.json(); })
    .then(function (j) {
      data = j;
      var crops = [];
      (j.entries || []).forEach(function (e) {
        if (crops.indexOf(e.crop_ar) < 0) crops.push(e.crop_ar);
      });
      crops.sort(function (a, b) { return a.localeCompare(b, "ar"); });
      crops.forEach(function (c) {
        var o = document.createElement("option");
        o.value = c; o.textContent = c;
        cropSel.appendChild(o);
      });
      fillDiseases();
    })
    .catch(function () {
      out.textContent = "";
      var e = document.createElement("p");
      e.className = "gd-empty";
      e.textContent = "تعذر تحميل جدول التوصيات. جرّب تحديث الصفحة.";
      out.appendChild(e);
    });

  cropSel.addEventListener("change", fillDiseases);
  disSel.addEventListener("change", pick);
})();
