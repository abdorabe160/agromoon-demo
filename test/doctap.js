const puppeteer = require("puppeteer-core");
(async () => {
  const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args:["--no-sandbox","--autoplay-policy=no-user-gesture-required"] });
  const page = await browser.newPage();
  await page.setViewport({ width: 900, height: 1400 });
  await page.evaluateOnNewDocument(() => {
    window.__played = [];
    const op = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () { window.__played.push(this.src); return op.apply(this, arguments).catch(() => {}); };
  });
  const BASE = process.env.DX_BASE || "http://127.0.0.1:8000";
  await page.goto(BASE + "/diagnose.html", { waitUntil: "networkidle2" });
  await new Promise(r => setTimeout(r, 1200));
  await page.evaluate(() => {
    const s = document.getElementById("dx-photo-crop");
    const w = [...s.options].find(o => /طماطم/.test(o.text));
    s.value = w.value; s.dispatchEvent(new Event("change", { bubbles: true }));
  });
  const ch = page.waitForFileChooser({ timeout: 20000 });
  await page.click("#dx-photo-btn");
  (await ch).accept(["/tmp/imgs/4_tomato_early_blight.jpg"]);
  const deadline = Date.now() + 150000;
  while (Date.now() < deadline) {
    const ok = await page.evaluate(() => !!document.querySelector("#dx-result .dx-confirm-actions"));
    if (ok) break;
    await new Promise(r => setTimeout(r, 2000));
  }
  await page.evaluate(() => { const b = document.querySelector("#dx-result .dx-confirm-actions .dx-btn-primary"); if (b) b.click(); });
  await new Promise(r => setTimeout(r, 800));
  const clipMap = await page.evaluate(() => {
    const box = document.querySelector("#dx-result .dx-doc");
    if (!box) return { err: "no card" };
    const out = [];
    [box.querySelector("h3"), box.querySelector(".dx-doc-buy"), box.querySelector(".dx-doc-warn"), box.querySelector(".dx-doc-note")].forEach(el => {
      if (!el) return;
      const t = (el.textContent || "").trim();
      out.push({ text: t.slice(0, 40), clip: (window.AgroMoonDiagnosisClips || {})[t] || null });
    });
    return out;
  });
  console.log("CLIPS", JSON.stringify(clipMap, null, 0));
  // tap the heading and the buy line, then read what played
  for (const sel of ["#dx-result .dx-doc h3", "#dx-result .dx-doc .dx-doc-buy"]) {
    await page.evaluate((s) => { const e = document.querySelector(s); if (e) e.click(); }, sel);
    await new Promise(r => setTimeout(r, 900));
  }
  const played = await page.evaluate(() => window.__played);
  console.log("PLAYED", JSON.stringify(played));
  await browser.close();
})().catch(e => { console.error("FAIL", e.message); process.exit(1); });
