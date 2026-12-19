// أجرو مون | دليل التوصيات: عرض جدول الكتاب حسب المحصول والمرض.
(function () {
  "use strict";
  var URL_T = "data/treatments.json?v=20261219-13";
  var URL_K = "data/disease-knowledge.json?v=20261219-78";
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


  var kdata = null;

  function kRow(label, value, page, clip) {
    var d = document.createElement("div");
    d.className = "dx-k-row";
    var b = document.createElement("b");
    b.textContent = label;
    if (clip) b.setAttribute("data-clip", clip);
    d.appendChild(b);
    if (Array.isArray(value)) {
      var ul = document.createElement("ul");
      ul.className = "dx-k-list";
      value.forEach(function (v) {
        var li = document.createElement("li");
        li.textContent = v;
        ul.appendChild(li);
      });
      d.appendChild(ul);
    } else {
      var p = document.createElement("p");
      p.className = "dx-k-text";
      p.textContent = value;
      if (clip && value === "غير موثق") p.setAttribute("data-clip", "kn-undocumented");
      d.appendChild(p);
    }
    return d;
  }

  function knowledgeBlock(entry) {
    if (!kdata) return null;
    var k = (kdata.entries || []).filter(function (e) {
      return e.crop_ar === entry.crop_ar && e.disease_ar === entry.disease;
    })[0];
    if (!k) return null;
    var wrap = document.createElement("div");
    wrap.className = "dx-know";
    var h = document.createElement("h4");
    var hasExt = (k.sources || []).some(function (s) { return s.type !== "book"; });
    h.textContent = "علامات تمييز المرض وظروفه ووقايته — " + (hasExt ? "من الكتاب ومن مصادر موثقة" : "من الكتاب");
    wrap.appendChild(h);
    wrap.appendChild(kRow("علامات الإصابة فى الحقل", k.signs && k.signs.length ? k.signs : "غير موثق", k.page, "kn-signs"));
    wrap.appendChild(kRow("وقت ظهور الإصابة", k.timing || "غير موثق", k.page, "kn-timing"));
    wrap.appendChild(kRow("ظروف انتشار المرض", k.conditions || "غير موثق", k.page, "kn-conditions"));
    wrap.appendChild(kRow("الوقاية والمقاومة الثقافية", k.cultural && k.cultural.length ? k.cultural : (k.cultural || "غير موثق"), k.page, "kn-cultural"));
    wrap.appendChild(kRow("توقيت المكافحة", k.control_timing || "غير موثق", k.page, "kn-control"));
    var srcWrap = document.createElement("div");
    srcWrap.className = "dx-k-src";
    var srcLab = document.createElement("span");
    srcLab.textContent = "المراجع: ";
    srcLab.setAttribute("data-clip", "kn-sources");
    srcWrap.appendChild(srcLab);
    (k.sources || [{ type: "book", page: k.page }]).forEach(function (s, i) {
      if (i) srcWrap.appendChild(document.createTextNode(" · "));
      if (s.type === "book") {
        var b = document.createElement("span");
        b.textContent = "كتاب لجنة المبيدات ٢٠٢٥ — صفحة " + (s.page || k.page);
        srcWrap.appendChild(b);
      } else {
        var a = document.createElement("a");
        a.href = s.url;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = s.title;
        srcWrap.appendChild(a);
      }
    });
    wrap.appendChild(srcWrap);
    return wrap;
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
    var kb = knowledgeBlock(entry);
    if (kb) box.appendChild(kb);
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

  function param(k) {
    try { return new URLSearchParams(location.search).get(k) || ""; } catch (e) { return ""; }
  }

  function syncUrl() {
    try {
      var q = "?crop=" + encodeURIComponent(cropSel.value) +
              "&disease=" + encodeURIComponent(disSel.value);
      history.replaceState(null, "", location.pathname + q);
    } catch (e) {}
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
    syncUrl();
  }

  fetch(URL_K, { headers: { Accept: "application/json" } })
    .then(function (r) { return r.json(); })
    .then(function (j) { kdata = j; if (data) pick(); })
    .catch(function () { kdata = null; });

  fetch(URL_T, { headers: { Accept: "application/json" } })
    .then(function (r) { return r.json(); })
    .then(function (j) {
      data = j;
      var qc = param("crop"), qd = param("disease");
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
      if (qc) {
        var hasCrop = Array.prototype.some.call(cropSel.options, function (o) { return o.value === qc; });
        if (hasCrop) { cropSel.value = qc; fillDiseases(); }
        if (qd) {
          var hasDis = Array.prototype.some.call(disSel.options, function (o) { return o.value === qd; });
          if (hasDis) { disSel.value = qd; pick(); }
        }
      }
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
