// No-key test for spec 001 (research.md R6): stubs the model call, records the prompt, checks the lists and the gate.
// Run: node test/vision/worker-lists.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import worker from "../../worker/worker.js";

const read = (p) => JSON.parse(fs.readFileSync(new URL("../../" + p, import.meta.url), "utf8"));
const crops = read("data/diagnose.json").crops;
const treat = read("data/treatments.json").entries;
const known = read("data/known-unregistered.json").entries;

let prompt = null, answer = null;
globalThis.fetch = async (url, init) => {
  prompt = JSON.parse(init.body).contents[0].parts[0].text;
  const text = JSON.stringify(answer);
  return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] }), { status: 200 });
};
const env = { GEMINI_API_KEY: "stub", DAILY_CAP: "1000000", PER_IP_HOURLY: "1000000" };

async function call(fields, problem = "الندوة المتأخرة", confidence = 0.8) {
  answer = { crop: "x", problem, type: "fungal", confidence, needs_another_photo: false, alternatives: [],
    visual_signs: ["بقع بنية بحلقات", "اصفرار حوالين البقع"], safe_steps: ["شيل الورق المصاب"] };
  prompt = null;
  const fd = new FormData();
  fd.append("image", new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" }), "x.jpg");
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  const r = await worker.fetch(new Request("http://t/", { method: "POST", body: fd }), env);
  assert.equal(r.status, 200);
  return { out: await r.json(), list: listIn(prompt) };
}
const listIn = (p) => { const m = p.match(/اختار منها لو ممكن\):\n([\s\S]*?)\n\n/); return m ? m[1].split("\n").map((l) => l.slice(2)) : []; };

let n = 0;
const ok = (name) => { n++; console.log("ok", n, name); };

// 1. tomato: book names + its known names in the prompt; alternatives are free (R4)
const tom = await call({ crop: "طماطم", crop_id: "tomato" });
for (const x of ["الندوة المتأخرة", "الندوة المبكرة البدرية", "سبتوريا الطماطم", "التبقع البكتيري في الطماطم"]) assert.ok(tom.list.includes(x), x);
assert.match(prompt, /ومش لازم تكون من القائمة/);
ok("tomato prompt has book + known names");

// 2. cherry (no book entries): no list
assert.deepEqual((await call({ crop: "كرز", crop_id: "cherry" })).list, []);
ok("cherry prompt has no list");

// 3. a client list is ignored
const fake = JSON.stringify(["مرض وهمي"]);
assert.ok(!(await call({ crop: "طماطم", crop_id: "tomato", candidates: fake })).list.includes("مرض وهمي"));
assert.deepEqual((await call({ crop: "كرز", candidates: fake })).list, []);
ok("client candidates ignored");

// 4. a known name is never a book match, on every crop it belongs to (SC-003)
for (const k of known) {
  const ids = crops.filter((c) => treat.some((e) => e.crop_ar === k.crop_ar && (e.crop === c.id))).map((c) => c.id);
  assert.ok(ids.length, k.id);
  for (const id of ids) {
    const { out, list } = await call({ crop: "x", crop_id: id }, k.name_ar);
    assert.ok(list.includes(k.name_ar), k.id + " in " + id);
    assert.notEqual(out.index_ok, true, k.id + " on " + id);
    assert.equal(out.no_guide_entry, true, k.id);
    assert.equal(out.model_guess, k.name_ar);
  }
}
ok("known names never index_ok (" + known.length + " entries)");

// 5. a book name is a match; treatment (index_ok) only at «عالية» (spec 002 FR-009)
const hit = (await call({ crop: "طماطم", crop_id: "tomato" }, "الندوة المتأخرة", 0.92)).out;
assert.equal(hit.index_ok, true);
assert.equal(hit.problem, "الندوة المتأخرة");
const mid = (await call({ crop: "طماطم", crop_id: "tomato" }, "الندوة المتأخرة", 0.8)).out;
assert.equal(mid.index_ok, false); assert.equal(mid.guide_match, "الندوة المتأخرة"); assert.equal(mid.level, "medium");
ok("book name index_ok at high only")

// 6. every page crop: id and label-only give the same list; book names come from the book; own-id names all present;
//    a known name shows only where the list has book names of that known entry's crop (SC-006, FR-006)
let covered = 0;
for (const c of crops) {
  const { list } = await call({ crop: c.label, crop_id: c.id });
  assert.deepEqual((await call({ crop: c.label })).list, list, c.id + " label-only");
  // treatments id "melon" is بطيخ اللب, a different crop from the page's الشمام (research.md R2)
  const own = c.id === "melon" ? [] : [...new Set(treat.filter((e) => e.crop === c.id).map((e) => e.disease))];
  for (const d of own) assert.ok(list.includes(d), c.id + " misses " + d);
  for (const x of list) assert.ok(treat.some((e) => e.disease === x) || known.some((k) => k.name_ar === x), c.id + ": " + x);
  for (const k of known) {  // all known crops today have treatments under the page's own id
    const mine = own.length > 0 && treat.some((e) => e.crop === c.id && e.crop_ar === k.crop_ar);
    assert.equal(list.includes(k.name_ar), mine, c.id + " / " + k.id);
  }
  assert.ok(list.length <= 40, c.id);
  if (list.length) covered++;
}
assert.equal((await call({ crop: "كرز", crop_id: "__proto__" })).list.length, 0);
ok("all " + crops.length + " page crops consistent (" + covered + " with a list)");

console.log("PASS", n, "checks");
