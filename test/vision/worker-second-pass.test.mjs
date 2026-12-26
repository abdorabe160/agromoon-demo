// Second-signal gate + candidate signs. The model call is injected (4th argument of fetch): no network, no key, no npm.
// Run: node --test test/vision/worker-second-pass.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import calib from "../../assets/js/vision-calib.js";

globalThis.fetch = () => { throw new Error("network used"); };
console.log = ((log) => (line) => { try { logs.push(JSON.parse(line)); } catch { log(line); } })(console.log);
let logs = [], loaded = 0;
const read = (p) => JSON.parse(fs.readFileSync(new URL("../../" + p, import.meta.url), "utf8"));
const treat = read("data/treatments.json").entries, know = read("data/disease-knowledge.json").entries;
const known = read("data/known-unregistered.json").entries, crops = read("data/diagnose.json").crops;
const LATE = "الندوة المتأخرة", EARLY = "الندوة المبكرة البدرية";

const first = (o = {}) => ({ data: { crop: "طماطم", problem: LATE, type: "fungal", confidence: 0.95, visual_signs: ["بقع", "زغب"],
  needs_another_photo: false, alternatives: [EARLY], alternatives_conf: [0.93], safe_steps: ["خطوة"], ...o } });
const second = (answer) => ({ data: { two_most_likely: [LATE, EARLY], separating_sign: "حلقات", answer } });
const isSecond = (req) => Boolean(req.schema.properties.answer);

// one request on a fresh Worker module (its daily counter starts at 0) unless a worker is passed
async function run({ a = first(), b = second(LATE), env = {}, fields = {}, worker } = {}) {
  worker = worker || (await import("../../worker/worker.js?t=" + ++loaded)).default;
  const calls = [];
  logs = [];
  const fd = new FormData();
  fd.append("image", new Blob([new Uint8Array([0xff, 0xd8])], { type: "image/jpeg" }), "x.jpg");
  for (const [k, v] of Object.entries({ crop: "طماطم", crop_id: "tomato", ...fields })) fd.append(k, v);
  const ask = async (req) => { calls.push(req); const r = isSecond(req) ? b : a; return typeof r === "function" ? r(req) : { ...r }; };
  const r = await worker.fetch(new Request("http://t/", { method: "POST", body: fd }),
    { GEMINI_API_KEY: "stub", DAILY_CAP: "1000", PER_IP_HOURLY: "1000", ...env }, {}, ask);
  return { status: r.status, out: await r.json(), calls, worker, log: logs.find((l) => l.event === "vision_decision") };
}
const noTreatment = (o, level) => { assert.equal(o.level, level); assert.equal(o.index_ok, false); };

test("agreement keeps high and the treatment", async () => {
  for (const name of [LATE, "اللفحة المتأخرة", "الندوة المتأخره في الطماطم"]) {
    const { out, calls, log } = await run({ b: second(name) });
    assert.equal(out.level, "high", name);
    assert.equal(out.index_ok, true, name);
    assert.equal(calls.length, 2);
    assert.deepEqual([out.decided_by, out.second_pass.reason], ["second_pass", "agree"]);
    assert.deepEqual([log.decided_by, log.level, log.treatment, log.second.reason], ["second_pass", "high", true, "agree"]);
  }
});

test("disagreement downgrades to medium and never offers a treatment", async () => {
  // look-alike, unregistered disease, a generic name that fits two entries, a name not on the list
  for (const name of [EARLY, "سبتوريا الطماطم", "الندوة", "حاجة تانية"]) {
    const { out, log } = await run({ b: second(name) });
    noTreatment(out, "medium");
    assert.equal(out.problem, LATE, "the name stays as a possibility");
    assert.deepEqual(out.alternatives_level, ["medium"], "alternatives never above the downgraded level");
    assert.equal(out.second_pass.reason, "disagree", name);
    assert.equal(log.treatment, false);
  }
});

test("second pass healthy or unclear gives unsure, no name, no treatment", async () => {
  for (const [name, reason] of [["سليمة", "second_healthy"], ["الورقة سليمة", "second_healthy"], ["مش واضح", "second_unclear"], ["", "second_unclear"]]) {
    const { out } = await run({ b: second(name) });
    noTreatment(out, "unsure");
    assert.equal(out.problem, "غير مؤكد");
    assert.equal(out.second_pass.reason, reason);
  }
});

