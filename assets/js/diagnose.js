// أجرو مون — نموذج توضيحي | صفحة تشخيص النبات
// كل الحساب في المتصفح. الصورة لا تُرسل إلى أي سيرفر، والتشخيص مبني على الاختيارات لا على الصورة.
(function () {
  "use strict";

  var root = document.getElementById("dx");
  if (!root) return;

  var cropSel = document.getElementById("dx-crop");
  var organSel = document.getElementById("dx-organ");
  var symSel = document.getElementById("dx-symptom");
  var fileInput = document.getElementById("dx-photo");
  var preview = document.getElementById("dx-preview");
  var previewWrap = document.getElementById("dx-preview-wrap");
  var previewName = document.getElementById("dx-preview-name");
  var fileMeta = document.getElementById("dx-file-meta");
  var fileBtn = document.getElementById("dx-photo-btn");
  var clearBtn = document.getElementById("dx-photo-clear");
  var result = document.getElementById("dx-result");
  var status = document.getElementById("dx-status");
  var data = null;
  var previewUrl = null;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function setStatus(msg, isError) {
    if (!status) return;
    status.textContent = msg || "";
    status.className = "dx-status" + (msg ? " show" : "") + (isError ? " error" : "");
  }

  function clearPreview() {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = null;
    }
    if (preview) preview.removeAttribute("src");
    if (previewWrap) previewWrap.hidden = true;
    if (fileMeta) fileMeta.textContent = "مفيش صورة مختارة";
    if (fileInput) fileInput.value = "";
  }

  function fillSelect(sel, items, placeholder) {
    if (!sel) return;
    sel.innerHTML = "";
    var ph = el("option", null, placeholder);
    ph.value = "";
    ph.selected = true;
    sel.appendChild(ph);
    items.forEach(function (it) {
      var o = el("option", null, it.label);
      o.value = it.id;
      sel.appendChild(o);
    });
  }

  function find(list, id) {
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function render() {
    if (!data || !result) return;
    var cropId = cropSel ? cropSel.value : "";
    var organId = organSel ? organSel.value : "";
    var symId = symSel ? symSel.value : "";

    if (!cropId || !organId || !symId) {
      result.hidden = true;
      setStatus("اختار المحصول والعضو المصاب والعرض الأساسي عشان يظهر التشخيص.", false);
      return;
    }

    var sym = find(data.symptoms, symId);
    var crop = find(data.crops, cropId);
    var organ = find(data.organs, organId);
    if (!sym || !crop || !organ) return;

    result.innerHTML = "";
    result.hidden = false;
    setStatus("", false);

    // عنوان النتيجة
    var head = el("div", "dx-result-head");
    head.appendChild(el("span", "eyebrow", "نتيجة إرشادية"));
    head.appendChild(el("h2", null, sym.label + " — " + crop.label + " / " + organ.label));
    result.appendChild(head);

    // تنبيه الصورة
    var warn = el("p", "dx-disclaimer");
    warn.appendChild(el("strong", null, "مهم: "));
    warn.appendChild(document.createTextNode(
      "التشخيص ده مبني على الاختيارات اللي عملتها انت (المحصول، العضو، العرض الأساسي) ومش مبني على تحليل الصورة. الصورة بتتفضل على جهازك وبتتستخدم للمعاينة بس، ومفيش أي قراءة آلية لها."
    ));
    result.appendChild(warn);

    // الأسباب
    var causeBox = el("section", "dx-block");
    causeBox.appendChild(el("h3", null, "السبب المرجح"));
    var causeList = el("div", "dx-causes");
    (sym.causes || []).forEach(function (c, i) {
      var card = el("div", "dx-cause" + (i === 0 ? " primary" : ""));
      card.appendChild(el("b", null, c.title));
      card.appendChild(el("p", null, c.detail));
      causeList.appendChild(card);
    });
    causeBox.appendChild(causeList);
    result.appendChild(causeBox);

    // خطوات العلاج
    var stepBox = el("section", "dx-block");
    stepBox.appendChild(el("h3", null, "خطوات العلاج بالترتيب"));
    var ol = el("ol", "dx-steps");
    (sym.steps || []).forEach(function (s) {
      ol.appendChild(el("li", null, s));
    });
    stepBox.appendChild(ol);
    result.appendChild(stepBox);

    // الوقاية
    var prevBox = el("section", "dx-block");
    prevBox.appendChild(el("h3", null, "الوقاية"));
    var ul = el("ul", "dx-list");
    (sym.prevention || []).forEach(function (s) {
      ul.appendChild(el("li", null, s));
    });
    prevBox.appendChild(ul);
    result.appendChild(prevBox);

    // المنتجات
    var prodBox = el("section", "dx-block");
    prodBox.appendChild(el("h3", null, "من كتالوج أجرو مون"));
    var prods = sym.products || [];
    if (prods.length) {
      var grid = el("div", "dx-products");
      prods.forEach(function (p) {
        var a = el("a", "dx-product");
        a.href = "products/" + p.slug + ".html";
        a.appendChild(el("b", null, p.name));
        a.appendChild(el("span", null, p.why));
        a.appendChild(el("em", null, "صفحة المنتج ←"));
        grid.appendChild(a);
      });
      prodBox.appendChild(grid);
    }
    if (sym.none_note) {
      prodBox.appendChild(el("p", "dx-none", sym.none_note));
    }
    result.appendChild(prodBox);

    // ملاحظات المحصول والعضو
    var notes = el("section", "dx-block dx-notes");
    notes.appendChild(el("h3", null, "ملاحظات على المحصول والعضو"));
    var cropNote = data.crop_notes ? data.crop_notes[cropId] : null;
    var organNote = data.organ_notes ? data.organ_notes[organId] : null;
    if (cropNote) notes.appendChild(el("p", null, cropNote));
    if (organNote) notes.appendChild(el("p", null, organNote));
    result.appendChild(notes);

    // سطر أخير
    result.appendChild(el("p", "dx-foot", "البيانات إرشادية للنموذج: الجرعة النهائية على ملصق العبوة وتوصية الإرشاد الزراعي في منطقتك."));

    result.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (fileInput) {
    fileInput.addEventListener("change", function () {
      var f = fileInput.files && fileInput.files[0];
      clearPreview();
      if (!f) return;
      if (!/^image\//.test(f.type)) {
        setStatus("الملف المختار مش صورة. اختار صورة بصيغة JPG أو PNG.", true);
        return;
      }
      previewUrl = URL.createObjectURL(f);
      if (preview) preview.src = previewUrl;
      if (previewWrap) previewWrap.hidden = false;
      if (fileMeta) {
        fileMeta.textContent = f.name + " · " + Math.round(f.size / 1024) + " كيلوبايت";
      }
      setStatus("", false);
    });
  }

  if (fileBtn && fileInput) {
    fileBtn.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        fileInput.click();
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener("click", function () {
      clearPreview();
      setStatus("", false);
    });
  }

  [cropSel, organSel, symSel].forEach(function (s) {
    if (s) s.addEventListener("change", render);
  });

  setStatus("بيتم تحميل بيانات التشخيص…", false);
  fetch("data/diagnose.json", { headers: { Accept: "application/json" } })
    .then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then(function (json) {
      data = json;
      fillSelect(cropSel, data.crops || [], "اختار المحصول");
      fillSelect(organSel, data.organs || [], "اختار العضو المصاب");
      fillSelect(symSel, data.symptoms || [], "اختار العرض الأساسي");
      setStatus("اختار المحصول والعضو المصاب والعرض الأساسي عشان يظهر التشخيص.", false);
    })
    .catch(function () {
      setStatus("ملف بيانات التشخيص مش متاح الآن. جرّب تحديث الصفحة.", true);
    });
})();
