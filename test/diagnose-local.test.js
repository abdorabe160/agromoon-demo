// Browser regression test for the on-device reading (no cloud call is ever let through).
//   LEAF=/path/to/tomato-leaf.jpg PEPPER=/path/to/pepper-leaf-spot.jpg CUCUMBER=/path/to/cucumber-downy-mildew.jpg node test/diagnose-local.test.js [siteRoot]
// needs CHROME_PATH and `npm ci`; siteRoot defaults to this repo
const http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert");
const puppeteer = require("puppeteer-core");
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const { LEAF, PEPPER, CUCUMBER } = process.env;
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };
const server = http.createServer((q, r) => {
  const f = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname));
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYPES[path.extname(f)] || "application/octet-stream" });
  fs.createReadStream(f).pipe(r);
});
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

(async () => {
  for (const f of [LEAF, PEPPER, CUCUMBER]) assert(f && fs.existsSync(f), "set LEAF, PEPPER and CUCUMBER to photos of a diseased tomato leaf, a diseased pepper leaf and a cucumber leaf with downy mildew");
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox"] });
  const failed = [];
  const check = (name, fn) => {
    try { fn(); console.log("ok   " + name); } catch (e) { failed.push(name); console.log("FAIL " + name + " — " + e.message.split("\n")[0]); }
  };
  // notLeaf: every photo looks unlike the training leaves and every score is answerable, so the warning must reach the answer card.
  const open = async (notLeaf) => {
    const page = await (await browser.createBrowserContext()).newPage();
    page.models = []; page.errors = [];
    page.on("pageerror", (e) => page.errors.push(e.message));
    await page.setBypassServiceWorker(true); // its requests would skip the interception below
    await page.setRequestInterception(true);
    page.on("request", (q) => {
      const u = q.url();
      if (/workers\.dev|onesignal/i.test(u)) return q.abort();
      if (/model\/plantdoc-dinov2s\//.test(u)) page.models.push(u); // labels.json is requested the moment a warm-up starts
      if (notLeaf && /plantdoc-dinov2s\/labels\.json/.test(u)) {
        const L = JSON.parse(fs.readFileSync(path.join(ROOT, "model/plantdoc-dinov2s/labels.json"), "utf8"));
        const z = Buffer.alloc(L.ood.n * L.ood.dim);
        for (let i = 0; i < L.ood.n; i++) z[i * L.ood.dim] = 1;
        L.ood.b64 = z.toString("base64"); L.answer_min = 0.01; L.answer_min_by_crop = {};
        return q.respond({ contentType: "application/json", body: JSON.stringify(L) });
      }
      q.continue();
    });
    await page.goto(base + "/diagnose.html", { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => document.querySelectorAll("#dx-photo-crop option").length > 5);
    return page;
  };
  const answer = async (page, start) => {
    await page.evaluate(() => { document.getElementById("dx-result").innerHTML = ""; });
    await start();
    // score badge or named disease: the manual guidance uses the same card, without either
    await page.waitForFunction(() => /درجة الموديل|أقرب احتمال/.test(document.getElementById("dx-result").innerText), { timeout: 90000 });
    await sleep(500);
    return page.evaluate(() => ({ card: document.getElementById("dx-result").innerText, guard: document.getElementById("dx-guard").innerText,
      heat: !document.getElementById("dx-heat-toggle").hidden }));
  };
  const read = (page, photo) => answer(page, async () => {
    await (await page.$("#dx-photo")).uploadFile(photo);
    await page.waitForFunction(() => !document.getElementById("dx-read-confirm").hidden);
    await page.evaluate(() => document.getElementById("dx-read-start").click());
  });
  const WARN = /مش شبيهة بأوراق النبات|ما تكونش ورقة واضحة/;

  const noWaste = async () => {
    const page = await open(false);
    await page.select("#dx-photo-crop", "mango");
    await sleep(2500);
    check("a crop without photo reading does not download the model", () => assert.strictEqual(page.models.length, 0));
  };
  const warning = async () => {
    const page = await open(true);
    await page.select("#dx-photo-crop", "tomato");
    const first = await read(page, LEAF), again = await read(page, LEAF);
    check("the not-a-known-leaf warning is on the answer card", () => assert.match(first.card, WARN));
    check("the same photo again keeps the warning, guard line and focus map", () => {
      assert.match(again.card, WARN); assert.strictEqual(again.guard, first.guard); assert.strictEqual(again.heat, first.heat);
    });
    const forced = await answer(page, () => page.evaluate(() => document.getElementById("dx-guard-continue").click()));
    check("continuing anyway keeps the warning", () => assert.match(forced.card, WARN));
    check("no page errors", () => assert.deepStrictEqual(page.errors, []));
  };
  // Pepper has too few local classes for a decision: preliminary at first reading, and still preliminary when reopened from history.
  const history = async () => {
    const page = await open(true);
    await page.select("#dx-photo-crop", "pepper");
    await read(page, PEPPER);
    await page.waitForSelector("#dx-history-list button");
    const saved = await answer(page, () => page.evaluate(() => document.querySelector("#dx-history-list button").click()));
    check("a preliminary reading stays preliminary when reopened from history", () => {
      assert.match(saved.card, /الموديل مش واثق كفاية/); assert.doesNotMatch(saved.card, /أقل من حد العرض/);
    });
  };
  // Cucumber exists only in the labels.json head (31 rows), not in the 28 ONNX outputs.
  const cucumber = async () => {
    const page = await open(false);
    await page.select("#dx-photo-crop", "cucumber");
    const r = await read(page, CUCUMBER);
    check("cucumber downy mildew is read on the device, as a preliminary reading", () => {
      assert.match(r.card, /أقرب فئة:[^\n]*بياض زغبي/); assert.match(r.card, /الموديل مش واثق كفاية/); assert.doesNotMatch(r.card, WARN);
    });
    check("no page errors on the cucumber reading", () => assert.deepStrictEqual(page.errors, []));
  };
  try { await Promise.all([noWaste(), warning()]); await Promise.all([history(), cucumber()]); } finally { await browser.close(); server.close(); }
  if (failed.length) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
