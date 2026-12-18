const puppeteer = require("puppeteer-core");
(async () => {
  const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args:["--no-sandbox","--autoplay-policy=no-user-gesture-required"] });
  const page = await browser.newPage();
  const played = [];
  await page.evaluateOnNewDocument(() => {
    window.__played = [];
    const op = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.__played.push(this.src); return op.apply(this, arguments); };
  });
  await page.goto("http://127.0.0.1:8000/diagnose.html", { waitUntil: "networkidle2" });
  await new Promise(r => setTimeout(r, 1500));
  const info = await page.evaluate(() => {
    const s = document.getElementById("dx-photo-crop");
    const want = [...s.options].find(o => /القطن/.test(o.text));
    s.value = want.value; s.dispatchEvent(new Event("change", { bubbles: true }));
    const sym = document.getElementById("dx-symptom");
    if (!sym) return { err: "no symptom select" };
    const opt = [...sym.options].find(o => /علامات تمييز/.test(o.text));
    if (!opt) return { err: "no safe option", options: [...sym.options].slice(0,6).map(o=>o.text) };
    sym.value = opt.value; sym.dispatchEvent(new Event("change", { bubbles: true }));
    const organ = document.getElementById("dx-organ");
    if (organ) {
      const o = [...organ.options].find(x => x.value && x.value !== "__unknown__");
      if (o) { organ.value = o.value; organ.dispatchEvent(new Event("change", { bubbles: true })); }
    }
    return { crop: want.text, symptom: opt.text, organ: organ ? organ.value : null };
  });
  await new Promise(r => setTimeout(r, 1200));
  const texts = await page.evaluate(() => {
    const box = document.getElementById("dx-result");
    const tappables = [...document.querySelectorAll("#dx-result .tts-tappable")];
    const withClip = [...document.querySelectorAll("#dx-result [data-clip]")].length;
    return { count: tappables.length, withClip, first: tappables.slice(0,4).map(e => e.textContent.trim().slice(0,60)) };
  });
  const dump = await page.evaluate(() => {
    const out = [];
    document.querySelectorAll("[id]").forEach(e => {
      if (e.offsetParent && /خطوات|آمنة|القطن|علامات/.test(e.innerText || "") && e.children.length < 40) out.push({id:e.id, cls:e.className, len:(e.innerText||"").length});
    });
    return out.slice(0,12);
  });
  const card = await page.evaluate(() => {
    const box = document.getElementById("dx-result");
    return { hidden: box ? box.hidden : null, text: box ? box.innerText.slice(0,300) : "" };
  });
  const picked = await page.evaluate(() => {
    const box = document.getElementById("dx-result");
    const all = [...box.querySelectorAll("li,p,span,b")];
    const el = all.find(e => e.offsetParent && /قطع في البادرات/.test(e.textContent||""));
    if (!el) return null;
    const target = el.closest("li") || el.closest("p") || el;
    target.click();
    return target.textContent.trim().slice(0,80);
  });
  await new Promise(r => setTimeout(r, 1500));
  const playedList = await page.evaluate(() => window.__played || []);
  console.log(JSON.stringify({ info, texts, dump, card, picked, played: playedList }, null, 1));
  await browser.close();
})().catch(e => { console.error("ERR", String(e).slice(0,300)); process.exit(1); });
