"""Fixed PlantDoc test set (3 images per class) against a vision endpoint.

  build                 -> writes test/vision/cases-plantdoc.json (first 3 files per class, sorted)
  run URL OUT.jsonl     -> posts every case like diagnose.html does (crop label + crop_id), resumable
  score OUT.jsonl       -> top-1, top-3, abstain, confidently wrong, wrong treatment, avg latency; per group
  replay OUT.jsonl      -> re-score recorded answers through the confidence levels in data/focus.json (no model call)
  build-focus           -> writes test/vision/cases-focus-v1.json once (spec 002, research.md R2); refuses to overwrite
  --cases FILE          -> any command runs on another case file (default: the 81-image PlantDoc set)
External images are for evaluation only (constitution 1.1.0): nothing here trains or labels from them.

Images come from the PlantDoc test split (CC BY 4.0) in ~/agromoon-train/data/plantdoc/test.
"""
import hashlib, io, json, os, re, sys, time, urllib.request, uuid

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = os.path.expanduser("~/agromoon-train/data/plantdoc/test")
CASES = os.path.join(ROOT, "test/vision/cases-plantdoc.json")

# crop label = the option text in diagnose.html; family = words that make an answer correct.
CLASSES = {
    "Apple Scab Leaf": ("تفاح", ["جرب", "scab"]),
    "Apple leaf": ("تفاح", None),
    "Apple rust leaf": ("تفاح", ["صدا", "صدي", "rust"]),
    "Bell_pepper leaf": ("فلفل", None),
    "Bell_pepper leaf spot": ("فلفل", ["بكتير", "bacterial"]),
    "Blueberry leaf": ("بلوبيري", None),
    "Cherry leaf": ("كرز", None),
    "Corn Gray leaf spot": ("ذرة", ["رمادي", "gray leaf", "grey leaf", "سركوسبورا", "cercospora"]),
    "Corn leaf blight": ("ذرة", ["لفحه", "blight", "هلمنثوسبوريوم", "turcicum"]),
    "Corn rust leaf": ("ذرة", ["صدا", "صدي", "rust"]),
    "grape leaf": ("عنب", None),
    "grape leaf black rot": ("عنب", ["عفن اسود", "black rot"]),
    "Peach leaf": ("خوخ", None),
    "Potato leaf early blight": ("بطاطس", ["مبكر", "early blight", "الترناريا"]),
    "Potato leaf late blight": ("بطاطس", ["متاخر", "late blight", "فيتوفثورا"]),
    "Raspberry leaf": ("توت العليق", None),
    "Soyabean leaf": ("فول صويا", None),
    "Squash Powdery mildew leaf": ("كوسة وقرع", ["بياض دقيقي", "powdery"]),
    "Strawberry leaf": ("فراولة", None),
    "Tomato Early blight leaf": ("طماطم", ["مبكر", "early blight", "الترناريا"]),
    "Tomato Septoria leaf spot": ("طماطم", ["سبتوري", "septoria"]),
    "Tomato leaf": ("طماطم", None),
    "Tomato leaf bacterial spot": ("طماطم", ["بكتير", "bacterial"]),
    "Tomato leaf late blight": ("طماطم", ["متاخر", "late blight", "فيتوفثورا"]),
    "Tomato leaf mosaic virus": ("طماطم", ["موزاي", "موزايك", "فسيفساء", "mosaic"]),
    "Tomato leaf yellow virus": ("طماطم", ["تجعد", "curl"]),
    "Tomato mold leaf": ("طماطم", ["عفن الاوراق", "عفن ورق", "leaf mold", "كلادوسبوريوم", "فولفيا"]),
}


def norm(t):  # same folding as normAr in worker.js / diagnose.js
    t = str(t or "").lower()
    t = re.sub("[\u064B-\u0652\u0670\u0640]", "", t)
    t = re.sub("[أإآ]", "ا", t).replace("ى", "ي").replace("ة", "ه").replace("ئ", "ي").replace("ؤ", "و")
    t = re.sub(r"[^\w\u0600-\u06FF ]+", " ", t)
    return " ".join(w[2:] if w.startswith("ال") and len(w) > 4 else w for w in t.split())


