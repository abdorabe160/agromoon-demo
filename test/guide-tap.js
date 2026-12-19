const puppeteer = require("puppeteer-core");
(async () => {
  const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox","--autoplay-policy=no-user-gesture-required"] });
  const p = await b.newPage();
  const played = [];
  p.on("request", r => { if (/\.mp3/.test(r.url())) played.push(r.url()); });
  await p.goto((process.env.DX_BASE||"http://127.0.0.1:8000")+"/guide.html", { waitUntil: "networkidle2" });
  await new Promise(r=>setTimeout(r,1500));
  const targets = ["h1", ".dx-doc-meta"];
  for (const sel of targets) {
    const el = await p.$(sel);
    if (!el) { console.log(sel, "missing"); continue; }
    await el.click();
    await new Promise(r=>setTimeout(r,1200));
  }
  console.log("mp3 requests:", JSON.stringify(played));
  const map = await p.evaluate(() => Object.keys(window.AgroMoonDiagnosisClips||{}).filter(k=>/دليل التوصيات|اختار المحصول والمرض|مش في الكتاب|مفيش جدول/.test(k)).map(k=>k+" => "+window.AgroMoonDiagnosisClips[k]));
  console.log("manifest:", JSON.stringify(map));
  await b.close();
})();
