// REFS_MODE=compare: reference photos in the second pass. globalThis.fetch is stubbed (Gemini + refs): no network, no key.
// Run: node --test test/vision/worker-refs.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

console.log = ((log) => (line) => { if (!String(line).includes("vision_decision")) log(line); })(console.log);
const read = (p) => JSON.parse(fs.readFileSync(new URL("../../" + p, import.meta.url), "utf8"));
const index = read("test/vision/refs/index.json"), manifest = read("test/vision/refs/manifest.json");
const LATE = "الندوة المتأخرة", EARLY = "الندوة المبكرة البدرية", SEPT = "سبتوريا الطماطم", BACT = "التبقع البكتيري في الطماطم";
const BASE = "http://refs.test/r/";
const USER = Buffer.from([0xff, 0xd8]).toString("base64");
const COMPARE = { REFS_MODE: "compare", REFS_BASE: BASE };
let loaded = 0;

const okRef = (url) => url.endsWith("index.json") ? Response.json(index)
  : new Response("ref:" + decodeURI(url.slice(BASE.length)), { headers: { "Content-Type": "image/jpeg" } });

// One request on a fresh Worker module through the real geminiOnce; returns the exact Gemini bodies and the ref URLs asked for.
async function run({ env = {}, ref = okRef, crop = ["طماطم", "tomato"], problem = LATE, alternatives = [EARLY], answer = problem } = {}) {
  const worker = (await import("../../worker/worker.js?r=" + ++loaded)).default;
  const bodies = [], refUrls = [];
  globalThis.fetch = async (url, init) => {
    if (!url.startsWith("https://generativelanguage.googleapis.com/")) { refUrls.push(url); return ref(url, init); }
    bodies.push(init.body);
    const data = bodies.length === 1
      ? { crop: crop[0], problem, type: "fungal", confidence: 0.95, visual_signs: ["بقع", "زغب"], needs_another_photo: false,
        alternatives, alternatives_conf: alternatives.map(() => 0.5), safe_steps: ["خطوة"] }
      : { two_most_likely: [LATE, EARLY], separating_sign: "حلقات", answer };
    return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(data) }] } }] });
  };
  const fd = new FormData();
  fd.append("image", new Blob([new Uint8Array([0xff, 0xd8])], { type: "image/jpeg" }), "x.jpg");
  fd.append("crop", crop[0]); fd.append("crop_id", crop[1]);
  const r = await worker.fetch(new Request("http://t/", { method: "POST", body: fd }), { GEMINI_API_KEY: "stub", ...env });
  return { status: r.status, out: await r.json(), bodies, refUrls };
}
const partsOf = (body) => JSON.parse(body).contents[0].parts;
const images = (body) => partsOf(body).filter((p) => p.inline_data);
const label = (name, id) => "صورة مرجعية للمقارنة - " + name + ": " + id;

test("flag unset or off: only the user's image, no ref fetch, no new field", async () => {
  const unset = await run(), off = await run({ env: { REFS_MODE: "off", REFS_BASE: BASE } });
  assert.deepEqual(off.bodies, unset.bodies);
  assert.deepEqual(off.out, unset.out);
  assert.equal(unset.bodies.length, 2);
  for (const b of unset.bodies) assert.deepEqual(images(b).map((p) => p.inline_data.data), [USER]);
  assert.deepEqual(unset.refUrls.concat(off.refUrls), []);
  assert.ok(!("refs_used" in unset.out.second_pass));
});

test("compare: user image first, then labelled refs for the top 3; refs_used is the number sent", async () => {
  const off = await run(), { out, bodies, refUrls } = await run({ env: COMPARE, alternatives: [SEPT, EARLY, BACT] });
  assert.equal(bodies[0], off.bodies[0], "the first pass never carries refs");
  const [prompt, user, ...refs] = partsOf(bodies[1]);
  assert.ok(prompt.text.startsWith(partsOf(off.bodies[1])[0].text), "starts from SECOND_PROMPT");
  assert.match(prompt.text, /أول صورة هي صورة المزارع[\s\S]*غير مؤكد/);
  assert.equal(user.inline_data.data, USER);
  // crop-list order, not the first pass's order; the fourth name is left out
  const want = [[EARLY, "tomato-early-blight"], [LATE, "tomato-late-blight"], [SEPT, "tomato-septoria"]].flatMap(([name, id]) =>
    [{ text: label(name, id) }, ...index[id].map((f) => ({ inline_data: { mime_type: "image/jpeg", data: Buffer.from("ref:" + f).toString("base64") } }))]);
  assert.deepEqual(refs, want);
  assert.equal(out.second_pass.refs_used, 6);
  assert.equal(images(bodies[1]).length - 1, 6);
  assert.equal(refUrls.length, 7, "index once + 6 photos");
  assert.deepEqual(JSON.parse(bodies[1]).generationConfig, JSON.parse(off.bodies[1]).generationConfig, "same SECOND_SCHEMA");
});

