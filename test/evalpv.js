// يقيس دقة الموديل المحلي على صور PlantVillage (مش من تدريب PlantDoc).
// node test/evalpv.js --limit=15 --start=0
const fs = require("fs"), path = require("path");
const puppeteer = require("puppeteer-core");
const args = Object.fromEntries(process.argv.slice(2).map(a => { const m = a.match(/^--([^=]+)=?(.*)$/); return [m[1], m[2]]; }));
const LIMIT = Number(args.limit || 15), START = Number(args.start || 0);
const DIR = process.env.PVDIR || "/tmp/pv";
const CROP = { Apple: "apple", Corn: "corn", Potato: "potato", Tomato: "tomato", Cherry: "cherry", Blueberry: "blueberry", Peach: "peach", Pepper: "pepper", Raspberry: "raspberry", Soybean: "soybean", Squash: "squash", Strawberry: "strawberry", Grape: "grape" };
const files = fs.readdirSync(DIR).filter(f => /\.(JPG|jpg|png)$/.test(f)).sort();
(async () => {
  const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  const page = await browser.newPage();
  await page.goto("http://127.0.0.1:8000/diagnose.html", { waitUntil: "networkidle2" });
  await new Promise(r => setTimeout(r, 1500));
  const out = [];
  for (const f of files.slice(START, START + LIMIT)) {
    const cropKey = f.split("___")[0].split("_")[0];
    const crop = CROP[cropKey] || "tomato";
    const expect = f.split("___")[1] || "";
    try {
      await page.evaluate((crop) => {
        const s = document.getElementById("dx-photo-crop");
        const o = [...s.options].find(x => x.value === crop);
        s.value = o.value; s.dispatchEvent(new Event("change", { bubbles: true }));
        const r = document.getElementById("dx-result"); if (r) r.hidden = true;
        const a = document.getElementById("dx-ai"); if (a) a.hidden = true;
      }, crop);
      const chooserP = page.waitForFileChooser({ timeout: 8000 });
      await page.click("#dx-photo-btn");
      const chooser = await chooserP;
      await chooser.accept([path.join(DIR, f)]);
      // انتظر ظهور قراءة أو رفض
      let txt = "", ai = "";
      for (let i = 0; i < 40; i++) {
        await new Promise(r => setTimeout(r, 1000));
        const st = await page.evaluate(() => {
          const g = id => { const e = document.getElementById(id); return e && !e.hidden ? e.innerText.trim() : ""; };
          return { result: g("dx-result"), ai: g("dx-ai"), status: g("dx-status") };
        });
        ai = st.ai; txt = st.result || st.ai;
        if (st.result || /مش ورقة|مش شبه|غير مدعوم|أقل من خمس/.test(st.ai + st.status)) break;
      }
      if (process.env.DUMP) console.log("RAW:", JSON.stringify(ai.slice(0,300)));
      const m = ai.match(/أقرب فئة: ([^\n]+?)\s*—\s*(\d+)%/) || ai.match(/([^\n]+?)\s*\n\s*(\d+)%/);
      out.push({ file: f, crop, expect, top: m ? m[1].trim() : null, pct: m ? Number(m[2]) : null, blocked: /مش ورقة|مش شبه|أقل من خمس/.test(ai) });
    } catch (e) {
      out.push({ file: f, crop, expect, error: String(e).slice(0, 80) });
    }
  }
  fs.writeFileSync("/tmp/pv-eval.json", JSON.stringify(out, null, 1));
  const ok = out.filter(r => r.top && r.expect && r.top.toLowerCase().includes(r.expect.split("___")[0].toLowerCase().slice(0, 6)));
  console.log("صور:", out.length, "| لها قراءة:", out.filter(r => r.top).length, "| مطابقة تقريبية:", ok.length);
  console.log(JSON.stringify(out.slice(0, 20), null, 1).slice(0, 3000));
  await browser.close();
})().catch(e => { console.error("ERR", String(e).slice(0, 200)); process.exit(1); });
