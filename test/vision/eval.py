#!/usr/bin/env python3
"""Vision eval: posts a fixed case list to the AgroMoon vision endpoint and scores it."""
import argparse, json, mimetypes, os, time, urllib.request, uuid

def post(url, path, crop):
    boundary = "----agromoon" + uuid.uuid4().hex
    mime = mimetypes.guess_type(path)[0] or "image/jpeg"
    parts = []
    parts.append(("--%s\r\nContent-Disposition: form-data; name=\"crop\"\r\n\r\n%s\r\n" % (boundary, crop)).encode())
    data = open(path, "rb").read()
    parts.append(("--%s\r\nContent-Disposition: form-data; name=\"image\"; filename=\"%s\"\r\nContent-Type: %s\r\n\r\n"
                  % (boundary, os.path.basename(path), mime)).encode() + data + b"\r\n")
    parts.append(("--%s--\r\n" % boundary).encode())
    body = b"".join(parts)
    req = urllib.request.Request(url, data=body, method="POST")
    req.add_header("Content-Type", "multipart/form-data; boundary=" + boundary)
    req.add_header("Origin", "https://abdorabe160.github.io")
    req.add_header("User-Agent", "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36")
    req.add_header("Referer", "https://abdorabe160.github.io/agromoon-demo/diagnose.html")
    t0 = time.time()
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            raw = r.read().decode("utf-8", "replace"); code = r.status
    except Exception as e:
        return {"error": str(e)[:200], "ms": int((time.time()-t0)*1000)}
    try: js = json.loads(raw)
    except Exception: js = {"raw": raw[:400]}
    js["ms"] = int((time.time()-t0)*1000); js["http"] = code
    return js

def hit(js, case):
    if case["kind"] == "guard": return None
    if case["kind"] == "healthy": return js.get("type") == "healthy"
    text = (str(js.get("problem","")) + " " + str(js.get("type","")) + " " + " ".join(js.get("visual_signs") or [])).lower()
    return any(k.lower() in text for k in case.get("family", []))

def vague(js):
    p = str(js.get("problem","")).strip()
    if p in ("", "مش واضح"): return True
    return len(p) <= 16 and any(w in p for w in ("بقعة", "بقع", "تغير لون", "اصفرار", "مشكلة"))


def abstained(js):
    """امتنع: مفيش اسم محدد، أو قال مش واضح، أو طلب صورة تانية."""
    if js.get("type") in (None, "unknown"): return True
    if js.get("needs_another_photo"): return True
    return vague(js)

def metrics(rows):
    scored = [r for r in rows if r.get("scored")]
    guards = [r for r in rows if r["kind"] == "guard" and r.get("expect_unknown")]
    hits = [r for r in scored if r.get("hit")]
    ab = [r for r in scored if abstained(r)]
    wrong_conf = [r for r in scored if not r.get("hit") and not abstained(r) and (r.get("confidence") or 0) >= 0.6]
    guard_ok = [r for r in guards if r.get("type") == "unknown" and r.get("needs_another_photo")]
    return {
        "cases": len(rows),
        "naming_accuracy": round(len(hits) / len(scored), 3) if scored else None,
        "scored": len(scored),
        "abstention_rate": round(len(ab) / len(scored), 3) if scored else None,
        "wrong_confident": len(wrong_conf),
        "wrong_confident_ids": [r["id"] for r in wrong_conf],
        "guard_cases": len(guards),
        "guard_abstained": len(guard_ok)
    }

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="https://agromoon-vision.abdorabe160.workers.dev/")
    ap.add_argument("--cases", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "cases.json"))
    ap.add_argument("--out", default="")
    ap.add_argument("--sleep", type=float, default=1.0)
    ap.add_argument("--from", dest="from_file", default="")
    ap.add_argument("--label", default="")
    a = ap.parse_args()
    if a.from_file:
        data = json.load(open(a.from_file, encoding="utf-8"))
        print(json.dumps(metrics(data["rows"]), ensure_ascii=False, indent=1))
        return
    cases = json.load(open(a.cases, encoding="utf-8"))
    rows, n_hit, n_scored, n_vague_conf = [], 0, 0, 0
    for c in cases:
        js = post(a.url, c["file"], c["crop"])
        h = hit(js, c)
        if h is not None:
            n_scored += 1; n_hit += 1 if h else 0
        conf = js.get("confidence"); v = vague(js)
        if v and isinstance(conf, (int, float)) and conf >= 0.6: n_vague_conf += 1
        rows.append({"id": c["id"], "expect": c["expect"], "kind": c["kind"], "problem": js.get("problem"),
                     "type": js.get("type"), "confidence": conf, "needs_another_photo": js.get("needs_another_photo"),
                     "signs": js.get("visual_signs"), "ms": js.get("ms"), "http": js.get("http"),
                     "error": js.get("error"), "scored": h is not None, "hit": h, "vague": v})
        print("%-18s %-7s conf=%-5s hit=%-5s vague=%-5s %s" % (c["id"], js.get("type"), conf, h, v, str(js.get("problem"))[:40]), flush=True)
        time.sleep(a.sleep)
    summary = {"cases": len(cases), "scored": n_scored, "hits": n_hit,
               "accuracy_on_scored": round(n_hit / n_scored, 3) if n_scored else None,
               "vague_with_high_confidence": n_vague_conf}
    summary.update(metrics(rows))
    summary["label"] = a.label
    print(json.dumps(summary, ensure_ascii=False))
    if a.out:
        json.dump({"summary": summary, "rows": rows}, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        print("saved", a.out)

if __name__ == "__main__":
    main()
