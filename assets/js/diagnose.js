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
  var RESIZE = 288;
  var CROP = 256;
  var MEAN = [0.485, 0.456, 0.406];
  var STD = [0.229, 0.224, 0.225];
  var CONFIDENT = 0.55;
  var UNCERTAIN = 0.30;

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
  var session = null;
  var modelPromise = null;
  var labelsInfo = null;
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

  function drawToTensor(img) {
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    var nw, nh;
    if (w < h) { nw = RESIZE; nh = Math.round(h * RESIZE / w); }
    else { nh = RESIZE; nw = Math.round(w * RESIZE / h); }
    var cv = document.createElement("canvas");
    cv.width = nw; cv.height = nh;
    var cx = cv.getContext("2d");
    cx.drawImage(img, 0, 0, nw, nh);
    var left = Math.floor((nw - CROP) / 2);
    var top = Math.floor((nh - CROP) / 2);
    var cv2 = document.createElement("canvas");
    cv2.width = CROP; cv2.height = CROP;
    var cx2 = cv2.getContext("2d");
    cx2.drawImage(cv, left, top, CROP, CROP, 0, 0, CROP, CROP);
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

  function prepTensor() {
    return new Promise(function (resolve, reject) {
      // الصورة المعروضة في المعاينة تكون متحمّلة بالفعل، فبنستخدمها بدل ما نفكّ ترميز نسخة تانية
      if (preview && preview.complete && (preview.naturalWidth || 0) > 0) {
        try { resolve(drawToTensor(preview)); } catch (e) { reject(e); }
        return;
      }
      var img = new Image();
      img.onload = function () {
        try { resolve(drawToTensor(img)); } catch (e) { reject(e); }
      };
      img.onerror = function () { reject(new Error("image decode failed")); };
      img.src = previewUrl;
    });
  }

  function classify() {
    return loadModel().then(function (sess) {
      return prepTensor().then(function (tensor) {
        var feeds = {};
        feeds[inputName] = tensor;
        return sess.run(feeds);
      });
    }).then(function (out) {
      var logits = Array.prototype.slice.call(out[outputName].data);
      var mx = -Infinity;
      logits.forEach(function (v) { if (v > mx) mx = v; });
      var sum = 0;
      var ex = logits.map(function (v) { var e = Math.exp(v - mx); sum += e; return e; });
      var probs = ex.map(function (e) { return e / sum; });
      var idx = probs.map(function (p, i) { return [p, i]; })
        .sort(function (a, b) { return b[0] - a[0]; })
        .slice(0, 3);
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
    aiProgress(1, "بنقرا الصورة على جهازك…");
    if (result) result.hidden = true;
    setStatus("", false);

    loadModel()
      .then(function (sess) {
        if (token !== runToken) return null;
        aiProgress(100, "الموديل جاهز، جاري تحليل الصورة…");
        return classify();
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
    var pctText = pct + "%";
    var scoreParts = ["درجة الموديل", pctText];
    var entry = data && data.model && data.model.labels ? data.model.labels[top.label] : null;

    if (!entry) {
      aiBadgeSet("قراءة غير معروفة", "bad");
      aiError("الصورة قريبة من صنف مش موجود في خريطة التشخيص. استخدم الاختيارات تحت.");
      return;
    }

    if (top.score < UNCERTAIN) {
      aiBadgeSet("القراءة مش واثقة — درجة الموديل " + pctText, "bad", ["القراءة مش واثقة، درجة الموديل", pctText]);
      aiError("الموديل مش واثق في القراءة دي. أفضل حاجة: اختار المحصول والعضو والعرض اللي شايفه بعينك من الاختيارات تحت، وهتلاقي التشخيص الكامل. أقرب احتمال: " + top.ar + ".");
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