test("unsure, medium, healthy and unregistered first passes never get a treatment or a second call", async () => {
  for (const [o, level] of [[{ confidence: 0.3 }, "unsure"], [{ needs_another_photo: true }, "unsure"], [{ type: "unknown" }, "unsure"],
    [{ confidence: 0.8 }, "medium"], [{ type: "healthy", problem: "سليمة" }, "high"], [{ problem: "سبتوريا الطماطم" }, "high"]]) {
    const { out, calls, log } = await run({ a: first(o) });
    assert.equal(out.level, level);
    assert.ok(!out.index_ok);
    assert.equal(calls.length, 1);
    assert.equal(log.decided_by, "first_pass");
  }
});

test("no second signal (model error, time budget, daily cap) means no treatment", async () => {
  let r = await run({ b: { error: "gemini_quota" } });
  noTreatment(r.out, "medium");
  assert.equal(r.out.second_pass.reason, "second_failed");

  r = await run({ env: { GEMINI_BUDGET_MS: "4200" }, a: async () => { await new Promise((f) => setTimeout(f, 300)); return first(); } });
  noTreatment(r.out, "medium");
  assert.equal(r.calls.length, 1, "less than 4 s left: no second call");

  r = await run({ env: { DAILY_CAP: "1" } });
  noTreatment(r.out, "medium");
  assert.equal(r.calls.length, 1);
  assert.equal(r.out.second_pass.reason, "daily_cap");

  r = await run({ env: { DAILY_CAP: "2" } });
  assert.equal(r.out.level, "high");
  assert.equal((await run({ env: { DAILY_CAP: "2" }, worker: r.worker })).status, 429, "the second call counts against the daily cap");
});

test("second pass is independent: other model first, different prompt, first answer not leaked", async () => {
  const { calls: [one, two] } = await run({ env: { GEMINI_MODELS: "m1,m2" } });
  assert.deepEqual([one.model, two.model], ["m1", "m2"]);
  assert.notEqual(one.prompt, two.prompt);
  assert.equal(two.prompt.split(LATE).length - 1, 1, "the first answer appears only as a list entry");
  assert.equal(two.b64, one.b64);
});

const listLines = (p) => { const m = p.match(/اختار منها لو ممكن\):\n([\s\S]*?)\n(?:\n|\()/); return m ? m[1].split("\n").map((l) => l.slice(2)) : []; };
const promptOf = async (c, env) => (await run({ env, fields: { crop: c.label, crop_id: c.id } })).calls[0].prompt;

test("signs on: one short sign per name, same crop only, bounded", async () => {
  let longest = 0, signs = 0;
  for (const c of crops) {
    const off = listLines(await promptOf(c, {})), prompt = await promptOf(c, { CANDIDATE_SIGNS: "1" }), on = listLines(prompt);
    assert.deepEqual(on.map((l) => l.split(" — العلامة: ")[0]), off, c.id + ": same names, same order");
    const book = new Set(calib.BOOK_CROPS[c.id] || treat.filter((e) => e.crop === c.id).map((e) => e.crop_ar));
    const own = know.filter((e) => book.has(e.crop_ar)).flatMap((e) => e.signs)
      .concat(known.filter((e) => book.has(e.crop_ar)).flatMap((e) => e.signs_ar));
    const bookNames = new Set(treat.filter((e) => book.has(e.crop_ar)).map((e) => e.disease));
    assert.ok(on.filter((l) => bookNames.has(l.split(" — العلامة: ")[0])).length <= 15, c.id);
    for (const l of on) {
      const sign = l.split(" — العلامة: ")[1];
      if (!sign) continue;
      signs++;
      assert.ok(sign.length <= 101, c.id + ": " + sign.length);
      assert.ok(own.some((s) => s.startsWith(sign.replace(/…$/, ""))), c.id + " has a sign from another crop: " + l);
    }
    longest = Math.max(longest, prompt.length);
  }
  assert.ok(signs > 200, String(signs));
  assert.ok(longest < 6000, "longest prompt " + longest);
});

test("signs off: the prompt is today's prompt", async () => {
  const sha = (t) => createHash("sha256").update(t).digest("hex");
  // cherry has no list and no focus block; hash updated 2026-12-26 for the evidence-differential prompt block
  assert.equal(sha(await promptOf({ label: "كرز", id: "cherry" }, {})), "db0aeab16ab7a4395901350294e89fdb7d6ca29dfc65283f8d34bbd40b26211a");
  for (const c of crops) {
    const off = await promptOf(c, {});
    assert.equal(await promptOf(c, { CANDIDATE_SIGNS: "0" }), off, c.id);
    assert.ok(!off.includes("العلامة:"), c.id);
  }
});
