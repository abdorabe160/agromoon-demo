"""Fixed PlantDoc test set (3 images per class) against a vision endpoint.

  build                 -> writes test/vision/cases-plantdoc.json (first 3 files per class, sorted)
  run URL OUT.jsonl     -> posts every case like diagnose.html does (crop label + crop_id), resumable
  score OUT.jsonl       -> top-1, top-3, abstain, avg latency; overall and per coverage group

Images come from the PlantDoc test split (CC BY 4.0) in ~/agromoon-train/data/plantdoc/test.
"""
import io, json, os, re, sys, time, urllib.request, uuid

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


def post(url, img, crop, cid):
    b = "----agro" + uuid.uuid4().hex
    def field(k, v):
        return ("--%s\r\nContent-Disposition: form-data; name=\"%s\"\r\n\r\n%s\r\n" % (b, k, v)).encode()
    body = field("crop", crop) + field("crop_id", cid) + \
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
        js, secs = post(url, jpeg(c["file"]), c["crop"], crop_id(c["crop"]))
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


def score(out):
    cases = {c["id"]: c for c in json.load(open(CASES, encoding="utf-8"))}
    rows = {}
    for l in open(out, encoding="utf-8"):
        r = json.loads(l)
        rows[r["id"]] = r  # last attempt wins
    groups = {}
    for cid, r in rows.items():
        c = cases[cid]
        for g in ("all", group(c["class"])):
            groups.setdefault(g, []).append((c, r))
    print("group".ljust(20), "n".rjust(3), "top-1".rjust(7), "top-3".rjust(7), "abstain".rjust(8), "errors".rjust(7), "avg s".rjust(6))
    for g in ("all", "book", "known_unregistered", "uncovered", "healthy"):
        xs = groups.get(g, [])
        ok = [(c, r) for c, r in xs if not r["resp"].get("error")]
        if not xs:
            continue
        t1 = sum(hit(c, r["resp"], 1) for c, r in ok)
        t3 = sum(hit(c, r["resp"], 3) for c, r in ok)
        ab = sum(abstained(r["resp"]) for c, r in ok)
        n = len(ok)
        lat = sum(r["secs"] for c, r in ok) / max(1, n)
        print(g.ljust(20), str(n).rjust(3), ("%.1f%%" % (100 * t1 / max(1, n))).rjust(7), ("%.1f%%" % (100 * t3 / max(1, n))).rjust(7),
              str(ab).rjust(8), str(len(xs) - n).rjust(7), ("%.2f" % lat).rjust(6))
    known = load("data/known-unregistered.json")["class_map"]
    shown = [(c, r, known_shown(c, r["resp"])) for c, r in (groups.get("all") or []) if not r["resp"].get("error")]
    shown = [(c, k) for c, r, k in shown if k]
    right = sum(known.get(c["class"]) == k for c, k in shown)
    print("known-unregistered block shown: %d (right class %d, wrong class %d)" % (len(shown), right, len(shown) - right))
    for c, k in shown:
        if known.get(c["class"]) != k:
            print("  wrong:", c["id"], "->", k)
    print("one image = %.1f points on the full set" % (100 / max(1, len(groups.get("all", [])))))


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "build":
        build()
    elif cmd == "run":
        run(sys.argv[2], sys.argv[3])
    elif cmd == "score":
        score(sys.argv[2])