test("no usable refs: exactly the text-only second pass and a normal answer", async () => {
  const off = await run();
  const cases = {
    "index 404": () => new Response("no", { status: 404 }),
    "index not JSON": () => new Response("<html>"),
    "index network error": () => { throw new TypeError("down"); },
    "one photo 404": (u) => u.includes(encodeURI(index["tomato-late-blight"][1])) ? new Response("no", { status: 404 }) : okRef(u),
    "photo is HTML": (u) => u.endsWith("index.json") ? okRef(u) : new Response("<html>", { headers: { "Content-Type": "text/html" } }),
    "no refs for the candidates": () => Response.json({}),
  };
  for (const [name, ref] of Object.entries(cases)) {
    const r = await run({ env: COMPARE, ref });
    assert.equal(r.status, 200, name);
    assert.deepEqual(r.bodies, off.bodies, name);
    assert.equal(r.out.second_pass.refs_used, 0, name);
    delete r.out.second_pass.refs_used;
    assert.deepEqual(r.out, off.out, name);
  }
  const low = await run({ env: { ...COMPARE, GEMINI_BUDGET_MS: "19000" } });
  assert.deepEqual([low.refUrls, low.bodies], [[], off.bodies], "too little time left: no ref fetch");
});

test("a ref that hangs is cut by the timeout and falls back", async () => {
  const hang = (u, init) => u.endsWith("index.json") ? okRef(u)
    : new Promise((_, no) => { const keep = setTimeout(() => {}, 10000); init.signal.addEventListener("abort", () => { clearTimeout(keep); no(init.signal.reason); }); });
  const t = Date.now(), r = await run({ env: COMPARE, ref: hang });
  assert.ok(Date.now() - t < 4000);
  assert.deepEqual([r.out.level, r.out.second_pass.refs_used], ["high", 0]);
});

test("response is unchanged versus the flag unset, apart from second_pass.refs_used", async () => {
  for (const answer of [LATE, EARLY, "غير مؤكد"]) {
    const off = await run({ answer }), on = await run({ env: COMPARE, answer });
    assert.equal(on.out.second_pass.refs_used, 4);
    delete on.out.second_pass.refs_used;
    assert.deepEqual(on.out, off.out, answer);
  }
  const gate = await run({ env: COMPARE, problem: SEPT });
  assert.deepEqual([gate.bodies.length, gate.refUrls.length, "second_pass" in gate.out], [1, 0, false], "gate not fired: no refs");
});

test("every class on disk is reachable from its app name, and index and manifest agree", async () => {
  const names = Object.fromEntries(read("data/focus.json").problems.map((p) => [p.id, [p.crop_id, p.names_ar[0]]])
    .concat(read("data/known-unregistered.json").entries.map((e) => [e.id, [e.id.split("-")[0], e.name_ar]])));
  const labels = Object.fromEntries(read("data/diagnose.json").crops.map((c) => [c.id, c.label]));
  for (const id of Object.keys(index)) {
    const [crop, name] = names[id];
    const r = await run({ env: COMPARE, crop: [labels[crop], crop], alternatives: [name] });
    assert.ok(partsOf(r.bodies[1]).some((p) => p.text === label(name, id)), id);
  }
  assert.deepEqual(Object.values(index).flat(), manifest.map((e) => e.class_id + "/" + e.filename));
  for (const e of manifest) assert.equal(fs.statSync(new URL("refs/" + e.class_id + "/" + e.filename, import.meta.url)).size, e.bytes);
});
