// أجرو مون — نموذج توضيحي | speak.js
// قراءة الجمل بالصوت: المستخدم بيضغط على أي جملة فتتقرا بصوت الجهاز نفسه
// (Web Speech API — مفيش أي خدمة خارجية ولا مفتاح ولا تكلفة).
(function () {
  "use strict";

  var synth = window.speechSynthesis;
  if (!synth || typeof window.SpeechSynthesisUtterance !== "function") return;

  // العناصر اللي ممكن تتقرا: عناوين، فقرات، بنود قوايم، خلايا جداول، اقتباسات
  var TAP_SEL = "h1,h2,h3,h4,h5,h6,p,li,td,th,dt,dd,blockquote,figcaption,.hero-facts div";
  // عناصر مش بتتكلم: أي حاجة جوّه لينك أو زرار أو فورم أو واجهة الأداة نفسها
  var SKIP_SEL = "a,button,input,select,textarea,label,svg,script,style,form," +
    "[hidden],[aria-hidden='true'],.tts-ui,.site-nav,.footer-links,.qr-actions," +
    ".notify-card,.install-bar,.weather-title";

  var HINT_KEY = "agromoon-tts-hint";
  var state = {
    el: null,        // العنصر اللي بيتقرا دلوقتي
    s: null,         // بداية الجملة جوّه العنصر
    e: null,         // نهاية الجملة
    utter: null,
    playing: false,
    voices: [],
    voiceTried: false
  };

  var hint = null, hintText = null, toast = null, toastTimer = 0, startTimer = 0;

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
        if (c.classList && c.classList.contains("tts-ui")) continue;
        if (BLOCK.test(c.nodeName)) sep();
        walk(c);
        if (BLOCK.test(c.nodeName)) sep();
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
      if (offset >= list[i].s && offset <= list[i].e) return list[i];
    }
    return list[0];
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

  /* ---------- الأصوات ---------- */

  function readVoices() {
    var v = [];
    try { v = synth.getVoices() || []; } catch (e) { v = []; }
    if (v && v.length) state.voices = v;
  }

  function arabicVoice() {
    var list = (state.voices && state.voices.length ? state.voices : (synth.getVoices() || [])),
      ar = [], i;
    for (i = 0; i < list.length; i++) {
      if (/^ar([-_]|$)/i.test(list[i].lang || "")) ar.push(list[i]);
    }
    if (!ar.length) return null;
    // مصري الأول، وبعده أي صوت عربي
    for (i = 0; i < ar.length; i++) { if (/^ar[-_]?eg/i.test(ar[i].lang || "")) return ar[i]; }
    for (i = 0; i < ar.length; i++) { if (/egypt|مصر/i.test(ar[i].name || "")) return ar[i]; }
    return ar[0];
  }

  function loadVoices() {
    readVoices();
    if (state.voices.length) state.voiceTried = true;
  }

  loadVoices();
  if (typeof synth.addEventListener === "function") {
    synth.addEventListener("voiceschanged", loadVoices);
  }
  setTimeout(loadVoices, 400);
  setTimeout(loadVoices, 1500);

  /* ---------- التلوين وقت القراءة ---------- */

  function canHighlightRange() {
    return !!(window.CSS && CSS.highlights && typeof window.Highlight === "function");
  }

  function paint(el, range) {
    unpaint();
    state.el = el;
    if (range && canHighlightRange()) {
      try {
        CSS.highlights.set("tts-sentence", new window.Highlight(range));
        return;
      } catch (e) { /* لو مش مدعوم، نلوّن العنصر كله */ }
    }
    if (el) el.classList.add("tts-active");
  }

  function unpaint() {
    if (state.el) state.el.classList.remove("tts-active");
    if (window.CSS && CSS.highlights) {
      try { CSS.highlights.delete("tts-sentence"); } catch (e) { /* تجاهل */ }
    }
    state.el = null;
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

  function placeHint() {
    if (!hint || hint.hidden) return;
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

  function say(msg) {
    if (!toast) return;
    toast.textContent = msg;
    toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.hidden = true; }, 7000);
  }

  function noVoiceMessage() {
    say("الصوت العربي مش متاح على الجهاز ده. جرّب تفعيل صوت عربي من إعدادات الجهاز وجرّب تاني.");
  }

  function setHintState(playing) {
    if (!hintText) return;
    hintText.textContent = playing ? "بيقرا… اضغط تاني عشان يوقف" : "اضغط على أي جملة تسمعها";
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
    hint.innerHTML = speaker + '<span class="tts-hint-text">اضغط على أي جملة تسمعها</span>' +
      '<button type="button" class="tts-hint-x" aria-label="إخفاء التلميح">×</button>';
    document.body.appendChild(hint);
    hintText = hint.querySelector(".tts-hint-text");
    hint.querySelector(".tts-hint-x").addEventListener("click", function (e) {
      e.stopPropagation();
      hideHint(true);
    });

    toast = document.createElement("div");
    toast.className = "tts-toast tts-ui";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    toast.hidden = true;
    document.body.appendChild(toast);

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
    if (startTimer) { clearTimeout(startTimer); startTimer = 0; }
    state.playing = false;
    state.utter = null;
    state.s = null;
    state.e = null;
    unpaint();
    setHintState(false);
    try { synth.cancel(); } catch (e) { /* تجاهل */ }
  }

  function speak(el, range, text, s, epos) {
    var u, voice;

    stop();
    paint(el, range);
    state.s = s;
    state.e = epos;

    voice = arabicVoice();
    // لو الأصوات اتحملت فعلاً ومفيش ولا صوت عربي — نقولها بصراحة بدل ما نسكت
    if (state.voices.length && !voice) {
      unpaint();
      noVoiceMessage();
      return;
    }

    u = new window.SpeechSynthesisUtterance(text);
    if (voice) {
      u.voice = voice;
      u.lang = voice.lang || "ar-EG";
    } else {
      u.lang = "ar-EG";
    }
    u.rate = 0.95;
    u.pitch = 1;
    u.volume = 1;

    u.onstart = function () {
      if (startTimer) { clearTimeout(startTimer); startTimer = 0; }
      state.playing = true;
      setHintState(true);
    };
    u.onend = function () {
      if (state.utter !== u) return;
      state.playing = false;
      state.utter = null;
      unpaint();
      setHintState(false);
    };
    u.onerror = function (ev) {
      if (state.utter !== u) return;
      state.playing = false;
      state.utter = null;
      unpaint();
      setHintState(false);
      if (ev && (ev.error === "synthesis-unavailable" || ev.error === "language-unavailable" || ev.error === "voice-unavailable")) {
        noVoiceMessage();
      }
    };

    state.utter = u;
    try {
      if (synth.paused) synth.resume();
      synth.speak(u);
    } catch (err) {
      state.utter = null;
      unpaint();
      noVoiceMessage();
      return;
    }

    // لو مفيش صوت اشتغل خالص (جهاز من غير صوت عربي) — نقولها بدل ما يفضل ساكت
    startTimer = setTimeout(function () {
      if (state.utter !== u || state.playing) return;
      state.utter = null;
      unpaint();
      noVoiceMessage();
    }, 1800);
  }

  /* ---------- الضغط ---------- */

  document.addEventListener("click", function (e) {
    var target = e.target, el, map, caret, off, sen, range, s, epos, spokenText;

    if (e.defaultPrevented || (e.button && e.button > 0)) return;
    if (!target || target.nodeType !== 1) return;
    if (target.closest && target.closest(SKIP_SEL)) return;

    el = target.closest ? target.closest(TAP_SEL) : null;
    // ضغط بره أي جملة = يوقف القراءة
    if (!el) {
      if (state.el) stop();
      return;
    }
    if (el.closest && el.closest(SKIP_SEL)) return;

    map = buildMap(el);
    if (!map.segs.length) return;

    caret = (typeof e.clientX === "number" && (e.clientX || e.clientY)) ? caretAt(e.clientX, e.clientY) : null;
    off = caret ? globalOffset(map, caret.node, caret.offset) : null;

    if (off !== null && off !== undefined) {
      sen = sentenceAt(map, off);
      s = sen ? sen.s : 0;
      epos = sen ? sen.e : map.text.length;
    } else {
      // من غير إحداثيات (كيبورد مثلاً): نقرا العنصر كله
      s = 0;
      epos = map.text.length;
    }

    // نفس الجملة اللي بتتقرا دلوقتي؟ الضغطة التانية بتوقفها
    if (state.el === el && state.s === s && state.e === epos) { stop(); return; }

    range = rangeFor(map, s, epos);
    spokenText = spoken(map.text.slice(s, epos));
    if (!spokenText || spokenText.length < 2) return;

    speak(el, range, spokenText, s, epos);
  }, true);

  // نسكت لما الصفحة تتقفل أو تروح في الخلفية
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stop();
  });
  window.addEventListener("pagehide", function () { try { synth.cancel(); } catch (e) { /* تجاهل */ } });

  // علامة صغيرة إن النص بيتضغط — من غير أي إزاحة في الشكل
  function markTappable() {
    var els = document.querySelectorAll(TAP_SEL), i, el;
    for (i = 0; i < els.length; i++) {
      el = els[i];
      if (el.closest && el.closest(SKIP_SEL)) continue;
      if (norm(el.textContent).length < 3) continue;
      el.classList.add("tts-tappable");
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { buildUI(); markTappable(); });
  } else {
    buildUI();
    markTappable();
  }
})();
