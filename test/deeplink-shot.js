const puppeteer = require("puppeteer-core");
(async () => {
  const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const p = await b.newPage();
  await p.setViewport({ width: 900, height: 1200, deviceScaleFactor: 1 });
  p.on("console", m => { if (m.type() === "error") console.log("ERR", m.text().slice(0,160)); });
  const base = process.env.DX_BASE || "http://127.0.0.1:8000";
  const link = base + "/guide.html?crop=" + encodeURIComponent("العنب") + "&disease=" + encodeURIComponent("البياض الدقيقى");
  await p.goto(link, { waitUntil: "networkidle2" });
  await new Promise(r => setTimeout(r, 1800));
  const state = await p.evaluate(() => ({
    crop: document.getElementById("gd-crop").value,
    dis: document.getElementById("gd-disease").value,
    url: location.search,
    card: document.getElementById("gd-out").innerText.slice(0, 100)
  }));
  console.log("DEEPLINK", JSON.stringify(state));
  await p.screenshot({ path: process.argv[2] || "/downloads/deeplink.png", fullPage: false });
  await p.evaluate(() => { const cs = document.getElementById("gd-crop"); cs.value = "الطماطم"; cs.dispatchEvent(new Event("change")); });
  await new Promise(r => setTimeout(r, 600));
  console.log("AFTER", await p.evaluate(() => location.search));
  await b.close();
})();
