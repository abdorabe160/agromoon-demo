// أجرو مون — صفحة تشخيص النبات
// القراءة بتحصل على جهاز الزائر: موديل PlantDoc EfficientNet-B0 (ONNX) بيشتغل جوه المتصفح بـ onnxruntime-web، والصورة عمرها ما بتترفع لأي سيرفر.
(function () {
  "use strict";

  var root = document.getElementById("dx");
  if (!root) return;

  var ORT_URL = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.2/dist/ort.wasm.min.mjs";
  var ORT_WASM = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.2/dist/";
  var MODEL_URL = "model/plantdoc/plantdoc_efnb0_seed0.onnx?v=1";
  var LABELS_URL = "model/plantdoc/labels.json?v=1";
  // بوابة المرجع: قائمة المحاصيل والأمراض المعتمدة من كتاب التوصيات. الملف بيتولّد من الكتاب
  // بـ tools/build_book_gate.py، فالتحديث بيحصل في البيانات مش في الكود.
  var GATE_URL = "data/book-gate.json?v=1";
  var RESIZE = 288;
  var CROP = 256;
  var MEAN = [0.485, 0.456, 0.406];
  var STD = [0.229, 0.224, 0.225];
  var CONFIDENT = 0.55;
  var UNCERTAIN = 0.30;
  // [v2] أقل درجة نقبل نعرض عندها تشخيص كامل. المقاس على 220 صورة اختبار: عند 0.50 بيظهر تشخيص لـ 60% من الصور
  // و87% من اللي بيظهر صح (مركز لوحده عند 0.30 كان 82% ظهور و75% صح).
  var ANSWER_MIN = 0.50;

  // فحص الصورة: هل دي صورة نبات؟ (الأرقام اللي تحت هي حدود الفحص، ومكتوبة في التعليق اللي فوق الدالة)
  var GUARD_SAMPLE = 160;
  var GUARD_HUE_MIN = 55;
  var GUARD_HUE_MAX = 170;
  var GUARD_MIN_SAT = 0.18;
  var GUARD_MIN_VAL = 0.10;
  var GUARD_MIN_GREEN = 0.10;
  var GUARD_MIN_TEXTURE = 1.5;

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
  var guardLine = document.getElementById("dx-guard");

  var data = null;
  var previewUrl = null;
  var session = null;
  var modelPromise = null;
  var labelsInfo = null;
  var gateInfo = null;
  var gatePromise = null;
  var ortRef = null;
  var inputName = null;
  var outputName = null;
  var modelAbort = null;
  var runToken = 0;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  // Keep the authored text unchanged. Only truly variable phrases get a clip recipe.
  function audioParts(node, parts) {
    if (node && parts && parts.every(Boolean)) {
      node.dataset.audioParts = JSON.stringify(parts);
      node.classList.add("tts-tappable");
    }
    return node;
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

  // رسالة الرفض بكلام المالك نفسه (سطرين)، والأرقام بتفضل في سطر الفحص فوق
  var REJECT_LINES = ["انت بتهزر صح 😅", "دى مش صورة نبات، ابعت بقا صورة النبات الحقيقي"];
  // رسالة المرجع: صورة نبات عدّت الفحص، بس المحصول أو المرض مش في كتاب التوصيات
  var REJECT_BOOK_LINES = ["المحصول ده مش في المرجع، فمش هقدر أشخصه.", "جرّب محصول تاني أو اختار من الاختيارات اللي تحت."];
  function aiRejectLines(lines) {
    if (!aiMsg) return;
    aiMsg.className = "dx-ai-msg error";
    aiMsg.innerHTML = "";
    lines.forEach(function (line, i) {
      var sp = document.createElement("span");
      sp.textContent = line;
      if (i) sp.style.display = "block";
      aiMsg.appendChild(sp);
    });
    if (aiBarWrap) aiBarWrap.hidden = true;
  }
  function aiReject() { aiRejectLines(REJECT_LINES); }
  function aiRejectBook() { aiRejectLines(REJECT_BOOK_LINES); }

  function aiBadgeSet(text, tone, parts) {
    if (!aiBadge) return;
    delete aiBadge.dataset.audioParts;
    if (!text) {
      aiBadge.hidden = true;
      aiBadge.textContent = "";
      return;
    }
    aiBadge.hidden = false;
    aiBadge.className = "dx-ai-badge" + (tone ? " " + tone : "");
    aiBadge.textContent = text;
    audioParts(aiBadge, parts);
  }

  function aiTopClear() {
    if (aiTop) {
      aiTop.innerHTML = "";
      aiTop.hidden = true;
    }
  }

  // سطر فحص الصورة: بيوري الأرقام اللي الفحص قاسها، عشان أي حد يعرف الفحص ليه وقف
  function guardSet(check) {
    if (!guardLine) return;
    if (!check) {
      guardLine.hidden = true;
      guardLine.textContent = "";
      guardLine.className = "dx-guard";
      return;
    }
    var pct = Math.round(check.green * 100);
    var minPct = Math.round(GUARD_MIN_GREEN * 100);
    var minTex = GUARD_MIN_TEXTURE.toFixed(1);
    var tex = (Math.floor(check.texture * 10) / 10).toFixed(1);
    guardLine.hidden = false;
    guardLine.className = "dx-guard" + (check.ok ? " ok" : " bad");
    if (check.ok) {
      guardLine.textContent = "فحص أولي للصورة: " + pct + "% ورق أو نبات أخضر، وتفاصيل الورق موجودة (نسيج " + tex + ") — الصورة عدّت الفحص.";
    } else if (check.reason === "flat") {
      guardLine.textContent = "فحص أولي للصورة: " + pct + "% لون أخضر، بس من غير تفاصيل ورق: النسيج " + tex + " والحد الأدنى " + minTex + " — الفحص وقف.";
    } else {
      guardLine.textContent = "فحص أولي للصورة: " + pct + "% بس ورق أو نبات أخضر، والحد الأدنى " + minPct + "% — الفحص وقف.";
    }
  }

  // ---------- فحص الصورة: هل دي صورة نبات؟ ----------
  // فحص بسيط ومفهوم بيشتغل على بكسلات الصورة على جهاز الزائر، مش موديل:
  // 1) نسبة المساحة اللي لونها أخضر ورقي: درجة اللون بين 55 و170، تشبّع وإضاءة كافيين، والأخضر غالب على الأحمر والأزرق.
  // 2) النسيج: متوسط فرق الإضاءة بين كل بكسل واللي جنبه جوه المنطقة الخضراء. سطح أو قماش أخضر سادة نسيجه شبه صفر.
  // الصورة بتعدي لو الورق الأخضر 10% من المساحة على الأقل والنسيج 1.5 أو أكتر. غير كده القراءة بتتوقف.
  // حدود الفحص: صورة نبات حقيقية بس بعيدة جدًا (ورق أقل من 10% من الصورة) بتترفض،
  // وصورة فيها خضرة طبيعية كتير في الخلفية (زرع، حشيش) بتعدي حتى لو الموضوع مش ورقة.
  // الفحص مش بيمنع حد من الاختيارات اليدوية تحت، وهي مسار تصحيح مش قراءة للصورة.
  function plantCheck(img) {
    var w0 = img.naturalWidth || img.width || 0;
    var h0 = img.naturalHeight || img.height || 0;
    if (!w0 || !h0) return { ok: false, green: 0, texture: 0, reason: "unreadable" };
    var sc = Math.min(1, GUARD_SAMPLE / Math.max(w0, h0));
    var w = Math.max(1, Math.round(w0 * sc));
    var h = Math.max(1, Math.round(h0 * sc));
    var cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    var cx = cv.getContext("2d", { willReadFrequently: true });
    cx.drawImage(img, 0, 0, w, h);
    var d = cx.getImageData(0, 0, w, h).data;
    var n = w * h;
    var gray = new Float32Array(n);
    var mask = new Uint8Array(n);
    var green = 0;
    for (var i = 0; i < n; i += 1) {
      var q = i * 4;
      var r = d[q], g = d[q + 1], b = d[q + 2];
      gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
      var mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
      var mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
      if (!mx || mx === mn) continue;
      if (g < r || g < b) continue;
      if ((mx - mn) / mx < GUARD_MIN_SAT || mx / 255 < GUARD_MIN_VAL) continue;
      var hue;
      if (mx === r) hue = (60 * ((g - b) / (mx - mn)) + 360) % 360;
      else if (mx === g) hue = 60 * ((b - r) / (mx - mn)) + 120;
      else hue = 60 * ((r - g) / (mx - mn)) + 240;
      if (hue >= GUARD_HUE_MIN && hue <= GUARD_HUE_MAX) {
        mask[i] = 1;
        green += 1;
      }
    }
    var sum = 0;
    var cnt = 0;
    for (var y = 0; y < h; y += 1) {
      for (var x = 0; x < w; x += 1) {
        var p = y * w + x;
        if (x + 1 < w && (mask[p] || mask[p + 1])) { sum += Math.abs(gray[p] - gray[p + 1]); cnt += 1; }
        if (y + 1 < h && (mask[p] || mask[p + w])) { sum += Math.abs(gray[p] - gray[p + w]); cnt += 1; }
      }
    }
    var coverage = green / n;
    var texture = cnt ? sum / cnt : 0;
    var ok = coverage >= GUARD_MIN_GREEN && texture >= GUARD_MIN_TEXTURE;
    return {
      ok: ok,
      green: coverage,
      texture: texture,
      reason: ok ? "ok" : (coverage >= GUARD_MIN_GREEN ? "flat" : "no-plant")
    };
  }

  // الصورة اللي مش نبات: مفيش قراءة، مفيش نتيجة، والرسالة بتقول السبب بالرقم
  function rejectImage(check) {
    var pct = Math.round(check.green * 100);
    var minPct = Math.round(GUARD_MIN_GREEN * 100);
    var minTex = GUARD_MIN_TEXTURE.toFixed(1);
    var tex = (Math.floor(check.texture * 10) / 10).toFixed(1);
    aiProgress(null, "");
    aiBadgeSet("الصورة مش صورة نبات", "bad");
    if (check.reason === "unreadable") {
      aiError("مش قادر أقرا الصورة دي. جرّب صورة تانية بصيغة JPG أو PNG.");
      setStatus("الصورة مش مقروءة، فمفيش تشخيص اتعمل. جرّب صورة تانية.", true);
      return;
    }
    if (check.reason === "flat") {
      aiReject();
      setStatus("مفيش تشخيص: الصورة مش صورة نبات. اختار صورة تانية، أو استخدم الاختيارات تحت.", true);
      return;
    }
    aiReject();
    setStatus("مفيش تشخيص: الصورة اللي اخترتها مش صورة نبات. اختار صورة تانية، أو استخدم الاختيارات تحت.", true);
  }

  function aiTopRender(list) {
    if (!aiTop) return;
    aiTop.innerHTML = "";
    list.forEach(function (item, i) {
      var li = el("li", i === 0 ? "" : "dim");
      var row = el("div", "dx-top-row");
      row.appendChild(el("span", "dx-top-label", item.ar || item.label));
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
    document.dispatchEvent(new Event("agromoon:diagnosis-result-changing"));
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
    document.dispatchEvent(new Event("agromoon:diagnosis-result-changing"));
    result.innerHTML = "";
    result.hidden = false;

    var head = el("div", "dx-result-head");
    head.appendChild(el("span", "eyebrow", cfg.eyebrow || "نتيجة إرشادية"));
    head.appendChild(audioParts(el("h2", null, cfg.title), cfg.titleParts));
    if (cfg.badge) {
      var b = audioParts(el("span", "dx-ai-badge" + (cfg.badgeTone ? " " + cfg.badgeTone : ""), cfg.badge), cfg.badgeParts);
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

    var host = result;
    var details = null;

    if (cfg.confirm) {
      var cbox = el("div", "dx-confirm");
      cbox.appendChild(el("p", "dx-confirm-line", cfg.confirm.line));
      var yes = el("button", "dx-btn dx-btn-primary", cfg.confirm.label);
      yes.type = "button";
      var no = el("button", "dx-btn", "لأ، هختار المحصول والعضو بنفسي");
      no.type = "button";
      var row = el("div", "dx-confirm-actions");
      row.appendChild(yes);
      row.appendChild(no);
      cbox.appendChild(row);
      cbox.appendChild(el("p", "dx-confirm-hint", "خطوات العلاج والوقاية ومنتج الكتالوج مش ظاهرة قبل التأكيد، لأن قراءة الصورة احتمال مش تشخيص نهائي."));
      result.appendChild(cbox);

      details = el("div", "dx-details");
      details.hidden = true;
      host = details;

      yes.addEventListener("click", function () {
        document.dispatchEvent(new Event("agromoon:diagnosis-result-changing"));
        details.hidden = false;
        cbox.hidden = true;
        details.scrollIntoView({ behavior: "smooth", block: "start" });
      });
      no.addEventListener("click", function () {
        document.dispatchEvent(new Event("agromoon:diagnosis-result-changing"));
        if (cropSel) {
          cropSel.scrollIntoView({ behavior: "smooth", block: "center" });
          try { cropSel.focus({ preventScroll: true }); } catch (e) { cropSel.focus(); }
        }
        setStatus("اختار المحصول والعضو والعرض بنفسك، وهتلاقي التشخيص الكامل تحت.", false);
      });
    }

    if (cfg.agronomist) {
      var ag = el("p", "dx-agro-line");
      ag.appendChild(el("strong", null, "قبل أي رش: "));
      ag.appendChild(document.createTextNode(cfg.agronomist));
      host.appendChild(ag);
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
    host.appendChild(causeBox);

    var stepBox = el("section", "dx-block");
    stepBox.appendChild(el("h3", null, cfg.stepsTitle || "خطوات العلاج بالترتيب"));
    var ol = el("ol", "dx-steps");
    (cfg.steps || []).forEach(function (s) {
      ol.appendChild(el("li", null, s));
    });
    stepBox.appendChild(ol);
    host.appendChild(stepBox);

    var prevBox = el("section", "dx-block");
    prevBox.appendChild(el("h3", null, cfg.prevTitle || "الوقاية"));
    var ul = el("ul", "dx-list");
    (cfg.prevention || []).forEach(function (s) {
      ul.appendChild(el("li", null, s));
    });
    prevBox.appendChild(ul);
    host.appendChild(prevBox);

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
    host.appendChild(prodBox);

    var notes = (cfg.notes || []).filter(Boolean);
    if (notes.length) {
      var nBox = el("section", "dx-block dx-notes");
      nBox.appendChild(el("h3", null, "ملاحظات"));
      notes.forEach(function (t) {
        nBox.appendChild(el("p", null, t));
      });
      host.appendChild(nBox);
    }

    host.appendChild(el("p", "dx-foot", "البيانات إرشادية للنموذج: الجرعة النهائية على ملصق العبوة وتوصية الإرشاد الزراعي في منطقتك."));

    if (details) result.appendChild(details);
    result.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  var MANUAL_DISCLAIMER = "النتيجة دي مبنية على الاختيارات اللي عملتها انت (المحصول، العضو، العرض) وليست قراءة للصورة. لو عايز قراءة من الصورة نفسها، اختار صورة فوق.";

  function renderManual() {
    document.dispatchEvent(new Event("agromoon:diagnosis-result-changing"));
    if (!data || !result) return;
    var cropId = cropSel ? cropSel.value : "";
    var organId = organSel ? organSel.value : "";
    var symId = symSel ? symSel.value : "";

    if (!cropId || !organId || !symId) {
      result.hidden = true;
      setStatus("اختار المحصول والعضو والعرض عشان يظهر التشخيص اليدوي.", false);
      return;
    }

    var sym = find(data.all_symptoms || data.symptoms, symId);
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
      titleParts: [sym.label, crop.label, organ.label],
      disclaimer: MANUAL_DISCLAIMER,
      agronomist: "لو الإصابة منتشرة أو بتزيد بسرعة، ابعتها لمهندس أو معمل قبل أي رش.",
      causes: sym.causes || [],
      steps: sym.steps || [],
      prevention: sym.prevention || [],
      products: sym.products || [],
      noneNote: sym.none_note || "",
      notes: notes
    });
  }

  // ---------- بوابة المرجع ----------
  // القراءة بتتقبل بس لو المحصول والمرض الاتنين موجودين في الكتاب. أي حاجة بره الكتاب
  // بترجع رسالة الرفض نفسها، مش تشخيص. الأسماء هنا مفيش ولا اسم منها في الكود: كلها في data/book-gate.json.
  function loadGate() {
    if (gateInfo) return Promise.resolve(gateInfo);
    if (gatePromise) return gatePromise;
    gatePromise = fetch(GATE_URL, { headers: { Accept: "application/json" } })
      .then(function (r) {
        if (!r.ok) throw new Error("gate " + r.status);
        return r.json();
      })
      .then(function (json) { gateInfo = json; return gateInfo; })
      .catch(function (err) {
        gatePromise = null;
        if (window.console && console.warn) console.warn("gate load error", err);
        return null;
      });
    return gatePromise;
  }

  function gateCheck(label) {
    if (!gateInfo) return { ok: false, reason: "gate_unavailable" };
    var hit = gateInfo.class_map ? gateInfo.class_map[label] : null;
    if (!hit) return { ok: false, reason: "class_not_in_book" };
    var crop = null;
    (gateInfo.crops || []).forEach(function (c) { if (c.ar === hit.crop_ar) crop = c; });
    if (!crop) return { ok: false, reason: "crop_not_in_book" };
    if (hit.healthy) return { ok: true, crop: crop.ar, entry: null, page: crop.page };
    var e = null;
    (crop.entries || []).forEach(function (x) { if (x.ar === hit.entry_ar) e = x; });
    if (!e) return { ok: false, reason: "entry_not_in_book" };
    return { ok: true, crop: crop.ar, entry: e.ar, page: e.page };
  }

  // ---------- قراءة الصورة ----------
  function loadModel() {
    if (session) return Promise.resolve(session);
    if (modelPromise) return modelPromise;
    modelPromise = (async function () {
      var mod = await import(ORT_URL);
      var ort = mod && mod.env ? mod : mod["default"];
      ortRef = ort;
      ort.env.wasm.wasmPaths = ORT_WASM;
      ort.env.wasm.numThreads = 1;
      var labResp = await fetch(LABELS_URL);
      if (!labResp.ok) throw new Error("labels " + labResp.status);
      labelsInfo = await labResp.json();
      if (modelAbort) modelAbort.abort();
      modelAbort = new AbortController();
      aiProgress(1, "بنبدأ تحميل موديل القراءة أول مرة (حوالي 16 ميجا)…");
      var resp = await fetch(MODEL_URL, { signal: modelAbort.signal });
      if (!resp.ok) throw new Error("model " + resp.status);
      var total = Number(resp.headers.get("content-length") || 0);
      var chunks = [];
      var loaded = 0;
      var reader = resp.body.getReader();
      for (;;) {
        var step = await reader.read();
        if (step.done) break;
        chunks.push(step.value);
        loaded += step.value.length;
        var pct = total ? Math.round((loaded / total) * 100) : Math.min(95, Math.round(loaded / 165000));
        aiProgress(pct, "بنحمّل موديل القراءة أول مرة: " + (loaded / 1048576).toFixed(1) + " من " +
          (total ? (total / 1048576).toFixed(1) : "16") + " ميجا (" + pct + "%). المرة الجاية بيفتح من الكاش على طول.");
      }
      aiProgress(99, "بنجهّز الموديل على جهازك…");
      var buf = new Uint8Array(loaded);
      var off = 0;
      for (var i = 0; i < chunks.length; i++) { buf.set(chunks[i], off); off += chunks[i].length; }
      session = await ort.InferenceSession.create(buf, { executionProviders: ["wasm"] });
      inputName = session.inputNames[0];
      outputName = session.outputNames[0];
      return session;
    })().catch(function (err) {
      modelPromise = null;
      session = null;
      throw err;
    });
    return modelPromise;
  }

  // [v2] ست صور لنفس الصورة: الوسط، انعكاس أفقي، و4 أركان. المتوسط بيرفع الدقة 66.8% → 70.5% على 220 صورة اختبار.
  var TTA_VIEWS = [[0, 0, 0], [0, 0, 1], [-1, -1, 0], [1, 1, 0], [1, -1, 0], [-1, 1, 0]];

  function drawToTensor(img, view) {
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    var nw, nh;
    if (w < h) { nw = RESIZE; nh = Math.round(h * RESIZE / w); }
    else { nh = RESIZE; nw = Math.round(w * RESIZE / h); }
    var cv = document.createElement("canvas");
    cv.width = nw; cv.height = nh;
    var cx = cv.getContext("2d");
    cx.drawImage(img, 0, 0, nw, nh);
    var slackX = Math.max(0, Math.floor((nw - CROP) / 2));
    var slackY = Math.max(0, Math.floor((nh - CROP) / 2));
    var vx = view ? view[0] : 0, vy = view ? view[1] : 0, flip = view ? view[2] : 0;
    var left = Math.max(0, Math.min(nw - CROP, slackX + vx * slackX));
    var top = Math.max(0, Math.min(nh - CROP, slackY + vy * slackY));
    var cv2 = document.createElement("canvas");
    cv2.width = CROP; cv2.height = CROP;
    var cx2 = cv2.getContext("2d");
    if (flip) { cx2.translate(CROP, 0); cx2.scale(-1, 1); }
    cx2.drawImage(cv, left, top, CROP, CROP, 0, 0, CROP, CROP);
    if (flip) cx2.setTransform(1, 0, 0, 1, 0, 0);
    var d = cx2.getImageData(0, 0, CROP, CROP).data;
    var n = CROP * CROP;
    var out = new Float32Array(3 * n);
    for (var i = 0; i < n; i++) {
      var q = i * 4;
      out[i] = (d[q] / 255 - MEAN[0]) / STD[0];
      out[i + n] = (d[q + 1] / 255 - MEAN[1]) / STD[1];
      out[i + 2 * n] = (d[q + 2] / 255 - MEAN[2]) / STD[2];
    }
    return new ortRef.Tensor("float32", out, [1, 3, CROP, CROP]);
  }

  function loadImage() {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () {
        var err = new Error("image decode failed");
        err.code = "image";
        reject(err);
      };
      img.src = previewUrl;
    });
  }

  function softmaxOf(out) {
    var logits = Array.prototype.slice.call(out[outputName].data);
    var mx = -Infinity;
    logits.forEach(function (v) { if (v > mx) mx = v; });
    var sum = 0;
    var ex = logits.map(function (v) { var e = Math.exp(v - mx); sum += e; return e; });
    return ex.map(function (e) { return e / sum; });
  }

  function classify(img) {
    return loadModel().then(function (sess) {
      var acc = null;
      var chain = Promise.resolve();
      TTA_VIEWS.forEach(function (view) {
        chain = chain.then(function () {
          var feeds = {};
          feeds[inputName] = drawToTensor(img, view);
          return sess.run(feeds).then(function (out) {
            var p = softmaxOf(out);
            if (!acc) acc = p;
            else acc = acc.map(function (a, i) { return a + p[i]; });
          });
        });
      });
      return chain.then(function () {
        return acc.map(function (a) { return a / TTA_VIEWS.length; });
      });
    }).then(function (probs) {
      var idx = probs.map(function (p, i) { return [p, i]; })
        .sort(function (a, b) { return b[0] - a[0]; })
        .slice(0, 1);
      return idx.map(function (pair) {
        return { label: labelsInfo.classes[pair[1]], score: pair[0] };
      });
    });
  }

  function analyse(file) {
    var token = runToken;
    aiShow(true);
    aiBadgeSet("");
    aiTopClear();
    guardSet(null);
    aiProgress(1, "بنفحص الصورة الأول: هل فيها نبات؟");
    if (result) result.hidden = true;
    setStatus("", false);

    loadImage()
      .then(function (img) {
        if (token !== runToken) return null;
        var check = plantCheck(img);
        guardSet(check);
        if (!check.ok) {
          rejectImage(check);
          return null;
        }
        return Promise.all([loadModel(), loadGate()])
          .then(function () {
            if (token !== runToken) return null;
            aiProgress(100, "الموديل جاهز، جاري تحليل الصورة…");
            return classify(img);
          })
          .then(function (out) {
            if (!out || token !== runToken) return;
            handlePrediction(out);
          });
      })
      .catch(function (err) {
        if (token !== runToken) return;
        if (err && err.code === "image") {
          aiBadgeSet("الصورة مش مقروءة", "bad");
          aiError("مش قادر أفتح الصورة دي. جرّب صورة تانية بصيغة JPG أو PNG.");
          setStatus("الصورة مش مقروءة، فمفيش تشخيص اتعمل. جرّب صورة تانية.", true);
          return;
        }
        aiBadgeSet("القراءة مش متاحة", "bad");
        aiError("مش قادر أحمّل موديل القراءة على الجهاز ده دلوقتي. الصورة لسه على جهازك، وتقدر تختار المحصول والعضو والعرض تحت وتشوف نفس التشخيص.");
        setStatus("قراءة الصورة مش متاحة الآن. الاختيارات اليدوية تحت شغالة زي ما هي.", true);
        if (window.console && console.warn) console.warn("model error", err);
      });
  }

  function handlePrediction(out) {
    // أقرب احتمال واحد بس بيتعرض (كان 3 قبل كده). الترشيح من الموديل نفسه، والدرجة زي ما هي مش متعدّلة.
    var list = (out || []).slice(0, 1).map(function (r) {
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
    var pctText = pct + "%";
    var scoreParts = ["درجة الموديل", pctText];
    var entry = data && data.model && data.model.labels ? data.model.labels[top.label] : null;

    if (!entry) {
      aiBadgeSet("قراءة غير معروفة", "bad");
      aiError("الصورة قريبة من صنف مش موجود في خريطة التشخيص. استخدم الاختيارات تحت.");
      return;
    }

    if (top.score < ANSWER_MIN) {
      aiBadgeSet("القراءة مش واثقة — درجة الموديل " + pctText, "bad", ["القراءة مش واثقة، درجة الموديل", pctText]);
      aiError("درجة الموديل " + pctText + " أقل من الحد اللي بنعرض عنده تشخيص (" + Math.round(ANSWER_MIN * 100) + "%)، فمفيش تشخيص ظاهر. أفضل حاجة: اختار المحصول والعضو والعرض اللي شايفه بعينك من الاختيارات تحت، وهتلاقي التشخيص الكامل. أقرب احتمال: " + top.ar + (entry.crop ? " (المحصول الأقرب: " + entry.crop + ")" : "") + ".");
      return;
    }

    // بوابة الكتاب: المحصول والمرض لازم يكونوا في المرجع، وإلا مفيش تشخيص خالص
    var gate = gateCheck(top.label);
    if (!gate.ok) {
      aiProgress(null, "");
      aiBadgeSet("");
      aiTopClear();
      aiRejectBook();
      if (window.console && console.warn) console.warn("gate refused", top.label, gate.reason, pctText);
      return;
    }

    var tone = top.score >= CONFIDENT ? "" : "warn";
    var badge = "درجة الموديل " + pctText;

    aiBadgeSet(badge, tone, scoreParts);
    aiProgress(null, "أقرب احتمال: " + top.ar + ". ده احتمال من الصورة محتاج تأكيد منك قبل أي علاج.");

    var notes = [];
    if (data.crop_notes && data.crop_notes[entry.crop_id]) notes.push(data.crop_notes[entry.crop_id]);

    renderResult({
      eyebrow: "قراءة من الصورة — احتمال مطابق",
      title: "أقرب احتمال: " + entry.crop + " — " + entry.disease,
      badge: badge,
      badgeParts: scoreParts,
      badgeTone: tone,
      disclaimer: "الصورة اتقرت على جهازك بموديل PlantDoc (28 صنف من صور حقلية). الرقم اللي فوق هو درجة الموديل نفسه، مش دقة مضمونة، والقراءة احتمال محتاج تأكيد منك. نقص العناصر والحشرات الدقيقة ممكن تتشابه مع أعراض الأمراض، والقراءة مش بديل عن مهندس زراعة. الصورة عمرها ما بتسيب جهازك ولا بتترفع لأي سيرفر.",
      confirm: {
        line: "قبل أي علاج: تأكد إن القراءة دي مطابقة لللي في الصورة.",
        label: "أيوه، دي " + entry.crop + " وورقة",
        crop: entry.crop,
        organ: "ورقة"
      },
      agronomist: "لو الإصابة منتشرة أو بتزيد بسرعة، ابعتها لمهندس أو معمل قبل أي رش.",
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

  if (cropSel) {
    cropSel.addEventListener("change", function () {
      var extra = (data && data.crop_symptoms && data.crop_symptoms[cropSel.value]) || [];
      fillSelect(symSel, (data && data.symptoms ? data.symptoms : []).concat(extra),
        extra.length ? "اختار العرض الأساسي (فيه أعراض خاصة بالمحصول ده)" : "اختار العرض الأساسي");
      renderManual();
    });
  }

  setStatus("بيتم تحميل بيانات التشخيص…", false);
  fetch("data/diagnose.json?v=20261211-11", { headers: { Accept: "application/json" } })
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
      data.all_symptoms = (data.symptoms || []).slice();
      if (data.crop_symptoms) {
        Object.keys(data.crop_symptoms).forEach(function (k) {
          data.all_symptoms = data.all_symptoms.concat(data.crop_symptoms[k] || []);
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
