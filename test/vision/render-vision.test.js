// Checks the page's show / treat decision (decide in assets/js/vision-calib.js). Node built-ins only: no browser, no key, no npm.
// Rule: treatment only when level is high and the name is exactly a book name for the crop; otherwise «غير مؤكد».
// Not covered here: the drawing itself (next steps, links, RTL). Check that in a browser.
// Run: node test/vision/render-vision.test.js
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { decide, BOOK_CROPS } = require("../../assets/js/vision-calib.js");

const ROOT = path.join(__dirname, "..", "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const entries = JSON.parse(read("data/treatments.json")).entries;
const [lists, overrides] = JSON.parse(execFileSync("python3", ["-c",
  "import json,sys;sys.path.insert(0,'tools');from sync_guide_index import crop_lists,OVERRIDES;print(json.dumps([crop_lists()[0],OVERRIDES]))"], { cwd: ROOT }));
assert.deepEqual(BOOK_CROPS, overrides, "BOOK_CROPS differs from OVERRIDES in tools/sync_guide_index.py");

const stub = { problem: "الندوة المتأخرة", type: "fungal", index_ok: true, needs_another_photo: false,
  alternatives: ["أ", "ب", "ج"], alternatives_level: ["medium"] };
const run = (change, level = "high", crop = "tomato", list = entries) => decide({ ...stub, ...change }, level, list, crop);
const no = (d, why) => assert.deepEqual([d.treat, d.shown], [false, false], why);

const good = run({});
assert.deepEqual([good.treat, good.shown], [true, true]);
assert.deepEqual(good.names.map((n) => n.level), ["high", "medium", "low"], "two alternatives; a missing word is low");
no(run({}, "medium"), "medium");
assert.equal(run({}, "medium").names.length, 3, "medium still lists the possibilities");
no(run({ problem: "الندوة المتأخره" }), "near-miss spelling");
no(run({ problem: "الجرب" }), "book name of another crop");
no(run({ index_ok: false }), "Worker found no book match");
no(run({}, "high", "tomato", null), "treatments.json not loaded");
for (const c of [{ type: "unknown" }, { needs_another_photo: true }]) {
  no(run(c), "stale high level");
  assert.deepEqual(run(c).names, [], "no names when unsure");
}
assert.deepEqual([run({ type: "healthy" }).treat, run({ type: "healthy" }).shown], [false, true], "healthy high");
no(run({ type: "healthy" }, "medium"), "healthy medium");

// Every book name the Worker can return is an exact match on its own page crop.
let names = 0;
for (const [crop, l] of Object.entries(lists)) for (const n of l.book) { names++; assert.ok(run({ problem: n }, "high", crop).treat, crop + ": " + n); }

// Recorded Worker answers.
const ids = Object.fromEntries(JSON.parse(read("data/diagnose.json")).crops.map((c) => [c.label, c.id]));
const cases = Object.fromEntries(JSON.parse(read("test/vision/cases-plantdoc.json")).map((c) => [c.id, c]));
const rows = read("test/vision/runs/after-20261225.jsonl").trim().split("\n").map(JSON.parse);
const seen = { treat: 0, healthy: 0, unsure: 0 };
for (const r of rows) {
  const d = decide(r.resp, r.resp.level, entries, ids[cases[r.id].crop]);
  seen[d.treat ? "treat" : d.shown ? "healthy" : "unsure"]++;
}
assert.deepEqual(seen, { treat: 17, healthy: 18, unsure: 46 });
console.log("PASS", names, "book names,", rows.length, "recorded answers", JSON.stringify(seen));
