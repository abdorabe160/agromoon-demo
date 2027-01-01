// أجرو مون — صفحة تشخيص النبات
// القراءة بتحصل على جهاز الزائر: موديل DINOv2 ViT-S متدرّب على PlantDoc (ONNX int8) بيشتغل جوه المتصفح بـ onnxruntime-web.
// استثناء واحد باختيار الزائر: زرار قراءة السحابة بيرفع نسخة مصغّرة لموديل Google Gemini عن طريق Cloudflare Worker — راجع VISION_URL تحت. المفتاح مش في الصفحة، هو secret في الـWorker.
(function () {
  "use strict";

  var root = document.getElementById("dx");
  if (!root) return;

  // 2026-12-26: الحل الهجين بموافقة المستخدم — القراءة المحلية على الجهاز الأول،
  // والسحابة (جوجل) بس بزرار صريح لما المحلي مش واثق أو كرأي تاني. كده السقف المجاني ما بيتحرقش على كل صورة.
  var ORT_URL = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.2/dist/ort.wasm.min.mjs";
  var ORT_WASM = "https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.2/dist/";
  // الموديل القديم (EfficientNet-B0) لسه في model/plantdoc/ للرجوع: غيّر الرابطين دول بس، والمعالجة وحد العرض بيتقروا من labels.json.
  var MODEL_URL = "model/plantdoc-dinov2s/plantdoc_dinov2s14_224_int8_pc.onnx?v=2";
  var LABELS_URL = "model/plantdoc-dinov2s/labels.json?v=6";
  var SPECIALIST_MODEL_URL = "model/maize-health/corn-rice-wheat-vit-int8.onnx?v=1";
  var SPECIALIST_LABELS_URL = "model/maize-health/labels.json?v=1";
  // بوابة المرجع: قائمة المحاصيل والأمراض المعتمدة من كتاب التوصيات. الملف بيتولّد من الكتاب
  // بـ tools/build_book_gate.py، فالتحديث بيحصل في البيانات مش في الكود.
  var GATE_URL = "data/book-gate.json?v=20261229-01";
  var TREAT_URL = "data/treatments.json?v=20261224-01";
  // أمراض معروفة مالهاش بند في الكتاب: اسم + أعراض + خطوات آمنة بس، من غير أي مبيد.
  var KNOWN_URL = "data/known-unregistered.json?v=20261224-01";
  // القيم دي احتياطية بس؛ القيم الفعلية بتيجي من labels.json → preprocess و answer_min بعد تحميله.
  var RESIZE = 288;
  var CROP = 256;
  var MEAN = [0.485, 0.456, 0.406];
  var STD = [0.229, 0.224, 0.225];
  var CONFIDENT = 0.60;
  // حد العرض للموديل العام: labels.json → answer_min (0.55 = فوق نقطة دقة 90% على عينة التحقق؛ كان 0.82 نقطة 95%). الدرجة ليست ضمان دقة.
  var ANSWER_MIN = 0.60;
  // موديل الذرة والقمح والأرز المتخصص له حده القديم.
  var SPECIALIST_ANSWER_MIN = 0.60;
  var CORN_HEALTHY_MIN = 0.99;
  // حد قبول «سليمة» لوحده: أعلى من حد باقي الفئات (answer_min 0.60) لأن الخطأ هنا مش
  // تشخيص غلط لكن طمأنة مزارع على ورقة مصابة، وده أغلى خطأ في الصفحة. وكمان «سليمة»
  // عمرها ما بتتقبل من الموديل المحلي لوحده — لازم تأكيد من موديل الرؤية الخارجي.
  var HEALTHY_MIN = 0.90;
  var MIN_IMAGE_EDGE = 160;
  var MAX_IMAGE_BYTES = 20 * 1024 * 1024;
  var MAX_IMAGE_PIXELS = 25000000;
  var MAX_IMAGE_EDGE = 12000;

  // قراءة احتياطية بموديل رؤية خارجي (Cloudflare Worker + Google Gemini). فاضية = الميزة مقفولة تمامًا والصورة عمرها ما بتترفع.
  // بعد نشر الـWorker حط رابطه هنا. للاختبار: ?vision=http://127.0.0.1:8000/api/vision أو window.AGROMOON_VISION_URL.
  var VISION_URL = "https://agromoon-vision.abdorabe160.workers.dev/";
  var VISION_MAX_EDGE = 1024;
  var VISION_QUALITY = 0.85;
  var VISION_TIMEOUT_MS = 60000;
  // المحاولة التانية أقصر عمدًا: أقصى انتظار كلي يبقى حوالي ٨٠ ثانية، مش دقيقتين.
  var VISION_RETRY_TIMEOUT_MS = 20000;
  var VISION_MIN_CONF = 0.45; // تحت كده بنقول صريح إن القراءة مش مؤكدة

  // فحص الصورة: هل دي صورة نبات؟ (الأرقام اللي تحت هي حدود الفحص، ومكتوبة في التعليق اللي فوق الدالة)
  var GUARD_SAMPLE = 160;
  var GUARD_HUE_MIN = 55;
  var GUARD_HUE_MAX = 170;
  var GUARD_MIN_SAT = 0.18;
  var GUARD_MIN_VAL = 0.10;
  var GUARD_MIN_GREEN = 0.10;
  var GUARD_MIN_TEXTURE = 1.5;

  // فحص جودة الصورة قبل الموديل، على نفس مقاس قراءة الموديل (الضلع الصغير 256 والمربع اللي في النص 224).
  // الحدود اتختارت على عينة التحقق من صور التدريب ونسخ منها اتعملها هز وتضليم وحرق إضاءة صناعيًا، مش على صور الاختبار.
  // الصور السليمة في عينة التحقق ما وقعش منها ولا صورة تحت أي حد من دول.
  var Q_RESIZE = 256;
  var Q_CROP = 224;
  var Q_BLUR_HARD = 4;     // الحدة أقل من كده = تفاصيل الورقة ضاعت (هزة قوية). اتقاست على نسخ JPEG زي صور الموبايل
  // حد التحذير أوسع من حد الحجب عمدًا: التحذير قبل القراءة لازم يلقط الصورة الواضح إنها ضعيفة
  // (ضلمة ومهزوزة سجلت حدة ~12 في اختبار حي وما ظهرلهاش تحذير)، والمستخدم يقدر يكمّل رغم كده.
  var Q_BLUR_WARN = 25;
  var Q_DARK_HARD = 10;    // متوسط الإضاءة من 255
  var Q_DARK_WARN = 50;
  var Q_DARK_FRAC_WARN = 0.35; // نسبة بكسلات شبه سودا: صورة ضلمة حتى لو متوسطها عدى حد التحذير
  var Q_CLIP_HARD = 0.95;  // نسبة البكسلات المحروقة من النور
  var Q_CLIP_WARN = 0.80;

  // فحص "هل دي ورقة نبات الموديل يعرفها؟": تشابه بصمة الصورة مع نماذج من صور التدريب. القيم الفعلية من labels.json → ood.
  var OOD_MIN = 0.45;
  // حجب صريح: أقل من كده الصورة مش ورقة نبات — مفيش قراءة ومفيش نداء للموديل الخارجي.
  // اتختار على عينة القياس: أقل ورقة حقيقية سجلت 62 من 100 (طماطم لفحة مبكرة)، وصورة
  // كوز ذرة (مش ورقة) سجلت 41، وورق عنب 80. فـ50 بتسيب ~12 نقطة تحت أقل ورقة
  // و~9 نقاط فوق الكوز.
  var OOD_HARD = 0.50;
  // الحجب بإشارة واحدة كان بيقفل 11 ورقة حقيقية من 236 في التقييم (18 ديسمبر). عشان كده الحجب الفعلي
  // محتاج إشارتين مستقلتين: بصمة بعيدة عن أوراق التدريب + فئة "Invalid" من الموديل المتخصص ≥ 0.5.
  // بالشرطين: صفر ورقة حقيقية اتقفلت من 236، و12 من 17 صورة مش ورقة اتقفلت.
  var INVALID_MIN = 0.5;
  // بين الحدين: الصورة قريبة من الورق بس مش واثقة — تعدي بتحذير بدل الحجب.
  var OOD_WARN = 0.60;
  var oodProtos = null;
  var headProtos = null;
  var headLinear = null;
  var SMALL_LEAF_MAX_BOX = 0.4;
  // المحاصيل اللي الموديل عنده فئات ليها (بتتحدد من labels.json وقت التحميل).
  var modelCropIds = {};
  // تحذير فحص "هل دي ورقة" لما نكمّل القراءة بالتنبيه بدل الحجب.
  var leafWarningText = null;
  // أعلى عدد احتمالات بتتعرض للمستخدم.
  var TOP_N = 3;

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
  var visionBox = document.getElementById("dx-vision");
  var status = document.getElementById("dx-status");
  var aiBox = document.getElementById("dx-ai");
  var aiBadge = document.getElementById("dx-ai-badge");
  var aiBarWrap = document.getElementById("dx-ai-bar-wrap");
  var aiBar = document.getElementById("dx-ai-bar");
  var aiMsg = document.getElementById("dx-ai-msg");
  var aiTop = document.getElementById("dx-ai-top");
  var guardLine = document.getElementById("dx-guard");
  var guardContinueBtn = document.getElementById("dx-guard-continue");
  var qualityList = document.getElementById("dx-quality");
  var cameraInput = document.getElementById("dx-camera");
  var cameraBtn = document.getElementById("dx-camera-btn");
  var warmLine = document.getElementById("dx-warm");
  var shareBox = document.getElementById("dx-share");
  var shareBtn = document.getElementById("dx-share-btn");
  var shareNote = document.getElementById("dx-share-note");
  var historyBox = document.getElementById("dx-history");
  var historyList = document.getElementById("dx-history-list");
  var historyClearBtn = document.getElementById("dx-history-clear");
  var readConfirm = document.getElementById("dx-read-confirm");
  var readConfirmMsg = document.getElementById("dx-read-confirm-msg");
  var readQuality = document.getElementById("dx-read-quality");
  var readStartBtn = document.getElementById("dx-read-start");
  var readChangeBtn = document.getElementById("dx-read-change");
  var visionCtrl = null; // AbortController لطلب الموديل الجاري، عشان زرار الإلغاء وتغيير المحصول يوقفوه
  var heatBtn = document.getElementById("dx-heat-toggle");
  var heatNote = document.getElementById("dx-heat-note");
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
  var pendingQualityWarn = false; // تحذير جودة ظهر قبل القراءة: ضغطة «كمّل رغم كده» واحدة تبدأ القراءة فعلًا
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
  var knownInfo = null;
  var knownPromise = null;
  var treatmentInfo = null;
  var bookIndex = [];
  var bookPromise = null;
  var ortRef = null;
  var inputName = null;
  var outputName = null;
  var modelAbort = null;
  var runToken = 0;
  var modelWaits = 0;
  var lastImg = null;
  var currentShare = null;
  var heatUrl = null;
  var heatOn = false;
  var GUARD_BTN_TEXT = guardContinueBtn ? guardContinueBtn.textContent : "";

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
    if (check.reason !== "unreadable") showContinue();
    else if (guardContinueBtn) guardContinueBtn.hidden = true;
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

  // ---------- فحص جودة الصورة ----------
  // نفس الحسبة في /home/a/agromoon-train/out/smart-images/scripts/quality.py اللي اتختارت بيها الحدود:
  // الحدة = المئين 90 لتباين لابلاسيان على شبكة 8×8 (عشان خلفية مموّهة ورا ورقة واضحة ما تتحسبش هزة)،
  // ومضبوطة على الإضاءة عشان الصورة الضلمة ما تتحسبش مهزوزة.
  function photoQuality(img) {
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    var nw, nh;
    if (w < h) { nw = Q_RESIZE; nh = Math.round(h * Q_RESIZE / w); }
    else { nh = Q_RESIZE; nw = Math.round(w * Q_RESIZE / h); }
    var cv = document.createElement("canvas");
    cv.width = nw; cv.height = nh;
    var cx = cv.getContext("2d", { willReadFrequently: true });
    cx.drawImage(img, 0, 0, nw, nh);
    var C = Q_CROP;
    var d = cx.getImageData(Math.floor((nw - C) / 2), Math.floor((nh - C) / 2), C, C).data;
    var Y = new Float32Array(C * C);
    var sum = 0, dark = 0, clip = 0;
    for (var i = 0; i < C * C; i++) {
      var r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
      var y = 0.299 * r + 0.587 * g + 0.114 * b;
      Y[i] = y; sum += y;
      if (y < 30) dark += 1;
      if (Math.max(r, g, b) >= 250) clip += 1;
    }
    var L = C - 2;
    var n = Math.floor(L / 8);
    var tiles = [];
    for (var ty = 0; ty < 8; ty++) {
      for (var tx = 0; tx < 8; tx++) {
        var s1 = 0, s2 = 0, cnt = 0;
        for (var yy = ty * n; yy < (ty + 1) * n; yy++) {
          for (var xx = tx * n; xx < (tx + 1) * n; xx++) {
            var p = (yy + 1) * C + (xx + 1);
            var lap = Y[p - C] + Y[p + C] + Y[p - 1] + Y[p + 1] - 4 * Y[p];
            s1 += lap; s2 += lap * lap; cnt += 1;
          }
        }
        var m = s1 / cnt;
        tiles.push(s2 / cnt - m * m);
      }
    }
    tiles.sort(function (a, b) { return a - b; });
    var k = 0.9 * (tiles.length - 1);
    var lo = Math.floor(k);
    var sharp = tiles[lo] + (k - lo) * (tiles[Math.min(lo + 1, tiles.length - 1)] - tiles[lo]);
    var mean = sum / (C * C);
    var norm = 128 / Math.max(mean, 10);
    return { sharp: sharp * norm * norm, mean: mean, dark: dark / (C * C), clip: clip / (C * C) };
  }

  var Q_MSG = {
    blurHard: "الصورة مهزوزة جدًا وتفاصيل الورقة مش باينة. ثبّت الموبايل وقرّب من الورقة، واستنى الكاميرا تظبط الفوكس قبل ما تصوّر.",
    blurWarn: "الصورة فيها هزة خفيفة أو الفوكس مش مظبوط. ثبّت الموبايل وقرّب من الورقة لو النتيجة طلعت مش واثقة.",
    darkHard: "الصورة ضلمة جدًا ومش باين فيها لون الورقة. صوّر في ضوء النهار أو قدّام شباك.",
    darkWarn: "الإضاءة ضعيفة، وألوان البقع ممكن ما تبانش صح. صوّر في ضوء طبيعي لو تقدر.",
    clipHard: "الصورة محروقة من النور ومش باين فيها لون الورقة. ابعد عن الشمس المباشرة أو اعمل ضل بإيدك على الورقة.",
    clipWarn: "في نور زيادة في الصورة. خلي الورقة في ضل خفيف عشان البقع والألوان تبان.",
    small: "الورقة صغيرة في الصورة. قرّب الموبايل لحد ما الورقة تملأ أغلب الصورة.",
    smallHard: "الورقة باينة صغيرة أو بعيدة في الصورة، فتفاصيلها مش واضحة. قرّب الموبايل لحد ما الورقة تملأ أغلب الصورة، وصوّرها لوحدها.",
    notClearLeaf: "مش باين في الصورة ورقة نبات واضحة. صوّر ورقة واحدة من قريب في ضوء طبيعي، وخليها تملأ أغلب الصورة.",
    leafPart: "الورقة باينة في جزء صغير بس من الصورة. قرّب منها وخليها تملأ أغلب الصورة عشان العلامات تبان.",
    flat: "تفاصيل الورقة مش باينة في الصورة. قرّب من الورقة وصوّر في ضوء طبيعي من غير فلاش قوي."
  };

  // check اختياري (نتيجة plantCheck): بيفرّق سبب ضعف الحدة — ورقة صغيرة/بعيدة شكلها في الأرقام
  // زي الهزة، بس الحل مختلف (تقريب مش تثبيت). وبيضيف تحذير «مش ورقة واضحة» قبل القراءة،
  // وهو نفس إشارة فحص ما بعد القراءة (أخضر ورقي + نسيج) بدل ما تظهر المفاجأة بعدها.
  function qualityIssues(q, check) {
    var hard = [], warn = [];
    var green = check ? check.green : null;
    var tinyLeaf = green !== null && green > 0.002 && green < 0.02;
    if (q.sharp < Q_BLUR_HARD) hard.push(tinyLeaf ? Q_MSG.smallHard : Q_MSG.blurHard);
    else if (q.sharp < Q_BLUR_WARN) warn.push(tinyLeaf ? Q_MSG.small : Q_MSG.blurWarn);
    if (q.mean < Q_DARK_HARD) hard.push(Q_MSG.darkHard);
    else if (q.mean < Q_DARK_WARN || q.dark > Q_DARK_FRAC_WARN) warn.push(Q_MSG.darkWarn);
    if (q.clip > Q_CLIP_HARD) hard.push(Q_MSG.clipHard);
    else if (q.clip > Q_CLIP_WARN) warn.push(Q_MSG.clipWarn);
    if (green !== null && green < GUARD_MIN_GREEN && !tinyLeaf) {
      warn.push(green <= 0.002 ? Q_MSG.notClearLeaf : Q_MSG.leafPart);
    } else if (check && green >= GUARD_MIN_GREEN && check.texture < GUARD_MIN_TEXTURE) {
      warn.push(Q_MSG.flat);
    }
    return { hard: hard, warn: warn };
  }

  function qualitySet(lines) {
    if (!qualityList) return;
    qualityList.innerHTML = "";
    (lines || []).forEach(function (t) { qualityList.appendChild(el("li", null, t)); });
    qualityList.hidden = !(lines && lines.length);
  }

  function qualityAdd(line) {
    if (!qualityList) return;
    qualityList.appendChild(el("li", null, line));
    qualityList.hidden = false;
  }

  function showContinue(text) {
    if (!guardContinueBtn) return;
    guardContinueBtn.textContent = text || GUARD_BTN_TEXT;
    guardContinueBtn.hidden = false;
  }

  // صورة مش صالحة بوضوح: مفيش قراءة، والسبب مكتوب بخطوة عملية. المستخدم يقدر يكمّل على مسؤوليته.
  function rejectQuality(hard) {
    aiProgress(null, "");
    aiBadgeSet("الصورة محتاجة تتعاد", "warn");
    aiRejectLines(hard.concat(["صوّر تاني، أو كمّل بالصورة دي مع التنبيه."]));
    qualitySet([]);
    showContinue("كمّل بالصورة دي مع التنبيه");
    setStatus("الصورة ما اتقرتش لأن جودتها مش كفاية. جرّب صورة تانية.", true);
  }

  // ---------- فحص "هل دي ورقة الموديل يعرفها؟" ----------
  function loadOodProtos() {
    if (oodProtos || !labelsInfo || !labelsInfo.ood || !labelsInfo.ood.b64) return oodProtos;
    var o = labelsInfo.ood;
    var bin = atob(o.b64);
    var P = new Float32Array(o.n * o.dim);
    for (var r = 0; r < o.n; r++) {
      var ss = 0;
      for (var c = 0; c < o.dim; c++) {
        var v = bin.charCodeAt(r * o.dim + c);
        v = v > 127 ? v - 256 : v;
        P[r * o.dim + c] = v;
        ss += v * v;
      }
      var inv = 1 / Math.sqrt(ss || 1);
      for (var c2 = 0; c2 < o.dim; c2++) P[r * o.dim + c2] *= inv;
    }
    if (o.min_cos) OOD_MIN = o.min_cos;
    oodProtos = { P: P, n: o.n, dim: o.dim };
    return oodProtos;
  }

  // رأس تصنيف بديل (2026-12-28): بروتوتايب لكل فئة = متوسط بصمة صور التدريب في PlantDoc.
  // اتقاس على اختبار PlantDoc: دقة أعلى خصوصًا بطاطس وطماطم من رأس ONNX الأصلي،
  // وخصم بسيط لفئات «سليمة» عشان المريض ما يتقالش سليم بثقة. الأوزان في labels.json.
  function headProbs(emb) {
    if (!labelsInfo || !labelsInfo.head_override || !emb) return null;
    var h = labelsInfo.head_override;
    if (!headProtos) {
      var bin = atob(h.b64);
      var P = new Float32Array(h.n * h.dim);
      for (var r = 0; r < h.n; r++) {
        var ss = 0;
        for (var c = 0; c < h.dim; c++) {
          var v = bin.charCodeAt(r * h.dim + c);
          v = v > 127 ? v - 256 : v;
          P[r * h.dim + c] = v;
          ss += v * v;
        }
        var inv = 1 / Math.sqrt(ss || 1);
        for (var c2 = 0; c2 < h.dim; c2++) P[r * h.dim + c2] *= inv;
      }
      headProtos = P;
    }
    if (emb.length !== h.dim) return null;
    var es = 0, i;
    for (i = 0; i < emb.length; i++) es += emb[i] * emb[i];
    var einf = 1 / Math.sqrt(es || 1);
    var healthy = labelsInfo.healthy_classes || [];
    var logits = [];
    for (var k = 0; k < h.n; k++) {
      var dot = 0;
      for (i = 0; i < h.dim; i++) dot += emb[i] * einf * headProtos[k * h.dim + i];
      var logit = dot * h.scale;
      if (healthy.indexOf(labelsInfo.classes[k]) >= 0) logit += h.healthy_bias || 0;
      logits.push(logit);
    }
    var protoProbs = softmaxValues(logits);
    // رأس خطي (logistic regression) مدرّب على PlantDoc + عينة PlantVillage؛
    // فئات البطاطس تفضل على احتمالات البروتوتايب لأن تدريب المعمل ضرّ بطاطس الحقل.
    if (!h.linear || !h.linear.b64) return protoProbs;
    if (!headLinear) {
      var lbin = atob(h.linear.b64);
      var W = new Float32Array(h.n * h.dim);
      for (var r2 = 0; r2 < h.n; r2++) {
        for (var c3 = 0; c3 < h.dim; c3++) {
          var v2 = lbin.charCodeAt(r2 * h.dim + c3);
          if (v2 > 127) v2 -= 256;
          W[r2 * h.dim + c3] = v2 * h.linear.row_scale[r2];
        }
      }
      headLinear = W;
    }
    var llogits = [];
    for (var k2 = 0; k2 < h.n; k2++) {
      var d2 = 0;
      for (i = 0; i < h.dim; i++) d2 += emb[i] * einf * headLinear[k2 * h.dim + i];
      var ll = (d2 + h.linear.bias[k2]) * (h.linear.logit_scale || 1);
      if (healthy.indexOf(labelsInfo.classes[k2]) >= 0) ll += h.healthy_bias || 0;
      llogits.push(ll);
    }
    var linProbs = softmaxValues(llogits);
    (h.linear.proto_override_classes || []).forEach(function (cls) {
      var ix = labelsInfo.classes.indexOf(cls);
      if (ix >= 0) linProbs[ix] = protoProbs[ix];
    });
    return linProbs;
  }

  function oodScore(emb) {
    var pr = loadOodProtos();
    if (!pr || !emb || emb.length !== pr.dim) return null;
    var ss = 0, i;
    for (i = 0; i < emb.length; i++) ss += emb[i] * emb[i];
    var inv = 1 / Math.sqrt(ss || 1);
    var best = -1;
    for (var r = 0; r < pr.n; r++) {
      var dot = 0;
      for (i = 0; i < pr.dim; i++) dot += emb[i] * pr.P[r * pr.dim + i];
      if (dot * inv > best) best = dot * inv;
    }
    return best;
  }

  // صياغة عدد الاحتمالات المعروضة بالعربي الصح (احتمال / احتمالين / احتمالات).
  function topCountText(n) {
    if (n <= 1) return "";
    if (n === 2) return "أقرب احتمالين";
    return "أقرب " + n + " احتمالات";
  }

  function modelGuardSet(score, pass, overridden, colour, auto) {
    if (!guardLine) return;
    var pts = Math.round(score * 100);
    var min = Math.round(OOD_WARN * 100);
    guardLine.hidden = false;
    guardLine.className = "dx-guard" + (pass ? " ok" : (overridden || auto ? " warn" : " bad"));
    if (auto && !pass) {
      guardLine.textContent = "فحص الصورة بالموديل: درجة الشبه بأوراق النبات " + pts + " من 100، والحد الأدنى " + min + " — الصورة مش شبيهة بأوراق التدريب. كمّلنا القراءة عشان تشوف أقرب احتمال، واعتبرها تخمينًا أوليًا مش تشخيصًا.";
    } else if (overridden && !pass) {
      guardLine.textContent = "فحص الموديل ما لقاش الصورة شبه أوراق النبات اللي اتعلّم عليها. اخترت المتابعة؛ لذلك اعتبر أي نتيجة تخمينًا أوليًا ولا تعتمد عليها للعلاج.";
    } else if (pass && score < OOD_WARN && colour && colour.ok) {
      guardLine.textContent = "فحص أولي للصورة: لون ورق أخضر وتفاصيل ورق موجودة — الصورة عدّت الفحص (درجة الشبه بالموديل " + pts + " من 100).";
    } else if (pass) {
      guardLine.textContent = "فحص الصورة بالموديل: شبه أوراق النبات اللي اتعلّم عليها (درجة الشبه " + pts + " من 100، والحد الأدنى " + min + ") — الصورة عدّت الفحص.";
    } else {
      guardLine.textContent = "فحص الصورة بالموديل: درجة الشبه بأوراق النبات " + pts + " من 100، والحد الأدنى " + min + " — الفحص وقف.";
    }
  }

  // درجة "مش ورقة نبات" من الموديل المتخصص (فئة Invalid). لمحاصيله بس (ذرة/أرز/قمح):
  // تحميل 6.3 ميجا عشان صورة طماطم تكلفة على الزائر من غير فايدة، وباقي المحاصيل
  // بيكفيها تحذير البصمة + الامتناع عن التشخيص الواثق.
  function specialistInvalid(img, cropId) {
    if (!SPECIALIST_CROPS[cropId]) return Promise.resolve(null);
    modelWaits += 1;
    return loadSpecialistModel().then(function (sess) {
      modelWaits -= 1;
      var feeds = {};
      feeds[specialistInputName] = drawSpecialistTensor(img);
      return sess.run(feeds);
    }, function (err) {
      modelWaits -= 1;
      if (window.console && console.warn) console.warn("specialist invalid check unavailable", err);
      return null;
    }).then(function (out) {
      if (!out) return null;
      var probs = softmaxValues(out[specialistOutputName].data);
      var idx = specialistLabelsInfo && specialistLabelsInfo.classes ? specialistLabelsInfo.classes.indexOf("Invalid") : -1;
      return idx < 0 ? null : probs[idx];
    });
  }

  // الصورة مش ورقة من المحصول المختار: مفيش تشخيص محلي، وبنسأل موديل الرؤية يقول صريح إنها مش ورقة.
  function escalateNotLeaf(detail) {
    aiProgress(null, "");
    if (guardLine) {
      guardLine.hidden = false;
      guardLine.className = "dx-guard warn";
      guardLine.textContent = "فحص الموديل: الصورة مش شبه ورقة من المحصول المختار، فمفيش تشخيص محلي.";
    }
    aiBadgeSet("القراءة المحلية مش متأكدة إن دي ورقة", "warn");
    aiRejectLines([detail, "لو الصورة فيها ورقة نبات فعلًا، صوّرها لوحدها من قريب في ضوء طبيعي."]);
    setStatus("الصورة مش واضحة كورقة من المحصول المختار، فمفيش تشخيص محلي.", false);
    openManual();
    cloudOffer("not_leaf", { title: "تحب موديل السحابة يبص عليها؟" });
  }

  // حجب صريح: الصورة مش ورقة نبات. مفيش قراءة ولا نداء لموديل خارجي.
  function rejectNotLeaf(check, score, invalid) {
    aiProgress(null, "");
    if (guardContinueBtn) guardContinueBtn.hidden = true;
    aiBadgeSet("دي مش صورة ورقة نبات", "warn");
    aiRejectLines([
      "الفحص شاف إن الصورة دي مش ورقة نبات: نسبة اللون الأخضر الورقي " + Math.round((check ? check.green : 0) * 100) + "%، والنسيج " + ((check ? check.texture : 0)).toFixed(1) + "، وشبه الصورة بأوراق التدريب " + Math.round((score || 0) * 100) + " من 100" +
        (invalid === null || invalid === undefined ? "" : "، ودرجة «مش ورقة» من الموديل التاني " + Math.round(invalid * 100) + " من 100") + ".",
      "صوّر ورقة النبات نفسها من قريب، في ضوء طبيعي، وخلي الورقة تملأ الصورة — وبعدها اعمل القراءة تاني."
    ]);
    showContinue("دي ورقة فعلًا؛ كمّل مع التنبيه");
    setStatus("الصورة مش ورقة نبات، فمفيش تشخيص اتعمل. صوّر الورقة نفسها.", true);
    openManual();
  }

  // لو في مشكلة جودة، غالبًا هي السبب: نقولها هي بدل "مش ورقة".
  function rejectModelGuard(warn) {
    aiProgress(null, "");
    if (warn && warn.length) {
      aiBadgeSet("الصورة مش واضحة كفاية", "warn");
      qualitySet([]);
      aiRejectLines(["الموديل مش قادر يتأكد إن دي ورقة نبات، وغالبًا السبب جودة الصورة:"].concat(warn,
        ["صوّر تاني، أو كمّل مع التنبيه لو متأكد إنها ورقة."]));
    } else {
      aiBadgeSet("الصورة مش شبه ورقة نبات", "warn");
      aiRejectLines([
        "الصورة دي مش شبه صور أوراق النبات اللي الموديل اتعلّم عليها.",
        "لو دي ورقة فعلًا، صوّرها لوحدها من قريب في ضوء طبيعي، أو كمّل مع التنبيه."
      ]);
    }
    showContinue();
    setStatus("الفحص ما أكدش إن الصورة لورقة نبات، فمفيش تشخيص اتعمل.", true);
    openManual();
  }

  // الورقة صغيرة في الكادر: مربع الخلايا اللي شبه بصمة الصورة (sim) أقل من 40% من مربع القراءة.
  function smallLeaf(sim, cols) {
    if (!sim) return false;
    var mn = Infinity, mx = -Infinity, i, n = sim.length;
    for (i = 0; i < n; i++) { if (sim[i] < mn) mn = sim[i]; if (sim[i] > mx) mx = sim[i]; }
    var cut = mn + 0.5 * (mx - mn);
    var x0 = n, y0 = n, x1 = -1, y1 = -1;
    for (i = 0; i < n; i++) {
      if (!(sim[i] >= cut)) continue;
      var x = i % cols, y = Math.floor(i / cols);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) return false;
    return (x1 - x0 + 1) * (y1 - y0 + 1) / n < SMALL_LEAF_MAX_BOX;
  }

  // ---------- الموديل بص فين ----------
  // خريطة انتباه آخر طبقة (من رمز الصورة لكل مربع 14×14) مرسومة على الجزء اللي الموديل قراه بس.
  function heatClear() {
    heatOn = false;
    if (heatUrl) { URL.revokeObjectURL(heatUrl); heatUrl = null; }
    if (heatBtn) { heatBtn.hidden = true; heatBtn.setAttribute("aria-pressed", "false"); heatBtn.textContent = "وري الموديل ركّز فين"; }
    if (heatNote) { heatNote.hidden = true; heatNote.textContent = ""; }
    if (preview && previewUrl && preview.src !== previewUrl) preview.src = previewUrl;
  }

  function heatPrepare(img, attn, cols, token) {
    if (!attn || !heatBtn) return;
    var w = img.naturalWidth, h = img.naturalHeight;
    var sc = Math.min(1, 900 / Math.max(w, h));
    var W = Math.round(w * sc), H = Math.round(h * sc);
    var cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    var cx = cv.getContext("2d");
    cx.drawImage(img, 0, 0, W, H);
    // التطبيع بين الوسيط والمئين 97 عشان مربع واحد عالي جدًا ما يطفيش باقي الخريطة.
    var sorted = Array.prototype.filter.call(attn, function (v) { return v === v; }).sort(function (a, b) { return a - b; });
    var mn = sorted[Math.floor(sorted.length * 0.5)], mx = sorted[Math.floor(sorted.length * 0.97)], i;
    var small = document.createElement("canvas");
    small.width = cols; small.height = attn.length / cols;
    var sx = small.getContext("2d");
    var id = sx.createImageData(small.width, small.height);
    for (i = 0; i < attn.length; i++) {
      if (attn[i] !== attn[i]) { id.data[i * 4 + 3] = 115; continue; } // جزء ما دخلش أي نافذة: مظلل
      var v = mx > mn ? Math.max(0, Math.min(1, (attn[i] - mn) / (mx - mn))) : 0;
      id.data[i * 4] = 255;
      id.data[i * 4 + 1] = Math.round(230 - 170 * v);
      id.data[i * 4 + 2] = Math.round(40 * (1 - v));
      id.data[i * 4 + 3] = Math.round(185 * v);
    }
    sx.putImageData(id, 0, 0);
    cx.imageSmoothingEnabled = true;
    // الشبكة مقربة لأعلى، فآخر خانة ممكن تعدي حافة الصورة بجزء بسيط: بنفرد الشبكة بمقاسها الحقيقي.
    var step = Math.min(W, H) / RESIZE * CROP / 16;
    cx.drawImage(small, 0, 0, small.width * step, small.height * step);
    cv.toBlob(function (blob) {
      if (!blob || token !== runToken) return;
      if (heatUrl) URL.revokeObjectURL(heatUrl);
      heatUrl = URL.createObjectURL(blob);
      heatBtn.hidden = false;
    }, "image/jpeg", 0.86);
  }

  function heatToggle() {
    if (!heatUrl || !preview) return;
    heatOn = !heatOn;
    preview.src = heatOn ? heatUrl : previewUrl;
    heatBtn.setAttribute("aria-pressed", heatOn ? "true" : "false");
    heatBtn.textContent = heatOn ? "اخفي خريطة التركيز" : "وري الموديل ركّز فين";
    if (heatNote) {
      heatNote.hidden = !heatOn;
      heatNote.textContent = heatOn ? "الأماكن البرتقالي هي اللي الموديل ركّز عليها أكتر جوه المربع اللي قراه. ده توضيح تقريبي، مش تحديد لمكان المرض." : "";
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
    abortVision();
    hideReadConfirm();
    visionClear();
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      previewUrl = null;
    }
    if (preview) preview.removeAttribute("src");
    if (previewWrap) previewWrap.hidden = true;
    if (guardContinueBtn) guardContinueBtn.hidden = true;
    if (fileMeta) fileMeta.textContent = "مفيش صورة مختارة";
    if (fileInput) fileInput.value = "";
    if (cameraInput) cameraInput.value = "";
    selectedPhoto = null;
    pendingQualityWarn = false;
    lastImg = null;
    shareSet(null);
    heatClear();
    qualitySet([]);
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

  function fillPhotoCropSelect(supported, unsupported) {
    if (!photoCropSel) return;
    photoCropSel.innerHTML = "";
    var ph = el("option", null, "اختار المحصول");
    ph.value = "";
    ph.selected = true;
    photoCropSel.appendChild(ph);
    var g1 = document.createElement("optgroup");
    g1.label = "محاصيل مدعومة بقراءة الصورة";
    g1.dataset.supported = "1";
    supported.forEach(function (it) {
      var o = el("option", null, it.label);
      o.value = it.id;
      g1.appendChild(o);
    });
    photoCropSel.appendChild(g1);
    if (unsupported.length) {
      var g2 = document.createElement("optgroup");
      g2.label = "محاصيل مش مدعومة بالصورة (إرشاد يدوي فقط)";
      g2.dataset.supported = "0";
      unsupported.forEach(function (it) {
        var o = el("option", null, it.label);
        o.value = it.id;
        g2.appendChild(o);
      });
      photoCropSel.appendChild(g2);
    }
    var remembered = recallCrop();
    if (remembered && photoCropSel.querySelector('option[value="' + remembered + '"]')) {
      photoCropSel.value = remembered;
      updatePhotoCropNote();
    }
  }

  var CROP_MEMO_KEY = "agromoon:last-photo-crop";
  function rememberCrop(value) {
    try { if (value) localStorage.setItem(CROP_MEMO_KEY, value); } catch (e) {}
  }
  function recallCrop() {
    try { return localStorage.getItem(CROP_MEMO_KEY) || ""; } catch (e) { return ""; }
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
      : !cropSupported()
        ? "المحصول ده مش مدعوم بقراءة الصورة. اختياره بيفتح الإرشاد اليدوي بنفس المحصول بدل قراءة الصورة، والصورة مش بتترفع."
      : hasHealthyClass
          ? "اختيار المحصول يقلل خلط أنواع الأوراق. القراءة الأولى على جهازك، والصورة مش بتترفع غير لو طلبت قراءة السحابة بنفسك. النتيجة ترجيح مش تأكيد نهائي."
          : "الموديل الحالي ما عندوش فئة للورقة السليمة من " + cropLabel + ". لو رجّح محصولًا مختلفًا، هنوقف النتيجة بدل ما ننسبها له. استخدم الإرشاد اليدوي عند الحاجة.";
  }

  // المحصول مدعوم بقراءة الصورة؟ القائمة مقسومة مجموعتين وكل مجموعة معلّمة بـ data-supported.
  function cropSupported() {
    if (!photoCropSel || !photoCropSel.value) return false;
    var opt = photoCropSel.options[photoCropSel.selectedIndex];
    var group = opt && opt.parentNode;
    if (group && group.dataset && group.dataset.supported !== undefined) return group.dataset.supported === "1";
    return Boolean(modelCropIds[photoCropSel.value]);
  }

  function hideReadConfirm() { if (readConfirm) readConfirm.hidden = true; }

  function abortVision() {
    if (visionCtrl) { try { visionCtrl.abort(); } catch (e) {} visionCtrl = null; }
  }

  // الصورة المختارة بتفضل على الجهاز لحد ما المستخدم يدوس زرار القراءة بنفسه:
  // اختيار صورة أو تغيير المحصول عمره ما يرفع ولا يعيد رفع لوحده (ده كان بيحرق سقف الاستخدام).
  function preparePendingPhoto(startLabel) {
    if (!selectedPhoto) { hideReadConfirm(); return; }
    if (!photoCropSel || !photoCropSel.value) {
      hideReadConfirm();
      if (result) result.hidden = true;
      aiShow(false);
      setStatus("الصورة جاهزة ولسه على جهازك. اختار المحصول عشان تظهر لك خطوة بدء القراءة.", false);
      return;
    }
    if (!cropSupported()) {
      hideReadConfirm();
      aiShow(false);
      if (cropSel && cropSel.value !== photoCropSel.value) {
        cropSel.value = photoCropSel.value;
        cropSel.dispatchEvent(new Event("change", { bubbles: true }));
      }
      openManual();
      setStatus("المحصول ده مش مدعوم بقراءة الصورة، فالصورة ما اترفعتش. الإرشاد اليدوي مفتوح بنفس المحصول تحت.", false);
      return;
    }
    pendingQualityWarn = false;
    if (readConfirm) readConfirm.hidden = false;
    if (readConfirmMsg) readConfirmMsg.textContent = "راجع الصورة فوق. القراءة الأولى على جهازك والصورة مش هتترفع. لو القراءة المحلية مش واثقة، هنعرض عليك زرار قراءة السحابة وانت تقرر.";
    if (readStartBtn) { readStartBtn.hidden = false; readStartBtn.textContent = startLabel || "ابدأ القراءة على جهازي"; }
    if (readQuality) { readQuality.innerHTML = ""; readQuality.hidden = true; }
    setStatus("الصورة جاهزة. راجعها ودوس «ابدأ القراءة على جهازي» لما تكون جاهز.", false);
    // فحص جودة رخيص على الجهاز قبل الرفع: تحذير بس، مش حجب — المستخدم يقدر يكمّل رغم كده.
    var photo = selectedPhoto;
    loadImage().then(function (img) {
      if (photo !== selectedPhoto) return;
      lastImg = img;
      var issues = qualityIssues(photoQuality(img), plantCheck(img));
      var lines = issues.hard.concat(issues.warn);
      if (!lines.length || !readQuality) return;
      pendingQualityWarn = true;
      lines.forEach(function (t) { readQuality.appendChild(el("li", null, t)); });
      readQuality.hidden = false;
      if (readStartBtn) readStartBtn.textContent = "كمّل رغم كده — ابدأ القراءة على جهازي";
      if (readConfirmMsg) readConfirmMsg.textContent = "فحص سريع على جهازك لقى ملاحظات على جودة الصورة. صوّر تاني لو تقدر، أو كمّل بيها — لسه ما اترفعتش.";
    }).catch(function (err) {
      if (photo !== selectedPhoto || !readQuality) return;
      var line = err && err.code === "resolution"
        ? "الصورة صغيرة أو تفاصيلها قليلة، والعلامة ممكن ما تبانش. قرّب من الورقة وصوّر تاني لو تقدر."
        : err && err.code === "dimensions"
          ? "أبعاد الصورة كبيرة جدًا. قصّ الورقة المطلوبة أو صغّر الصورة قبل القراءة."
          : "مش قادر أفحص الصورة دي على الجهاز. جرّب صورة واضحة بصيغة JPG أو PNG.";
      pendingQualityWarn = true;
      readQuality.appendChild(el("li", null, line));
      readQuality.hidden = false;
      if (readStartBtn) readStartBtn.textContent = "كمّل رغم كده — ابدأ القراءة على جهازي";
    });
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
    bookPromise = fetch("data/book-reference.json?v=20261219-02", { headers: { Accept: "application/json" } })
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

    if (cfg.documented) host.appendChild(docCard(cfg.documented));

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
  function lowScoreGuidance(top, entry, pctText, list) {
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
      disclaimer: (top.score < top.min ? "الدرجة دي أقل من حد العرض (" + Math.round(top.min * 100) + "%)" : "الموديل المحلي عنده فئات قليلة للمحصول ده، فقراءته ترجيح أولي مش قرار") + "، فمش هنعرض تشخيصًا ولا علاجًا. الصورة اتقرت على جهازك ومش بتترفع لأي سيرفر." + visionNote(),
      causeTitle: "اللي ظهر في القراءة",
      causes: (list && list.length ? list : [top]).map(function (item, i) {
        return {
          title: (i === 0 ? "أقرب فئة: " : "احتمال تاني: ") + item.ar + " — " + Math.round(item.score * 100) + "%",
          detail: i === 0 ? "الدرجة هي مخرج الموديل وليست نسبة دقة. صورة قريبة للورقة في ضوء طبيعي، من غير خلفية أو إيد، بتقلل الخلط." : ""
        };
      }),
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

  // فئات محلية قليلة لكن الدرجة فوق حد العرض: نعرض أقرب احتمال بوضوح كترجيح
  // أولي، من غير علاج ومن غير ادعاء تأكيد، والسحابة تفضل اختيارية.
  function fewClassesGuidance(top, entry, pctText, list) {
    renderResult({
      kind: "manual",
      eyebrow: "قراءة محلية أولية",
      title: "أقرب احتمال: " + top.ar,
      badge: "درجة الموديل " + pctText,
      badgeTone: "warn",
      disclaimer: "ده ترجيح أولي مش تشخيص مؤكد، لأن الموديل المحلي عنده فئات قليلة للمحصول ده. مفيش علاج من غير تأكيد، وقراءة السحابة اختيارية لو عايز رأي تاني. الصورة اتقرت على جهازك ومش بتترفع لأي سيرفر." + visionNote(),
      causeTitle: "اللي ظهر في القراءة",
      causes: (list && list.length ? list : [top]).map(function (item, i) {
        return {
          title: (i === 0 ? "أقرب فئة: " : "احتمال تاني: ") + item.ar + " — " + Math.round(item.score * 100) + "%",
          detail: i === 0 ? "الدرجة هي مخرج الموديل وليست نسبة دقة." : ""
        };
      }),
      stepsTitle: "خطوات آمنة دلوقتي",
      steps: manualSafeSteps(""),
      products: [],
      noneNote: "",
      notes: ["قارن الأعراض اللي شايفها على الورقة بالترجيح ده، وكمّل الإرشاد اليدوي تحت لو الشكل مختلف."]
    });
    openManual();
  }

  // مفيش موديل رؤية متاح: من غير تأكيد مش هنقول إن الورقة سليمة.
  function healthyUnconfirmed(top, entry, pctText, list) {
    renderResult({
      kind: "manual",
      eyebrow: "قراءة غير مؤكدة",
      title: "مش هنقول إن الورقة سليمة من غير تأكيد",
      badge: "درجة الموديل " + pctText,
      badgeTone: "warn",
      badgeParts: ["درجة الموديل", pctText],
      disclaimer: "الموديل المحلي رجّح إن الورقة سليمة، لكن مفيش تأكيد من موديل رؤية خارجي، فمش هنقول إنها سليمة. صوّر الورقة من الوجهين في ضوء طبيعي، أو اعرضها على مهندس زراعي قبل أي رش.",
      causeTitle: "اللي ظهر في القراءة",
      causes: (list && list.length ? list : [top]).map(function (item, i) {
        return {
          title: (i === 0 ? "أقرب فئة: " : "احتمال تاني: ") + item.ar + " — " + Math.round(item.score * 100) + "%",
          detail: i === 0 ? "الدرجة هي مخرج الموديل وليست نسبة دقة. صورة قريبة للورقة في ضوء طبيعي، من غير خلفية أو إيد، بتقلل الخلط." : ""
        };
      }),
      stepsTitle: "خطوات آمنة دلوقتي",
      steps: manualSafeSteps(""),
      products: [],
      noneNote: "",
      notes: ["افحص الوجهين: الانتفاخات أو الزغب أو البقع ممكن تبان على سطح واحد بس."]
    });
    setStatus("قراءة غير مؤكدة — مش هنقول إن الورقة سليمة من غير تأكيد. تحت خطوات آمنة.", true);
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

  // ---------- جدول التوصيات المعتمدة (كتاب لجنة المبيدات ٢٠٢٥) ----------
  // كل سطر هنا مقروء بالعين من جدول التوصيات في الكتاب: اسم تجاري مسجل ورقمه،
  // المادة الفعالة، الجرعة، فترة الأمان، ورقم الصفحة. مفيش سطر من غير مرجع مكتوب،
  // ومفيش أسماء محلات أو أسعار — دي مش في الكتاب.
  var treatInfo = null;
  var treatPromise = null;

  function loadTreatments() {
    if (treatInfo) return Promise.resolve(treatInfo);
    if (treatPromise) return treatPromise;
    treatPromise = fetch(TREAT_URL, { headers: { Accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error("treatments " + r.status); return r.json(); })
      .then(function (json) { treatInfo = json; return treatInfo; })
      .catch(function (err) {
        treatPromise = null;
        if (window.console && console.warn) console.warn("treatments load error", err);
        return null;
      });
    return treatPromise;
  }

  function normAr(t) {
    return String(t || "")
      .replace(/[\u064B-\u0652\u0670\u0640]/g, "")
      .replace(/[أإآ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/\s+/g, " ")
      .trim();
  }

  // المطابقة بالاسم المكتوب في الكتاب (مش باسم فئة الموديل) — والمحصول لازم يطابق كمان.
  function treatmentLookup(cropAr, diseaseAr) {
    if (!treatInfo || !treatInfo.entries) return null;
    var c = normAr(cropAr), d = normAr(diseaseAr);
    if (!c || !d) return null;
    var exact = null, loose = null;
    treatInfo.entries.forEach(function (e) {
      if (normAr(e.crop_ar) !== c) return;
      var name = normAr(e.disease);
      if (name === d) exact = e;
      else if (!loose && (name.indexOf(d) >= 0 || d.indexOf(name) >= 0)) loose = e;
    });
    return exact || loose;
  }

  function phiText(n) {
    var d = Number(n);
    if (d === 1) return "يوم واحد";
    if (d === 2) return "يومان";
    if (d >= 3 && d <= 10) return d + " أيام";
    return d + " يومًا";
  }

  function docCard(e) {
    var box = el("section", "dx-block dx-doc");
    var h = el("h3", null, "التوصيات المعتمدة — كتاب لجنة المبيدات ٢٠٢٥");
    box.appendChild(h);
    box.appendChild(el("p", "dx-doc-sub", e.crop_ar + " — " + e.disease + " — صفحة " + e.page + " من الكتاب"));
    var list = el("div", "dx-doc-rows");
    (e.products || []).forEach(function (p) {
      var row = el("div", "dx-doc-row");
      var top = el("div", "dx-doc-name");
      top.appendChild(el("b", null, p.trade));
      top.appendChild(el("span", "dx-doc-reg", "تسجيل " + p.reg));
      row.appendChild(top);
      row.appendChild(el("p", "dx-doc-meta", "المادة الفعالة: " + p.active));
      row.appendChild(el("p", "dx-doc-meta", "الجرعة: " + p.dose));
      var tail = "فترة الأمان قبل الحصاد: " + (p.phi_days ? phiText(p.phi_days) : (p.phi_note || "مش مكتوبة في جدول الكتاب"));
      if (p.phi_note) tail += " (" + p.phi_note + ")";
      if (p.who) tail += " · تصنيف السمية: " + p.who;
      row.appendChild(el("p", "dx-doc-meta", tail));
      list.appendChild(row);
    });
    box.appendChild(list);
    if (e.page_note) box.appendChild(el("p", "dx-doc-note", e.page_note));
    if ((e.products || []).length) {
      box.appendChild(el("p", "dx-doc-note", "السطور دي " + e.products.length + " من جدول التوصيات في صفحة " + e.page + "."));
      box.appendChild(el("p", "dx-doc-note", "مفيش منتج أو جرعة هنا من غير سطر مكتوب في الكتاب. الجدول الكامل في صفحة الكتاب فيه منتجات مسجلة أكتر من اللي معروضة."));
    }
    box.appendChild(el("p", "dx-doc-buy", "التوريد: محلات المبيدات الزراعية المعتمدة والجمعيات الزراعية. الكتاب مبيذكرش أسماء محلات ولا أسعار، والصفحة مش هتخترعها."));
    var warn = el("div", "dx-doc-warn");
    warn.appendChild(el("strong", null, "قبل أي رش: "));
    warn.appendChild(document.createTextNode("الجرعة زي ما هي على ملصق العبوة وبمراجعة مهندس زراعي — الجرعة في الجدول هي المسجلة في الكتاب مش وصفة شخصية. ممنوع خلط أكثر من مادة في نفس الرشة. ممنوع الرش داخل فترة الأمان المكتوبة قبل الحصاد."));
    box.appendChild(warn);
    return box;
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
      .then(function (json) { gateInfo = json; return loadKnown().then(function () { return gateInfo; }); })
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
    if (!hit) {
      var kid = knownInfo && knownInfo.class_map ? knownInfo.class_map[label] : null;
      if (kid && knownEntry(kid)) return { ok: false, reason: "known_unregistered", section: "known_unregistered", entry_id: kid };
      return { ok: false, reason: "class_not_in_book" };
    }
    var crop = null;
    (gateInfo.crops || []).forEach(function (c) { if (c.ar === hit.crop_ar) crop = c; });
    if (!crop) return { ok: false, reason: "crop_not_in_book" };
    if (hit.healthy) return { ok: true, crop: crop.ar, entry: null, page: crop.page };
    var e = null;
    (crop.entries || []).forEach(function (x) { if (x.ar === hit.entry_ar) e = x; });
    if (!e) return { ok: false, reason: "entry_not_in_book" };
    return { ok: true, crop: crop.ar, entry: e.ar, page: e.page };
  }

  function loadKnown() {
    if (knownPromise) return knownPromise;
    knownPromise = fetch(KNOWN_URL, { headers: { Accept: "application/json" } })
      .then(function (r) { if (!r.ok) throw new Error("known " + r.status); return r.json(); })
      .then(function (json) { knownInfo = json; return json; })
      .catch(function (err) {
        knownPromise = null;
        if (window.console && console.warn) console.warn("known-unregistered load error", err);
        return null;
      });
    return knownPromise;
  }

  function knownEntry(id) {
    var hit = null;
    ((knownInfo && knownInfo.entries) || []).forEach(function (e) { if (e.id === id) hit = e; });
    return hit;
  }

  // اسم من موديل الرؤية → مرض معروف مالوش بند في الكتاب، بشرط إن المحصول نفسه مكتوب في البند.
  function knownMatch(cropLabel, names) {
    if (!knownInfo || !knownInfo.entries) return null;
    // نفس طي «ال» اللي في normAr بتاع الـWorker، عشان «العفن الأسود» = «عفن أسود».
    function fold(t) { return normAr(t).split(" ").map(function (w) { return w.length > 4 && w.indexOf("ال") === 0 ? w.slice(2) : w; }).join(" "); }
    var crop = fold(cropLabel);
    var text = (names || []).filter(Boolean).map(fold).join(" | ");
    if (!crop || !text || text.indexOf("مش واضح") === 0) return null;
    var found = null;
    knownInfo.entries.forEach(function (e) {
      if (found) return;
      // «ذرة» من القائمة = «الذرة الشامية» في الملف: أول كلمة من اسم المحصول تكفي.
      var cropOk = fold(e.crop_ar) === crop || fold(e.crop_ar).split(" ")[0] === crop;
      // «التبقع البكتيري في الطماطم» → «التبقع البكتيري»: الموديل نادرًا ما بيكتب المحصول في الاسم.
      var names = [e.name_ar, String(e.name_ar || "").split(" في ")[0]].concat(e.aliases_ar || []);
      var nameOk = names.some(function (a) { var n = fold(a); return n && text.indexOf(n) >= 0; });
      if (cropOk && nameOk) found = e;
    });
    return found;
  }

  // بلوك «أمراض معروفة بدون توصية مسجّلة في مصر»: اسم + أعراض + خطوات آمنة، من غير أي مبيد.
  function knownBlock(e, noSteps) {
    var box = el("section", "dx-block dx-known");
    box.appendChild(el("h3", null, (knownInfo && knownInfo.title_ar) || "أمراض معروفة بدون توصية مسجّلة في مصر"));
    var name = el("p", "dx-agro-line");
    name.appendChild(el("strong", null, e.name_ar));
    if (e.name_en) { name.appendChild(document.createTextNode(" — ")); name.appendChild(el("bdi", null, e.name_en)); }
    box.appendChild(name);
    box.appendChild(el("h4", null, "الأعراض"));
    var ul = el("ul", "dx-steps");
    (e.signs_ar || []).forEach(function (t) { ul.appendChild(el("li", null, t)); });
    box.appendChild(ul);
    if (!noSteps) {
      box.appendChild(el("h4", null, "خطوات آمنة"));
      var ol = el("ol", "dx-steps");
      (e.safe_steps_ar || []).forEach(function (t) { ol.appendChild(el("li", null, t)); });
      box.appendChild(ol);
    }
    var no = el("p", "dx-agro-line");
    no.appendChild(el("strong", null, "مالهاش مبيد مسجّل في مصر — راجع مهندس زراعي"));
    box.appendChild(no);
    if ((e.sources || []).length) {
      var src = el("p", "dx-foot", "المصادر: ");
      e.sources.forEach(function (u, i) {
        var link = el("a", null, String(u).replace(/^https?:\/\/([^/]+).*$/, "$1"));
        link.href = u;
        link.target = "_blank";
        link.rel = "noopener";
        if (i) src.appendChild(document.createTextNode(" · "));
        src.appendChild(link);
      });
      box.appendChild(src);
    }
    return box;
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

  // ---------- تجهيز الموديل في الخلفية ----------
  // التقدم بيظهر في سطر هادي تحت زرار الصورة؛ ولو في قراءة مستنية الموديل بيظهر كمان في صندوق القراءة.
  // التحميل المسبق لما الكارت يظهر بيفضل ساكت تمامًا (من غير أي تعديل في الصفحة)؛ السطر بيظهر بعد اختيار المحصول.
  var warmShown = false;
  function modelNote(pct, text) {
    if (modelWaits > 0) aiProgress(pct, text);
    if (warmLine && warmShown) { warmLine.hidden = false; warmLine.textContent = text; }
  }

  function warmDone(text) {
    if (warmLine && !warmLine.hidden) warmLine.textContent = text;
  }

  // بيانات قليلة أو شبكة 2G: ما نحمّلش حاجة قبل ما الزائر يختار صورة فعلًا.
  function netAllowsWarm() {
    var c = navigator.connection;
    if (!c) return true;
    return !c.saveData && !/(^|-)2g$/.test(c.effectiveType || "");
  }

  function netIsFast() {
    var c = navigator.connection;
    return Boolean(c && !c.saveData && c.effectiveType === "4g");
  }

  function warmUp(cropId) {
    if (!netAllowsWarm() || !modelCropIds[cropId]) return;
    if (!warmShown && modelBytesPromise && !modelBytesDone && !session) {
      warmShown = true;
      modelNote(null, "بنكمّل تحميل موديل القراءة على جهازك…");
    }
    warmShown = true;
    var quiet = function (err) { if (window.console && console.warn) console.warn("warm-up skipped", err); };
    if (cropId === "rice" || cropId === "wheat") { loadSpecialistModel().catch(quiet); return; }
    var general = loadModel();
    general.catch(quiet);
    if (cropId === "corn") general.then(function () { return loadSpecialistModel(); }).catch(quiet);
  }

  function watchPhotoSection() {
    // تحميل مسبق ساكت بس على شبكة سريعة (4G) ومن غير توفير بيانات — راجع netIsFast/netAllowsWarm.
    var card = document.querySelector(".dx-card");
    if (!card || !("IntersectionObserver" in window) || !netIsFast()) return;
    // ما نزاحمش تحميل الصفحة نفسها: نستنى حدث load الأول.
    if (document.readyState !== "complete") {
      window.addEventListener("load", watchPhotoSection, { once: true });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      if (!entries.some(function (e) { return e.isIntersecting; })) return;
      io.disconnect();
      var go = function () {
        if (!netAllowsWarm() || session || modelPromise) return;
        var cropId = photoCropSel && photoCropSel.value;
        if (cropId) { warmUp(cropId); return; }
        fetchModelBytes().catch(function (err) { if (window.console && console.warn) console.warn("prefetch skipped", err); });
      };
      if (window.requestIdleCallback) window.requestIdleCallback(go, { timeout: 3000 }); else setTimeout(go, 1200);
    }, { threshold: 0.3 });
    io.observe(card);
  }

  // ---------- تشخيصاتي (على الجهاز بس) ----------
  // آخر 20 قراءة في IndexedDB: صورة مصغّرة 160 بكسل والمحصول والنتيجة والدرجة والتاريخ. الصورة الأصلية عمرها ما بتتحفظ.
  var HISTORY_MAX = 20;
  var dbPromise = null;

  function historyDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error("no indexedDB")); return; }
      var req = indexedDB.open("agromoon-diagnoses", 1);
      req.onupgradeneeded = function () { req.result.createObjectStore("history", { keyPath: "id", autoIncrement: true }); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
    dbPromise.catch(function () { dbPromise = null; });
    return dbPromise;
  }

  function historyTx(mode, fn) {
    return historyDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction("history", mode);
        var out = fn(tx.objectStore("history"));
        tx.oncomplete = function () { resolve(out && out.result !== undefined ? out.result : undefined); };
        tx.onerror = function () { reject(tx.error); };
      });
    });
  }

  function historyAll() {
    return historyTx("readonly", function (st) { return st.getAll(); }).then(function (rows) {
      return (rows || []).sort(function (a, b) { return b.date - a.date; });
    });
  }

  function thumbBlob(img) {
    return new Promise(function (resolve) {
      var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
      var sc = Math.min(1, 160 / Math.max(w, h));
      var cv = document.createElement("canvas");
      cv.width = Math.max(1, Math.round(w * sc)); cv.height = Math.max(1, Math.round(h * sc));
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      cv.toBlob(function (b) { resolve(b); }, "image/jpeg", 0.75);
    });
  }

  // نفس الصورة لو اتقرت تاني بمحصول تاني بتاخد مكان قراءتها القديمة بدل ما تتكرر.
  var savedFor = { photo: null, id: null };
  function historySave(rec, photo) {
    var replaceId = photo && savedFor.photo === photo ? savedFor.id : null;
    return historyTx("readwrite", function (st) {
      if (replaceId !== null) st["delete"](replaceId);
      return st.add(rec);
    })
      .then(function (id) { savedFor = { photo: photo, id: id }; })
      .then(historyAll)
      .then(function (rows) {
        var extra = rows.slice(HISTORY_MAX);
        if (!extra.length) return rows;
        return historyTx("readwrite", function (st) { extra.forEach(function (r) { st["delete"](r.id); }); }).then(function () { return rows.slice(0, HISTORY_MAX); });
      })
      .then(historyRender)
      .catch(function (err) { if (window.console && console.warn) console.warn("history save failed", err); });
  }

  var historyUrls = [];
  function historyRender(rows) {
    if (!historyBox || !historyList) return;
    historyUrls.forEach(function (u) { URL.revokeObjectURL(u); });
    historyUrls = [];
    historyList.innerHTML = "";
    historyBox.hidden = !rows || !rows.length;
    (rows || []).forEach(function (r) {
      var li = el("li");
      var img = el("img");
      if (r.thumb) { var u = URL.createObjectURL(r.thumb); historyUrls.push(u); img.src = u; }
      img.alt = "صورة مصغّرة لورقة " + r.cropLabel;
      img.width = 56; img.height = 56;
      var txt = el("div");
      // القراءة الممتنعة/غير الواثقة عنوانها «غير مؤكدة» مش اسم مرض، عشان السجل ما يتقريش كتشخيص.
      var uncertain = Boolean(r.uncertain || r.score < r.min);
      var title = uncertain ? "قراءة غير مؤكدة — " + r.cropLabel : r.labelAr;
      txt.appendChild(el("b", null, title));
      txt.appendChild(el("small", null, r.cropLabel + " · درجة الموديل " + Math.round(r.score * 100) + "%" + (uncertain ? " (مش واثقة)" : "")));
      txt.appendChild(el("small", null, new Date(r.date).toLocaleString("ar-EG", { dateStyle: "medium", timeStyle: "short" })));
      var act = el("div", "dx-history-actions");
      var open = el("button", "btn btn-ghost btn-sm", "افتح");
      open.type = "button";
      open.setAttribute("aria-label", "افتح قراءة " + title);
      open.addEventListener("click", function () { historyOpen(r); });
      var del = el("button", "btn btn-ghost btn-sm", "امسح");
      del.type = "button";
      del.setAttribute("aria-label", "امسح قراءة " + title);
      del.addEventListener("click", function () {
        historyTx("readwrite", function (st) { st["delete"](r.id); }).then(historyAll).then(historyRender);
      });
      act.appendChild(open);
      act.appendChild(del);
      li.appendChild(img);
      li.appendChild(txt);
      li.appendChild(act);
      historyList.appendChild(li);
    });
  }

  // فتح قراءة محفوظة: نفس الإرشادات من التصنيف المحفوظ، من غير قراءة جديدة (الصورة الأصلية مش محفوظة).
  function historyOpen(r) {
    clearPreview();
    if (photoCropSel) { photoCropSel.value = r.cropId; updatePhotoCropNote(); }
    if (r.thumb) {
      previewUrl = URL.createObjectURL(r.thumb);
      if (preview) preview.src = previewUrl;
      if (previewWrap) previewWrap.hidden = false;
    }
    if (fileMeta) fileMeta.textContent = "قراءة محفوظة · " + new Date(r.date).toLocaleDateString("ar-EG");
    aiShow(true);
    guardSet(null);
    aiProgress(null, "");
    Promise.all([loadGate(), loadTreatmentGuide()]).then(function () {
      if (r.vision) { shareSet(r); renderVision(r.vision, r.cropLabel, { saved: true }); }
      else handlePrediction(r.predictions, { saved: r });
      setStatus("دي قراءة محفوظة من " + new Date(r.date).toLocaleString("ar-EG", { dateStyle: "medium", timeStyle: "short" }) +
        ". الصورة الأصلية مش محفوظة؛ لو عايز قراءة جديدة صوّر الورقة تاني.", false);
      if (aiBox && aiBox.scrollIntoView) aiBox.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  // ---------- مشاركة النتيجة ----------
  function shareText(sh) {
    var lines = [
      "أجرو مون — قراءة صورة ورقة",
      "المحصول: " + sh.cropLabel,
      "النتيجة: " + ((sh.uncertain || sh.score < sh.min)
        ? "قراءة غير مؤكدة — " + sh.cropLabel + " (أقرب احتمال: " + sh.labelAr + "، والقراءة مش واثقة)"
        : sh.labelAr),
      "درجة الموديل: " + Math.round(sh.score * 100) + "%",
      "دي قراءة إرشادية من صورة، مش تشخيص نهائي ولا وصفة علاج أو رش. راجع مهندس زراعي قبل أي مبيد."
    ];
    return lines.join("\n");
  }

  function sharePageUrl() {
    return location.origin + location.pathname;
  }

  function shareSet(sh) {
    currentShare = sh || null;
    if (shareBox) shareBox.hidden = !sh;
    if (shareNote) shareNote.textContent = "";
  }

  function shareNow() {
    var sh = currentShare;
    if (!sh) return;
    var text = shareText(sh);
    var url = sharePageUrl();
    var whatsapp = function () {
      window.open("https://wa.me/?text=" + encodeURIComponent(text + "\n" + url), "_blank", "noopener");
      if (shareNote) shareNote.textContent = "فتحنا واتساب برسالة جاهزة.";
    };
    if (!navigator.share) { whatsapp(); return; }
    var payload = { title: "قراءة صورة من أجرو مون", text: text, url: url };
    var withFile = null;
    if (sh.thumb && window.File && navigator.canShare) {
      try {
        var f = new File([sh.thumb], "agromoon-leaf.jpg", { type: "image/jpeg" });
        if (navigator.canShare({ files: [f] })) withFile = f;
      } catch (e) { withFile = null; }
    }
    if (withFile) payload.files = [withFile];
    navigator.share(payload).then(function () {
      if (shareNote) shareNote.textContent = "اتبعتت.";
    }, function (err) {
      if (err && err.name === "AbortError") return;
      whatsapp();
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
      // تحذيرات onnxruntime الداخلية (زي نوع المعالج) مش أخطاء للزائر.
      ort.env.logLevel = "error";
      ortRef = ort;
      return ortRef;
    }).catch(function (err) {
      ortPromise = null;
      throw err;
    });
    return ortPromise;
  }

  // التحميل نفسه منفصل عن تجهيز الجلسة: لما الكارت يظهر بنحمّل الملف بس (من غير شغل تقيل على الصفحة)،
  // والجلسة بتتجهز لما الزائر يختار محصول أو صورة.
  var modelBytesPromise = null;
  var modelBytesDone = false;
  function fetchModelBytes() {
    if (modelBytesPromise) return modelBytesPromise;
    modelBytesPromise = (async function () {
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
      modelNote(1, "بنبدأ تحميل الموديل العام أول مرة (حوالي 22 ميجا)…");
      var resp = await fetch(MODEL_URL, { signal: modelAbort.signal });
      if (!resp.ok) throw new Error("model " + resp.status);
      // تحميل ساكت (محدش مستني): الملف كله مرة واحدة من غير شغل على الصفحة لكل جزء.
      if (!warmShown && modelWaits === 0) {
        var whole = new Uint8Array(await resp.arrayBuffer());
        modelBytesDone = true;
        warmDone("موديل القراءة اتحمّل على جهازك.");
        return whole;
      }
      var total = Number(resp.headers.get("content-length") || 0);
      var chunks = [];
      var loaded = 0;
      var shown = -1;
      var reader = resp.body.getReader();
      for (;;) {
        var step = await reader.read();
        if (step.done) break;
        chunks.push(step.value);
        loaded += step.value.length;
        var pct = total ? Math.min(99, Math.round((loaded / total) * 100)) : Math.min(95, Math.round(loaded / 226000));
        // كل تعديل في النص بيخلي speak.js يعيد فحص الصفحة، فبنحدّث كل 5% بس.
        if (Math.floor(pct / 5) === shown) continue;
        shown = Math.floor(pct / 5);
        modelNote(pct, "بنحمّل موديل القراءة أول مرة: " + (loaded / 1048576).toFixed(1) + " من " +
          (total ? (total / 1048576).toFixed(1) : "21.6") + " ميجا (" + pct + "%). المرة الجاية بيفتح أسرع من الكاش.");
      }
      var buf = new Uint8Array(loaded);
      var off = 0;
      for (var i = 0; i < chunks.length; i++) { buf.set(chunks[i], off); off += chunks[i].length; }
      modelBytesDone = true;
      warmDone("موديل القراءة اتحمّل على جهازك.");
      return buf;
    })().catch(function (err) {
      modelBytesPromise = null;
      throw err;
    });
    return modelBytesPromise;
  }

  function loadModel() {
    if (session) return Promise.resolve(session);
    if (modelPromise) return modelPromise;
    modelPromise = (async function () {
      var both = await Promise.all([loadOrtRuntime(), fetchModelBytes()]);
      var ort = both[0];
      var buf = both[1];
      modelNote(99, "بنجهّز الموديل على جهازك…");
      session = await ort.InferenceSession.create(buf, { executionProviders: ["wasm"] });
      modelBytesPromise = null;
      warmDone("موديل القراءة جاهز على جهازك، والصورة هتتقري على طول.");
      inputName = session.inputNames[0];
      outputName = session.outputNames.indexOf("logits") >= 0 ? "logits" : session.outputNames[0];
      loadOodProtos();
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
      modelNote(1, "بنحمّل موديل الذرة والقمح والأرز أول مرة (حوالي 6.3 ميجا)…");
      var resp = await fetch(SPECIALIST_MODEL_URL);
      if (!resp.ok) throw new Error("specialist model " + resp.status);
      var total = Number(resp.headers.get("content-length") || 0);
      var chunks = [];
      var loaded = 0;
      var specShown = -1;
      var reader = resp.body.getReader();
      for (;;) {
        var step = await reader.read();
        if (step.done) break;
        chunks.push(step.value);
        loaded += step.value.length;
        var pct = total ? Math.round((loaded / total) * 100) : Math.min(95, Math.round(loaded / 65000));
        if (Math.floor(pct / 5) === specShown) continue;
        specShown = Math.floor(pct / 5);
        modelNote(pct, "بنحمّل الموديل المتخصص أول مرة: " + (loaded / 1048576).toFixed(1) + " من " +
          (total ? (total / 1048576).toFixed(1) : "6.3") + " ميجا (" + pct + "%). المرة الجاية بيفتح أسرع من الكاش.");
      }
      modelNote(99, "بنجهّز موديل المحصول على جهازك…");
      var buf = new Uint8Array(loaded);
      var off = 0;
      for (var i = 0; i < chunks.length; i++) { buf.set(chunks[i], off); off += chunks[i].length; }
      specialistSession = await ort.InferenceSession.create(buf, { executionProviders: ["wasm"] });
      warmDone("موديل الذرة والقمح والأرز جاهز على جهازك.");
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

  function shrink(img) {
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    var nw, nh;
    if (w < h) { nw = RESIZE; nh = Math.round(h * RESIZE / w); }
    else { nh = RESIZE; nw = Math.round(w * RESIZE / h); }
    var cv = document.createElement("canvas");
    cv.width = nw; cv.height = nh;
    var cx = cv.getContext("2d");
    cx.drawImage(img, 0, 0, nw, nh);
    return cv;
  }

  function viewCorner(cv, view) {
    var slackX = Math.max(0, Math.floor((cv.width - CROP) / 2));
    var slackY = Math.max(0, Math.floor((cv.height - CROP) / 2));
    return [Math.max(0, Math.min(cv.width - CROP, slackX + view[0] * slackX)),
      Math.max(0, Math.min(cv.height - CROP, slackY + view[1] * slackY))];
  }

  function drawToTensor(cv, view) {
    var at = viewCorner(cv, view), flip = view[2];
    var cv2 = document.createElement("canvas");
    cv2.width = CROP; cv2.height = CROP;
    var cx2 = cv2.getContext("2d");
    if (flip) { cx2.translate(CROP, 0); cx2.scale(-1, 1); }
    cx2.drawImage(cv, at[0], at[1], CROP, CROP, 0, 0, CROP, CROP);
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

  // قراءة كاملة بالموديل العام: متوسط الاحتمالات على النوافذ، ومعاها بصمة الصورة وخرايط الانتباه والتشابه لو الملف فيه المخرجات دي.
  function readPlantDoc(img) {
    if (modelWaits === 0 && modelBytesPromise && !modelBytesDone && !session) aiProgress(null, "بنكمّل تحميل موديل القراءة على جهازك…");
    modelWaits += 1;
    return loadModel().then(function (sess) {
      modelWaits -= 1;
      var names = sess.outputNames;
      var acc = null, emb = null;
      var cv = shrink(img), cell = CROP / 16;
      // كل نافذة بتقرا جزء مختلف من الصورة، فخرايطها بتتجمع في مكانها الحقيقي على شبكة الصورة كلها.
      var cols = Math.ceil(cv.width / cell), rows = Math.ceil(cv.height / cell);
      var hits = new Float32Array(cols * rows), attn = null, sim = null;
      var chain = Promise.resolve();
      TTA_VIEWS.forEach(function (view) {
        chain = chain.then(function () {
          var feeds = {};
          feeds[inputName] = drawToTensor(cv, view);
          return sess.run(feeds).then(function (out) {
            var p = softmaxOf(out);
            acc = acc ? acc.map(function (a, i) { return a + p[i]; }) : p;
            var flip = view && view[2];
            if (names.indexOf("emb") >= 0) {
              var e = out.emb.data;
              if (!emb) emb = new Float32Array(e.length);
              for (var i = 0; i < e.length; i++) emb[i] += e[i];
            }
            if (names.indexOf("attn") < 0 || names.indexOf("sim") < 0) return;
            attn = attn || new Float32Array(cols * rows);
            sim = sim || new Float32Array(cols * rows);
            var at = viewCorner(cv, view), gx = Math.round(at[0] / cell), gy = Math.round(at[1] / cell);
            for (var j = 0; j < 256; j++) {
              var g = Math.min(rows - 1, gy + Math.floor(j / 16)) * cols + Math.min(cols - 1, gx + (flip ? 15 - (j % 16) : j % 16));
              attn[g] += out.attn.data[j];
              sim[g] += out.sim.data[j];
              hits[g] += 1;
            }
          });
        });
      });
      return chain.then(function () {
        var probs = acc.map(function (a) { return a / TTA_VIEWS.length; });
        var hp = headProbs(emb);
        if (hp) probs = hp; // الرأس ممكن يبقى فيه فئات أكتر من مخرج ONNX (الخيار)، والترتيب واحد
        var mean = function (m) { return m && m.map(function (v, i) { return hits[i] ? v / hits[i] : NaN; }); };
        return { probs: probs, emb: emb, attn: mean(attn), sim: mean(sim), cols: cols };
      });
    }, function (err) { modelWaits -= 1; throw err; });
  }

  function pickPlantDoc(probs, cropId) {
    var idx = probs.map(function (p, i) { return [p, i]; })
      .filter(function (pair) {
        var item = data && data.model && data.model.labels ? data.model.labels[labelsInfo.classes[pair[1]]] : null;
        return item && item.crop_id === cropId;
      })
      .sort(function (a, b) { return b[0] - a[0]; })
      .slice(0, TOP_N);
    var cropMin = labelsInfo.answer_min_by_crop && labelsInfo.answer_min_by_crop[cropId];
    return idx.map(function (pair) {
      return { label: labelsInfo.classes[pair[1]], score: pair[0], min: cropMin || ANSWER_MIN };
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
    modelWaits += 1;
    return loadSpecialistModel().then(function (sess) {
      modelWaits -= 1;
      var feeds = {};
      feeds[specialistInputName] = drawSpecialistTensor(img);
      return sess.run(feeds);
    }, function (err) { modelWaits -= 1; throw err; }).then(function (out) {
      var probs = softmaxValues(out[specialistOutputName].data);
      var all = probs.map(function (score, i) {
        return { label: specialistLabelsInfo.classes[i], score: score, min: SPECIALIST_ANSWER_MIN };
      }).sort(function (a, b) { return b.score - a.score; });
      var list = all.filter(function (item) {
        var meta = getModelLabel(item.label);
        return meta && meta.crop_id === cropId;
      }).slice(0, TOP_N);
      // أعلى فئة على مستوى الموديل كله: بتورينا لو الموديل شايف نبات تاني خالص (كوز، ورق قمح، صورة مش نبات).
      list.globalTop = all[0];
      return list;
    });
  }

  // full = نتيجة readPlantDoc لنفس الصورة (الرز والقمح ما بيستخدموش الموديل العام).
  function classifyForCrop(img, cropId, full) {
    var general = function () { return { predictions: full ? pickPlantDoc(full.probs, cropId) : [] }; };
    if (cropId === "corn") {
      return classifySpecialist(img, cropId).then(function (specialist) {
        var top = specialist[0];
        var g = specialist.globalTop;
        // الموديل المتخصص شايف حاجة مش ذرة بثقة (كوز ذرة مثلًا بيتقري "ورق قمح"): منخمنش مرض ذرة من صورة زي دي.
        // اتقاس على 26 صورة ذرة حقيقية: ولا واحدة طلعت فيها الفئة الأعلى بره الذرة.
        if (g && g.score >= 0.6 && !/^Corn___/.test(g.label)) {
          return { notLeaf: { detail: "الموديل المتخصص شايف إن الصورة دي مش ورقة ذرة (أقرب فئة عنده: " + g.label.replace(/_/g, " ") + " بدرجة " + Math.round(g.score * 100) + "%)." } };
        }
        if (top && top.label === "Corn___Healthy") {
          if (top.score >= CORN_HEALTHY_MIN) return { predictions: specialist };
          return { healthUncertain: top };
        }
        return general();
      }, function (err) {
        if (window.console && console.warn) console.warn("corn specialist unavailable; using crop-filtered fallback", err);
        return general();
      });
    }
    if (cropId === "rice" || cropId === "wheat") {
      return classifySpecialist(img, cropId).then(function (predictions) { return { predictions: predictions }; });
    }
    return Promise.resolve(general());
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

  // كم فئة محلية (موديل أساسي + موديل متخصص) متاحة للمحصول ده؟ لو أقل من ٥ مفيش قرار محلي،
  // لأن الموديل بيجبر أي ورقة تدخل في أقرب فئة موجودة (مثال: ورقة عنب محمرة اتقالت «عفن أسود»).
  var LOCAL_MIN_CLASSES = 5;
  // محاصيل ليها موديل متخصص (متدرّب على المحصول نفسه): القرار المحلي منها حتى لو فئاتها أقل من خمس،
  // لأن قاعدة الخمس فئات اتحطت للموديل العام اللي بيجبر الورقة على أقرب فئة من 28 فئة.
  var SPECIALIST_CROPS = { corn: 1, rice: 1, wheat: 1 };
  // درجة ثقة الموديل المتخصص اللي بعدها بنعتبره هو القارئ الأساسي، ومبنبعتش الصورة لموديل خارجي
  // (المتخصص أدق في محصوله من الموديل العام — اتقاس على الذرة: 90% صح مقابل قراءة خارجية غلط 90%).
  var SPECIALIST_TRUST = 0.85;
  // إجماع الموديلين للذرة: لو المتخصص المحلي والقراءة الخارجية اختلفوا في اسم المرض،
  // مبنعرضش اسم واثق — بنقول «مش واضح» ونذكر الاتنين. الأزواج المتلخبطة بس (تبقع رمادي/لفحة/صدأ).
  var lastLocalTop = null;
  function localClassCount(cropId) {
    var n = 0;
    if (data && data.model && data.model.labels) {
      Object.keys(data.model.labels).forEach(function (k) {
        if (data.model.labels[k] && data.model.labels[k].crop_id === cropId) n += 1;
      });
    }
    if (specialistLabelsInfo && specialistLabelsInfo.labels) {
      Object.keys(specialistLabelsInfo.labels).forEach(function (k) {
        if (specialistLabelsInfo.labels[k] && specialistLabelsInfo.labels[k].crop_id === cropId) n += 1;
      });
    }
    return n;
  }

  function analyse(file, overrideGuard) {
    leafWarningText = null;
    if (!photoCropSel || !photoCropSel.value) {
      if (result) result.hidden = true;
      aiShow(false);
      setStatus("اختار المحصول اللي في الصورة الأول عشان الموديل ما يخلطش بين الأنواع.", false);
      return;
    }
    hideReadConfirm();
    if (!cropSupported()) {
      // محصول مش مدعوم بالصورة: إرشاد يدوي بس، والصورة عمرها ما بتترفع.
      aiShow(false);
      if (cropSel && cropSel.value !== photoCropSel.value) {
        cropSel.value = photoCropSel.value;
        cropSel.dispatchEvent(new Event("change", { bubbles: true }));
      }
      openManual();
      setStatus("المحصول ده مش مدعوم بقراءة الصورة، فالصورة ما اترفعتش. الإرشاد اليدوي مفتوح بنفس المحصول تحت.", false);
      return;
    }
    var token = runToken;
    aiShow(true);
    if (guardContinueBtn) guardContinueBtn.hidden = true;
    aiBadgeSet("");
    aiTopClear();
    guardSet(null);
    qualitySet([]);
    heatClear();
    shareSet(null);
    lastImg = null;
    if (visionBox) { visionBox.hidden = true; visionBox.innerHTML = ""; }
    aiProgress(1, "بنفحص جودة الصورة الأول…");
    // نتيجة الإرشاد اليدوي تفضل مكانها لو قراءة الصورة فشلت — مش تختفي وتضيع.
    if (result && result.dataset.kind !== "manual") result.hidden = true;
    setStatus("", false);

    loadImage()
      .then(function (img) {
        if (token !== runToken) return null;
        lastImg = img;
        // 1) جودة الصورة: بتوقف بس لو الصورة مش صالحة بوضوح، وغير كده تحذير والقراءة تكمل.
        var issues = qualityIssues(photoQuality(img), plantCheck(img));
        if (issues.hard.length && !overrideGuard) {
          rejectQuality(issues.hard);
          return null;
        }
        qualitySet(issues.warn.concat(overrideGuard ? issues.hard : []));
        var cropId = photoCropSel.value;
        // الرز والقمح بيتقروا بالموديل المتخصص بس، فبيفضل لهم الفحص اللوني القديم (مفيش صور رز أو قمح نقيس عليها فحص الموديل).
        if (cropId === "rice" || cropId === "wheat") {
          var check = plantCheck(img);
          guardSet(check, !!overrideGuard);
          if (!check.ok && !overrideGuard) {
            rejectImage(check);
            return null;
          }
        }
        var general = cropId !== "rice" && cropId !== "wheat";
        aiProgress(1, "بنقرا الصورة على جهازك الأول…");
        // كاش في الذاكرة لمخرج الموديل نفسه (مش النتيجة النهائية): كل الفحوص والتحذيرات بتتعاد، وتغيير المحصول لنفس الصورة مش بيعيد القراءة.
        var localKeyPromise = general ? visionBlob(img).then(function (b) { return blobKey(b, "local"); }).catch(function () { return null; }) : Promise.resolve(null);
        return localKeyPromise.then(function (localKey) {
          return Promise.all([loadGate(), loadTreatmentGuide(), general ? (localKey && localCacheMem[localKey]) || readPlantDoc(img) : null])
          .then(function (res) {
            if (token !== runToken) return null;
            var full = res[2];
            if (!full) {
              aiProgress(1, "بنحلل الصورة بموديل المحصول المختار…");
              return classifyForCrop(img, cropId, full);
            }
            if (localKey) localCacheMem[localKey] = full;
            // 2) هل دي ورقة شبه اللي الموديل اتعلّم عليه؟ الذرة السليمة مش في صور التدريب، فللذرة يكفي إن الفحص اللوني يعدّي.
            var score = oodScore(full.emb);
            var colour = plantCheck(img);
            var pass = (score !== null && score >= OOD_WARN) || (score === null && Boolean(colour && colour.ok));
            if (score === null) guardSet(colour, !!overrideGuard);
            else modelGuardSet(score, pass, !!overrideGuard, colour);
            heatPrepare(img, full.attn, full.cols, token);
            if (smallLeaf(full.sim, full.cols)) qualityAdd(Q_MSG.small);
            // حجب صريح: مش ورقة نبات، بس بإشارتين مستقلتين. البصمة لوحدها بتقفل ورق حقيقي كتير (11 ورقة من 236
            // في تقييم 18 ديسمبر)، فبنسأل فئة "Invalid" من الموديل المتخصص الأول، وبنقفل بس لو الاتنين متفقين.
            var gateCheck = (score !== null && score < OOD_HARD && !overrideGuard && SPECIALIST_CROPS[cropId])
              ? specialistInvalid(img, cropId)
              : Promise.resolve(null);
            return gateCheck.then(function (invalid) {
              if (token !== runToken) return null;
              if (invalid !== null && invalid !== undefined && invalid >= INVALID_MIN) {
                rejectNotLeaf(colour, score, invalid);
                return null;
              }
              if (!pass) {
                // الفحص بقى تنبيه مش حجب: بنكمّل القراءة ونعلّم النتيجة إنها أقل موثوقية.
                leafWarningText = (score !== null && score < OOD_HARD
                  ? "الصورة ممكن ما تكونش ورقة واضحة أصلًا، ومش شبيهة بأوراق النبات اللي الموديل اتعلّم عليها"
                  : "الصورة مش شبيهة بأوراق النبات اللي الموديل اتعلّم عليها") +
                  (score === null ? "" : " (درجة الشبه " + Math.round(score * 100) + " من 100 والحد الأدنى " + Math.round(OOD_WARN * 100) + ")") +
                  "، فاعتبر القراءة دي تخمينًا أوليًا مش تشخيصًا.";
                if (score === null) guardSet(colour, true);
                else if (!overrideGuard) modelGuardSet(score, false, true, colour, true);
              }
              aiProgress(1, "بنحلل الصورة بموديل المحصول المختار…");
              return classifyForCrop(img, cropId, full);
            });
          })
          .then(function (out) {
            if (!out || token !== runToken) return;
            if (out.notLeaf) escalateNotLeaf(out.notLeaf.detail);
            else if (out.healthUncertain) handleUncertainCornHealth(out.healthUncertain);
            else handlePrediction(out.predictions);
          });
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
        if (window.console && console.warn) console.warn("model error", err);
        // الموديل المحلي مش متاح (التحميل فشل أو الشبكة قطعت): نقرا الصورة بالموديل الخارجي
        // بدل ما نقفل الصفحة. نفس المسار اللي بيتستخدم للمحاصيل اللي مالهاش فئات محلية كفاية.
        if (visionUrl() && visionBox) {
          aiBadgeSet("القراءة المحلية مش متاحة", "warn");
          aiError("مش قادر أحمّل موديل القراءة على جهازك دلوقتي (شبكة أو ذاكرة). الصورة لسه على جهازك وما اترفعتش.");
          setStatus("القراءة المحلية مش متاحة. تقدر تجرب قراءة السحابة أو الإرشاد اليدوي.", true);
          openManual();
          cloudOffer("local_model_unavailable", { title: "تحب قراءة السحابة بدل المحلية؟" });
          return;
        }
        aiBadgeSet("القراءة مش متاحة", "bad");
        aiError("مش قادر أحمّل موديل القراءة دلوقتي. الصورة لسه على جهازك؛ افتح الإرشاد اليدوي لنتيجة عامة حسب الأعراض، وهي مش نفس قراءة الصورة.");
        setStatus("قراءة الصورة مش متاحة الآن. الاختيارات اليدوية تحت شغالة زي ما هي.", true);
        openManual();
      });
  }

  function handlePrediction(out, opts) {
    // أقرب 3 احتمالات بتتعرض بدرجاتها (رجوع عن عرض فئة واحدة). الترشيح من الموديل نفسه، والدرجة زي ما هي مش متعدّلة.
    // بنعرض لحد 3 احتمالات، وبنسيب اللي فوق 1% بس عشان ما تظهرش احتمالات بدرجة صفر.
    var list = (out || []).filter(function (r, i) { return i === 0 || r.score >= 0.01; }).slice(0, TOP_N).map(function (r) {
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
    lastLocalTop = list[0] || null;
    aiProgress(null, "");

    var leafWarn = leafWarningText;
    leafWarningText = null;
    var listNote = list.length > 1
      ? "الأرقام فوق " + topCountText(list.length) + " من الموديل، والدرجة مخرج النموذج مش نسبة دقة مضمونة."
      : "الدرجة مخرج النموذج مش نسبة دقة مضمونة.";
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
      if (!(opts && opts.saved)) cloudOffer("crop_mismatch", { title: "تحب موديل السحابة يحدد المحصول؟" });
      return;
    }

    // تشخيصاتي + المشاركة: أي قراءة اتعرض لها تصنيف للمحصول المختار (حتى لو الدرجة أقل من حد العرض).
    if (opts && opts.saved) {
      shareSet(opts.saved);
    } else if (lastImg) {
      var cropOpt = photoCropSel && photoCropSel.options[photoCropSel.selectedIndex];
      var rec = {
        date: Date.now(), cropId: expectedCropId, cropLabel: cropOpt ? cropOpt.textContent : entry.crop,
        labelAr: top.ar, label: top.label, score: top.score, min: top.min,
        // «سليمة» محليًا غير مؤكدة دايمًا، والفئات القليلة ترجيح أولي: السجل يعنونهم غير مؤكدة.
        uncertain: Boolean(top.score < top.min || entry.healthy || leafWarn ||
          (!SPECIALIST_CROPS[expectedCropId] && localClassCount(expectedCropId) < LOCAL_MIN_CLASSES)),
        predictions: list.map(function (r) { return { label: r.label, score: r.score, min: r.min }; })
      };
      shareSet(rec);
      var photo = selectedPhoto;
      thumbBlob(lastImg).then(function (b) { rec.thumb = b; historySave(rec, photo); });
    }

    // محصول فئاته المحلية قليلة (<5) ومش متخصص: الموديل بيجبر الورقة على أقرب فئة،
    // فمفيش قرار محلي واثق مهما كانت الدرجة — بنعرض الاحتمالات كترجيح أولي وبنعرض السحابة بزرار.
    var fewLocalClasses = !SPECIALIST_CROPS[expectedCropId] && localClassCount(expectedCropId) < LOCAL_MIN_CLASSES;
    if (fewLocalClasses) {
      aiBadgeSet("قراءة محلية أولية — " + pctText, "warn", scoreParts);
      aiProgress(null, "الموديل المحلي عنده فئات قليلة للمحصول ده، فقراءته ترجيح أولي مش قرار. الصورة ما اترفعتش.");
      if (top.score >= top.min) fewClassesGuidance(top, entry, pctText, list);
      else lowScoreGuidance(top, entry, pctText, list);
      if (!(opts && opts.saved)) cloudOffer("few_local_classes", { title: "تحب قراءة السحابة للمحصول ده؟" });
      return;
    }

    if (top.score < top.min) {
      // الحاجز ثابت: مفيش تشخيص ولا علاج تحت حد العرض. بس المستخدم لازم يطلع
      // بخطوات مفيدة وخطوات جمع معلومات، مش بشاشة واقفة.
      aiBadgeSet("القراءة مش واثقة — درجة الموديل " + pctText, "warn", ["القراءة مش واثقة، درجة الموديل", pctText]);
      aiProgress(null, "الدرجة أقل من حد العرض (" + Math.round(top.min * 100) + "%)، فمفيش تشخيص. تحت في خطوات آمنة تجمع بيها معلومات لحد ما الصورة تبقى أوضح.");
      lowScoreGuidance(top, entry, pctText, list);
      var specPrefix = { corn: "Corn___", rice: "Rice___", wheat: "Wheat___" }[expectedCropId];
      var specialistTrusted = Boolean(SPECIALIST_CROPS[expectedCropId] && specPrefix &&
        top.score >= SPECIALIST_TRUST && String(top.label).indexOf(specPrefix) === 0);
      if (specialistTrusted) {
        // الموديل المتخصص بتاع المحصول ده واثق — مفيش استدعاء خارجي يخالفه.
        setStatus("قراءة الموديل المتخصص لمحصول " + entry.crop + " — درجة " + pctText + ". مفيش قراءة خارجية.", false);
        return;
      }
      if (!(opts && opts.saved)) cloudOffer("low_confidence");
      return;
    }

    var tone = top.score >= CONFIDENT ? "" : "warn";
    var badge = "درجة الموديل " + pctText;
    var healthy = Boolean(entry.healthy);

    // «سليمة» مش نتيجة بتتقبل من الموديل المحلي لوحده: بنسأل موديل الرؤية الخارجي
    // يأكدها، وحد القبول ليها (HEALTHY_MIN) أعلى من باقي الفئات.
    if (healthy) {
      // «سليمة» عمرها ما بتتأكد محليًا لوحدها: بنعرضها غير مؤكدة، والتأكيد من السحابة بزرار صريح بس.
      healthyUnconfirmed(top, entry, pctText, list);
      if (visionOn() && !(opts && opts.saved)) {
        cloudOffer(top.score < HEALTHY_MIN ? "healthy_low" : "healthy_check",
          { title: "تحب تأكيد السحابة إن الورقة سليمة؟",
            note: "الموديل المحلي رجّح إن الورقة سليمة، بس ده مش تأكيد. لو دوست الزرار، الصورة هتتصغّر وتترفع مرة واحدة لموديل رؤية على السيرفر (جوجل) للتأكد، ومفيش نسخة بتتحفظ عندنا." });
      }
      return;
    }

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
        if (gate.section === "known_unregistered") {
          var known = knownEntry(gate.entry_id);
          aiBadgeSet("مرض معروف بدون مبيد مسجّل", "warn");
          renderResult({
            eyebrow: "قراءة من الصورة — مرض مالوش توصية مسجّلة",
            title: "أقرب احتمال: " + known.name_ar,
            disclaimer: "القراءة إرشادية مش تشخيص مؤكد. المرض ده مش موجود في كتاب التوصيات 2025، فمفيش مبيد ولا جرعة هنا." + (leafWarn ? " " + leafWarn : ""),
            causes: [],
            steps: [],
            products: [],
            noneNote: "",
            notes: []
          });
          if (result) result.appendChild(knownBlock(known));
          setStatus("قراءة الصورة ظهرت: مرض معروف مالوش مبيد مسجّل في مصر.", false);
          if (!(opts && opts.saved)) cloudOffer("outside_reference", { secondOpinion: true, title: "تحب رأي تاني من السحابة؟" });
          return;
        }
        aiBadgeSet("القراءة مش في مرجع العلاج", "warn");
        // الفئة مش في الكتاب: بنعرض القراءة والخطوات الآمنة بدل شاشة مقفولة، من غير أي توصية رش.
        var bookNote = gate.reason === "crop_not_in_book"
          ? "المحصول ده مش موجود في كتاب التوصيات 2025 بالاسم اللي الموديل رجّحه"
          : "المرض اللي الموديل رجّحه مش موجود في كتاب التوصيات 2025 للمحصول ده";
        renderResult({
          eyebrow: "قراءة من الصورة — مش في مرجع العلاج",
          title: "أقرب احتمال: " + top.ar,
          badge: "درجة الموديل " + pctText,
          badgeTone: "warn",
          badgeParts: scoreParts,
          disclaimer: bookNote + "، فمفيش علاج أو توصية رش هتتعرض من غير مرجع رسمي. " + listNote + (list.length > 1 ? " الاحتمالات دي مش تشخيص مؤكد." : "") + (leafWarn ? " " + leafWarn : ""),
          causeTitle: "الاحتمالات اللي ظهرت",
          causes: list.map(function (item, i) {
            return {
              title: (i === 0 ? "أقرب فئة: " : "احتمال تاني: ") + item.ar + " — " + Math.round(item.score * 100) + "%",
              detail: i === 0 ? "الدرجة مخرج الموديل وليست نسبة دقة. راجع العلامة على الورقة قبل أي خطوة." : ""
            };
          }),
          stepsTitle: "خطوات آمنة دلوقتي",
          steps: manualSafeSteps(""),
          products: [],
          noneNote: "",
          notes: ["المرجع الرسمي اللي الصفحة بتعتمد عليه مش مغطي الحالة دي؛ اعرض الصورة على مهندس زراعي قبل أي رش، وشوف صفحة المحصول في كتاب التوصيات 2025."]
        });
        setStatus("قراءة الصورة ظهرت، لكن الحالة مش في مرجع العلاج، فمفيش علاج معروض. الإرشاد اليدوي تحت شغال.", true);
        openManual();
        if (!(opts && opts.saved)) cloudOffer("outside_reference");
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

    // جدول التوصيات المعتمدة للاسم نفسه اللي بوابة الكتاب طابقته (مش فئة الموديل).
    var documented = (!healthy && gate && gate.ok) ? treatmentLookup(gate.crop, gate.entry) : null;

    var treatmentRecord = !healthy && treatmentInfo && treatmentInfo.classes ? treatmentInfo.classes[top.label] : null;
    var officialRef = treatmentInfo && treatmentInfo.reference ? treatmentInfo.reference : null;
    var treatment = null;
    // خطوات الرش بتتعرض بس لما القراءة تكون واثقة. أقل من CONFIDENT الكارت بيتقفل،
    // ودليل التوصيات بيفضل متاح لوحده (كارت المعرفة + صفحة الدليل).
    var confidentRead = healthy || top.score >= CONFIDENT;
    if (!healthy && !confidentRead) {
      notes.push("درجة القراءة أقل من الحد اللي يسمح بعرض خطوات رش، فالكارت ده استرشادي بس. دليل التوصيات متاح لوحده لما تحدد المحصول والمرض بنفسك أو مع المهندس.");
    }
    if (!healthy && confidentRead) {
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
        ? "قراءة إرشادية على جهازك، ودرجة النموذج مش نسبة دقة مضمونة. لو في أعراض على أجزاء تانية من النبات، صوّرها أو استخدم الإرشاد اليدوي. الصورة لا تُرفع لأي سيرفر." + visionNote()
        : "الصورة اتقرت على جهازك بموديل متدرّب على صور PlantDoc. " + listNote + " راجع اسم المحصول والصورة قبل الإرشادات. الصورة لا تُرفع لأي سيرفر، والنتيجة لا تغني عن مهندس زراعة." + visionNote() + (leafWarn ? " " + leafWarn : ""),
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
      documented: documented,
      prevention: healthy ? (entry.prevention || []) : [],
      products: [],
      noneNote: healthy ? "" : "الكتالوج الحالي لا يتضمن منتجًا مثبتًا لعلاج هذا التشخيص؛ استشر مهندسًا زراعيًا قبل أي تسميد علاجي أو رش.",
      notes: notes
    });
    // قراءة محلية واثقة ومطابقة للمرجع: مفيش نداء سحابة. رأي تاني اختياري بزرار صريح بس.
    if (!(opts && opts.saved)) {
      cloudOffer("second_opinion", { secondOpinion: true, title: "تحب رأي تاني من السحابة؟",
        note: "دي قراءة على جهازك والصورة ما اترفعتش. رأي السحابة اختياري وبيستهلك من سقف الاستخدام، فمش هيحصل غير لو دوست الزرار. الصورة هتتصغّر وتترفع مرة واحدة لموديل رؤية على السيرفر (جوجل)، ومفيش نسخة بتتحفظ عندنا." });
    }
  }


  // ---------- كاش النتائج (حماية السقف + الخصوصية) ----------
  // نفس الصورة المصغّرة + نفس المحصول + نفس الإجابات = نفس النتيجة من الكاش، من غير رفع تاني.
  // بنحفظ بصمة (hash) ونتيجة JSON بس — الصورة نفسها عمرها ما بتتحفظ.
  var cloudCacheMem = {};
  var localCacheMem = {};
  var VISION_CACHE_PREFIX = "agromoon:vision-cache:v1:";
  var VISION_CACHE_MAX = 20;

  function hashBytes(bytes, extra) {
    var finish = function (hex) { return hex + "|" + (extra || ""); };
    if (window.crypto && crypto.subtle && crypto.subtle.digest) {
      return crypto.subtle.digest("SHA-256", bytes).then(function (buf) {
        return finish(Array.prototype.map.call(new Uint8Array(buf), function (b) {
          return ("0" + b.toString(16)).slice(-2);
        }).join(""));
      }).catch(function () { return finish(hashFallback(bytes)); });
    }
    return Promise.resolve(finish(hashFallback(bytes)));
  }
  function hashFallback(bytes) {
    var h1 = 0x811c9dc5, h2 = bytes.length;
    for (var i = 0; i < bytes.length; i += 7) { h1 = Math.imul(h1 ^ bytes[i], 0x01000193); h2 = Math.imul(h2 ^ bytes[i], 31); }
    return (h1 >>> 0).toString(16) + "-" + (h2 >>> 0).toString(16) + "-" + bytes.length;
  }
  function blobKey(blob, extra) {
    return blob.arrayBuffer().then(function (buf) { return hashBytes(new Uint8Array(buf), extra); });
  }
  function cloudCacheGet(key) {
    if (cloudCacheMem[key]) return cloudCacheMem[key];
    try {
      var raw = localStorage.getItem(VISION_CACHE_PREFIX + key);
      if (!raw) return null;
      var hit = JSON.parse(raw);
      cloudCacheMem[key] = hit;
      return hit;
    } catch (e) { return null; }
  }
  function cloudCachePut(key, body) {
    cloudCacheMem[key] = body;
    try {
      localStorage.setItem(VISION_CACHE_PREFIX + key, JSON.stringify(body));
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(VISION_CACHE_PREFIX) === 0) keys.push(k);
      }
      // مفيش ترتيب زمني مضمون في localStorage، فبنقصّ الزيادة وخلاص — الكاش مش سجل.
      while (keys.length > VISION_CACHE_MAX) localStorage.removeItem(keys.shift());
    } catch (e) { /* الكاش اختياري: امتلاء التخزين مش خطأ للمستخدم */ }
  }

  // بروتوكول تصوير واضح، خصوصًا تحت الثقة العالية: 4 من 16 فشل ميداني كانوا صور ضهر ورقة أو ساق.
  function photoProtocolBox() {
    var box = el("section", "dx-block dx-photo-protocol");
    box.appendChild(el("h3", null, "عشان القراءة تبقى أدق، صوّر كده"));
    var ol = el("ol", "dx-steps");
    [
      "وش الورقة المصابة من فوق، قريب وفي نور النهار، والبقعة باينة في أغلب الصورة.",
      "ضهر نفس الورقة، لأن الزغب والبثور والحشرات بتبان تحت أكتر.",
      "النبات كله من بعيد شوية، عشان يبان الانتشار على باقي الورق.",
      "قرب من البقعة نفسها لو صغيرة، من غير فلاش ومن غير إيد أو خلفية مزحومة."
    ].forEach(function (t) { ol.appendChild(el("li", null, t)); });
    box.appendChild(ol);
    return box;
  }

  // عرض صريح لقراءة السحابة: مفيش رفع تلقائي أبدًا. الزرار هو الموافقة، والنص بيقول الصورة هتروح فين.
  function cloudOffer(reason, opts) {
    opts = opts || {};
    if (!visionBox || !selectedPhoto || !cropSupported() || !visionOn()) return;
    visionBox.innerHTML = "";
    visionBox.className = "dx-result dx-vision";
    visionBox.dataset.kind = "vision-offer";
    visionBox.hidden = false;
    var head = el("div", "dx-result-head");
    head.appendChild(el("span", "eyebrow", opts.secondOpinion ? "رأي تاني — اختياري" : "الخطوة الجاية — اختياري"));
    head.appendChild(el("h2", null, opts.title || "تحب قراءة تانية من السحابة؟"));
    visionBox.appendChild(head);
    visionBox.appendChild(el("p", "dx-ai-msg", opts.note ||
      "القراءة المحلية على جهازك مش واثقة كفاية. لو دوست الزرار، الصورة هتتصغّر على جهازك وتترفع مرة واحدة لموديل رؤية على السيرفر (جوجل)، ومفيش نسخة بتتحفظ عندنا. لو ما دوستش، الصورة بتفضل على جهازك والإرشاد اليدوي تحت شغال."));
    visionBox.appendChild(photoProtocolBox());
    var btn = el("button", "btn btn-primary btn-sm dx-cloud-offer-btn",
      opts.secondOpinion ? "رأي تاني من السحابة" : "جرّب قراءة السحابة");
    btn.type = "button";
    btn.addEventListener("click", function () { visionFallback(reason, 0, opts); });
    visionBox.appendChild(btn);
  }

  // ---------- قراءة احتياطية بموديل رؤية خارجي (Cloudflare Worker + Google Gemini) ----------
  // المفتاح مش هنا: هو secret في الـWorker. الصفحة بتبعت صورة مصغّرة (JPEG) + المحصول وبتستقبل JSON ثابت.
  function visionUrl() {
    if (window.AGROMOON_VISION_URL) return String(window.AGROMOON_VISION_URL);
    try {
      var q = window.URLSearchParams ? new URLSearchParams(window.location.search).get("vision") : null;
      if (q) return q;
    } catch (e) { /* query غير متاح */ }
    return VISION_URL;
  }

  function visionOn() { return Boolean(visionUrl()); }

  function visionNote() {
    return visionOn()
      ? " الصورة مش بتترفع غير لو دوست بنفسك زرار قراءة السحابة أو رأي تاني من السحابة."
      : "";
  }

  function visionCropLabel() {
    if (!photoCropSel || photoCropSel.selectedIndex < 0) return "";
    var opt = photoCropSel.options[photoCropSel.selectedIndex];
    return opt ? String(opt.textContent || "").trim() : "";
  }

  function visionBlob(img) {
    var w0 = img.naturalWidth || img.width;
    var h0 = img.naturalHeight || img.height;
    var edge = Math.max(w0, h0);
    var scale = edge > VISION_MAX_EDGE ? VISION_MAX_EDGE / edge : 1;
    var w = Math.max(1, Math.round(w0 * scale));
    var h = Math.max(1, Math.round(h0 * scale));
    var cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    var cx = cv.getContext("2d");
    cx.drawImage(img, 0, 0, w, h);
    return new Promise(function (resolve, reject) {
      cv.toBlob(function (b) { if (b) resolve(b); else reject(new Error("blob")); }, "image/jpeg", VISION_QUALITY);
    });
  }

  // كارت القراءة التانية لازم يتمسح مع كل صورة جديدة، وإلا نتيجة الصورة القديمة تفضل ظاهرة تحت صورة تانية.
  function visionClear() {
    if (!visionBox) return;
    visionBox.hidden = true;
    visionBox.innerHTML = "";
  }

  function visionFrame(title, msg) {
    visionBox.innerHTML = "";
    visionBox.className = "dx-result dx-vision";
    visionBox.dataset.kind = "vision";
    visionBox.hidden = false;
    var head = el("div", "dx-result-head");
    head.appendChild(el("span", "eyebrow", "قراءة تانية — موديل رؤية خارجي"));
    head.appendChild(el("h2", null, title));
    visionBox.appendChild(head);
    if (msg) visionBox.appendChild(el("p", "dx-ai-msg", msg));
    visionBox.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function visionError(reason, retryAfterSec) {
    if (!visionBox) return;
    var note = reason === "timeout"
      ? "موديل الرؤية اتأخر في الرد."
      : reason === "quota"
        ? "سقف الاستخدام المجاني للموديل خلص دلوقتي."
        : reason === "network"
          ? "مش قادر أوصل لموديل الرؤية دلوقتي."
          : "موديل الرؤية مش متاح دلوقتي.";
    var next = "القراءة المحلية اللي ظهرت فوق زي ما هي، واستخدم الإرشاد اليدوي تحت دلوقتي";
    if (retryAfterSec && retryAfterSec > 0) {
      next += "، أو جرّب الصورة تاني بعد حوالي " +
        (retryAfterSec >= 90 ? Math.round(retryAfterSec / 60) + " دقيقة" : Math.round(retryAfterSec) + " ثانية") + ".";
    } else {
      next += "، أو جرّب الصورة تاني بعد شوية.";
    }
    visionFrame("قراءة الصورة مش متاحة دلوقتي", note + " " + next);
    aiBadgeSet("قراءة الصورة مش متاحة", "warn");
    setStatus(note + " الإرشاد اليدوي تحت جاهز.", true);
    openManual();
  }

  function visionImage() {
    if (lastImg) return Promise.resolve(lastImg);
    return new Promise(function (resolve, reject) {
      if (!previewUrl) { reject(new Error("no image")); return; }
      var im = new Image();
      im.onload = function () { resolve(im); };
      im.onerror = function () { reject(new Error("decode")); };
      im.src = previewUrl;
    });
  }

  // مسار تأكيد «سليمة» ليه محاولة إعادة واحدة بس: لو الطلب فشل أو الرد مكانش تأكيدًا صالحًا،
  // بنعيد مرة واحدة قبل ما نرجع لكارت «قراءة غير مؤكدة». أي رد واضح (سليمة أو مش سليمة) مبيتعملوش إعادة.
  function healthyReason(reason) { return reason === "healthy_check" || reason === "healthy_low"; }

  function visionFallback(reason, attempt, opts) {
    var url = visionUrl();
    if (!url || !visionBox) return;
    attempt = attempt || 0;
    var token = runToken;
    var asked = visionCropLabel();
    // المحاولة الأولى ٦٠ ثانية، والتانية ٢٠ بس: أقصى انتظار بيبقى حوالي ٨٠ ثانية، مش دقيقتين.
    var waitMs = attempt ? VISION_RETRY_TIMEOUT_MS : VISION_TIMEOUT_MS;
    visionFrame(attempt ? "بنعيد المحاولة مع موديل الرؤية…" : "بنرفع الصورة لموديل رؤية خارجي…",
      "بنجرب موديل رؤية على السيرفر (جوجل). الصورة بتتصغّر على جهازك الأول وبتترفع مرة واحدة، ومفيش نسخة بتتحفظ عندنا.");

    // عدّاد ظاهر: الانتظار الطويل من غير رقم بيبان كأن الصفحة واقفة.
    var waitLine = el("p", "dx-ai-msg", "");
    waitLine.setAttribute("aria-live", "off");
    visionBox.appendChild(waitLine);
    var startedAt = Date.now();
    function paintWait() {
      var secs = Math.round((Date.now() - startedAt) / 1000);
      waitLine.textContent = (attempt ? "محاولة تانية وأخيرة: " : "بنستنى رد الموديل: ") + secs + " من " +
        Math.round(waitMs / 1000) + " ثانية" +
        (attempt ? "." : "، ولو ما ردّش بنجرب مرة تانية لوحدنا.");
    }
    paintWait();
    var waitTimer = setInterval(paintWait, 5000);
    function stopWait() { clearInterval(waitTimer); }

    var ctrl = window.AbortController ? new AbortController() : null;
    visionCtrl = ctrl;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, waitMs);
    // إلغاء صريح: الانتظار ممكن يوصل ٦٠ ثانية + محاولة تانية، والمستخدم لازم يقدر يوقف.
    var cancelBtn = el("button", "btn btn-ghost btn-sm dx-vision-cancel", "إلغاء القراءة");
    cancelBtn.type = "button";
    cancelBtn.addEventListener("click", function () {
      runToken += 1; // أي رد يوصل بعد كده بيترمي، ومفيش إعادة محاولة
      clearTimeout(timer);
      stopWait();
      abortVision();
      visionFrame("اتلغت القراءة", "لغيت قراءة الصورة، فمفيش نتيجة هتظهر من المحاولة دي. تقدر تبدأ قراءة جديدة من زرار «ابدأ القراءة» أو تستخدم الإرشاد اليدوي تحت.");
      aiBadgeSet("اتلغت القراءة", "warn");
      setStatus("اتلغت قراءة الصورة.", false);
      preparePendingPhoto();
    });
    visionBox.appendChild(cancelBtn);
    var fd = new FormData();
    fd.append("crop", asked);
    if (reason === "healthy_check" || reason === "healthy_low") fd.append("check", "healthy");
    // الـWorker هو اللي بيبني قائمة أسماء المحصول (الكتاب + الأمراض المعروفة) من الـid ده — spec 001.
    if (photoCropSel && photoCropSel.value) fd.append("crop_id", photoCropSel.value);
    // spec 002: الأسئلة التلاتة. فاضي = «مش عارف» ومبيتبعتش؛ الـWorker بيتجاهل أي قيمة مش معروفة.
    ["part", "onset", "weather"].forEach(function (k) {
      var q = document.getElementById("dx-q-" + k);
      if (q && q.value) fd.append(k, q.value);
    });
    var qw = document.getElementById("dx-q-weather");
    if (qw && qw.value && qw.dataset.auto === "1") fd.append("weather_auto", "1");

    if (opts && opts.secondOpinion) fd.append("second_opinion", "1");
    // سياق المحلي للسحابة: فرضية تتأكد أو تترفض بالعلامات، مش حقيقة مسلّمة.
    if (lastLocalTop && lastLocalTop.ar) {
      fd.append("local_top", String(lastLocalTop.ar).split("/").pop().trim());
      fd.append("local_score", String(Math.round((lastLocalTop.score || 0) * 100)));
    }
    fd.append("reason", reason || "");

    // إعادة واحدة بس لكل سبب (مهلة، شبكة، رد مش صالح)، وبعدها بنقول النتيجة بصراحة.
    // الحصة (quota) مستثناة: إعادة المحاولة مش هتغيّرها.
    function retryOnce() {
      setTimeout(function () { if (token === runToken) visionFallback(reason, 1, opts); }, 900);
    }

    var cacheKey = null;
    visionImage().then(visionBlob).then(function (blob) {
      var answersKey = ["part", "onset", "weather"].map(function (k) {
        var q = document.getElementById("dx-q-" + k); return q ? q.value : "";
      }).join(",");
      return blobKey(blob, "cloud|" + (photoCropSel ? photoCropSel.value : "") + "|" + reason + "|" + answersKey)
        .then(function (key) {
          cacheKey = key;
          var hit = cloudCacheGet(key);
          if (hit) {
            clearTimeout(timer); stopWait();
            if (visionCtrl === ctrl) visionCtrl = null;
            if (token !== runToken) return null;
            renderVision(Object.assign({}, hit, { cached: true }), asked);
            return null;
          }
          fd.append("image", blob, "leaf.jpg");
          return fetch(url, { method: "POST", body: fd, signal: ctrl ? ctrl.signal : undefined });
        });
    }).then(function (r) {
      if (!r) return null;
      return r.json().then(function (j) { return { status: r.status, ok: r.ok, body: j }; }, function () { return { status: r.status, ok: false, body: null }; });
    }).then(function (res) {
      if (!res) return;
      clearTimeout(timer);
      stopWait();
      if (visionCtrl === ctrl) visionCtrl = null;
      if (token !== runToken) return;
      var code = res.body && res.body.error;
      if (!res.ok || code) {
        if (window.console && console.warn) console.warn("vision fallback", code || res.status, reason);
        // كل موديلات جوجل فشلت: مفيش موديل تاني نجرّبه، فإعادة المحاولة مش هتغيّر حاجة —
        // بنقول «مش واضح» ونفتح الإرشاد اليدوي على طول.
        if (code === "all_models_failed") {
          renderNoAnswer(res.body && res.body.tried, asked);
          return;
        }
        var quota = code === "quota_exceeded" || code === "daily_cap_reached" || code === "rate_limited";
        if (!quota && !attempt) { retryOnce(); return; }
        var retryAfter = res.body && Number(res.body.retry_after || res.body.retryAfter || res.body.retry_after_seconds);
        visionError(quota ? "quota" : "server", retryAfter > 0 ? retryAfter : null);
        return;
      }
      var body = res.body || {};
      if (cacheKey && body && !body.error) cloudCachePut(cacheKey, body);
      var finalAnswer = body.decided_by === "second_pass";
      var unusable = !body.type || body.type === "unknown" || body.needs_another_photo;
      if (unusable && !attempt && !finalAnswer) { retryOnce(); return; }
      renderVision(res.body, asked);
    }).catch(function (err) {
      clearTimeout(timer);
      stopWait();
      if (visionCtrl === ctrl) visionCtrl = null;
      if (token !== runToken) return;
      if (window.console && console.warn) console.warn("vision fallback error", err);
      if (!attempt) { retryOnce(); return; }
      visionError(err && err.name === "AbortError" ? "timeout" : "network");
    });
  }

  // مقارنة اسمين بالعربي بعد التطبيع (نفس منطق مطابقة الدليل)
  function nameKey(t) {
    var p = normAr(t);
    if (p.indexOf("صد") >= 0) return "rust";
    if (p.indexOf("لفح") >= 0) return "blight";
    if (p.indexOf("تبقع") >= 0 || p.indexOf("رماد") >= 0) return "gray";
    if (p.indexOf("بياض") >= 0) return "mildew";
    if (p.indexOf("عفن") >= 0) return "rot";
    if (p.indexOf("جرب") >= 0) return "scab";
    if (p.indexOf("سليم") >= 0) return "healthy";
    return p.slice(0, 14);
  }
  // محاصيل/أزواج بيتطبق عليها الإجماع (المتلخبطة بس)
  function localTrustworthy(cropId) {
    if (!lastLocalTop || !lastLocalTop.ar) return false;
    if (lastLocalTop.score < (lastLocalTop.min || ANSWER_MIN)) return false;
    return Boolean(SPECIALIST_CROPS[cropId] || localClassCount(cropId) >= LOCAL_MIN_CLASSES);
  }
  // اتفاق/اختلاف المحلي والسحابة لكل المحاصيل (كان للذرة والعنب والتفاح بس):
  // الاتفاق بيرفع الثقة المعروضة من غير ما يفتح علاج؛ الاختلاف بينزّل النتيجة لغير مؤكد وبيقفل العلاج.
  function consensusCheck(askedCropId, v) {
    var cropId = (photoCropSel && photoCropSel.value) || askedCropId;
    if (!localTrustworthy(cropId) || !v || v.type === "unknown" || v.needs_another_photo) return null;
    var localName = String(lastLocalTop.ar).split("/").pop().trim();
    var ka = nameKey(localName), kb = nameKey(v.problem);
    if (!ka || !kb) return null;
    if (ka === kb) return { agree: true, local: localName, localScore: lastLocalTop.score, external: v.problem };
    return { agree: false, local: localName, localScore: lastLocalTop.score, external: v.problem };
  }

  // مفيش قراءة من أي موديل: «مش واضح» + الإرشاد اليدوي، من غير اسم مرض ومن غير انتظار.
  function renderNoAnswer(tried, asked) {
    if (window.console && window.console.warn) console.warn("all google models failed", tried || null);
    renderVision({
      provider: "none",
      problem: "مش واضح",
      type: "unknown",
      confidence: 0,
      needs_another_photo: false,
      alternatives: [],
      visual_signs: [],
      safe_steps: [],
      no_model_answer: true,
      weak_fallback: true,
      tried: tried || null
    }, asked);
    openManual();
  }

  // «غير مؤكد»: خطوات يعملها المزارع بدل العلاج.
  function nextSteps() {
    var box = el("section", "dx-block");
    box.appendChild(el("h3", null, "تعمل إيه دلوقتي"));
    var ol = el("ol", "dx-steps");
    function step(text, linkText, target, before) {
      var li = el("li", null, text);
      if (linkText) {
        var a = el("a", null, linkText);
        a.href = "#" + target;
        if (before) a.addEventListener("click", before);
        li.appendChild(document.createTextNode(" "));
        li.appendChild(a);
      }
      ol.appendChild(li);
    }
    step("صوّر وش الورقة المصابة من فوق قريب في نور النهار، وضهر نفس الورقة، والنبات كله، وقرب من البقعة نفسها — من غير فلاش.");
    var open = ["part", "onset", "weather"].filter(function (k) {
      var q = document.getElementById("dx-q-" + k);
      return q && !q.value;
    });
    if (open.length) step("جاوب على الأسئلة التلاتة (الجزء المصاب، المشكلة بدأت إمتى، والجو) قبل ما تختار الصورة تاني.", "روح للأسئلة", "dx-q-" + open[0]);
    step("قارن الأعراض بنفسك في الإرشاد اليدوي.", "افتح الإرشاد اليدوي", "dx-manual", openManual);
    step("مترشش أي مبيد قبل ما السبب يتأكد. ورّي النبات أو الصورة لمهندس زراعي.");
    box.appendChild(ol);
    return box;
  }

  function renderVision(v, asked, renderOpts) {
    // الموديل الاحتياطي (Cloudflare) أضعف من إنه يسمّي مرض: في اختبار ٢١ ديسمبر قال «عفن رمادي»
    // و«عفن أسود» على ورقة فراولة مصابة بالتبقع الأرجواني. فبنعرض «مش واضح» بدل اسم، والخطوات الآمنة بس.
    var weakFallback = Boolean(v && (v.weak_fallback || v.provider === "none" || v.provider === "cloudflare"));
    if (weakFallback) {
      v = Object.assign({}, v, {
        problem: "مش واضح",
        type: "unknown",
        confidence: Math.min(Number(v.confidence) || 0, 0.25),
        needs_another_photo: true,
        alternatives: [],
        visual_signs: [],
        weak_fallback: true
      });
    }
    var consensus = (renderOpts && renderOpts.saved) ? null : consensusCheck(asked, v);
    var conflict = consensus && !consensus.agree ? consensus : null;
    var agreement = consensus && consensus.agree ? consensus : null;
    if (conflict) {
      v = Object.assign({}, v, {
        problem: "مش واضح — الموديلين مختلفين",
        type: "unknown",
        confidence: Math.min(Number(v.confidence) || 0, 0.35),
        needs_another_photo: true,
        alternatives: [conflict.local, conflict.external],
        alternatives_conf: [conflict.localScore, Math.min(Number(v.confidence) || 0, 0.35)],
        conflict: conflict
      });
    }
    if (!visionBox) return;
    var cal = window.AgroVisionCalib
      ? window.AgroVisionCalib.evaluate(v, { minConf: VISION_MIN_CONF, healthyMin: HEALTHY_MIN })
      : null;
    var conf = cal ? cal.conf : Math.max(0, Math.min(1, Number(v.confidence) || 0));
    var typeAr = { fungal: "مرض فطري", pest: "حشرة أو أكاروس", deficiency: "نقص عنصر غذائي", stress: "إجهاد (ري/جو/رش)", healthy: "ورقة سليمة", unknown: "غير معروف" }[v.type] || "غير معروف";
    var healthyOk = v.type === "healthy" && (cal ? cal.raw : conf) >= HEALTHY_MIN && !v.needs_another_photo;
    var sure = cal ? cal.sure : (healthyOk || (v.type !== "healthy" && conf >= VISION_MIN_CONF && v.type !== "unknown" && !v.needs_another_photo));
    // spec 002: الثقة كلمة مش نسبة. الـWorker بيبعت level؛ الحساب هنا للـWorker القديم بس (0.9 = data/focus.json levels.high).
    var lvl = v.level || (sure ? (conf >= 0.9 ? "high" : "medium") : "unsure");
    // القرار نفسه في vision-calib.js (دالة نقية بتتختبر من غير متصفح). الملف ما اتحملش = «غير مؤكد» ومن غير علاج.
    var dec = window.AgroVisionCalib
      ? window.AgroVisionCalib.decide(v, lvl, treatInfo && treatInfo.entries, photoCropSel && photoCropSel.value)
      : { level: "unsure", treat: false, shown: false, names: [] };
    lvl = dec.level;
    var healthy = v.type === "healthy";
    var treatOk = dec.treat;
    var shown = dec.shown;
    var LEVEL_AR = { high: "عالية", medium: "متوسطة", low: "ضعيفة" };
    var cropShown = v.crop || asked || "النبات";
    // اسم الموديل مش في الكتاب بس معروف: بلوك الأمراض المعروفة بدل سطر «مفيش توصية» وبدل خطوات الموديل.
    var known = (!weakFallback && !v.index_ok && v.type !== "healthy" && v.type !== "unknown" && !v.needs_another_photo)
      ? knownMatch(asked || v.crop, [v.problem, v.model_guess]) : null;

    visionBox.innerHTML = "";
    visionBox.className = "dx-result dx-vision";
    visionBox.dataset.kind = "vision";
    visionBox.hidden = false;

    var head = el("div", "dx-result-head");
    head.appendChild(el("span", "eyebrow", "قراءة الصورة — موديل رؤية (جوجل)"));
    head.appendChild(el("h2", null, cropShown + " — " + (shown ? "الأقرب: " + (healthy ? "الورقة سليمة" : v.problem) : "غير مؤكد")));
    var badge = !shown
      ? audioParts(el("span", "dx-ai-badge warn", "غير مؤكد"), ["غير مؤكد"])
      : audioParts(el("span", "dx-ai-badge", "الثقة " + LEVEL_AR[lvl] + " · " + typeAr), ["الثقة", LEVEL_AR[lvl], typeAr]);
    badge.style.marginTop = "8px";
    badge.style.display = "inline-block";
    head.appendChild(badge);
    visionBox.appendChild(head);

    if (dec.names.length) {
      var altBox = el("section", "dx-block");
      altBox.appendChild(el("h3", null, "الاحتمالات حسب الصورة"));
      var altList = el("ol", "dx-steps");
      dec.names.forEach(function (n) { altList.appendChild(el("li", null, n.name + " — الثقة " + LEVEL_AR[n.level])); });
      altBox.appendChild(altList);
      visionBox.appendChild(altBox);
    }

    // سطر إرشاد التصوير: بيظهر على أي إجابة مش عالية الثقة، مش بس لما الموديلين يختلفوا.
    // مصدره 16 صورة حقل حقيقية: 4 أخطاء من 16 كلها من تحت الورقة أو على الساق
    // (specs/002-focused-accuracy/field-photos.md).
    if (shown && !healthy && lvl !== "high" && !v.conflict) {
      var gh = el("p", "dx-agro-line");
      gh.appendChild(el("strong", null, "عشان تتأكد أكتر: "));
      gh.appendChild(document.createTextNode("صوّر الورقة من فوق في نور النهار، وقرّب الكاميرا من البقعة."));
      visionBox.appendChild(gh);
    }

    if (v.conflict) {
      var cf = el("p", "dx-agro-line");
      cf.appendChild(el("strong", null, "الموديلين مختلفين: "));
      cf.appendChild(document.createTextNode("قراءة الجهاز قالت «" + v.conflict.local + "» وقراءة السيرفر قالت «" + v.conflict.external + "»، فمفيش اسم مؤكد. صوّر الورقة أقرب في نور طبيعي أو اسأل مهندس زراعي."));
      visionBox.appendChild(cf);
    }
    if (agreement) {
      var ag = el("p", "dx-agro-line");
      ag.appendChild(el("strong", null, "الموديلين متفقين: "));
      ag.appendChild(document.createTextNode("قراءة الجهاز وقراءة السحابة رجّحوا نفس الاسم («" + agreement.external + "»)، وده بيرفع الثقة في الترجيح. العلاج لسه مربوط ببوابات المرجع والثقة العالية زي ما هو، مش بالاتفاق لوحده."));
      visionBox.appendChild(ag);
    }
    if (v.cached) {
      var cn = el("p", "dx-agro-line");
      cn.appendChild(el("strong", null, "نتيجة محفوظة على جهازك: "));
      cn.appendChild(document.createTextNode("دي نفس الصورة والمحصول من قراءة سحابة سابقة، فجبناها من كاش الجهاز من غير رفع ولا استهلاك سقف."));
      visionBox.appendChild(cn);
    }
    if (v.used_answers && v.used_answers.length) {
      var uaNames = { weather: "الجو", part: "الجزء المصاب", onset: "إمتى بدأت المشكلة" };
      var ua = el("p", "dx-agro-line");
      ua.appendChild(el("strong", null, "استخدمنا إجابتك: "));
      ua.appendChild(document.createTextNode("رتّبنا الاحتمالات حسب إجابتك عن " +
        v.used_answers.map(function (k) { return uaNames[k] || k; }).join(" و") +
        "، لأن الصورة كانت محتارة بين مشكلتين شبه بعض."));
      visionBox.appendChild(ua);
    }
    if (v.weak_fallback && !v.no_model_answer) {
      var wf = el("p", "dx-agro-line");
      wf.appendChild(el("strong", null, "مش هنسمّي مرض من القراءة دي: "));
      wf.appendChild(document.createTextNode("موديلات القراءة مش ردت، ومفيش مصدر تاني بنقرا بيه — فمفيش اسم مرض بنعتمد عليه. جرّب تاني بعد شوية، أو استخدم الإرشاد اليدوي تحت، أو اسأل مهندس زراعي."));
      visionBox.appendChild(wf);
    }
    if ((v.no_guide_entry || (lvl === "high" && !shown && !v.index_ok)) && !v.weak_fallback && !known) {
      var ng = el("p", "dx-agro-line");
      ng.appendChild(el("strong", null, "مفيش توصية معتمدة مسجلة: "));
      ng.appendChild(document.createTextNode("الاسم ده مش مسجل في دليل لجنة المبيدات، فمفيش أي مبيد أو جرعة هنا."));
      visionBox.appendChild(ng);
    }
    var warn = el("p", "dx-disclaimer");
    warn.appendChild(el("strong", null, "مهم: "));
    warn.appendChild(document.createTextNode(
      "دي قراءة من موديل رؤية على السيرفر (جوجل). الصورة بتترفع للسيرفر وقت القراءة بس ومفيش نسخة بتتحفظ عندنا. النتيجة إرشادية مش تشخيص مؤكد، ومش بديل عن مهندس زراعة." +
      (asked && v.crop && asked !== v.crop ? " الموديل شاف المحصول " + v.crop + " مش " + asked + "." : "")
    ));
    visionBox.appendChild(warn);

    if (v.no_model_answer) {
      var na = el("p", "dx-agro-line");
      na.appendChild(el("strong", null, "مفيش قراءة من الموديل: "));
      na.appendChild(document.createTextNode("موديلات القراءة مش ردت كلها دلوقتي (زحمة مؤقتة عندهم)، فمفيش اسم مرض نعتمد عليه من الصورة دي. جرّب تاني بعد دقيقة، أو استخدم الإرشاد اليدوي تحت."));
      visionBox.appendChild(na);
    } else if (v.needs_another_photo) {
      var need = el("p", "dx-agro-line");
      need.appendChild(el("strong", null, "الصورة مش كفاية: "));
      need.appendChild(document.createTextNode("العلامات اللي فيها مش كفاية نرجّح اسم، فمفيش اسم ولا علاج."));
      visionBox.appendChild(need);
    } else if (lvl !== "high") {
      var mid = el("p", "dx-agro-line");
      mid.appendChild(el("strong", null, "الثقة مش عالية: "));
      mid.appendChild(document.createTextNode("الأسماء دي احتمالات مش تشخيص، فمفيش علاج هنا لحد ما السبب يتأكد."));
      visionBox.appendChild(mid);
    }

    var signs = (v.visual_signs || []).filter(Boolean);
    if (signs.length) {
      var signBox = el("section", "dx-block");
      signBox.appendChild(el("h3", null, "العلامات اللي شافها الموديل"));
      var causes = el("div", "dx-causes");
      signs.forEach(function (s, i) {
        var card = el("div", "dx-cause");
        card.appendChild(audioParts(el("b", null, "علامة " + (i + 1)), ["علامة", String(i + 1)]));
        card.appendChild(el("p", null, s));
        causes.appendChild(card);
      });
      signBox.appendChild(causes);
      visionBox.appendChild(signBox);
    }

    if (known) visionBox.appendChild(knownBlock(known, true));
    if (!shown) { visionBox.appendChild(nextSteps()); visionBox.appendChild(photoProtocolBox()); }
    else if (lvl !== "high") visionBox.appendChild(photoProtocolBox());
    var steps = treatOk ? (v.safe_steps || []).filter(Boolean) : [];
    if (steps.length) {
      var stepBox = el("section", "dx-block");
      stepBox.appendChild(el("h3", null, "خطوات آمنة"));
      var ol = el("ol", "dx-steps");
      steps.forEach(function (s) { ol.appendChild(el("li", null, s)); });
      stepBox.appendChild(ol);
      visionBox.appendChild(stepBox);
    }

    visionBox.appendChild(el("p", "dx-foot", "الموديل ده مش بحدد مبيدات ولا جرعات. راجع مهندسًا زراعيًا وملصق العبوة قبل أي رش."));
    aiBadgeSet(weakFallback ? "القراءة مش واضحة" : "قراءة الصورة جاهزة", weakFallback ? "warn" : "");
    setStatus(weakFallback
      ? "مفيش قراءة واضحة من موديلات جوجل دلوقتي. الإرشاد اليدوي تحت جاهز."
      : "قراءة موديل الرؤية جاهزة تحت.", weakFallback);
    // سجل على الجهاز لقراءة السحابة كمان (كان المحلي بس): مصغّرة + نتيجة، والصورة الأصلية مش بتتحفظ.
    if (!(renderOpts && renderOpts.saved) && selectedPhoto && lastImg) {
      var cropOpt2 = photoCropSel && photoCropSel.options[photoCropSel.selectedIndex];
      var rec2 = {
        date: Date.now(), cropId: photoCropSel ? photoCropSel.value : "",
        cropLabel: cropOpt2 ? cropOpt2.textContent : (asked || ""),
        labelAr: (asked || cropShown) + " / " + (shown ? v.problem : "غير مؤكد") + " (سحابة)",
        label: v.problem, score: conf, min: VISION_MIN_CONF,
        uncertain: Boolean(!shown || lvl !== "high"),
        predictions: [], vision: v
      };
      shareSet(rec2);
      var photo2 = selectedPhoto;
      thumbBlob(lastImg).then(function (b) { rec2.thumb = b; historySave(rec2, photo2); });
    }
    visionBox.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // ---------- الأحداث ----------
  // زرار المعرض وزرار الكاميرا (capture="environment") بيوصلوا لنفس المسار.
  function onPicked(input) {
      var f = input.files && input.files[0];
      clearPreview();
      if (!f) return;
      if (f.type && !/^image\//.test(f.type)) {
        setStatus("الملف المختار مش صورة. اختار صورة بصيغة JPG أو PNG أو WebP أو GIF.", true);
        return;
      }
      if (!f.size || f.size > MAX_IMAGE_BYTES) {
        setStatus(f.size ? "حجم الصورة أكبر من 20 ميجابايت. اختار صورة أصغر لتجنب بطء الجهاز." : "الملف فاضي أو غير مكتمل. اختار صورة تانية.", true);
        input.value = "";
        return;
      }
      selectedPhoto = f;
      previewUrl = URL.createObjectURL(f);
      if (preview) preview.src = previewUrl;
      if (previewWrap) previewWrap.hidden = false;
      if (fileMeta) {
        fileMeta.textContent = f.name + " · " + (f.size < 1024 ? "أقل من ١ كيلوبايت" : Math.round(f.size / 1024) + " كيلوبايت");
      }
      // مفيش تحليل تلقائي: معاينة وفحص جودة على الجهاز الأول، والرفع بزرار صريح بس.
      preparePendingPhoto();
  }
  if (fileInput) fileInput.addEventListener("change", function () { onPicked(fileInput); });
  if (cameraInput) cameraInput.addEventListener("change", function () { onPicked(cameraInput); });

  if (heatBtn) heatBtn.addEventListener("click", heatToggle);
  if (shareBtn) shareBtn.addEventListener("click", shareNow);
  if (historyClearBtn) historyClearBtn.addEventListener("click", function () {
    if (!window.confirm("تمسح كل التشخيصات المحفوظة على الجهاز ده؟")) return;
    historyTx("readwrite", function (st) { st.clear(); }).then(function () { historyRender([]); });
  });

  if (readStartBtn) {
    readStartBtn.addEventListener("click", function () {
      // لو التحذير ظهر والزرار مكتوب عليه «كمّل رغم كده»، الضغطة دي هي الموافقة الصريحة:
      // القراءة تبدأ على طول من غير ما ترجع برسالة جودة وتطلب ضغطة تانية.
      var override = pendingQualityWarn || /^كمّل رغم كده/.test(readStartBtn.textContent || "");
      if (selectedPhoto) analyse(selectedPhoto, override);
    });
  }
  if (readChangeBtn && fileInput) {
    readChangeBtn.addEventListener("click", function () { fileInput.click(); });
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
      rememberCrop(photoCropSel.value);
      if (photoCropSel.value && !selectedPhoto) warmUp(photoCropSel.value);
      if (cropSel && cropSel.value !== photoCropSel.value) {
        cropSel.value = photoCropSel.value;
        cropSel.dispatchEvent(new Event("change", { bubbles: true }));
      }
      if (selectedPhoto) {
        // تغيير المحصول عمره ما يرفع الصورة تاني لوحده: بنوقف أي قراءة جارية
        // ونعرض زرار صريح للقراءة للمحصول الجديد (أو إرشاد يدوي لو مش مدعوم).
        runToken += 1;
        abortVision();
        visionClear();
        aiShow(false);
        preparePendingPhoto("اقرأ الصورة للمحصول ده");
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

  [[fileBtn, fileInput], [cameraBtn, cameraInput]].forEach(function (pair) {
    if (!pair[0] || !pair[1]) return;
    pair[0].addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " " || e.key === "Spacebar") {
        e.preventDefault();
        pair[1].click();
      }
    });
  });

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
  fetch("data/diagnose.json?v=20261229-01", { headers: { Accept: "application/json" } })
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
          "طماطم": "tomato", "بطاطس": "potato", "فلفل": "pepper", "عنب": "grape", "موالح": "citrus", "خيار": "cucumber" };
        Object.keys(data.model.labels).forEach(function (k) {
          var e = data.model.labels[k];
          e.crop_id = map[e.crop] || "";
        });
        modelCropIds = {};
        Object.keys(data.model.labels).forEach(function (k) {
          var cropId = data.model.labels[k].crop_id;
          if (cropId) modelCropIds[cropId] = true;
        });
        Object.keys(specialistLabelsInfo && specialistLabelsInfo.labels || {}).forEach(function (k) {
          var cropId = specialistLabelsInfo.labels[k].crop_id;
          if (cropId) modelCropIds[cropId] = true;
        });
        var supportedCrops = (data.crops || []).filter(function (crop) { return modelCropIds[crop.id]; });
        var unsupportedCrops = (data.crops || []).filter(function (crop) { return !modelCropIds[crop.id]; });
        fillPhotoCropSelect(supportedCrops, unsupportedCrops);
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
      historyAll().then(historyRender, function () { /* مفيش IndexedDB: القائمة بتفضل مخفية */ });
      watchPhotoSection();
      });
    })
    .catch(function () {
      setStatus("ملف بيانات التشخيص مش متاح الآن. جرّب تحديث الصفحة.", true);
    });
  loadBookIndex();
  loadTreatments();
  loadKnown();

  // spec 002 (research.md R4): سؤال الجو بيتملى تلقائيًا من طقس المحافظة اللي في مربع الطقس، آخر ٣ أيام.
  // تقريبي، والمزارع يغيّره؛ أول ما يغيّره بإيده مبنرجعش نملاه.
  function weatherClass(d) {
    var nums = function (a) { return (a || []).slice(0, 3).filter(function (x) { return typeof x === "number"; }); };
    var hum = nums(d.relative_humidity_2m_mean), tx = nums(d.temperature_2m_max), tn = nums(d.temperature_2m_min), pr = nums(d.precipitation_sum);
    if (!hum.length || !tx.length || !tn.length) return "";
    var h = hum.reduce(function (a, b) { return a + b; }, 0) / hum.length;
    var rain = pr.reduce(function (a, b) { return a + b; }, 0);
    if (h >= 80 || rain > 1) return "humid";
    if (Math.max.apply(null, tx) >= 32 && h < 50) return "hot_dry";
    if (Math.min.apply(null, tn) < 12) return "cold";
    return "mild";
  }
  function prefillWeather() {
    var q = document.getElementById("dx-q-weather");
    var note = document.getElementById("dx-q-weather-note");
    var city = document.getElementById("city-select");
    var govs = window.AGRO_GOVERNORATES || [];
    if (!q || q.dataset.auto === "0") return;
    function applyPlace(lat, lon, label) {
      fetch("https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon +
        "&daily=relative_humidity_2m_mean,temperature_2m_max,temperature_2m_min,precipitation_sum&past_days=3&forecast_days=1&timezone=Africa%2FCairo")
        .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
        .then(function (data) {
          if (q.dataset.auto === "0") return;
          var w = weatherClass(data && data.daily || {});
          if (!w) return;
          q.value = w;
          q.dataset.auto = "1";
          if (note) { note.textContent = "اتملى تلقائيًا من طقس " + label + " آخر ٣ أيام — غيّره لو مش مظبوط عندك."; note.hidden = false; }
        })
        .catch(function () { /* من غير إنترنت يفضل «مش عارف» */ });
    }
    var idx = Number(city && city.value);
    if (idx >= 0 && govs[idx]) {
      applyPlace(govs[idx].lat, govs[idx].lon, govs[idx].gov);
    } else if (window.AgroMoonPlace) {
      // المكان التلقائي (قيمة -1 في قائمة الطقس) هو نفس مكان مربع الطقس،
      // فبنستخدمه هو بدل افتراض القاهرة وكتابة اسم مدينة مختلفة عن اللي ظاهر.
      window.AgroMoonPlace.resolve(function (place) {
        if (place && typeof place.lat === "number") applyPlace(place.lat, place.lon, place.name);
      });
    }
  }
  var qWeather = document.getElementById("dx-q-weather");
  if (qWeather) {
    qWeather.addEventListener("change", function () {
      qWeather.dataset.auto = "0";
      var note = document.getElementById("dx-q-weather-note");
      if (note) note.hidden = true;
    });
    window.addEventListener("load", prefillWeather);
    var citySel = document.getElementById("city-select");
    if (citySel) citySel.addEventListener("change", prefillWeather);
  }
  window.AgroWeatherClass = weatherClass; // للاختبار
})();
