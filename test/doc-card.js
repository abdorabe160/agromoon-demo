const puppeteer = require("puppeteer-core");

const IMG = process.argv[2] || "/tmp/imgs/4_tomato_early_blight.jpg";
const CROP_RE = new RegExp(process.argv[3] || "الطماطم");
const OUT = process.argv[4] || "/downloads/doc-card.png";

(async () => {
  const browser = await puppeteer.launch({
    executablePath: "/usr/bin/google-chrome",
    args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 900, height: 1400, deviceScaleFactor: 1 });
  page.on("console", (m) => { if (m.type() === "error") console.log("PAGE ERR", m.text().slice(0, 200)); });
  const BASE = process.env.DX_BASE || "http://127.0.0.1:8000";
  await page.goto(BASE + "/diagnose.html", { waitUntil: "networkidle2" });
  await new Promise((r) => setTimeout(r, 1200));

  const picked = await page.evaluate((src) => {
    const s = document.getElementById("dx-photo-crop");
    const want = [...s.options].find((o) => new RegExp(src).test(o.text));
    if (!want) return { err: "no crop", opts: [...s.options].map((o) => o.text).slice(0, 8) };
    s.value = want.value;
    s.dispatchEvent(new Event("change", { bubbles: true }));
    return { crop: want.text, value: want.value };
  }, CROP_RE.source);
  console.log("crop", JSON.stringify(picked));

  const chooser = page.waitForFileChooser({ timeout: 20000 });
  await page.click("#dx-photo-btn");
  const fc = await chooser;
  await fc.accept([IMG]);

  // wait for the result card
  const deadline = Date.now() + 180000;
  let state = null;
  while (Date.now() < deadline) {
    state = await page.evaluate(() => {
      const r = document.getElementById("dx-result");
      return {
        hidden: r ? r.hidden : true,
        hasDoc: !!document.querySelector("#dx-result .dx-doc"),
        hasConfirm: !!document.querySelector("#dx-result .dx-confirm-actions"),
        text: r ? (r.innerText || "").slice(0, 400) : "",
      };
    });
    if (state.hasDoc || state.hasConfirm) break;
    await new Promise((r) => setTimeout(r, 2000));
  }
  console.log("state1", JSON.stringify(state).slice(0, 600));

  if (state && state.hasConfirm) {
    await page.evaluate(() => {
      const b = document.querySelector("#dx-result .dx-confirm-actions .dx-btn-primary");
      if (b) b.click();
    });
    await new Promise((r) => setTimeout(r, 800));
  }

  const doc = await page.evaluate(() => {
    const box = document.querySelector("#dx-result .dx-doc");
    const res = document.getElementById("dx-result");
    return {
      title: res ? (res.querySelector(".dx-result-head h2") || {}).textContent : "",
      hasDoc: !!box,
      docText: box ? box.innerText : "",
      docRows: box ? box.querySelectorAll(".dx-doc-row").length : 0,
    };
  });
  console.log("DOC", JSON.stringify(doc).slice(0, 1500));

  const el = await page.$("#dx-result");
  if (el) await el.screenshot({ path: OUT });
  console.log("shot", OUT);
  await browser.close();
})().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
