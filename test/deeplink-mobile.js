const puppeteer = require("puppeteer-core");
(async () => {
  const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const base = process.env.DX_BASE || "http://127.0.0.1:8000";
  const link = base + "/guide.html?crop=" + encodeURIComponent("الطماطم") + "&disease=" + encodeURIComponent("اللفحة المتأخرة");
  await p.goto(link, { waitUntil: "networkidle2" });
  await new Promise(r => setTimeout(r, 1800));
  console.log(JSON.stringify(await p.evaluate(() => ({
    crop: document.getElementById("gd-crop").value,
    dis: document.getElementById("gd-disease").value,
    url: location.search
  }))));
  await p.screenshot({ path: "/downloads/deeplink-mobile.png" });
  await b.close();
})();
