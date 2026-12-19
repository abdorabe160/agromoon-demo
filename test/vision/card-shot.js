const puppeteer = require("puppeteer-core");
(async () => {
  const file = process.argv[2] || "/tmp/imgs/9_grape_erineum.jpg";
  const crop = process.argv[3] || "grape";
  const out = process.argv[4] || "/downloads/vision-card.png";
  const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const p = await b.newPage();
  await p.setViewport({ width: 900, height: 1300, deviceScaleFactor: 1 });
  await p.goto("http://127.0.0.1:8000/diagnose.html?vision=" + encodeURIComponent("http://127.0.0.1:8000/api/vision") + "&t=" + Date.now(), { waitUntil: "networkidle2" });
  await new Promise(r => setTimeout(r, 1500));
  await p.evaluate((crop) => {
    const s = document.getElementById("dx-photo-crop");
    const o = [...s.options].find(x => x.value === crop);
    if (o) { s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true })); }
  }, crop);
  const chooserP = p.waitForFileChooser({ timeout: 8000 });
  await p.click("#dx-photo-btn");
  const chooser = await chooserP;
  await chooser.accept([file]);
  await new Promise(r => setTimeout(r, 12000));
  const info = await p.evaluate(() => {
    const box = document.getElementById("dx-vision");
    return { hidden: box ? box.hidden : null, text: box ? box.innerText.slice(0, 900) : null };
  });
  console.log(JSON.stringify(info, null, 1));
  const el = await p.$("#dx-vision");
  if (el) await el.screenshot({ path: out });
  await b.close();
})();
