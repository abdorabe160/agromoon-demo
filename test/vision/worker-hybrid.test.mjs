// Hybrid flow worker checks: second-opinion single pass, retry_after, model cascade, local hypothesis.
// Model call is injected; no network, no key. Run: node --test test/vision/worker-hybrid.test.mjs
import test from "node:test";
import assert from "node:assert/strict";

globalThis.fetch = () => { throw new Error("network used"); };
console.log = () => {};
let loaded = 0;
const LATE = "الندوة المتأخرة";
const first = (o = {}) => ({ data: { crop: "طماطم", problem: LATE, type: "fungal", confidence: 0.95,
  visual_signs: ["بقع مائية", "زغب أبيض"], needs_another_photo: false,
  alternatives: [], alternatives_conf: [], safe_steps: ["خطوة"], ...o } });
const isSecond = (req) => Boolean(req.schema.properties.answer);

async function run({ a = first(), env = {}, fields = {}, worker } = {}) {
  worker = worker || (await import("../../worker/worker.js?h=" + ++loaded)).default;
  const calls = [];
  const fd = new FormData();
  fd.append("image", new Blob([new Uint8Array([0xff, 0xd8])], { type: "image/jpeg" }), "x.jpg");
  for (const [k, v] of Object.entries({ crop: "طماطم", crop_id: "tomato", ...fields })) fd.append(k, v);
  const ask = async (req) => { calls.push(req); const r = isSecond(req) ? first() : a; return typeof r === "function" ? r(req) : { ...r }; };
  const r = await worker.fetch(new Request("http://t/", { method: "POST", body: fd }),
    { GEMINI_API_KEY: "test", ...env }, {}, ask);
  return { status: r.status, out: await r.json(), calls, worker };
}

test("second opinion: one call only, capped to medium, no treatment", async () => {
  const { out, calls } = await run({ fields: { second_opinion: "1" } });
  assert.equal(calls.length, 1);
  assert.equal(out.level, "medium");
  assert.equal(out.index_ok, false);
  assert.equal(out.decided_by, "second_opinion_single_pass");
});

test("smartest model first (gemini-4-carbon), local hypothesis in prompt", async () => {
  const { calls } = await run({ fields: { second_opinion: "1", local_top: LATE, local_score: "82" } });
  assert.equal(calls[0].model, "gemini-4-carbon");
  assert.match(calls[0].prompt, /فرضية الموديل المحلي/);
  assert.match(calls[0].prompt, /العلامة الواحدة اللي بتفرّق/);
});

test("per-IP hourly limit returns retry_after", async () => {
  const w = (await import("../../worker/worker.js?h=" + ++loaded)).default;
  await run({ worker: w, env: { PER_IP_HOURLY: "1" }, fields: { second_opinion: "1" } });
  const { status, out } = await run({ worker: w, env: { PER_IP_HOURLY: "1" }, fields: { second_opinion: "1" } });
  assert.equal(status, 429);
  assert.equal(out.error, "rate_limited");
  assert.ok(out.retry_after > 0 && out.retry_after <= 3600);
});

test("daily cap returns retry_after", async () => {
  const w = (await import("../../worker/worker.js?h=" + ++loaded)).default;
  await run({ worker: w, env: { DAILY_CAP: "1" }, fields: { second_opinion: "1" } });
  const { status, out } = await run({ worker: w, env: { DAILY_CAP: "1" }, fields: { second_opinion: "1" } });
  assert.equal(status, 429);
  assert.equal(out.error, "daily_cap_reached");
  assert.ok(out.retry_after > 0 && out.retry_after <= 86400);
});

test("google quota propagates retry_after", async () => {
  const { status, out, calls } = await run({ a: () => ({ error: "gemini_quota", retry_after: 123 }) });
  assert.equal(status, 502);
  assert.equal(out.error, "quota_exceeded");
  assert.equal(out.retry_after, 123);
  assert.ok(calls.length >= 2, "cascade tried more than one model");
});

test("403 billing on paid Gemini 4 falls back to gemini-3.8-flash, no user failure", async () => {
  const a = (req) => /^gemini-4-/.test(req.model) ? { error: "gemini_http_403" } : first();
  const { status, out, calls } = await run({ a, fields: { second_opinion: "1" } });
  assert.equal(status, 200);
  assert.deepEqual(calls.map((c) => c.model),
    ["gemini-4-carbon", "gemini-4-neon", "gemini-4-hydrogen", "gemini-3.8-flash"]);
  assert.equal(out.model, "gemini-3.8-flash");
});

test("billing-blocked models are skipped on the next request (memo)", async () => {
  const w = (await import("../../worker/worker.js?h=" + ++loaded)).default;
  const a = (req) => /^gemini-4-/.test(req.model) ? { error: "gemini_billing" } : first();
  await run({ worker: w, a, fields: { second_opinion: "1" } });
  const { status, calls } = await run({ worker: w, a, fields: { second_opinion: "1" } });
  assert.equal(status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].model, "gemini-3.8-flash");
});

test("GEMINI_MODELS env override still wins over default cascade", async () => {
  const { calls } = await run({ env: { GEMINI_MODELS: "gemini-3.5-flash-lite,gemini-4-carbon" },
    fields: { second_opinion: "1" } });
  assert.equal(calls[0].model, "gemini-3.5-flash-lite");
});
