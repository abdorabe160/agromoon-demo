// يقارن حكم الواجهة القديم بحكم المعايرة الجديدة على نفس ردود الموديل المسجّلة.
// node test/vision/calib-test.js test/vision/baseline.json
const fs = require("fs");
const path = require("path");
const calib = require(path.join(__dirname, "..", "..", "assets", "js", "vision-calib.js"));
const MIN = 0.45, HEALTHY_MIN = 0.90;
const file = process.argv[2] || path.join(__dirname, "baseline.json");
const data = JSON.parse(fs.readFileSync(file, "utf8"));

function oldRule(v) {
  const conf = Math.max(0, Math.min(1, Number(v.confidence) || 0));
  const healthyOk = v.type === "healthy" && conf >= HEALTHY_MIN && !v.needs_another_photo;
  const sure = healthyOk || (v.type !== "healthy" && conf >= MIN && v.type !== "unknown" && !v.needs_another_photo);
  return { sure, conf };
}

let oldSure = 0, newSure = 0, oldGenericConf = 0, newGenericConf = 0, changed = [];
for (const r of data.rows) {
  if (r.error) continue;
  const v = { problem: r.problem, type: r.type, confidence: r.confidence, needs_another_photo: r.needs_another_photo };
  const o = oldRule(v), n = calib.evaluate(v, { minConf: MIN, healthyMin: HEALTHY_MIN });
  if (o.sure) oldSure++;
  if (n.sure) newSure++;
  if (n.generic && o.conf >= 0.6) oldGenericConf++;
  if (n.generic && n.conf >= 0.6) newGenericConf++;
  if (o.sure !== n.sure) changed.push({ id: r.id, problem: r.problem, type: r.type, raw: o.conf, newConf: n.conf, oldSure: o.sure, newSure: n.sure });
}
console.log(JSON.stringify({
  cases: data.rows.filter(r => !r.error).length,
  old_sure: oldSure, new_sure: newSure,
  generic_with_conf_ge_060_old: oldGenericConf, generic_with_conf_ge_060_new: newGenericConf,
  changed
}, null, 1));
