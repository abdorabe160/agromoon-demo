// أجرو مون — صفحة تشخيص النبات
// القراءة بتحصل على جهاز الزائر: موديل DINOv2 ViT-S متدرّب على PlantDoc (ONNX int8) بيشتغل جوه المتصفح بـ onnxruntime-web، والصورة عمرها ما بتترفع لأي سيرفر.
(function () {
  "use strict";

  var root = document.getElementById("dx");
  if (!root) return;

  var ORT_URL = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.2/dist/ort.wasm.min.mjs";
  var ORT_WASM = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.2/dist/";
  // الموديل القديم (EfficientNet-B0) لسه في model/plantdoc/ للرجوع: غيّر الرابطين دول بس، والمعالجة وحد العرض بيتقروا من labels.json.
  var MODEL_URL = "model/plantdoc-dinov2s/plantdoc_dinov2s14_224_int8_pc.onnx?v=1";
  var LABELS_URL = "model/plantdoc-dinov2s/labels.json?v=1";
  var SPECIALIST_MODEL_URL = "model/maize-health/corn-rice-wheat-vit-int8.onnx?v=1";
  var SPECIALIST_LABELS_URL = "model/maize-health/labels.json?v=1";
  // بوابة المرجع: قائمة المحاصيل والأمراض المعتمدة من كتاب التوصيات. الملف بيتولّد من الكتاب
  // بـ tools/build_book_gate.py، فالتحديث بيحصل في البيانات مش في الكود.
  var GATE_URL = "data/book-gate.json?v=20261216-01";
  // القيم دي احتياطية بس؛ القيم الفعلية بتيجي من labels.json → preprocess و answer_min بعد تحميله.
  var RESIZE = 288;
  var CROP = 256;
  var MEAN = [0.485, 0.456, 0.406];
  var STD = [0.229, 0.224, 0.225];
  var CONFIDENT = 0.60;
  // حد العرض للموديل العام: labels.json → answer_min (0.82 = نقطة دقة 95% على عينة التحقق). الدرجة ليست ضمان دقة.
  var ANSWER_MIN = 0.60;
  // موديل الذرة والقمح والأرز المتخصص له حده القديم.
  var SPECIALIST_ANSWER_MIN = 0.60;
  var CORN_HEALTHY_MIN = 0.99;
  var MIN_IMAGE_EDGE = 160;
  var MAX_IMAGE_BYTES = 20 * 1024 * 1024;
  var MAX_IMAGE_PIXELS = 25000000;
  var MAX_IMAGE_EDGE = 12000;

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
  var manualDetails = document.getElementById("dx-manual");
  var fileInput = document.getElementById("dx-photo");
  var photoCropSel = document.getElementById("dx-photo-crop");
  var photoCropNote = document.getElementById("dx-photo-crop-note");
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
  var guardContinueBtn = document.getElementById("dx-guard-continue");
  var patternSel = document.getElementById("dx-pattern");
  var recentChangeSel = document.getElementById("dx-recent-change");
  var progressionSel = document.getElementById("dx-progression");
  var bookCropSel = document.getElementById("dx-book-crop");
  var bookSearch = document.getElementById("dx-book-search");
  var bookStatus = document.getElementById("dx-book-status");
  var bookResults = document.getElementById("dx-book-results");

  var data = null;
  var previewUrl = null;
  var selectedPhoto = null;
  var session = null;
  var modelPromise = null;
  var labelsInfo = null;
  var specialistSession = null;
  var specialistPromise = null;
  var specialistLabelsPromise = null;
  var specialistLabelsInfo = null;
  var specialistInputName = null;
  var specialistOutputName = null;
  var ortPromise = null;
  var gateInfo = null;
  var gatePromise = null;
  var treatmentInfo = null;
  var bookIndex = [];
  var bookPromise = null;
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

  function openManual() {
    if (manualDetails) manualDetails.open = true;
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
  var REJECT_LINES = ["الصورة مش واضحة لقراءة ورقة نبات.", "جرّب صورة أقرب في ضوء طبيعي، أو افتح الإرشاد اليدوي."];
  // أي تصنيف خارج نطاق المرجع لا يُعرض كتشخيص أو علاج.
  var REJECT_BOOK_LINES = ["التصنيف ده مش موجود في مرجع الإرشادات؛ مش هعرض علاجًا أو توصية رش منه.", "استخدم الإرشاد اليدوي حسب الأعراض، أو اعرض الصورة على مهندس زراعي."];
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
  function aiRejectBook(label) {
    var lines = label
      ? ["أقرب تصنيف للصورة: " + label + ".", "الفئة دي مش موجودة في مرجع العلاج؛ مش هعرض لها علاجًا أو توصية رش."]
      : REJECT_BOOK_LINES;
    aiRejectLines(lines);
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

  // سطر فحص الصورة: بيوري الأرقام اللي الفحص قاسها، عشان أي حد يعرف الفحص ليه وقف
  function guardSet(check, overridden) {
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
    guardLine.className = "dx-guard" + (check.ok ? " ok" : (overridden ? " warn" : " bad"));
    if (overridden) {
      guardLine.textContent = "فحص الصورة لم يحسم وجود ورقة نبات. اخترت المتابعة؛ لذلك اعتبر أي نتيجة تخمينًا أوليًا ولا تعتمد عليها للعلاج.";
    } else if (check.ok) {
      guardLine.textContent = "فحص أولي للصورة: " + pct + "% ورق أو نبات أخضر، وتفاصيل الورق موجودة (نسيج " + tex + ") — الصورة عدّت الفحص.";
    } else if (check.reason === "flat") {
      guardLine.textContent = "فحص أولي للصورة: " + pct + "% لون أخضر، بس من غير تفاصيل ورق: النسيج " + tex + " والحد الأدنى " + minTex + " — الفحص وقف.";
    } else {
      guardLine.textContent = "فحص أولي للصورة: " + pct + "% بس ورق أو نبات أخضر، والحد الأدنى " + minPct + "% — الفحص وقف.";
    }
  }

  // ---------- فحص أولي تقريبي للصورة ----------
  // فحص بسيط ومفهوم بيشتغل على بكسلات الصورة على جهاز الزائر، مش موديل:
  // 1) نسبة المساحة اللي لونها أخضر ورقي: درجة اللون بين 55 و170، تشبّع وإضاءة كافيين، والأخضر غالب على الأحمر والأزرق.
  // 2) النسيج: متوسط فرق الإضاءة بين كل بكسل واللي جنبه جوه المنطقة الخضراء. سطح أو قماش أخضر سادة نسيجه شبه صفر.
  // الصورة تعدي الفحص عند وجود لون أخضر ونسيج، لكن هذه إشارة جودة تقريبية فقط:
  // الورقة الصفراء/البنية قد تحتاج تجاوزًا يدويًا، والخلفية الخضراء قد تمر بالخطأ.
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
    if (guardContinueBtn) guardContinueBtn.hidden = check.reason === "unreadable";
    aiBadgeSet("فحص الصورة غير حاسم", "warn");
    if (check.reason === "unreadable") {
      aiError("مش قادر أقرا الصورة دي. جرّب صورة تانية بصيغة JPG أو PNG.");
      setStatus("الصورة مش مقروءة، فمفيش تشخيص اتعمل. جرّب صورة تانية.", true);
      return;
    }
    if (check.reason === "flat") {
      aiReject();
      setStatus("الفحص ما لقاش تفاصيل ورقة واضحة. لو دي ورقة نبات فعلًا، تقدر تكمل مع التنبيه أو تختار صورة أوضح.", true);
      openManual();
      return;
    }
    aiReject();
    setStatus("الفحص التقريبي ما أكدش وجود ورقة نبات. لو الصورة لنبات مصاب، تقدر تكمل مع التنبيه أو تختار صورة أوضح.", true);
    openManual();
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
    if (guardContinueBtn) guardContinueBtn.hidden = true;
    if (fileMeta) fileMeta.textContent = "مفيش صورة مختارة";
    if (fileInput) fileInput.value = "";
    selectedPhoto = null;
    aiShow(false);
    aiBadgeSet("");
    aiTopClear();
  }

  function fillSelect(sel, items, placeholder, unknownLabel) {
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
    if (unknownLabel) {
      var unknown = el("option", null, unknownLabel);
      unknown.value = "__unknown__";
      sel.appendChild(unknown);
    }
  }

  function updatePhotoCropNote() {
    if (!photoCropSel || !photoCropNote) return;
    var cropId = photoCropSel.value;
    var option = photoCropSel.options[photoCropSel.selectedIndex];
    var cropLabel = option && option.value ? option.textContent : "المحصول";
    var hasHealthyClass = Boolean(cropId && (Object.keys(data && data.model && data.model.labels || {}).some(function (label) {
      var item = data.model.labels[label];
      return item.crop_id === cropId && item.healthy;
    }) || Object.keys(specialistLabelsInfo && specialistLabelsInfo.labels || {}).some(function (label) {
      var item = specialistLabelsInfo.labels[label];
      return item.crop_id === cropId && item.healthy;
    })));
    photoCropNote.textContent = !cropId
      ? "اختار المحصول قبل قراءة الصورة عشان ما ننسبش الورقة لمحصول مختلف."
      : hasHealthyClass
        ? "اختيار المحصول يقلل خلط أنواع الأوراق. النتيجة تظل ترجيحًا من الصورة وليست تأكيدًا نهائيًا."
        : "الموديل الحالي ما عندوش فئة للورقة السليمة من " + cropLabel + ". لو رجّح محصولًا مختلفًا، هنوقف النتيجة بدل ما ننسبها له. استخدم الإرشاد اليدوي عند الحاجة.";
  }

  function getModelLabel(label) {
    return data && data.model && data.model.labels && data.model.labels[label] ||
      specialistLabelsInfo && specialistLabelsInfo.labels && specialistLabelsInfo.labels[label] || null;
  }

  function loadSpecialistLabels() {
    if (specialistLabelsInfo) return Promise.resolve(specialistLabelsInfo);
    if (specialistLabelsPromise) return specialistLabelsPromise;
    specialistLabelsPromise = fetch(SPECIALIST_LABELS_URL, { headers: { Accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error("specialist labels " + r.status); return r.json(); })
      .then(function (json) { specialistLabelsInfo = json; return specialistLabelsInfo; })
      .catch(function (err) {
        specialistLabelsPromise = null;
        if (window.console && console.warn) console.warn("specialist labels error", err);
        return null;
      });
    return specialistLabelsPromise;
  }

  function normalizeSearch(value) {
    return String(value || "").toLowerCase()
      .normalize("NFKD")
      .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/[ىي]/g, "ي")
      .replace(/ة/g, "ه")
      .trim();
  }

  function renderBookIndex() {
    if (!bookResults || !bookStatus) return;
    bookResults.innerHTML = "";
    if (!bookIndex.length) return;
    var crop = bookCropSel ? bookCropSel.value : "";
    var query = normalizeSearch(bookSearch ? bookSearch.value : "");
    var filtered = bookIndex.filter(function (entry) {
      if (crop && entry.crop !== crop) return false;
      if (!query) return true;
      return normalizeSearch([entry.crop, entry.name, entry.type].join(" ")).indexOf(query) !== -1;
    });
    var shown = filtered.slice(0, 50);
    shown.forEach(function (entry) {
      var li = el("li");
      li.appendChild(el("b", null, entry.name));
      li.appendChild(el("span", null, entry.crop + " · " + entry.type + " · صفحة " + entry.page + " في الإصدار المطبوع"));
      bookResults.appendChild(li);
    });
    if (!filtered.length) bookStatus.textContent = "مفيش اسم مطابق. جرّب كلمة أقصر أو راجع تهجئة اسم المحصول.";
    else bookStatus.textContent = "عرض " + shown.length + " من " + filtered.length + " اسمًا في الفهرس. الأسماء للبحث فقط وليست تشخيصًا.";
  }

  function loadBookIndex() {
    if (bookPromise) return bookPromise;
    bookPromise = fetch("data/book-reference.json?v=20261215-01", { headers: { Accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error("book " + r.status); return r.json(); })
      .then(function (book) {
        var crops = {};
        bookIndex = [];
        (book.sections || []).forEach(function (section) {
          if (section.kind !== "pest") return;
          (section.entries || []).forEach(function (entry) {
            if (!entry.name_ar) return;
            crops[section.crop_ar] = true;
            bookIndex.push({ crop: section.crop_ar, name: entry.name_ar, type: entry.type_ar || "غير مصنف", page: entry.page || section.page || "—" });
          });
        });
        if (bookCropSel) {
          Object.keys(crops).sort(function (a, b) { return a.localeCompare(b, "ar"); }).forEach(function (name) {
            var option = el("option", null, name);
            option.value = name;
            bookCropSel.appendChild(option);
          });
        }
        renderBookIndex();
      })
      .catch(function () {
        bookPromise = null;
        if (bookStatus) bookStatus.textContent = "فهرس المرجع مش متاح حاليًا. جرّب تحديث الصفحة.";
      });
    return bookPromise;
  }

  function find(list, id) {
    if (!list) return null;
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function labelToArabic(label) {
    var m = getModelLabel(label);
    if (m) return m.crop + " / " + m.disease;
    return label;
  }

  // ---------- رسم النتيجة ----------
  function renderResult(cfg) {
    if (!result) return;
    document.dispatchEvent(new Event("agromoon:diagnosis-result-changing"));
    result.innerHTML = "";
    result.className = "dx-result" + (cfg.healthy ? " is-healthy" : "");
    result.hidden = false;
    // نوع النتيجة: الإرشاد اليدوي بيفضل على الشاشة لو قراءة صورة بعدها فشلت
    result.dataset.kind = cfg.kind === "manual" ? "manual" : "ai";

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

    if (cfg.healthy) {
      var healthySummary = el("div", "dx-health-summary");
      healthySummary.setAttribute("role", "status");
      healthySummary.appendChild(el("span", "dx-health-mark", "✓"));
      var healthyCopy = el("div", "dx-health-copy");
      healthyCopy.appendChild(el("strong", null, "الورقة تبدو سليمة"));
      healthyCopy.appendChild(el("p", null, "الموديل ما رصدش علامة مرض واضحة في الورقة الظاهرة. ده تقييم للورقة المصوّرة فقط، ومش ضمان إن باقي النبات خالٍ من المشاكل."));
      healthySummary.appendChild(healthyCopy);
      result.appendChild(healthySummary);
    }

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
      if (cfg.confirm.clue) {
        var clue = el("p", "dx-confirm-clue");
        clue.appendChild(el("strong", null, "علامة لازم تتأكد منها: "));
        clue.appendChild(document.createTextNode(cfg.confirm.clue));
        cbox.appendChild(clue);
      }
      cbox.appendChild(el("p", "dx-confirm-line", cfg.confirm.line));
      var yes = el("button", "dx-btn dx-btn-primary", cfg.confirm.label);
      yes.type = "button";
      var no = el("button", "dx-btn", "لأ، هختار يدويًا");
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
        openManual();
        if (cropSel) {
          cropSel.scrollIntoView({ behavior: "smooth", block: "center" });
          try { cropSel.focus({ preventScroll: true }); } catch (e) { cropSel.focus(); }
        }
        setStatus("اختار المحصول والعضو والعرض عشان تظهر الإرشادات اليدوية.", false);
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

    if ((cfg.steps || []).length) {
      var stepBox = el("section", "dx-block");
      stepBox.appendChild(el("h3", null, cfg.stepsTitle || "خطوات العلاج بالترتيب"));
      var ol = el("ol", "dx-steps");
      cfg.steps.forEach(function (s) {
        ol.appendChild(el("li", null, s));
      });
      stepBox.appendChild(ol);
      host.appendChild(stepBox);
    }

    if (cfg.treatment) {
      var treatmentBox = el("section", "dx-block dx-treatment");
      treatmentBox.appendChild(el("h3", null, cfg.treatment.title || "العلاج المقترح بعد التأكد"));
      var treatmentList = el("ol");
      (cfg.treatment.steps || []).forEach(function (s) {
        treatmentList.appendChild(el("li", null, s));
      });
      treatmentBox.appendChild(treatmentList);
      if (cfg.treatment.note) treatmentBox.appendChild(el("p", "dx-treatment-note", cfg.treatment.note));
      if (cfg.treatment.href) {
        var treatmentLink = el("a", "dx-treatment-link", cfg.treatment.linkLabel || "افتح توصيات المبيدات الرسمية");
        treatmentLink.href = cfg.treatment.href;
        treatmentLink.target = "_blank";
        treatmentLink.rel = "noopener";
        treatmentBox.appendChild(treatmentLink);
      }
      if (cfg.treatment.officialHref) {
        var officialLink = el("a", "dx-treatment-link", "راجع موقع لجنة مبيدات الآفات الزراعية");
        officialLink.href = cfg.treatment.officialHref;
        officialLink.target = "_blank";
        officialLink.rel = "noopener";
        treatmentBox.appendChild(officialLink);
      }
      host.appendChild(treatmentBox);
    }

    if ((cfg.prevention || []).length) {
      var prevBox = el("section", "dx-block");
      prevBox.appendChild(el("h3", null, cfg.prevTitle || "الوقاية"));
      var ul = el("ul", "dx-list");
      cfg.prevention.forEach(function (s) {
        ul.appendChild(el("li", null, s));
      });
      prevBox.appendChild(ul);
      host.appendChild(prevBox);
    }

    // القسم بيظهر بس لما يبقى فيه محتوى فعلي؛ العنوان لوحده بيوعد بحاجة مش موجودة.
    var prods = cfg.products || [];
    if (prods.length || cfg.noneNote) {
      var prodBox = el("section", "dx-block");
      if (prods.length) prodBox.appendChild(el("h3", null, "من كتالوج أجرو مون"));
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
      if (cfg.noneNote) prodBox.appendChild(el("p", "dx-none", cfg.noneNote));
      host.appendChild(prodBox);
    }

    var notes = (cfg.notes || []).filter(Boolean);
    if (notes.length) {
      var nBox = el("section", "dx-block dx-notes");
      nBox.appendChild(el("h3", null, "ملاحظات"));
      notes.forEach(function (t) {
        nBox.appendChild(el("p", null, t));
      });
      host.appendChild(nBox);
    }

    host.appendChild(el("p", "dx-foot", "النتيجة احتمال إرشادي. لا تستخدم مبيدًا أو تسميدًا علاجيًا إلا بعد مطابقة المحصول والآفة واتباع التوصية الرسمية وملصق العبوة."));

    if (details) result.appendChild(details);
    result.scrollIntoView({ behavior: "smooth", block: "start" });
    document.dispatchEvent(new Event("agromoon:diagnosis-complete"));
  }

  var MANUAL_DISCLAIMER = "دي احتمالات عامة من اختياراتك وليست تشخيصًا أو وصفة علاج. العرض الواحد ممكن ينتج عن مرض أو حشرة أو إجهاد ري/جو/رش.";

  // الدرجة أقل من حد العرض: مفيش تشخيص، لكن في إرشاد يدوي مفيد على طول.
  function lowScoreGuidance(top, entry, pctText) {
    var cropLabel = "";
    if (photoCropSel && photoCropSel.options && photoCropSel.selectedIndex >= 0) {
      cropLabel = photoCropSel.options[photoCropSel.selectedIndex].textContent;
    }
    if (cropSel && photoCropSel && photoCropSel.value && !cropSel.value) cropSel.value = photoCropSel.value;
    renderResult({
      kind: "manual",
      eyebrow: "قراءة غير مؤكدة",
      title: "الموديل مش واثق كفاية — نكمل بالإرشاد اليدوي",
      badge: "درجة الموديل " + pctText,
      badgeTone: "warn",
      disclaimer: "الدرجة دي أقل من حد العرض (" + Math.round(top.min * 100) + "%)، فمش هنعرض تشخيصًا ولا علاجًا. الصورة اتقرت على جهازك ومش بتترفع لأي سيرفر.",
      causeTitle: "اللي ظهر في القراءة",
      causes: [{
        title: "أقرب فئة: " + top.ar + (entry.crop ? " (" + entry.crop + ")" : ""),
        detail: "الدرجة هي مخرج الموديل وليست نسبة دقة. صورة قريبة للورقة في ضوء طبيعي، من غير خلفية أو إيد، بتقلل الخلط."
      }],
      stepsTitle: "خطوات آمنة دلوقتي",
      steps: manualSafeSteps(""),
      products: [],
      noneNote: "",
      notes: [cropLabel
        ? "المحصول المختار: " + cropLabel + ". كمّل العضو والعرض في الإرشاد اليدوي تحت عشان تظهر احتمالات خاصة بمحصولك."
        : "اختار المحصول والعضو والعرض في الإرشاد اليدوي تحت عشان تظهر احتمالات خاصة بمحصولك."]
    });
    openManual();
  }

  function manualContextNotes() {
    var notes = [];
    var pattern = patternSel ? patternSel.value : "";
    var recent = recentChangeSel ? recentChangeSel.value : "";
    var progression = progressionSel ? progressionSel.value : "";
    if (pattern === "uniform" || pattern === "different-crops") {
      notes.push("انتشار الأعراض بشكل متقارب على معظم النباتات أو على محاصيل مختلفة قد يشير أيضًا لعامل مشترك مثل الري أو الطقس أو معاملة حديثة؛ لا يثبت مرضًا واحدًا.");
    }
    if (recent === "spray" || recent === "fertilizer") {
      notes.push("بما إن العرض ظهر بعد رش أو تسميد: لا تكرر المعاملة ولا تخلط مواد. سجّل اسم المنتج والجرعة والتوقيت وراجع مهندسًا زراعيًا لاحتمال ضرر المعاملة.");
    } else if (recent === "irrigation" || recent === "weather") {
      notes.push("سجّل تغيير الري أو الطقس وتوقيته؛ إجهاد الماء والحرارة قد يشبه أعراض المرض.");
    }
    if (progression === "spreading") {
      notes.push("بما إن المشكلة بتنتشر، صوّر منطقة الإصابة والنباتات السليمة القريبة واطلب مراجعة زراعية قبل العلاج.");
    } else if (progression === "sudden") {
      notes.push("الظهور المفاجئ يستدعي مراجعة تغيّر الري أو الطقس أو الرش القريب من وقت ظهور الأعراض؛ لا تفترض إنه مرض معدٍ.");
    }
    return notes;
  }

  function manualSafeSteps(symId) {
    var common = [
      "صوّر النبات كاملًا والورقة من الوجهين، وصوّر ورقة سليمة للمقارنة.",
      "سجّل تاريخ بداية العرض، وعدد النباتات المتأثرة، وأي تغيير في الري أو الرش أو التسميد.",
      "متضيفش سمادًا علاجيًا أو مبيدًا اعتمادًا على العرض وحده؛ اطلب تأكيدًا لو الحالة بتنتشر."
    ];
    var check = {
      "interveinal": "قارن الورق الحديث بالقديم، واطلب تحليل تربة أو مياه قبل إضافة عنصر غذائي.",
      "general-yellow": "افحص رطوبة التربة والصرف والجذور قبل تغيير الري أو زيادة السماد.",
      "brown-spots": "صوّر حواف البقع والسطح السفلي وسجّل هل ظهرت بقع جديدة بعد المطر أو الري.",
      "gray-round-spots": "صوّر مركز البقعة وحافتها والسطح السفلي؛ شكل البقعة وحده لا يحدد المسبب.",
      "wilt": "افحص رطوبة التربة ونقاطات الري والجذور؛ لا توقف الري أو تغرق النبات قبل معرفة حالة التربة.",
      "root-rot": "افحص جذور نبات واحد مع التربة المحيطة وصوّرها؛ لا تستخدم مبيدًا جذريًا قبل تحديد السبب.",
      "stem-rot": "صوّر قاعدة الساق والتربة حولها، وسجّل إذا كان البلل أو الضرر في نباتات متجاورة.",
      "powdery": "تأكد أن الطبقة البيضاء على الورقة وليست بقايا رش، وصوّر الوجهين.",
      "insects": "افحص أسفل الورقة بعدسة أو صورة مقربة لتحديد الكائن قبل التفكير في مكافحة.",
      "holes": "افحص النبات وحوله في أوقات مختلفة وصوّر أثر القضم أو الكائن؛ الثقوب وحدها لا تحدد الآفة.",
      "marginal-burn": "سجّل آخر رش وتسميد وافحص ملوحة المياه أو التربة بتحليل قبل الغسيل أو إضافة أملاح."
    }[symId];
    if (check) common.unshift(check);
    return common;
  }

  function renderManual() {
    document.dispatchEvent(new Event("agromoon:diagnosis-result-changing"));
    if (!data || !result) return;
    var cropId = cropSel ? cropSel.value : "";
    var organId = organSel ? organSel.value : "";
    var symId = symSel ? symSel.value : "";

    var contextNotes = manualContextNotes();
    if (cropId === "__unknown__" || organId === "__unknown__" || symId === "__unknown__") {
      setStatus("الاختيارات غير كافية لتحديد احتمال خاص بمحصولك؛ دي خطوات جمع معلومات آمنة.", false);
      renderResult({
        kind: "manual",
        eyebrow: "معلومات غير كافية",
        title: "مش هخمن اسم مرض أو علاج",
        disclaimer: MANUAL_DISCLAIMER,
        causeTitle: "إيه اللي نحتاج نعرفه؟",
        causes: [{ title: "المحصول أو العضو أو العرض مش محدد", detail: "أمراض مختلفة ممكن تعمل أعراضًا متشابهة، وبعض المشكلات سببها الري أو الطقس أو المعاملات الزراعية." }],
        stepsTitle: "خطوات آمنة قبل التشخيص",
        steps: manualSafeSteps(""),
        prevention: [],
        products: [],
        notes: contextNotes
      });
      return;
    }

    if (!cropId || !organId || !symId) {
      result.hidden = true;
      setStatus("اختار المحصول والعضو والعرض عشان يظهر الفرز اليدوي.", false);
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

    var possibleCauses = (sym.causes || []).map(function (cause) {
      var alt = /^أو\s+/.test(cause.title);
      return {
        title: (alt ? "احتمال بديل: " : "احتمال: ") + (alt ? cause.title.replace(/^أو\s+/, "") : cause.title),
        detail: cause.detail
      };
    });
    renderResult({
      kind: "manual",
      eyebrow: "فرز أولي حسب الأعراض",
      title: sym.label + " — " + crop.label + " / " + organ.label,
      titleParts: [sym.label, crop.label, organ.label],
      disclaimer: MANUAL_DISCLAIMER,
      agronomist: "لو الإصابة بتزيد بسرعة أو وصلت للساق/الجذور/الثمار، اعرض الصور وسجل المعاملات على مهندس زراعي.",
      causeTitle: "احتمالات أولية تحتاج تحقق",
      stepsTitle: "خطوات آمنة قبل العلاج",
      causes: possibleCauses,
      steps: (sym.steps && sym.steps.length) ? sym.steps : manualSafeSteps(sym.id),
      prevention: sym.prevention || [],
      products: [],
      noneNote: "",
      notes: notes.concat(contextNotes)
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

  function loadTreatmentGuide() {
    if (treatmentInfo) return Promise.resolve(treatmentInfo);
    return fetch("data/treatment-guide.json?v=20261216-01", { headers: { Accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error("treatment guide " + r.status); return r.json(); })
      .then(function (json) { treatmentInfo = json; return treatmentInfo; })
      .catch(function (err) {
        if (window.console && console.warn) console.warn("treatment guide load error", err);
        return null;
      });
  }

  // ---------- قراءة الصورة ----------
  function loadOrtRuntime() {
    if (ortRef) return Promise.resolve(ortRef);
    if (ortPromise) return ortPromise;
    ortPromise = import(ORT_URL).then(function (mod) {
      var ort = mod && mod.env ? mod : mod["default"];
      ort.env.wasm.wasmPaths = ORT_WASM;
      ort.env.wasm.numThreads = 1;
      ortRef = ort;
      return ortRef;
    }).catch(function (err) {
      ortPromise = null;
      throw err;
    });
    return ortPromise;
  }

  function loadModel() {
    if (session) return Promise.resolve(session);
    if (modelPromise) return modelPromise;
    modelPromise = (async function () {
      var ort = await loadOrtRuntime();
      var labResp = await fetch(LABELS_URL);
      if (!labResp.ok) throw new Error("labels " + labResp.status);
      labelsInfo = await labResp.json();
      var prep = labelsInfo.preprocess || {};
      if (prep.resize) RESIZE = prep.resize;
      if (prep.crop) CROP = prep.crop;
      if (prep.mean) MEAN = prep.mean;
      if (prep.std) STD = prep.std;
      if (prep.views && prep.views.length) TTA_VIEWS = prep.views;
      if (labelsInfo.answer_min) ANSWER_MIN = labelsInfo.answer_min;
      if (modelAbort) modelAbort.abort();
      modelAbort = new AbortController();
      aiProgress(1, "بنبدأ تحميل الموديل العام أول مرة (حوالي 22 ميجا)…");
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
        var pct = total ? Math.round((loaded / total) * 100) : Math.min(95, Math.round(loaded / 226000));
        aiProgress(pct, "بنحمّل موديل القراءة أول مرة: " + (loaded / 1048576).toFixed(1) + " من " +
          (total ? (total / 1048576).toFixed(1) : "21.6") + " ميجا (" + pct + "%). المرة الجاية بيفتح أسرع من الكاش.");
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

  function loadSpecialistModel() {
    if (specialistSession) return Promise.resolve(specialistSession);
    if (specialistPromise) return specialistPromise;
    specialistPromise = (async function () {
      var ort = await loadOrtRuntime();
      if (!specialistLabelsInfo) await loadSpecialistLabels();
      if (!specialistLabelsInfo) throw new Error("specialist labels unavailable");
      aiProgress(1, "بنحمّل موديل الذرة والقمح والأرز أول مرة (حوالي 6.3 ميجا)…");
      var resp = await fetch(SPECIALIST_MODEL_URL);
      if (!resp.ok) throw new Error("specialist model " + resp.status);
      var total = Number(resp.headers.get("content-length") || 0);
      var chunks = [];
      var loaded = 0;
      var reader = resp.body.getReader();
      for (;;) {
        var step = await reader.read();
        if (step.done) break;
        chunks.push(step.value);
        loaded += step.value.length;
        var pct = total ? Math.round((loaded / total) * 100) : Math.min(95, Math.round(loaded / 65000));
        aiProgress(pct, "بنحمّل الموديل المتخصص أول مرة: " + (loaded / 1048576).toFixed(1) + " من " +
          (total ? (total / 1048576).toFixed(1) : "6.3") + " ميجا (" + pct + "%). المرة الجاية بيفتح أسرع من الكاش.");
      }
      aiProgress(99, "بنجهّز موديل المحصول على جهازك…");
      var buf = new Uint8Array(loaded);
      var off = 0;
      for (var i = 0; i < chunks.length; i++) { buf.set(chunks[i], off); off += chunks[i].length; }
      specialistSession = await ort.InferenceSession.create(buf, { executionProviders: ["wasm"] });
      specialistInputName = specialistSession.inputNames[0];
      specialistOutputName = specialistSession.outputNames[0];
      return specialistSession;
    })().catch(function (err) {
      specialistPromise = null;
      specialistSession = null;
      throw err;
    });
    return specialistPromise;
  }

  // نوافذ لنفس الصورة [إزاحة أفقية، إزاحة رأسية، انعكاس]. الست دول للموديل القديم؛ الموديل الحالي بيحدد نوافذه
  // في labels.json (المنتصف ومرآته). زيادة النوافذ لا تعتبر اختبارًا مستقلًا لدقة النموذج.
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
      img.onload = function () {
        var w = img.naturalWidth || 0;
        var h = img.naturalHeight || 0;
        if (!w || !h) {
          var unreadable = new Error("image decode failed");
          unreadable.code = "image";
          reject(unreadable);
          return;
        }
        if (Math.max(w, h) > MAX_IMAGE_EDGE || w * h > MAX_IMAGE_PIXELS) {
          var large = new Error("image dimensions too large");
          large.code = "dimensions";
          reject(large);
          return;
        }
        if (Math.min(w, h) < MIN_IMAGE_EDGE || Math.max(w, h) / Math.min(w, h) > 10) {
          var lowDetail = new Error("image too small or narrow");
          lowDetail.code = "resolution";
          reject(lowDetail);
          return;
        }
        resolve(img);
      };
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

  function softmaxValues(values) {
    var logits = Array.prototype.slice.call(values || []);
    var mx = -Infinity;
    logits.forEach(function (v) { if (v > mx) mx = v; });
    var sum = 0;
    var ex = logits.map(function (v) { var e = Math.exp(v - mx); sum += e; return e; });
    return ex.map(function (e) { return e / sum; });
  }

  function classifyPlantDoc(img, cropId) {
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
        .filter(function (pair) {
          var item = data && data.model && data.model.labels ? data.model.labels[labelsInfo.classes[pair[1]]] : null;
          return item && item.crop_id === cropId;
        })
        .sort(function (a, b) { return b[0] - a[0]; })
        .slice(0, 1);
      return idx.map(function (pair) {
        return { label: labelsInfo.classes[pair[1]], score: pair[0], min: ANSWER_MIN };
      });
    });
  }

  function drawSpecialistTensor(img) {
    var size = specialistLabelsInfo && specialistLabelsInfo.preprocess ? specialistLabelsInfo.preprocess.resize : 224;
    var cv = document.createElement("canvas");
    cv.width = size;
    cv.height = size;
    var cx = cv.getContext("2d");
    cx.drawImage(img, 0, 0, size, size);
    var d = cx.getImageData(0, 0, size, size).data;
    var n = size * size;
    var out = new Float32Array(3 * n);
    var prep = specialistLabelsInfo.preprocess;
    for (var i = 0; i < n; i++) {
      var q = i * 4;
      out[i] = (d[q] / 255 - prep.mean[0]) / prep.std[0];
      out[i + n] = (d[q + 1] / 255 - prep.mean[1]) / prep.std[1];
      out[i + 2 * n] = (d[q + 2] / 255 - prep.mean[2]) / prep.std[2];
    }
    return new ortRef.Tensor("float32", out, [1, 3, size, size]);
  }

  function classifySpecialist(img, cropId) {
    return loadSpecialistModel().then(function (sess) {
      var feeds = {};
      feeds[specialistInputName] = drawSpecialistTensor(img);
      return sess.run(feeds);
    }).then(function (out) {
      var probs = softmaxValues(out[specialistOutputName].data);
      return probs.map(function (score, i) {
        return { label: specialistLabelsInfo.classes[i], score: score, min: SPECIALIST_ANSWER_MIN };
      }).filter(function (item) {
        var meta = getModelLabel(item.label);
        return meta && meta.crop_id === cropId;
      }).sort(function (a, b) { return b.score - a.score; }).slice(0, 1);
    });
  }

  function classifyForCrop(img, cropId) {
    if (cropId === "corn") {
      return classifySpecialist(img, cropId).then(function (specialist) {
        var top = specialist[0];
        if (top && top.label === "Corn___Healthy") {
          if (top.score >= CORN_HEALTHY_MIN) return { predictions: specialist };
          return { healthUncertain: top };
        }
        return classifyPlantDoc(img, cropId).then(function (predictions) { return { predictions: predictions }; });
      }, function (err) {
        if (window.console && console.warn) console.warn("corn specialist unavailable; using crop-filtered fallback", err);
        return classifyPlantDoc(img, cropId).then(function (predictions) { return { predictions: predictions }; });
      });
    }
    if (cropId === "rice" || cropId === "wheat") {
      return classifySpecialist(img, cropId).then(function (predictions) { return { predictions: predictions }; });
    }
    return classifyPlantDoc(img, cropId).then(function (predictions) { return { predictions: predictions }; });
  }

  function handleUncertainCornHealth(item) {
    var pct = Math.round(item.score * 100);
    aiTopRender([{ label: item.label, score: item.score, ar: "ذرة / السلامة غير مؤكدة" }]);
    aiProgress(null, "");
    aiBadgeSet("القراءة غير حاسمة — " + pct + "%", "warn");
    aiError("درجة فئة الذرة السليمة أقل من الحد المعتمد (99%). مش هأكد سلامتها أو أنسب لها مرضًا من الصورة دي. جرّب صورة أقرب أو استخدم الإرشاد اليدوي.");
    setStatus("لم يظهر تشخيص أو علاج لأن حالة الورقة غير محسومة.", true);
    openManual();
  }

  function analyse(file, overrideGuard) {
    if (!photoCropSel || !photoCropSel.value) {
      if (result) result.hidden = true;
      aiShow(false);
      setStatus("اختار المحصول اللي في الصورة الأول عشان الموديل ما يخلطش بين الأنواع.", false);
      return;
    }
    var token = runToken;
    aiShow(true);
    if (guardContinueBtn) guardContinueBtn.hidden = true;
    aiBadgeSet("");
    aiTopClear();
    guardSet(null);
    aiProgress(1, "بنفحص الصورة الأول: هل فيها نبات؟");
    // نتيجة الإرشاد اليدوي تفضل مكانها لو قراءة الصورة فشلت — مش تختفي وتضيع.
    if (result && result.dataset.kind !== "manual") result.hidden = true;
    setStatus("", false);

    loadImage()
      .then(function (img) {
        if (token !== runToken) return null;
        var check = plantCheck(img);
        guardSet(check, !!overrideGuard);
        if (!check.ok && !overrideGuard) {
          rejectImage(check);
          return null;
        }
        var cropId = photoCropSel.value;
        return Promise.all([loadGate(), loadTreatmentGuide()])
          .then(function () {
            if (token !== runToken) return null;
            aiProgress(1, "بنحلل الصورة بموديل المحصول المختار…");
            return classifyForCrop(img, cropId);
          })
          .then(function (out) {
            if (!out || token !== runToken) return;
            if (out.healthUncertain) handleUncertainCornHealth(out.healthUncertain);
            else handlePrediction(out.predictions);
          });
      })
      .catch(function (err) {
        if (token !== runToken) return;
        if (err && err.code === "image") {
          aiBadgeSet("الصورة مش مقروءة", "bad");
          aiError("مش قادر أفتح الصورة دي. جرّب صورة واضحة بصيغة JPG أو PNG أو WebP أو GIF.");
          setStatus("الصورة مش مقروءة، فمفيش تشخيص اتعمل. جرّب صورة تانية.", true);
          return;
        }
        if (err && err.code === "dimensions") {
          aiBadgeSet("الصورة كبيرة جدًا", "warn");
          aiError("أبعاد الصورة أكبر من قدرة الفحص الآمن على الجهاز. قصّ الورقة المطلوبة أو صغّر الصورة ثم جرّب تاني.");
          setStatus("الصورة لم تُحلل؛ قصّ الجزء الواضح من الورقة أو اختار صورة أصغر.", true);
          return;
        }
        if (err && err.code === "resolution") {
          aiBadgeSet("تفاصيل الصورة قليلة", "warn");
          aiError("الصورة صغيرة أو طويلة جدًا لتمييز العلامة. اختار الصورة الأصلية أو قصّ الورقة المصابة بحيث تملأ معظم الصورة.");
          setStatus("الصورة لم تُحلل؛ جرّب صورة أقرب وأعلى دقة.", true);
          return;
        }
        aiBadgeSet("القراءة مش متاحة", "bad");
        aiError("مش قادر أحمّل موديل القراءة دلوقتي. الصورة لسه على جهازك؛ افتح الإرشاد اليدوي لنتيجة عامة حسب الأعراض، وهي مش نفس قراءة الصورة.");
        setStatus("قراءة الصورة مش متاحة الآن. الاختيارات اليدوية تحت شغالة زي ما هي.", true);
        openManual();
        if (window.console && console.warn) console.warn("model error", err);
      });
  }

  function handlePrediction(out) {
    // أقرب احتمال واحد بس بيتعرض (كان 3 قبل كده). الترشيح من الموديل نفسه، والدرجة زي ما هي مش متعدّلة.
    var list = (out || []).slice(0, 1).map(function (r) {
      var m = getModelLabel(r.label);
      return {
        label: r.label,
        score: r.score,
        min: r.min || ANSWER_MIN,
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
    var entry = getModelLabel(top.label);

    if (!entry) {
      aiBadgeSet("قراءة غير معروفة", "bad");
      aiError("مش قادر أربط قراءة الصورة بإرشاد مناسب. افتح الإرشاد اليدوي حسب الأعراض.");
      openManual();
      return;
    }

    var expectedCropId = photoCropSel ? photoCropSel.value : "";
    if (entry.crop_id !== expectedCropId) {
      var selectedOption = photoCropSel && photoCropSel.options[photoCropSel.selectedIndex];
      var expectedCropLabel = selectedOption ? selectedOption.textContent : "المحصول المختار";
      var cropHasHealthyClass = Boolean(Object.keys(data && data.model && data.model.labels || {}).some(function (label) {
        var item = data.model.labels[label];
        return item.crop_id === expectedCropId && item.healthy;
      }) || Object.keys(specialistLabelsInfo && specialistLabelsInfo.labels || {}).some(function (label) {
        var item = specialistLabelsInfo.labels[label];
        return item.crop_id === expectedCropId && item.healthy;
      }));
      aiProgress(null, "");
      aiTopClear();
      aiBadgeSet("المحصول مش مطابق للصورة", "warn");
      aiRejectLines([
        "المحصول اللي اخترته " + expectedCropLabel + "، لكن الموديل رجّح صورة من نوع نبات مختلف.",
        cropHasHealthyClass
          ? "مش هنعرض النتيجة لمحصول مختلف. جرّب صورة أقرب للورقة أو استخدم الإرشاد اليدوي."
          : "الموديل ما عندوش فئة للورقة السليمة من " + expectedCropLabel + "؛ ما نقدرش نأكد سلامتها من الصورة دي."
      ]);
      setStatus("نوع المحصول في الصورة غير مؤكد. لم يظهر تشخيص أو علاج.", true);
      openManual();
      return;
    }

    if (top.score < top.min) {
      // الحاجز ثابت: مفيش تشخيص ولا علاج تحت حد العرض. بس المستخدم لازم يطلع
      // بخطوات مفيدة وخطوات جمع معلومات، مش بشاشة واقفة.
      aiBadgeSet("القراءة مش واثقة — درجة الموديل " + pctText, "warn", ["القراءة مش واثقة، درجة الموديل", pctText]);
      aiProgress(null, "الدرجة أقل من حد العرض (" + Math.round(top.min * 100) + "%)، فمفيش تشخيص. تحت في خطوات آمنة تجمع بيها معلومات لحد ما الصورة تبقى أوضح.");
      lowScoreGuidance(top, entry, pctText);
      return;
    }

    var tone = top.score >= CONFIDENT ? "" : "warn";
    var badge = "درجة الموديل " + pctText;
    var healthy = Boolean(entry.healthy);

    // الورقة السليمة نتيجة مستقلة ولا تحتاج إدراجًا في مرجع الأمراض أو علاجًا.
    // تظل فئات المرض مربوطة ببوابة الكتاب قبل عرض أي إرشاد علاجي.
    if (!healthy) {
      var gate = gateCheck(top.label);
      if (!gate.ok) {
        aiProgress(null, "");
        if (gate.reason === "gate_unavailable") {
          aiBadgeSet("المرجع غير متاح مؤقتًا", "warn");
          aiError("قراءة الصورة ظهرت، لكن مرجع الإرشادات لم يتحمّل؛ لذلك لن أظهر علاجًا الآن. جرّب اختيار الصورة مرة أخرى، أو افتح الإرشاد اليدوي.");
          setStatus("مرجع الإرشادات غير متاح مؤقتًا.", true);
          openManual();
          return;
        }
        aiBadgeSet("تصنيف خارج المرجع", "bad");
        aiRejectBook(top.ar);
        openManual();
        if (window.console && console.warn) console.warn("gate refused", top.label, gate.reason, pctText);
        return;
      }
    }

    aiBadgeSet(badge, tone, scoreParts);
    aiProgress(null, healthy
      ? "النموذج يرجّح ورقة سليمة من " + entry.crop + ". ده لا يستبعد مشكلة في أجزاء أخرى من النبات."
      : "أقرب فئة: " + top.ar + ". راجع العلامة الظاهرة والمحصول قبل اقتراح الخطوات.");

    var notes = [];
    if (data.crop_notes && data.crop_notes[entry.crop_id]) notes.push(data.crop_notes[entry.crop_id]);

    var treatmentRecord = !healthy && treatmentInfo && treatmentInfo.classes ? treatmentInfo.classes[top.label] : null;
    var officialRef = treatmentInfo && treatmentInfo.reference ? treatmentInfo.reference : null;
    var treatment = null;
    if (!healthy) {
      var treatmentSteps = treatmentRecord ? treatmentRecord.first_steps : [];
      var bookHref = officialRef && officialRef.book_url ? officialRef.book_url : "";
      if (bookHref && treatmentRecord && treatmentRecord.pdf_page) bookHref += "#page=" + treatmentRecord.pdf_page;
      treatment = {
        title: "خطوات أولية آمنة — بعد مطابقة العلامة",
        steps: treatmentSteps,
        note: officialRef ? officialRef.note : "المبيد لا يتحدد من الصورة أو درجة النموذج. راجع أحدث تسجيل وتوصية رسمية، واتبع ملصق العبوة وفترة ما قبل الحصاد.",
        href: bookHref,
        linkLabel: treatmentRecord ? "افتح جدول التوصية لهذا المحصول — إصدار 2025، صفحة " + treatmentRecord.book_page : "افتح مرجع التوصيات الزراعية",
        officialHref: officialRef && officialRef.official_site ? officialRef.official_site : "https://www.apc.gov.eg/"
      };
      if (!treatmentSteps.length) treatment.steps = ["لا توجد خطوات مخصصة محملة لهذه الفئة؛ لن أقترح مبيدًا. راجع مهندسًا زراعيًا وصفحة اللجنة الرسمية قبل المعاملة."];
    }

    renderResult({
      eyebrow: healthy ? "حالة الورقة — سليمة مبدئيًا" : "قراءة من الصورة — احتمال مطابق",
      title: healthy ? "الورقة تبدو سليمة — " + entry.crop : "أقرب احتمال: " + entry.crop + " — " + entry.disease,
      badge: badge,
      badgeParts: scoreParts,
      badgeTone: tone,
      disclaimer: healthy
        ? "قراءة إرشادية على جهازك، ودرجة النموذج مش نسبة دقة مضمونة. لو في أعراض على أجزاء تانية من النبات، صوّرها أو استخدم الإرشاد اليدوي. الصورة لا تُرفع لأي سيرفر."
        : "الصورة اتقرت على جهازك بموديل متدرّب على صور PlantDoc. الدرجة هي مخرج النموذج وليست نسبة دقة مضمونة؛ راجع اسم المحصول والصورة قبل الإرشادات. الصورة لا تُرفع لأي سيرفر، والنتيجة لا تغني عن مهندس زراعة.",
      healthy: healthy,
      agronomist: healthy ? "" : "لو الإصابة منتشرة أو بتزيد بسرعة، ابعتها لمهندس أو معمل قبل أي رش.",
      confirm: healthy ? null : {
        clue: (entry.causes && entry.causes[0] && entry.causes[0].detail) || "قارن شكل الإصابة بمرجع موثوق قبل العلاج.",
        line: "هل المحصول هو " + entry.crop + " والعلامة الموضحة فوق ظاهرة فعلًا؟",
        label: "العلامة والمحصول مطابقان، اعرض الخطوات"
      },
      causeTitle: healthy ? "اللي ظهر في الصورة" : "علامات تحتاج مقارنة قبل اعتبارها مرضًا",
      stepsTitle: healthy ? "متابعة الورقة" : "ماذا تعمل الآن؟",
      prevTitle: entry.prev_title || (healthy ? "الوقاية والمتابعة" : "ملاحظات الوقاية"),
      causes: entry.causes || [],
      steps: healthy ? (entry.steps || []) : [],
      treatment: treatment,
      prevention: healthy ? (entry.prevention || []) : [],
      products: [],
      noneNote: healthy ? "" : "الكتالوج الحالي لا يتضمن منتجًا مثبتًا لعلاج هذا التشخيص؛ استشر مهندسًا زراعيًا قبل أي تسميد علاجي أو رش.",
      notes: notes
    });
  }

  // ---------- الأحداث ----------
  if (fileInput) {
    fileInput.addEventListener("change", function () {
      var f = fileInput.files && fileInput.files[0];
      clearPreview();
      if (!f) return;
      if (f.type && !/^image\//.test(f.type)) {
        setStatus("الملف المختار مش صورة. اختار صورة بصيغة JPG أو PNG أو WebP أو GIF.", true);
        return;
      }
      if (!f.size || f.size > MAX_IMAGE_BYTES) {
        setStatus(f.size ? "حجم الصورة أكبر من 20 ميجابايت. اختار صورة أصغر لتجنب بطء الجهاز." : "الملف فاضي أو غير مكتمل. اختار صورة تانية.", true);
        fileInput.value = "";
        return;
      }
      selectedPhoto = f;
      previewUrl = URL.createObjectURL(f);
      if (preview) preview.src = previewUrl;
      if (previewWrap) previewWrap.hidden = false;
      if (fileMeta) {
        fileMeta.textContent = f.name + " · " + (f.size < 1024 ? "أقل من ١ كيلوبايت" : Math.round(f.size / 1024) + " كيلوبايت");
      }
      if (!photoCropSel || !photoCropSel.value) {
        if (result) result.hidden = true;
        aiShow(false);
        setStatus("الصورة جاهزة. اختار المحصول عشان نبدأ القراءة.", false);
        return;
      }
      analyse(f);
    });
  }

  if (guardContinueBtn && fileInput) {
    guardContinueBtn.addEventListener("click", function () {
      var f = selectedPhoto;
      if (f) analyse(f, true);
    });
  }

  if (photoCropSel) {
    photoCropSel.addEventListener("change", function () {
      updatePhotoCropNote();
      if (cropSel && cropSel.value !== photoCropSel.value) {
        cropSel.value = photoCropSel.value;
        cropSel.dispatchEvent(new Event("change", { bubbles: true }));
      }
      if (selectedPhoto) {
        runToken += 1;
        analyse(selectedPhoto);
      } else if (photoCropSel.value) {
        setStatus("المحصول اتحدد. اختار صورته عشان تبدأ القراءة.", false);
      }
    });
  }

  // الإطار المتقطع بيوحي بالسحب والإفلات، فنخليه شغال فعلًا.
  var dropZone = fileInput ? fileInput.closest(".dx-file") : null;
  if (dropZone && fileInput) {
    ["dragenter", "dragover"].forEach(function (type) {
      dropZone.addEventListener(type, function (e) {
        e.preventDefault();
        dropZone.classList.add("is-drop");
      });
    });
    ["dragleave", "dragend"].forEach(function (type) {
      dropZone.addEventListener(type, function () { dropZone.classList.remove("is-drop"); });
    });
    dropZone.addEventListener("drop", function (e) {
      e.preventDefault();
      dropZone.classList.remove("is-drop");
      var dt = e.dataTransfer;
      if (!dt || !dt.files || !dt.files.length) return;
      try {
        fileInput.files = dt.files;
      } catch (err) {
        setStatus("مش قادر أستقبل الملف بالسحب. استخدم زرار اختيار الصورة.", true);
        return;
      }
      fileInput.dispatchEvent(new Event("change", { bubbles: true }));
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

  [cropSel, organSel, symSel, patternSel, recentChangeSel, progressionSel].forEach(function (s) {
    if (s) s.addEventListener("change", renderManual);
  });

  if (bookCropSel) bookCropSel.addEventListener("change", renderBookIndex);
  if (bookSearch) bookSearch.addEventListener("input", renderBookIndex);

  if (cropSel) {
    cropSel.addEventListener("change", function () {
      var extra = (data && data.crop_symptoms && data.crop_symptoms[cropSel.value]) || [];
      fillSelect(symSel, (data && data.symptoms ? data.symptoms : []).concat(extra),
        extra.length ? "اختار العرض الأساسي (فيه أعراض خاصة بالمحصول ده)" : "اختار العرض الأساسي",
        "مش لاقي العرض المناسب / مش متأكد");
      renderManual();
    });
  }

  setStatus("بيتم تحميل بيانات التشخيص…", false);
  fetch("data/diagnose.json?v=20261217-01", { headers: { Accept: "application/json" } })
    .then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    })
    .then(function (json) {
      data = json;
      return loadSpecialistLabels().then(function () {
      // اربط اسم المحصول الإنجليزي بمفتاح المحصول في القائمة عشان ملاحظات المحصول
      if (data.model && data.model.labels) {
        var map = { "تفاح": "apple", "كرز": "cherry", "ذرة": "corn", "خوخ": "peach", "فراولة": "strawberry",
          "توت العليق": "raspberry", "فول صويا": "soybean", "بلوبيري": "blueberry", "كوسة وقرع": "squash",
          "طماطم": "tomato", "بطاطس": "potato", "فلفل": "pepper", "عنب": "grape", "موالح": "citrus" };
        Object.keys(data.model.labels).forEach(function (k) {
          var e = data.model.labels[k];
          e.crop_id = map[e.crop] || "";
        });
        var modelCropIds = {};
        Object.keys(data.model.labels).forEach(function (k) {
          var cropId = data.model.labels[k].crop_id;
          if (cropId) modelCropIds[cropId] = true;
        });
        Object.keys(specialistLabelsInfo && specialistLabelsInfo.labels || {}).forEach(function (k) {
          var cropId = specialistLabelsInfo.labels[k].crop_id;
          if (cropId) modelCropIds[cropId] = true;
        });
        fillSelect(photoCropSel, (data.crops || []).filter(function (crop) { return modelCropIds[crop.id]; }), "اختار المحصول");
        updatePhotoCropNote();
      }
      data.all_symptoms = (data.symptoms || []).slice();
      if (data.crop_symptoms) {
        Object.keys(data.crop_symptoms).forEach(function (k) {
          data.all_symptoms = data.all_symptoms.concat(data.crop_symptoms[k] || []);
        });
      }
      fillSelect(cropSel, data.crops || [], "اختار المحصول", "مش متأكد من اسم المحصول");
      fillSelect(organSel, data.organs || [], "اختار العضو المصاب", "مش متأكد من العضو");
      fillSelect(symSel, data.symptoms || [], "اختار العرض الأساسي", "مش لاقي العرض المناسب / مش متأكد");
      setStatus("اختار المحصول والصورة، أو استخدم الإرشاد اليدوي حسب الأعراض.", false);
      });
    })
    .catch(function () {
      setStatus("ملف بيانات التشخيص مش متاح الآن. جرّب تحديث الصفحة.", true);
    });
  loadBookIndex();
})();
