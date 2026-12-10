// أجرو مون — صفحة تشخيص النبات
// القراءة بتحصل على جهاز الزائر: موديل MobileNetV2 للـ ONNX بيشتغل جوه المتصفح، والصورة عمرها ما بتترفع لأي سيرفر.
(function () {
  "use strict";

  var root = document.getElementById("dx");
  if (!root) return;

  var TRANSFORMERS_URL = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1";
  var MODEL_ID = "onnx-community/mobilenet_v2_1.0_224-plant-disease-identification-ONNX";
  var CONFIDENT = 0.7;
  var UNCERTAIN = 0.45;

  var cropSel = document.getElementById("dx-crop");
  var organSel = document.getElementById("dx-organ");
  var symSel = document.getElementById("dx-symptom");
  var fileInput = document.getElementById("dx-photo");
  var preview = document.getElementById("dx-preview");
  var previewWrap = document.getElementById("dx-preview-wrap");
  var fileMeta = document.getElementById("dx-file-meta");
  var fileBtn = document.getElementById("dx-photo-btn");
  var clearBtn = document.getElementById("dx-photo-clear");
  var result = document.getElementById("dx-result");
  var status = document.getElementById("dx-status");
  var aiBox = document.getElementById("dx-ai");
  var aiBadge = document.getElementById("dx-ai-badge");
  var aiBarWrap = document.getElementById("dx-ai-bar-wrap");
  var aiBar = document.getElementById("dx-ai-bar");
  var aiMsg = document.getElementById("dx-ai-msg");
  var aiTop = document.getElementById("dx-ai-top");

  var data = null;
  var previewUrl = null;
  var classifier = null;
  var modelPromise = null;
  var runToken = 0;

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

  function aiShow(show) {
    if (aiBox) aiBox.hidden = !show;
  }

  function aiProgress(pct, text) {
    if (aiBarWrap) aiBarWrap.hidden = pct === null;
    if (aiBar && pct !== null) aiBar.style.width = Math.max(2, Math.min(100, pct)) + "%";
    if (aiMsg) {
      aiMsg.className = "dx-ai-msg";
      aiMsg.textContent = text || "";
    }
  }

  function aiError(text) {
    if (aiMsg) {
      aiMsg.className = "dx-ai-msg error";
      aiMsg.textContent = text;
    }
    if (aiBarWrap) aiBarWrap.hidden = true;
  }

  function aiBadgeSet(text, tone) {
    if (!aiBadge) return;
    if (!text) {
      aiBadge.hidden = true;
      aiBadge.textContent = "";
      return;
    }
    aiBadge.hidden = false;
    aiBadge.className = "dx-ai-badge" + (tone ? " " + tone : "");
    aiBadge.textContent = text;
  }

  function aiTopClear() {
    if (aiTop) {
      aiTop.innerHTML = "";
      aiTop.hidden = true;
    }
  }

  function aiTopRender(list) {
    if (!aiTop) return;
    aiTop.innerHTML = "";
    list.forEach(function (item, i) {
      var li = el("li", i === 0 ? "" : "dim");
      var row = el("div", "dx-top-row");
      row.appendChild(el("span", null, item.ar || item.label));
      row.appendChild(el("span", "dx-top-pct", Math.round(item.score * 100) + "%"));
      var bar = el("div", "dx-top-bar");
      var fill = el("i");
      fill.style.width = Math.max(2, Math.round(item.score * 100)) + "%";
      bar.appendChild(fill);
      li.appendChild(row);
      li.appendChild(bar);
      aiTop.appendChild(li);
    });
    aiTop.hidden = false;
  }

  function clearPreview() {
    runToken += 1;
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = null;
    }
    if (preview) preview.removeAttribute("src");
    if (previewWrap) previewWrap.hidden = true;
    if (fileMeta) fileMeta.textContent = "مفيش صورة مختارة";
    if (fileInput) fileInput.value = "";
    aiShow(false);
    aiBadgeSet("");
    aiTopClear();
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
    if (!list) return null;
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function labelToArabic(label) {
    var m = data && data.model && data.model.labels ? data.model.labels[label] : null;
    if (m) return m.crop + " / " + m.disease;
    return label;
  }

  // ---------- رسم النتيجة ----------
  function renderResult(cfg) {
    if (!result) return;
    result.innerHTML = "";
    result.hidden = false;

    var head = el("div", "dx-result-head");
    head.appendChild(el("span", "eyebrow", cfg.eyebrow || "نتيجة إرشادية"));
    head.appendChild(el("h2", null, cfg.title));
    if (cfg.badge) {
      var b = el("span", "dx-ai-badge" + (cfg.badgeTone ? " " + cfg.badgeTone : ""), cfg.badge);
      b.style.marginTop = "8px";
      b.style.display = "inline-block";
      head.appendChild(b);
    }
    result.appendChild(head);

    if (cfg.disclaimer) {
      var warn = el("p", "dx-disclaimer");
      warn.appendChild(el("strong", null, "مهم: "));
      warn.appendChild(document.createTextNode(cfg.disclaimer));
      result.appendChild(warn);
    }

    var causeBox = el("section", "dx-block");
    causeBox.appendChild(el("h3", null, cfg.causeTitle || "السبب المرجح"));
    var causeList = el("div", "dx-causes");
    (cfg.causes || []).forEach(function (c, i) {
      var card = el("div", "dx-cause" + (i === 0 ? " primary" : ""));
      card.appendChild(el("b", null, c.title));
      card.appendChild(el("p", null, c.detail));
      causeList.appendChild(card);
    });
    causeBox.appendChild(causeList);
    result.appendChild(causeBox);

    var stepBox = el("section", "dx-block");
    stepBox.appendChild(el("h3", null, cfg.stepsTitle || "خطوات العلاج بالترتيب"));
    var ol = el("ol", "dx-steps");
    (cfg.steps || []).forEach(function (s) {
      ol.appendChild(el("li", null, s));
    });
    stepBox.appendChild(ol);
    result.appendChild(stepBox);

    var prevBox = el("section", "dx-block");
    prevBox.appendChild(el("h3", null, cfg.prevTitle || "الوقاية"));
    var ul = el("ul", "dx-list");
    (cfg.prevention || []).forEach(function (s) {
      ul.appendChild(el("li", null, s));
    });
    prevBox.appendChild(ul);
    result.appendChild(prevBox);

    var prodBox = el("section", "dx-block");
    prodBox.appendChild(el("h3", null, "من كتالوج أجرو مون"));
    var prods = cfg.products || [];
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
    if (cfg.noneNote) {
      prodBox.appendChild(el("p", "dx-none", cfg.noneNote));
    }
    result.appendChild(prodBox);

    var notes = (cfg.notes || []).filter(Boolean);
    if (notes.length) {
      var nBox = el("section", "dx-block dx-notes");
      nBox.appendChild(el("h3", null, "ملاحظات"));
      notes.forEach(function (t) {
        nBox.appendChild(el("p", null, t));
      });
      result.appendChild(nBox);
    }

    result.appendChild(el("p", "dx-foot", "البيانات إرشادية للنموذج: الجرعة النهائية على ملصق العبوة وتوصية الإرشاد الزراعي في منطقتك."));
    result.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  var MANUAL_DISCLAIMER = "النتيجة دي مبنية على الاختيارات اللي عملتها انت (المحصول، العضو، العرض) وليست قراءة للصورة. لو عايز قراءة من الصورة نفسها، اختار صورة فوق.";

  function renderManual() {
    if (!data || !result) return;
    var cropId = cropSel ? cropSel.value : "";
    var organId = organSel ? organSel.value : "";
    var symId = symSel ? symSel.value : "";

    if (!cropId || !organId || !symId) {
      result.hidden = true;
      setStatus("اختار المحصول والعضو والعرض عشان يظهر التشخيص اليدوي.", false);
      return;
    }

    var sym = find(data.symptoms, symId);
    var crop = find(data.crops, cropId);
    var organ = find(data.organs, organId);
    if (!sym || !crop || !organ) return;

    setStatus("", false);
    var notes = [];
    if (data.crop_notes && data.crop_notes[cropId]) notes.push(data.crop_notes[cropId]);
    if (data.organ_notes && data.organ_notes[organId]) notes.push(data.organ_notes[organId]);

    renderResult({
      eyebrow: "تشخيص يدوي",
      title: sym.label + " — " + crop.label + " / " + organ.label,
      disclaimer: MANUAL_DISCLAIMER,
      causes: sym.causes || [],
      steps: sym.steps || [],
      prevention: sym.prevention || [],
      products: sym.products || [],
      noneNote: sym.none_note || "",
      notes: notes
    });
  }

  // ---------- قراءة الصورة ----------
  function onProgress(p) {
    if (!p) return;
    if (p.status === "progress") {
      var pct = p.total ? Math.round((p.loaded / p.total) * 100) : Math.round(p.progress || 0);
      aiProgress(pct, "بنحمّل موديل القراءة أول مرة (حوالي 9 ميجا) — " + pct + "%. المرة الجاية بيفتح من الكاش على طول.");
    } else if (p.status === "initiate" || p.status === "download") {
      aiProgress(2, "بنبدأ تحميل موديل القراءة أول مرة (حوالي 9 ميجا)…");
    } else if (p.status === "done") {
      aiProgress(100, "خلص التحميل، جاري التحليل…");
    }
  }

  function loadModel() {
    if (classifier) return Promise.resolve(classifier);
    if (modelPromise) return modelPromise;
    modelPromise = import(TRANSFORMERS_URL)
      .then(function (mod) {
        mod.env.allowLocalModels = false;
        return mod.pipeline("image-classification", MODEL_ID, {
          dtype: "fp32",
          progress_callback: onProgress
        });
      })
      .then(function (pipe) {
        classifier = pipe;
        return pipe;
      })
      .catch(function (err) {
        modelPromise = null;
        throw err;
      });
    return modelPromise;
  }

  function analyse(file) {
    var token = runToken;
    aiShow(true);
    aiBadgeSet("");
    aiTopClear();
    aiProgress(1, "بنقرا الصورة على جهازك…");
    if (result) result.hidden = true;
    setStatus("", false);

    loadModel()
      .then(function (pipe) {
        if (token !== runToken) return null;
        aiProgress(100, "الموديل جاهز، جاري تحليل الصورة…");
        return pipe(previewUrl, { top_k: 3 });
      })
      .then(function (out) {
        if (!out || token !== runToken) return;
        handlePrediction(out);
      })
      .catch(function (err) {
        if (token !== runToken) return;
        aiBadgeSet("القراءة مش متاحة", "bad");
        aiError("مش قادر أحمّل موديل القراءة على الجهاز ده دلوقتي. الصورة لسه على جهازك، وتقدر تختار المحصول والعضو والعرض تحت وتشوف نفس التشخيص.");
        setStatus("قراءة الصورة مش متاحة الآن. الاختيارات اليدوية تحت شغالة زي ما هي.", true);
        if (window.console && console.warn) console.warn("model error", err);
      });
  }

  function handlePrediction(out) {
    var list = (out || []).slice(0, 3).map(function (r) {
      var m = data && data.model && data.model.labels ? data.model.labels[r.label] : null;
      return {
        label: r.label,
        score: r.score,
        ar: m ? m.crop + " / " + m.disease : r.label
      };
    });
    if (!list.length) {
      aiError("الموديل مارجّعش نتيجة. جرّب صورة أوضح للورقة.");
      return;
    }
    aiTopRender(list);
    aiProgress(null, "");

    var top = list[0];
    var pct = Math.round(top.score * 100);
    var entry = data && data.model && data.model.labels ? data.model.labels[top.label] : null;

    if (!entry) {
      aiBadgeSet("قراءة غير معروفة", "bad");
      aiError("الصورة قريبة من صنف مش موجود في خريطة التشخيص. استخدم الاختيارات تحت.");
      return;
    }

    if (top.score < UNCERTAIN) {
      aiBadgeSet("القراءة مش واثقة (" + pct + "%)", "bad");
      aiError("الموديل مش واثق في القراءة دي. أفضل حاجة: اختار المحصول والعضو والعرض اللي شايفه بعينك من الاختيارات تحت، وهتلاقي التشخيص الكامل. أقرب احتمال: " + top.ar + ".");
      return;
    }

    var tone = top.score >= CONFIDENT ? "" : "warn";
    var badge = top.score >= CONFIDENT ? "قراءة واثقة — " + pct + "%" : "قراءة متوسطة — " + pct + "%";

    aiBadgeSet(badge, tone);
    aiProgress(null, top.score >= CONFIDENT
      ? "الموديل قرا الصورة على جهازك: " + top.ar + "."
      : "أقرب قراءة: " + top.ar + ". النسبة متوسطة، فلو الشكل اللي شايفه مختلف استخدم التصحيح اليدوي تحت.");

    var notes = [];
    if (data.crop_notes && data.crop_notes[entry.crop_id]) notes.push(data.crop_notes[entry.crop_id]);

    renderResult({
      eyebrow: "قراءة من الصورة",
      title: entry.crop + " — " + entry.disease,
      badge: badge,
      badgeTone: tone,
      disclaimer: "الصورة اتقرت على جهازك بموديل متدرب على 38 مرض شائع في المحاصيل، بنسبة " + pct + "% للاحتمال الأول. القراءة مش بديل عن مهندس زراعة، ونقص العناصر والحشرات الدقيقة ممكن تتشابه مع أعراض الأمراض. الصورة عمرها ما بتسيب جهازك ولا بتترفع لأي سيرفر.",
      causeTitle: entry.cause_title || "السبب المرجح",
      stepsTitle: entry.steps_title || "خطوات العلاج بالترتيب",
      prevTitle: entry.prev_title || "الوقاية",
      causes: entry.causes || [],
      steps: entry.steps || [],
      prevention: entry.prevention || [],
      products: entry.products || [],
      noneNote: entry.none_note || "",
      notes: notes
    });
  }

  // ---------- الأحداث ----------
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
      analyse(f);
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
      setStatus("اختار صورة، أو استخدم الاختيارات تحت.", false);
      if (result) result.hidden = true;
    });
  }

  [cropSel, organSel, symSel].forEach(function (s) {
    if (s) s.addEventListener("change", renderManual);
  });

  setStatus("بيتم تحميل بيانات التشخيص…", false);
  fetch("data/diagnose.json?v=20261211-6", { headers: { Accept: "application/json" } })
    .then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then(function (json) {
      data = json;
      // اربط اسم المحصول الإنجليزي بمفتاح المحصول في القائمة عشان ملاحظات المحصول
      if (data.model && data.model.labels) {
        var map = { "تفاح": "apple", "كرز": "cherry", "ذرة": "corn", "خوخ": "peach", "فراولة": "strawberry",
          "توت العليق": "raspberry", "فول صويا": "soybean", "بلوبيري": "blueberry", "كوسة وقرع": "squash",
          "طماطم": "tomato", "بطاطس": "potato", "فلفل": "pepper", "عنب": "grape", "موالح": "citrus" };
        Object.keys(data.model.labels).forEach(function (k) {
          var e = data.model.labels[k];
          e.crop_id = map[e.crop] || "";
        });
      }
      fillSelect(cropSel, data.crops || [], "اختار المحصول");
      fillSelect(organSel, data.organs || [], "اختار العضو المصاب");
      fillSelect(symSel, data.symptoms || [], "اختار العرض الأساسي");
      setStatus("اختار صورة، أو استخدم الاختيارات تحت.", false);
    })
    .catch(function () {
      setStatus("ملف بيانات التشخيص مش متاح الآن. جرّب تحديث الصفحة.", true);
    });
})();
