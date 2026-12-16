// أجرو مون | تشغيل مقاطع القراءة من الموقع عند الضغط على الجملة.
(function () {
  "use strict";

  var synth = window.speechSynthesis;
  var clips = window.AgroMoonAudioClips || Object.create(null);
  var diagnosisClips = window.AgroMoonDiagnosisClips || Object.create(null);
  var script = document.currentScript;
  var audioBase = new URL("../audio/", script.src);

  function clipFor(text) {
    if (Object.prototype.hasOwnProperty.call(diagnosisClips, text)) return diagnosisClips[text];
    return Object.prototype.hasOwnProperty.call(clips, text) ? clips[text] : null;
  }

  // العناصر اللي ممكن تتقرا: عناوين، فقرات، بنود قوايم، خلايا جداول، اقتباسات
  var TAP_SEL = "h1,h2,h3,h4,h5,h6,p,li,td,th,dt,dd,blockquote,figcaption,.hero-facts div,#dx-result .eyebrow,#dx-result .dx-cause b,#dx .dx-ai-head b,.dx-ai-badge,.dx-top-label,.dx-top-pct";
  // عناصر مش بتتكلم: أي حاجة جوّه لينك أو زرار أو فورم أو واجهة الأداة نفسها
  var SKIP_SEL = "a,button,input,select,textarea,label,svg,script,style,form," +
    "[hidden],[aria-hidden='true'],.tts-ui,.site-nav,.footer-links,.qr-actions," +
    ".notify-card,.install-bar,.weather-title,.site-footer h4";

  function excluded(el) {
    if (el.closest(SKIP_SEL)) return true;
    if (el.matches(".dx-top li") && el.querySelector(".dx-top-label")) return true;
    var contact = el.closest(".contact-lines li");
    return !!(contact && contact.querySelector("a"));
  }

  var HINT_KEY = "agromoon-tts-hint";
  var state = { el: null, s: null, e: null, media: null, utter: null, timer: 0 };
  var hint = null, hintText = null, painted = null;

  /* ---------- نصوص ---------- */

  function norm(s) {
    return (s || "").replace(/\u00a0/g, " ").replace(/\s+/g, " ").trim();
  }

  // نص القراءة: نفس الجملة، بس متظبطة عشان تتقرا صح
  function spoken(raw) {
    return norm(
      (raw || "")
        .replace(/ج\.م/g, "جنيه")
        .replace(/[·•]/g, "، ")
        .replace(/[—–]/g, "، ")
        .replace(/[←→↑↓]/g, " ")
        .replace(/٪/g, "%")
        .replace(/([0-9A-Za-z%])([\u0600-\u06FF])/g, "$1 $2")
        .replace(/([\u0600-\u06FF])([0-9])/g, "$1 $2")
    );
  }

  // عناصر بتفصل بين الكلام (سطر جديد / بلوك) — بنحط مسافة مكانها عشان الكلام ما يلزقش
  var BLOCK = /^(ADDRESS|ARTICLE|ASIDE|BLOCKQUOTE|BR|DD|DIV|DL|DT|FIGCAPTION|FIGURE|FOOTER|H[1-6]|HR|LI|MAIN|NAV|OL|P|SECTION|TABLE|TBODY|TD|TFOOT|TH|THEAD|TR|UL)$/;

  // خريطة: نص العنصر كله مرة واحدة + مكان كل عقدة نص جوّاه
  function buildMap(el) {
    var acc = { segs: [], text: "" };

    function sep() {
      if (acc.text && !/\s$/.test(acc.text)) acc.text += " ";
    }

    (function walk(node) {
      var c, v;
      for (c = node.firstChild; c; c = c.nextSibling) {
        if (c.nodeType === 3) {
          v = c.nodeValue;
          if (!v) continue;
          acc.segs.push({ node: c, start: acc.text.length, end: acc.text.length + v.length });
          acc.text += v;
          continue;
        }
        if (c.nodeType !== 1) continue;
        if (/^(SCRIPT|STYLE|NOSCRIPT|TEXTAREA|SVG)$/.test(c.nodeName)) continue;
        if (c.getAttribute && c.getAttribute("aria-hidden") === "true") continue;
        if (c.classList && (c.classList.contains("tts-ui") || (c.classList.contains("num") && c.parentElement.matches("h2")))) continue;
        if (BLOCK.test(c.nodeName)) sep();
        walk(c);
        if (BLOCK.test(c.nodeName) || (c.nodeName === "B" && el.matches(".hero-facts div,.contact-lines li"))) sep();
      }
    })(el);

    return acc;
  }

  // تقسيم النص لجمل: النقطة بتفصل بس لو بعدها مسافة أو آخر النص (عشان 33.5% و ج.م)
  function splitSentences(text) {
    var out = [], start = 0, i = 0, n = text.length, ch, j;
    while (i < n) {
      ch = text.charAt(i);
      if (".!?؟…".indexOf(ch) !== -1) {
        j = i + 1;
        while (j < n && ".!?؟…".indexOf(text.charAt(j)) !== -1) j++;
        if (j >= n || /\s/.test(text.charAt(j))) {
          out.push({ s: start, e: j });
          while (j < n && /\s/.test(text.charAt(j))) j++;
          start = j;
          i = j;
          continue;
        }
      }
      i++;
    }
    if (start < n) out.push({ s: start, e: n });
    return out.filter(function (r) {
      return spoken(text.slice(r.s, r.e)).length > 1;
    });
  }

  function globalOffset(map, node, offset) {
    for (var i = 0; i < map.segs.length; i++) {
      if (map.segs[i].node === node) return map.segs[i].start + offset;
    }
    return null;
  }

  function sentenceAt(map, offset) {
    var list = splitSentences(map.text);
    if (!list.length) return null;
    for (var i = 0; i < list.length; i++) {
      if (offset >= list[i].s && offset <= list[i].e) {
        return { s: list[i].s, e: list[i].e, i: i };
      }
    }
    return { s: list[0].s, e: list[0].e, i: 0 };
  }

  function rangeFor(map, s, e) {
    var r, started = false;
    if (!document.createRange) return null;
    r = document.createRange();
    map.segs.forEach(function (seg) {
      var a = Math.max(s, seg.start), b = Math.min(e, seg.end);
      if (b <= a) return;
      if (!started) { r.setStart(seg.node, a - seg.start); started = true; }
      r.setEnd(seg.node, b - seg.start);
    });
    return started ? r : null;
  }

  // Highlight each actual text node, not the rectangle of a <br> or inline element.
  function visibleRanges(map, s, e) {
    var ranges = [];
    if (!document.createRange) return ranges;
    map.segs.forEach(function (seg) {
      var a = Math.max(s, seg.start), b = Math.min(e, seg.end);
      if (b <= a || !norm(seg.node.nodeValue.slice(a - seg.start, b - seg.start))) return;
      var r = document.createRange();
      r.setStart(seg.node, a - seg.start);
      r.setEnd(seg.node, b - seg.start);
      ranges.push(r);
    });
    return ranges;
  }

  function caretAt(x, y) {
    var r = null, p;
    try {
      if (document.caretRangeFromPoint) {
        r = document.caretRangeFromPoint(x, y);
      } else if (document.caretPositionFromPoint) {
        p = document.caretPositionFromPoint(x, y);
        if (p && p.offsetNode) {
          r = document.createRange();
          r.setStart(p.offsetNode, p.offset);
          r.collapse(true);
        }
      }
    } catch (err) { r = null; }
    if (!r || !r.startContainer || r.startContainer.nodeType !== 3) return null;
    return { node: r.startContainer, offset: r.startOffset };
  }

  function arabicVoice() {
    if (!synth || typeof window.SpeechSynthesisUtterance !== "function") return null;
    try {
      var ar = (synth.getVoices() || []).filter(function (voice) { return /^ar([-_]|$)/i.test(voice.lang || ""); });
      return ar.find(function (voice) { return /^ar[-_]?eg/i.test(voice.lang || ""); }) || ar[0] || null;
    } catch (err) { return null; }
  }

  /* ---------- التلوين وقت القراءة ---------- */

  function canHighlightRange() {
    return !!(window.CSS && CSS.highlights && typeof window.Highlight === "function");
  }

  function paint(el, range) {
    unpaint();
    painted = el;
    if (range.length && canHighlightRange()) {
      try {
        CSS.highlights.set("tts-sentence", new window.Highlight(...range));
        return;
      } catch (e) { /* لو مش مدعوم، نلوّن العنصر كله */ }
    }
    if (el) el.classList.add("tts-active");
  }

  function unpaint() {
    if (painted) painted.classList.remove("tts-active");
    if (window.CSS && CSS.highlights) {
      try { CSS.highlights.delete("tts-sentence"); } catch (e) { /* تجاهل */ }
    }
    painted = null;
  }

  /* ---------- واجهة صغيرة ---------- */

  function showHint() {
    if (!hint) return;
    var off = false;
    try { off = localStorage.getItem(HINT_KEY) === "1"; } catch (e) { off = false; }
    if (off) return;
    hint.hidden = false;
    placeHint();
  }

  // على الموبايل التلميح بيتثبّت تحت الهيدر جوه الصفحة نفسها، مش عايم فوق المحتوى
  function wantsDock() {
    return !!(window.matchMedia && window.matchMedia("(max-width:879px)").matches);
  }

  function dockHint() {
    if (!hint) return;
    var dock = wantsDock(), isDocked = hint.classList.contains("tts-docked");
    if (dock === isDocked) return;
    if (dock) {
      hint.classList.add("tts-docked");
      hint.style.bottom = "";
      var anchor = document.querySelector("main") || document.querySelector(".site-header");
      if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(hint, anchor);
      else document.body.insertBefore(hint, document.body.firstChild);
    } else {
      hint.classList.remove("tts-docked");
      document.body.appendChild(hint);
      placeHint();
    }
  }

  function placeHint() {
    if (!hint || hint.hidden) return;
    dockHint();
    if (hint.classList.contains("tts-docked")) return;
    var bar = document.getElementById("install-bar"), bottom = 12;
    if (bar && !bar.hidden && bar.offsetHeight) bottom = bar.offsetHeight + 20;
    hint.style.bottom = bottom + "px";
  }

  function hideHint(remember) {
    if (hint) hint.hidden = true;
    if (remember) {
      try { localStorage.setItem(HINT_KEY, "1"); } catch (e) { /* تجاهل */ }
    }
  }

  function setHintState(playing) {
    if (!hintText) return;
    hintText.textContent = playing ? "بيقرا… اضغط تاني عشان يوقف" : "اضغط على الجملة المسطّرة تسمعها";
  }

  function buildUI() {
    var speaker = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M4 9.5v5h3.2L12 18.5v-13L7.2 9.5H4z"/><path d="M15.6 8.6a4.6 4.6 0 0 1 0 6.8"/>' +
      '<path d="M18.3 6a8 8 0 0 1 0 12"/></svg>';

    hint = document.createElement("div");
    hint.className = "tts-hint tts-ui";
    hint.setAttribute("role", "note");
    hint.hidden = true;
    hint.innerHTML = speaker + '<span class="tts-hint-text">اضغط على الجملة المسطّرة تسمعها</span>' +
      '<button type="button" class="tts-hint-x" aria-label="إخفاء التلميح">×</button>';
    document.body.appendChild(hint);
    hintText = hint.querySelector(".tts-hint-text");
    dockHint();
    hint.querySelector(".tts-hint-x").addEventListener("click", function (e) {
      e.stopPropagation();
      hideHint(true);
    });

    showHint();
    window.addEventListener("resize", placeHint);
    setTimeout(placeHint, 800);
    setTimeout(placeHint, 2500);
    // شريط التثبيت بيظهر في أي وقت — نرفع التلميح فوقه أول ما يظهر
    var bar = document.getElementById("install-bar");
    if (bar && window.MutationObserver) {
      new MutationObserver(placeHint).observe(bar, { attributes: true, attributeFilter: ["hidden"] });
    }
  }

  /* ---------- التشغيل ---------- */

  function stop() {
    var media = state.media, utter = state.utter;
    state.el = state.s = state.e = state.media = state.utter = null;
    if (state.timer) clearTimeout(state.timer);
    state.timer = 0;
    if (media) unload(media);
    if (utter && synth) { try { synth.cancel(); } catch (err) {} }
    unpaint();
    setHintState(false);
  }

  function unload(media) {
    media.onplaying = media.onended = media.onerror = null;
    media.pause();
    media.removeAttribute("src");
    media.load();
  }

  function reading(el, range) {
    paint(el, range);
    setHintState(true);
  }

  function fallback(el, range, text) {
    var voice = arabicVoice();
    if (!voice) { stop(); return; }
    var utter = new window.SpeechSynthesisUtterance(spoken(text));
    utter.voice = voice;
    utter.lang = voice.lang || "ar-EG";
    utter.rate = 0.95;
    utter.onstart = function () {
      if (state.utter !== utter) return;
      if (state.timer) clearTimeout(state.timer);
      state.timer = 0;
      reading(el, range);
    };
    utter.onend = utter.onerror = function () { if (state.utter === utter) stop(); };
    state.utter = utter;
    state.timer = setTimeout(function () { if (state.utter === utter) stop(); }, 1800);
    try { synth.speak(utter); } catch (err) { stop(); }
  }

  // المقاطع مربوطة بالـ id في الـ HTML نفسه: data-clip="index-17" أو
  // data-clip="index-17,index-18" — مدخل لكل جملة بترتيبها، والفاضي معناه
  // الجملة دي ملهاش تسجيل. كده تعديل الكلام مش بيكسر الصوت بصمت.
  // مطابقة النص لسه موجودة كـ fallback للنصوص الديناميكية في التشخيص.
  function declaredClips(el) {
    var raw = el.getAttribute("data-clip");
    if (raw === null) return null;
    return raw.split(",").map(function (part) { return part.trim() || null; });
  }

  function clipSequence(el, text, index) {
    var declared = declaredClips(el);
    if (declared) {
      var id = declared[index];
      return id ? [id] : [];
    }
    var exact = clipFor(text);
    if (exact) return [exact];
    if (el.dataset.audioParts) {
      try {
        var parts = JSON.parse(el.dataset.audioParts).map(clipFor);
        if (parts.length && parts.every(Boolean)) return parts;
      } catch (err) { /* ignore incomplete recipes */ }
    }
    return [];
  }

  function onDiagnosis(el) {
    return !!el.closest("#dx-result,#dx-ai,#dx-status");
  }

  function play(el, range, text, s, epos, index) {
    stop();
    var ids = clipSequence(el, text, index);
    if (!ids.length) {
      // النصوص الديناميكية في التشخيص قد لا يكون لها تسجيل سابق؛ استخدم الصوت العربي المحلي إن توفر.
      if (onDiagnosis(el) && arabicVoice()) {
        state.el = el;
        state.s = s;
        state.e = epos;
        fallback(el, range, text);
      }
      return;
    }
    state.el = el;
    state.s = s;
    state.e = epos;

    // Start in the original tap. Reuse the media element for the few dynamic phrases
    // built from more than one clip, including on mobile Safari.
    var media = new Audio(), index = 0, generation = 0;
    state.media = media;
    media.preload = "none";
    media.onplaying = function () { if (state.media === media) reading(el, range); };
    media.onended = function () {
      if (state.media !== media) return;
      if (++index < ids.length) playNext();
      else stop();
    };
    function failed(err, attempt) {
      if (state.media !== media || attempt !== generation) return;
      if (onDiagnosis(el) || err && err.name === "NotAllowedError") { stop(); return; }
      state.media = null;
      unload(media);
      fallback(el, range, text);
    }
    function playNext() {
      var attempt = ++generation;
      media.onerror = function () { failed(null, attempt); };
      media.src = new URL(ids[index] + ".mp3", audioBase).href;
      try {
        var started = media.play();
        if (started && typeof started.catch === "function") started.catch(function (err) { failed(err, attempt); });
      } catch (err) { failed(err, attempt); }
    }
    playNext();
  }

  /* ---------- الضغط ---------- */

  document.addEventListener("click", function (e) {
    var target = e.target, el, map, caret, off, sen, range, s, epos, text;

    if (e.defaultPrevented || (e.button && e.button > 0)) return;
    if (!target || target.nodeType !== 1) return;
    if (excluded(target)) return;

    el = target.closest ? target.closest(TAP_SEL) : null;
    // ضغط بره أي جملة = يوقف القراءة
    if (!el) {
      if (state.el) stop();
      return;
    }
    if (excluded(el) || el.tagName === "TH") return;

    map = buildMap(el);
    if (!map.segs.length) return;

    caret = (typeof e.clientX === "number" && (e.clientX || e.clientY)) ? caretAt(e.clientX, e.clientY) : null;
    off = caret ? globalOffset(map, caret.node, caret.offset) : null;

    sen = sentenceAt(map, off === null ? 0 : off);
    if (!sen) return;
    s = sen.s;
    epos = sen.e;

    // نفس الجملة اللي بتتقرا دلوقتي؟ الضغطة التانية بتوقفها
    if (state.el === el && state.s === s && state.e === epos) { stop(); return; }

    range = visibleRanges(map, s, epos);
    text = norm(map.text.slice(s, epos));
    // جملة ملهاش تسجيل: مفيش زرار بيسكت — الجملة دي مش مسطّرة أصلًا فمفيش إيحاء إنها بتتسمع.
    if (!clipSequence(el, text, sen.i).length && !(onDiagnosis(el) && arabicVoice())) return;
    play(el, range, text, s, epos, sen.i);
  }, true);

  // نسكت لما الصفحة تتقفل أو تروح في الخلفية
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop();
  });
  window.addEventListener("pagehide", stop);
  document.addEventListener("agromoon:diagnosis-result-changing", function () {
    if (state.el && onDiagnosis(state.el)) stop();
  });

  // بيسطّر الجمل اللي ليها تسجيل بس: الشكل بيقول الحقيقة، والجملة من غير تسجيل
  // بتفضل نص عادي مش زرار بيسكت.
  function voicedRanges() {
    var ranges = [], els = document.querySelectorAll(TAP_SEL), i, el;
    for (i = 0; i < els.length; i++) {
      el = els[i];
      if (excluded(el) || el.tagName === "TH") continue;
      var map = buildMap(el);
      splitSentences(map.text).forEach(function (r, idx) {
        if (!clipSequence(el, norm(map.text.slice(r.s, r.e)), idx).length) return;
        visibleRanges(map, r.s, r.e).forEach(function (rg) { ranges.push(rg); });
      });
    }
    return ranges;
  }

  function markTappable() {
    var els = document.querySelectorAll(TAP_SEL), i, el, any = false;
    for (i = 0; i < els.length; i++) {
      el = els[i];
      if (excluded(el) || el.tagName === "TH") continue;
      var map = buildMap(el);
      var voiced = splitSentences(map.text).some(function (r, idx) {
        return clipSequence(el, norm(map.text.slice(r.s, r.e)), idx).length > 0 ||
          (onDiagnosis(el) && !!arabicVoice());
      });
      el.classList.toggle("tts-tappable", voiced);
      if (voiced) any = true;
    }
    if (!any || !canHighlightRange()) return;
    try {
      var hl = new window.Highlight();
      voicedRanges().forEach(function (r) { hl.add(r); });
      CSS.highlights.set("tts-ready", hl);
    } catch (e) { /* لو المتصفح رفض، الكلاس لوحده كفاية */ }
  }

  function watchDiagnosis() {
    if (!window.MutationObserver) return;
    ["dx", "dx-result"].forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      new MutationObserver(function () { markTappable(el); }).observe(el, {
        subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["hidden"]
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { buildUI(); markTappable(); watchDiagnosis(); });
  } else {
    buildUI();
    markTappable();
    watchDiagnosis();
  }
  if (synth && typeof synth.addEventListener === "function") synth.addEventListener("voiceschanged", function () { markTappable(); });
})();
