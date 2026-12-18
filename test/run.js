// Runs the AgroMoon diagnosis page in headless Chrome on the 8 test images and
// records what the visitor actually sees (result card text + screenshot).
//
//   node test/run.js --tag=after --vision=http://127.0.0.1:8000/api/vision
//   node test/run.js --tag=before --vision=
//
// Writes /tmp/shots/<tag>/<n>.png and /tmp/shots/<tag>/report.json
const fs = require("fs");
const path = require("path");
const puppeteer = require("puppeteer-core");

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const m = a.match(/^--([^=]+)=?(.*)$/);
    return [m[1], m[2] === "" ? "" : m[2]];
  })
);
const TAG = args.tag || "run";
const VISION = args.vision || "";
const BASE = args.base || "http://127.0.0.1:8000";
const OUT = path.join("/tmp/shots", TAG);
const WAIT = Number(args.wait || 150000);

const ONLY = args.only ? args.only.split(",").map(Number) : null;
const CASES_ALL = [
  { n: 1, file: "1_tomato_late_blight.jpg", crop: "tomato", label: "طماطم — لفحة متأخرة (ويكيميديا)" },
  { n: 2, file: "2_tomato_spider_mites.jpg", crop: "tomato", label: "طماطم — عنكبوت أحمر (PlantVillage)", expectVision: true },
  { n: 3, file: "3_maize_mg_deficiency.jpg", crop: "corn", label: "ذرة — نقص مغنيسيوم (ويكيميديا)", expectVision: true },
  { n: 4, file: "4_tomato_early_blight.jpg", crop: "tomato", label: "طماطم — لفحة مبكرة (PlantVillage)" },
  { n: 5, file: "5_apple_scab.jpg", crop: "apple", label: "تفاح — جرب (PlantVillage)" },
  { n: 6, file: "6_squash_powdery_mildew.jpg", crop: "squash", label: "كوسة — بياض دقيقي (PlantVillage)" },
  { n: 7, file: "7_potato_late_blight.jpg", crop: "potato", label: "بطاطس — لفحة متأخرة (PlantVillage)" },
  { n: 8, file: "8_cotton_leaf.jpg", crop: "cotton", label: "قطن — محصول مش مدعوم بالصورة", expectVision: true },
  { n: 9, file: "9_grape_erineum.jpg", crop: "grape", label: "عنب — انتفاخات وزغب (أكاروس الحلم)", expectVision: true },
  { n: 10, file: "10_corn_cobs.jpg", crop: "corn", label: "ذرة — كوز (مش ورقة)", expectVision: true },
  { n: 11, file: "11_grape_interveinal_red.jpg", crop: "grape", label: "عنب — احمرار بين العروق (مش عفن أسود)", expectVision: true },
];
const CASES = ONLY ? CASES_ALL.filter((c) => ONLY.includes(c.n)) : CASES_ALL;

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const report = [];
  for (const c of CASES) {
    const img = path.join("/tmp/imgs", c.file);
    if (!fs.existsSync(img)) {
      report.push({ ...c, error: "missing image" });
      continue;
    }
    const browser = await puppeteer.launch({
      executablePath: "/usr/bin/google-chrome",
      headless: "new",
      args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--lang=ar-EG"],
    });
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 1400 });
    await page.evaluateOnNewDocument(() => {
      try {
        Object.defineProperty(navigator, "serviceWorker", { get: () => undefined });
      } catch (e) {}
    });
    const url = `${BASE}/diagnose.html?vision=${encodeURIComponent(VISION)}&t=${Date.now()}`;
    const logs = [];
    page.on("console", (m) => logs.push(m.type() + ": " + m.text()));
    // onnxruntime من jsdelivr بيترجع 429 من الشبكة هنا، فبنقدمه من نسخة محلية (اختبار فقط)
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      const u = req.url();
      const m = u.match(/cdn\.jsdelivr\.net\/npm\/onnxruntime-web@[^/]+\/dist\/([^?]+)/);
      if (m) {
        const f = path.join("/tmp/ort/package/dist", m[1]);
        if (fs.existsSync(f)) {
          req.respond({ status: 200, contentType: f.endsWith(".mjs") ? "text/javascript" : "application/octet-stream", body: fs.readFileSync(f) });
          return;
        }
      }
      const d = u.match(/\/assets\/js\/diagnose\.js/);
      if (d) {
        let body = fs.readFileSync("/tmp/agro/assets/js/diagnose.js", "utf8");
        body = body.split("https://cdn.jsdelivr.net/npm/onnxruntime-web@1.23.2/dist/").join("http://127.0.0.1:8000/ort/");
        req.respond({ status: 200, contentType: "text/javascript; charset=utf-8", body });
        return;
      }
      req.continue();
    });
    const started = Date.now();
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
    // انتظر قايمة المحاصيل
    await page.waitForFunction(
      () => {
        const s = document.getElementById("dx-photo-crop");
        return s && s.options.length > 3;
      },
      { timeout: 60000 }
    );
    await page.select("#dx-photo-crop", c.crop);
    const [chooser] = await Promise.all([
      page.waitForFileChooser({ timeout: 20000 }),
      page.click("#dx-photo-btn"),
    ]);
    await chooser.accept([img]);
    // انتظر النتيجة المحلية
    let state = "timeout";
    try {
      await page.waitForFunction(
        () => {
          const r = document.getElementById("dx-result");
          const v = document.getElementById("dx-vision");
          const done = r && !r.hidden && r.textContent.trim().length > 20;
          const visionDone = v && !v.hidden && (v.querySelector(".dx-ai-badge") || /مش متاحة|مش متاح/.test(v.textContent));
          const st = document.getElementById("dx-status");
          const blocked = st && /مش ورقة نبات/.test(st.textContent);
          return done || visionDone || blocked;
        },
        { timeout: WAIT, polling: 500 }
      );
      state = "local_ready";
      if (VISION && c.expectVision) {
        try {
          await page.waitForFunction(
            () => {
              const v = document.getElementById("dx-vision");
              return v && !v.hidden && (v.querySelector(".dx-ai-badge") || /مش متاحة|مش متاح/.test(v.textContent));
            },
            { timeout: 60000, polling: 500 }
          );
          state = "vision_ready";
        } catch (e) {
          state = "vision_timeout";
        }
      }
    } catch (e) {
      state = "timeout";
    }
    let data = { status: "", ai: "", result: "", vision: "" };
    try {
    data = await page.evaluate(() => {
      const t = (id) => {
        const el = document.getElementById(id);
        return el && !el.hidden ? el.innerText.trim() : "";
      };
      return {
        status: t("dx-status"),
        ai: t("dx-ai"),
        result: t("dx-result"),
        vision: t("dx-vision"),
      };
    });
    } catch (e) { data.error = String(e).slice(0, 120); }
    const shot = path.join(OUT, `${c.n}.png`);
    try { await page.screenshot({ path: shot, fullPage: false }); } catch (e) { data.shot_error = String(e).slice(0,80); }
    report.push({ ...c, state, ms: Date.now() - started, shot, ...data, logs: logs.slice(-12) });
    try { await browser.close(); } catch (e) {}
    console.log(`#${c.n} ${c.label} -> ${state} (${Math.round((Date.now() - started) / 1000)}s)`);
  }
  fs.writeFileSync(path.join(OUT, "report.json"), JSON.stringify(report, null, 2));
  console.log("report:", path.join(OUT, "report.json"));
})().catch((e) => {
  console.error("FATAL", e);
  process.exit(1);
});
