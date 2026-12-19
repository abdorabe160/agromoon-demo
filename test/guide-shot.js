const puppeteer = require("puppeteer-core");
(async () => {
  const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const p = await b.newPage();
  await p.setViewport({ width: 900, height: 1400, deviceScaleFactor: 1 });
  p.on("console", m => { if (m.type() === "error") console.log("ERR", m.text().slice(0,160)); });
  await p.goto((process.env.DX_BASE || "http://127.0.0.1:8000") + "/guide.html", { waitUntil: "networkidle2" });
  await new Promise(r => setTimeout(r, 1500));
  const crops = await p.evaluate(() => [...document.querySelectorAll("#gd-crop option")].map(o => o.value));
  console.log("crops", crops.length, crops.slice(0, 25).join("|"));
  const want = process.argv[2] || "الموالح";
  const dis = process.argv[3] || "أكاروس صدأ الموالح";
  await p.evaluate((c, d) => {
    const cs = document.getElementById("gd-crop"); cs.value = c; cs.dispatchEvent(new Event("change"));
    const ds = document.getElementById("gd-disease"); ds.value = d; ds.dispatchEvent(new Event("change"));
  }, want, dis);
  await new Promise(r => setTimeout(r, 800));
  const txt = await p.evaluate(() => document.getElementById("gd-out").innerText.slice(0, 500));
  console.log("CARD:", txt.replace(/\n/g, " ⏎ "));
  await p.screenshot({ path: process.argv[4] || "/downloads/guide-card.png", fullPage: false });
  await b.close();
})();
