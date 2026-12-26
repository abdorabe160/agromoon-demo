// No-key tests for spec 002 (focused accuracy). Stubs the model call and checks the prompt and the result.
// Run: node test/vision/worker-focus.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import worker from "../../worker/worker.js";

const read = (p) => fs.readFileSync(new URL("../../" + p, import.meta.url), "utf8");
const focus = JSON.parse(read("data/focus.json"));

let prompt = null, answer = null;
globalThis.fetch = async (url, init) => {
  const body = JSON.parse(init.body);
  // the second pass always agrees here; its own rules are in worker-second-pass.test.mjs
  const second = body.generationConfig.responseSchema.properties.answer;
  if (second) return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ answer: answer.problem }) }] } }] }), { status: 200 });
  prompt = body.contents[0].parts[0].text;
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] }), { status: 200 });
};
const env = { GEMINI_API_KEY: "stub", DAILY_CAP: "1000000", PER_IP_HOURLY: "1000000" };

async function call(fields, a = {}) {
  answer = Object.assign({ crop: "x", problem: "مش واضح", type: "unknown", confidence: 0.2, needs_another_photo: true,
    alternatives: [], visual_signs: [], safe_steps: [] }, a);
  prompt = null;
  const fd = new FormData();
  fd.append("image", new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" }), "x.jpg");
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  const r = await worker.fetch(new Request("http://t/", { method: "POST", body: fd }), env);
  assert.equal(r.status, 200);
  return { out: await r.json(), prompt };
}

let n = 0;
const ok = (name) => { n++; console.log("ok", n, name); };

// 1. focus crops get the sourced hint block; every non-pending hint line is in its crop's prompt
for (const cid of ["tomato", "potato", "cucumber", "pepper", "citrus"]) {
  const { prompt: p } = await call({ crop: "x", crop_id: cid });
  assert.match(p, /علامات بتفرّق بين أهم مشاكل المحصول ده/, cid);
  for (const pr of focus.problems.filter((x) => x.crop_id === cid && !x.pending)) {
    for (const h of pr.hints || []) assert.ok(p.includes(h.ar), cid + ": " + pr.id);
  }
  for (const pr of focus.problems.filter((x) => x.crop_id !== cid)) {
    for (const h of pr.hints || []) assert.ok(!p.includes(h.ar), cid + " has " + pr.id);
  }
}
ok("focus crops have their own hints only");

// 2. pending problems (TYLCV) never reach the prompt
const tom = (await call({ crop: "طماطم", crop_id: "tomato" })).prompt;
for (const pr of focus.problems.filter((x) => x.pending)) assert.ok(!tom.includes(pr.names_ar[0]), pr.id);
ok("pending problems not in prompt");

// 3. other crops: prompt byte-identical to spec 001 (fixtures captured from the spec 001 Worker)
for (const [id, label] of [["wheat", "قمح"], ["cherry", "كرز"], ["corn", "ذرة"]]) {
  const { prompt: p } = await call({ crop: label, crop_id: id });
  // the only change since spec 001 is the alternatives_conf rule (spec 002 Phase C)
  const altLine = "- alternatives_conf: رقم ثقة لكل اسم في alternatives بنفس الترتيب، وكل رقم أقل من confidence.\n";
  assert.ok(p.includes(altLine), id);
  // 2026-12-26 hybrid: evidence-differential block is the other intentional change
  const stripped = p.replace(altLine, "").replace(/\n## تفريق بالأدلة[\s\S]*?(?=\n## قواعد تفريق مهمة)/, "");
  assert.equal(stripped, read("test/vision/fixtures/prompt-001-" + id + ".txt"), id);
}
ok("non-focus prompts unchanged since spec 001 (except the alternatives_conf rule)");

// 4. no answers, «مش عارف» (empty) or unknown values: prompt and result byte-identical to no answers at all
const bs = "التبقع البكتيري في الفلفل", pm = "البياض الدقيقى";
const pepAns = { crop: "فلفل", problem: bs, type: "fungal", confidence: 0.8, needs_another_photo: false, visual_signs: ["بقع على الورق", "اصفرار حوالين البقع"], alternatives: [pm] };
for (const [cid, label] of [["tomato", "طماطم"], ["pepper", "فلفل"], ["wheat", "قمح"]]) {
  const base = await call({ crop: label, crop_id: cid }, pepAns);
  for (const extra of [{ part: "", onset: "", weather: "" }, { part: "x", onset: "year", weather: "snow", weather_auto: "1" }]) {
    const got = await call(Object.assign({ crop: label, crop_id: cid }, extra), pepAns);
    assert.equal(got.prompt, base.prompt, cid + " prompt " + JSON.stringify(extra));
    assert.deepEqual(got.out, base.out, cid + " result " + JSON.stringify(extra));
  }
}
ok("empty and unknown answers change nothing");

// 5. answers reach the prompt; sourced weather lines only when weather is answered
let r = await call({ crop: "طماطم", crop_id: "tomato", part: "fruit", onset: "week" });
assert.match(r.prompt, /الجزء المصاب: الثمار/); assert.match(r.prompt, /المشكلة بدأت: من حوالي أسبوع/);
assert.ok(!r.prompt.includes("الظروف اللي بتشجع"));
r = await call({ crop: "طماطم", crop_id: "tomato", weather: "humid", weather_auto: "1" });
assert.match(r.prompt, /رطوبة أو ندى أو مطر \(متاخد من الطقس تلقائيًا\)/);
for (const pr of focus.problems.filter((x) => x.crop_id === "tomato" && x.weather_ar && !x.pending)) assert.ok(r.prompt.includes(pr.weather_ar), pr.id);
ok("answers and weather lines in prompt");

// 6. pepper: hot_dry is against bacterial spot (sourced) and fits powdery mildew -> swap; other weather -> no swap
r = (await call({ crop: "فلفل", crop_id: "pepper", weather: "hot_dry" }, pepAns)).out;
assert.equal(r.problem, pm); assert.deepEqual(r.alternatives.slice(0, 1), [bs]); assert.deepEqual(r.used_answers, ["weather"]);
for (const w of ["humid", "mild", "cold"]) {
  r = (await call({ crop: "فلفل", crop_id: "pepper", weather: w }, pepAns)).out;
  assert.equal(r.problem, bs, w); assert.equal(r.used_answers, undefined, w);
}
// no lookalike among alternatives -> no swap
r = (await call({ crop: "فلفل", crop_id: "pepper", weather: "hot_dry" }, Object.assign({}, pepAns, { alternatives: ["حاجة تانية"] }))).out;
assert.equal(r.problem, bs);
ok("pepper weather swap fires only on its sourced rule");

// 7. tomato early blight vs late blight on hot_dry: late blight does not favour hot_dry -> no swap; non-focus crop -> no swap
r = (await call({ crop: "طماطم", crop_id: "tomato", weather: "hot_dry" },
  { crop: "طماطم", problem: "الندوة المبكرة البدرية", type: "fungal", confidence: 0.8, needs_another_photo: false, visual_signs: ["بقع على الورق", "اصفرار حوالين البقع"], alternatives: ["الندوة المتأخرة"] })).out;
assert.equal(r.problem, "الندوة المبكرة البدرية");
r = (await call({ crop: "قمح", crop_id: "wheat", weather: "hot_dry" }, pepAns)).out;
assert.equal(r.problem, bs); assert.equal(r.used_answers, undefined);
ok("no swap without a sourced rule");

// 8. levels (research.md R3): thresholds from data/focus.json; boundaries inclusive at the lower edge
const L = focus.levels;
const tom8 = (conf, extra = {}) => call({ crop: "طماطم", crop_id: "tomato" }, Object.assign({ crop: "طماطم", problem: "الندوة المتأخرة",
  type: "fungal", confidence: conf, needs_another_photo: false, visual_signs: ["بقع", "زغب"], alternatives: [] }, extra)).then((x) => x.out);
for (const [c, w] of [[0.97, "high"], [L.high, "high"], [L.high - 0.01, "medium"], [L.unsure_below, "medium"], [L.unsure_below - 0.01, "unsure"]]) {
  const o = await tom8(c);
  assert.equal(o.level, w, String(c)); assert.equal(o.model_confidence, c);
  assert.equal(o.index_ok, L.treatment_levels.includes(w), "treatment at " + c);
}
ok("thresholds to words; treatment only at " + L.treatment_levels.join("/"));

// 9. «غير مؤكد»: no disease named anywhere the page or the scorer reads, no treatment, safe steps only
for (const o of [await tom8(0.4, { alternatives: ["الندوة المبكرة البدرية"], alternatives_conf: [0.3] }),
                 await tom8(0.95, { needs_another_photo: true }), await tom8(0.95, { type: "unknown" })]) {
  assert.equal(o.level, "unsure"); assert.equal(o.problem, "غير مؤكد"); assert.equal(o.index_ok, false);
  assert.equal(o.guide_match, null); assert.equal(o.model_guess, null); assert.deepEqual(o.alternatives, []);
  assert.equal(o.no_guide_entry, undefined); assert.equal(o.type, "unknown");
}
ok("unsure names nothing and is never index_ok");

// 10. alternatives: words parallel to names, clamped, missing number -> low, never above the best guess
let o = await tom8(0.7, { alternatives: ["الندوة المبكرة البدرية", "البياض الدقيقى", "توتا أبسليوتا"], alternatives_conf: [0.95, 1.7] });
assert.equal(o.level, "medium"); assert.deepEqual(o.alternatives_conf, [0.95, 1, 0]); assert.deepEqual(o.alternatives_level, ["medium", "medium", "low"]);
o = await tom8(0.95, { alternatives: ["الندوة المبكرة البدرية", "البياض الدقيقى"], alternatives_conf: [0.92, 0.5] });
assert.deepEqual(o.alternatives_level, ["high", "low"]);
ok("alternative words capped at the best guess");

// 11. a name with no book match keeps its word from the model's own number (the gate caps confidence at 0.5)
o = (await call({ crop: "فلفل", crop_id: "pepper" }, Object.assign({}, pepAns, { confidence: 0.95 }))).out;
assert.equal(o.confidence, 0.5); assert.equal(o.model_confidence, 0.95); assert.equal(o.level, "high"); assert.equal(o.index_ok, false);
// a weather swap is at most «متوسطة» and never treated, even when the swapped name is in the book
o = (await call({ crop: "فلفل", crop_id: "pepper", weather: "hot_dry" }, Object.assign({}, pepAns, { confidence: 0.95, alternatives_conf: [0.6] }))).out;
assert.equal(o.problem, pm); assert.equal(o.guide_match, pm); assert.equal(o.level, "medium"); assert.equal(o.index_ok, false);
assert.deepEqual(o.alternatives, [bs]); assert.deepEqual(o.alternatives_conf, [0.95]); assert.deepEqual(o.alternatives_level, ["medium"]);
ok("level uses the uncapped number; swap capped at medium");

console.log("PASS", n, "checks");