def load(p):
    return json.load(open(os.path.join(ROOT, p), encoding="utf-8"))


def group(cls):
    gate = load("data/book-gate.json")["class_map"].get(cls)
    known = load("data/known-unregistered.json")["class_map"] if os.path.exists(os.path.join(ROOT, "data/known-unregistered.json")) else {}
    if CLASSES[cls][1] is None:
        return "healthy"
    if gate:
        return "book"
    return "known_unregistered" if cls in known else "uncovered"


def build():
    cases = []
    for cls in sorted(CLASSES):
        files = sorted(os.listdir(os.path.join(SRC, cls)))[:3]
        crop, fam = CLASSES[cls]
        for f in files:
            cases.append({"id": cls + "/" + f, "file": os.path.join(SRC, cls, f), "class": cls, "crop": crop,
                          "family": fam, "kind": "healthy" if fam is None else "disease"})
    json.dump(cases, open(CASES, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(cases), "cases ->", CASES)


def crop_id(label):  # diagnose.html sends the selected option's value (data/diagnose.json crop id)
    ids = [c["id"] for c in load("data/diagnose.json")["crops"] if c["label"] == label]
    assert len(ids) == 1, label
    return ids[0]


def jpeg(path):  # diagnose.html: longest edge 1024, JPEG 0.85
    from PIL import Image
    im = Image.open(path).convert("RGB")
    im.thumbnail((1024, 1024))
    b = io.BytesIO()
    im.save(b, "JPEG", quality=85)
    return b.getvalue()


def post(url, img, crop, cid, answers=None):
    b = "----agro" + uuid.uuid4().hex
    def field(k, v):
        return ("--%s\r\nContent-Disposition: form-data; name=\"%s\"\r\n\r\n%s\r\n" % (b, k, v)).encode()
    body = field("crop", crop) + field("crop_id", cid) + b"".join(field(k, v) for k, v in (answers or {}).items()) + \
        ("--%s\r\nContent-Disposition: form-data; name=\"image\"; filename=\"leaf.jpg\"\r\nContent-Type: image/jpeg\r\n\r\n" % b).encode() + \
        img + ("\r\n--%s--\r\n" % b).encode()
    req = urllib.request.Request(url, data=body, method="POST", headers={
        "Content-Type": "multipart/form-data; boundary=" + b, "Origin": "https://abdorabe160.github.io",
        "User-Agent": "Mozilla/5.0 agromoon-eval"})
    t = time.time()
    try:
        with urllib.request.urlopen(req, timeout=90) as r:
            js = json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        try:
            js = json.loads(e.read().decode())
        except Exception:
            js = {"error": "http_%d" % e.code}
    except Exception as e:
        js = {"error": str(e)[:120]}
    return js, round(time.time() - t, 2)


def run(url, out):
    done = set()
    if os.path.exists(out):
        done = {json.loads(l)["id"] for l in open(out, encoding="utf-8") if '"error"' not in l}
    f = open(out, "a", encoding="utf-8")
    for c in json.load(open(CASES, encoding="utf-8")):
        if c["id"] in done:
            continue
        js, secs = post(url, jpeg(c["file"]), c["crop"], c.get("crop_id") or crop_id(c["crop"]), c.get("answers"))
        f.write(json.dumps({"id": c["id"], "secs": secs, "resp": js}, ensure_ascii=False) + "\n")
        f.flush()
        print(c["id"][:45].ljust(46), secs, js.get("error") or (js.get("type"), js.get("problem")), flush=True)
        time.sleep(1)


def hit(c, r, top):
    if c["kind"] == "healthy":
        return r.get("type") == "healthy"
    names = [r.get("problem"), r.get("model_guess")] + ((r.get("alternatives") or []) if top == 3 else [])
    text = " | ".join(norm(n) for n in names if n)
    return any(norm(k) in text for k in c["family"])


def abstained(r):
    return r.get("type") in (None, "unknown") or bool(r.get("needs_another_photo")) or norm(r.get("problem")).startswith("مش واضح")


def known_shown(c, r):  # knownMatch() in diagnose.js: crop + alias, only when the book had no match
    if r.get("index_ok") or abstained(r) or r.get("type") == "healthy":
        return None
    text = " | ".join(norm(n) for n in (r.get("problem"), r.get("model_guess")) if n)
    for e in load("data/known-unregistered.json")["entries"]:
        crop_ok = norm(e["crop_ar"]) == norm(c["crop"]) or norm(e["crop_ar"]).split(" ")[0] == norm(c["crop"])
        if crop_ok and any(norm(a) in text for a in [e["name_ar"], e["name_ar"].split(" في ")[0]] + e.get("aliases_ar", [])):
            return e["id"]
    return None


def levels():
    return load("data/focus.json")["levels"]


def with_level(v):  # research.md R3: «غير مؤكد» below unsure_below, and then no name and no treatment
    if v.get("error") or v.get("type") == "healthy":
        return v
    if v.get("level"):  # new Worker: already applied with the uncapped model number
        return v
    # old records only have the capped number, so this overstates «غير مؤكد» (research.md R3)
    conf, lv = float(v.get("confidence") or 0), levels()
    if abstained(v) or conf < lv["unsure_below"]:
        return dict(v, type="unknown", problem="غير مؤكد", model_guess=None, alternatives=[], index_ok=False, level="unsure")
    level = "high" if conf >= lv["high"] else "medium"
    return dict(v, level=level, index_ok=bool(v.get("index_ok")) and level in lv["treatment_levels"])


def groups_of(c):
    if "problem" not in c:  # 81-image set
        return ["all", group(c["class"])]
    return ["all", "healthy" if c["kind"] == "healthy" else "in_scope", "crop:" + c["crop_id"], c["problem"],
            "background:" + c.get("background", "field")]


def score(out, transform=None):
    cases = {c["id"]: c for c in json.load(open(CASES, encoding="utf-8"))}
    rows = {}
    for l in open(out, encoding="utf-8"):
        r = json.loads(l)
        rows[r["id"]] = r  # last attempt wins
    missing = [i for i in cases if i not in rows]
    groups, order = {}, []
    high = levels()["high"]
    for cid, r in rows.items():
        if cid not in cases:
            continue
        c, v = cases[cid], r["resp"]
        if transform:
            v = transform(v)
        for g in groups_of(c):
            if g not in groups:
                order.append(g)
            groups.setdefault(g, []).append((c, dict(r, resp=v)))
    head = ["n", "top-1", "top-3", "abstain", "conf-wrong", "wrong-tx", "errors", "avg s"]
    print("group".ljust(28), " ".join(h.rjust(8) for h in head))
    fixed = ["all", "in_scope", "healthy", "book", "known_unregistered", "uncovered"]
    for g in [g for g in fixed if g in groups] + sorted(g for g in order if g not in fixed):
        xs = groups[g]
        ok = [(c, r["resp"], r["secs"]) for c, r in xs if not r["resp"].get("error")]
        n = len(ok)
        t1 = sum(hit(c, v, 1) for c, v, _ in ok)
        t3 = sum(hit(c, v, 3) for c, v, _ in ok)
        ab = sum(abstained(v) for c, v, _ in ok)
        # confidently wrong: shown as an answer with confidence >= the «عالية» threshold, not downgraded by the Worker, and wrong
        cw = sum(1 for c, v, _ in ok if not abstained(v) and not hit(c, v, 1) and v.get("level", "high") == "high" and float(v.get("confidence") or 0) >= high)
        # wrong treatment: a book match (treatment offered) on a photo that is not that problem
        wt = sum(1 for c, v, _ in ok if v.get("index_ok") and not hit(c, v, 1))
        lat = sum(t for _, _, t in ok) / max(1, n)
        pct = lambda k: ("%.1f%%" % (100 * k / max(1, n)))
        print(g.ljust(28), " ".join(x.rjust(8) for x in [str(n), pct(t1), pct(t3), str(ab), str(cw), str(wt), str(len(xs) - n), "%.2f" % lat]))
    if "problem" not in next(iter(cases.values())):
        known = load("data/known-unregistered.json")["class_map"]
        shown = [(c, known_shown(c, r["resp"])) for c, r in groups.get("all", []) if not r["resp"].get("error")]
        shown = [(c, k) for c, k in shown if k]
        right = sum(known.get(c["class"]) == k for c, k in shown)
        print("known-unregistered block shown: %d (right class %d, wrong class %d)" % (len(shown), right, len(shown) - right))
    if missing:
        print("NOT RUN:", len(missing), "cases")
    print("one image = %.1f points on the full set" % (100 / max(1, len(groups.get("all", [])))))
    return groups


def replay(out):
    print("== as recorded")
    score(out)
    print("\n== through levels (high >= %(high)s, unsure < %(unsure_below)s)" % levels())
    groups = score(out, with_level)
    rows = [(c, r["resp"]) for c, r in groups.get("all", []) if not r["resp"].get("error") and c["kind"] != "healthy"]
    for lv in ("high", "medium", "unsure"):
        xs = [(c, v) for c, v in rows if v.get("level") == lv]
        right = sum(hit(c, v, 1) for c, v in xs) if lv != "unsure" else "-"
        print("level %-7s n=%-3d right=%s" % (lv, len(xs), right))


def dhashes(path):  # 64-bit difference hash of the centre 80%, for all 8 flips/rotations
    from PIL import Image, ImageOps
    im = ImageOps.exif_transpose(Image.open(path)).convert("L")
    w, h = im.size
    im = im.crop((w // 10, h // 10, w - w // 10, h - h // 10))
    out = []
    for t in range(8):
        x = im.rotate(90 * (t % 4), expand=True)
        x = ImageOps.mirror(x) if t >= 4 else x
        px = list(x.resize((9, 8)).getdata())
        out.append(sum(1 << i for i in range(64) if px[(i // 8) * 9 + i % 8] > px[(i // 8) * 9 + i % 8 + 1]))
    return out


def near(a, b, limit=10):
    return min(bin(x ^ b[0]).count("1") for x in a) <= limit


FOCUS_CASES = os.path.join(ROOT, "test/vision/cases-focus-v1.json")
DATA = os.path.expanduser("~/agromoon-train/data")
LICENCE = "CC BY 4.0"  # every source used here; cucumber_bd checked on Mendeley y6d3z6f8z9 v1 (2026-12-24)
# lemon_bd «Spider Mites» is ~6 leaves shot 8-40 times each (checked on a contact sheet of all 114): one file per leaf.
ONLY = {"lemon_bd:Spider Mites": ['00000-of-00001_1_223.jpg', '00000-of-00001_1_224.jpg', '00000-of-00001_1_226.jpg', '00000-of-00001_1_243.jpg', '00000-of-00001_1_244.jpg', '00000-of-00001_1_248.jpg']}
PLAIN = {"lemon_bd", "mixed_bd"}  # leaves shot on cloth / black board, not in the field; tagged and reported apart
# Not photos of a plant (found on the contact sheet before any run). Dropped by image type, never by how the disease looks.
EXCLUDE = {
    "plantdoc/Tomato Early blight leaf/039b47d574bc4bb8a14259a1cd96a741.jpg": "slide with text",
    "plantdoc/Tomato leaf yellow virus/glyphosate.jpg": "3-panel collage",
    "plantdoc/Tomato leaf yellow virus/tylcv-seminar-1-638.jpg": "title slide",
    "plantdoc/Bell_pepper leaf spot/01.jpg": "infographic",
}


def class_dir(spec):
    ds, _, name = spec.partition(":")
    return ds, name, (os.path.join(DATA, "plantdoc/test", name) if ds == "plantdoc" else os.path.join(DATA, "broad", ds, name))


def build_focus(per=10):
    assert not os.path.exists(FOCUS_CASES), "frozen: %s exists; make a new version instead" % FOCUS_CASES
    focus = load("data/focus.json")
    labels = {c["id"]: c["label"] for c in load("data/diagnose.json")["crops"]}
    targets = [(p["id"], p["crop_id"], p["eval_classes"], p["match"], "disease") for p in focus["problems"]]
    targets += [("healthy-" + k, k, v, None, "healthy") for k, v in focus["healthy"].items()]
    cases, seen = [], set()
    print("%-28s %s" % ("problem", "images (sources)"))
    for pid, cid, specs, match, kind in targets:
        picked, used = [], {}
        for spec in specs:
            ds, name, d = class_dir(spec)
            files = sorted(f for f in os.listdir(d) if f.lower().endswith((".jpg", ".jpeg", ".png"))) if os.path.isdir(d) else []
            files = ONLY.get(spec, files)
            stride = max(1, len(files) // per)  # spread over the class: neighbours are often re-shots of one leaf
            for f in files[::stride] + [f for i, f in enumerate(files) if i % stride]:
                if len(picked) >= per:
                    break
                path = os.path.join(d, f)
                if "%s/%s/%s" % (ds, name, f) in EXCLUDE:
                    continue
                sha1 = hashlib.sha1(open(path, "rb").read()).hexdigest()
                if sha1 in seen:
                    continue
                h = dhashes(path)
                if any(near(h, q["_h"]) for q in picked):
                    continue
                seen.add(sha1)
                used[ds] = used.get(ds, 0) + 1
                picked.append({"id": "%s/%s/%s" % (ds, name, f), "file": path, "crop": labels[cid], "crop_id": cid,
                               "problem": pid, "kind": kind, "family": match, "dataset": ds, "class": name,
                               "licence": LICENCE, "background": "plain" if ds in PLAIN else "field", "sha1": sha1, "dhash": "%016x" % h[0], "_h": h})
            if len(picked) >= per:
                break
        print("%-28s %2d  %s" % (pid, len(picked), ", ".join("%s %d" % kv for kv in used.items()) or "GAP: no images"))
        cases += picked
    for c in cases:
        del c["_h"]
    json.dump(cases, open(FOCUS_CASES, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(cases), "cases ->", FOCUS_CASES)



HOLDOUT = os.path.join(ROOT, "test/vision/cases-holdout-plantdoc.json")

def build_holdout():
    # files[3]: build() takes the first 3 per class, so this file was never in a run or in any tuning decision.
    assert not os.path.exists(HOLDOUT), "frozen: %s exists" % HOLDOUT
    cases = []
    for cls in sorted(CLASSES):
        d = os.path.join(SRC, cls)
        files = sorted(os.listdir(d))
        if len(files) <= 3:
            continue
        crop, fam = CLASSES[cls]
        f = files[3]
        cases.append({"id": cls + "/" + f, "file": os.path.join(d, f), "class": cls, "crop": crop,
            "family": fam, "kind": "healthy" if fam is None else "disease"})
    json.dump(cases, open(HOLDOUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(len(cases), "held-out ->", HOLDOUT)
    for c in cases:
        print("  ", c["id"])

if __name__ == "__main__":
    if "--cases" in sys.argv:
        i = sys.argv.index("--cases")
        CASES = os.path.abspath(sys.argv[i + 1])
        del sys.argv[i:i + 2]
    cmd = sys.argv[1]
    if cmd == "build-focus":
        build_focus()
    elif cmd == "replay":
        replay(sys.argv[2])
    elif cmd == "build-holdout":
        build_holdout()
    elif cmd == "build":
        build()
    elif cmd == "run":
        run(sys.argv[2], sys.argv[3])
    elif cmd == "score":
        score(sys.argv[2])
