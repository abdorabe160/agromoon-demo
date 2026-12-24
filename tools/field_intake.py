#!/usr/bin/env python3
"""Private intake for confirmed Egyptian field photos (spec 002 US4, research.md R5, data-model.md FieldRecord).

The field dir lives outside the repository: $AGROMOON_FIELD_DIR, default ~/agromoon-field.
  images/<sha256>.jpg   re-encoded with no EXIF (no GPS, no device)
  records.jsonl         append-only, one line per version
  exports/              frozen case files for test/vision/plantdoc-eval.py --cases

  add IMAGE --crop ID --problem NAME --date D --gov G --confirmed-by WHO --method M --consent-by WHO --consent-date D --consent-scope S [--part --onset --weather --source]
  correct ID [--problem --part --onset --weather --date --gov --confirmed-by --method]
  export N       -> exports/cases-field-vN.json (eval split only, latest version of each photo)
  --self-test
"""
import argparse, datetime, hashlib, io, json, os, re, sys, tempfile
from PIL import Image, ImageOps

ROOT = os.path.realpath(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from sync_guide_index import crop_lists, load  # noqa: E402

ANSWERS = {"part": {"", "leaves", "stem", "fruit", "roots"}, "onset": {"", "days", "week", "weeks"},
           "weather": {"", "humid", "hot_dry", "mild", "cold"}}
METHODS = {"field_visit", "lab", "agronomist_photo_review"}
SCOPES = {"eval", "eval+improve"}
_lists = None


def field_dir(d=None):
    d = os.path.realpath(os.path.expanduser(d or os.environ.get("AGROMOON_FIELD_DIR") or "~/agromoon-field"))
    if d == ROOT or d.startswith(ROOT + os.sep):
        raise ValueError("field dir must be outside the repository: " + d)
    return d


def labels(crop_id):
    global _lists
    _lists = _lists or crop_lists()[0]
    if crop_id not in _lists:
        raise ValueError("crop has no book entries: " + crop_id)
    return set(_lists[crop_id]["book"]) | set(_lists[crop_id]["known"]) | {"healthy"}


def check(r):
    if r["problem_ar"] not in labels(r["crop_id"]):
        raise ValueError("problem_ar must be a book or known name for %s, or healthy: %s" % (r["crop_id"], r["problem_ar"]))
    for k, ok in ANSWERS.items():
        if r[k] not in ok:
            raise ValueError("bad %s: %s" % (k, r[k]))
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", r["date"] or ""):
        raise ValueError("date must be YYYY-MM-DD")
    if not r["governorate"] or not r["confirmed_by"]:
        raise ValueError("governorate and confirmed_by are required")
    if r["method"] not in METHODS:
        raise ValueError("method must be one of " + ", ".join(sorted(METHODS)))
    c = r.get("consent") or {}
    if not c.get("by") or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", c.get("date") or "") or c.get("scope") not in SCOPES:
        raise ValueError("consent {by, date, scope in eval|eval+improve} is required")


def strip(path):
    """Re-encode so no EXIF (GPS, device) survives; orientation is applied to the pixels first."""
    im = ImageOps.exif_transpose(Image.open(path)).convert("RGB")
    buf = io.BytesIO()
    im.save(buf, "JPEG", quality=92)
    return buf.getvalue()


def records(d):
    p = os.path.join(d, "records.jsonl")
    return [json.loads(l) for l in open(p, encoding="utf-8")] if os.path.exists(p) else []


def append(d, r):
    with open(os.path.join(d, "records.jsonl"), "a", encoding="utf-8") as f:
        f.write(json.dumps(r, ensure_ascii=False) + "\n")


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds")


def add(d, image, **f):
    d = field_dir(d)
    r = {"crop_id": f["crop_id"], "problem_ar": f["problem_ar"], "part": f.get("part", ""), "onset": f.get("onset", ""),
         "weather": f.get("weather", ""), "date": f.get("date"), "governorate": f.get("governorate"),
         "confirmed_by": f.get("confirmed_by"), "method": f.get("method"), "consent": f.get("consent"),
         "source": f.get("source", "")}
    check(r)
    data = strip(image)
    sha = hashlib.sha256(data).hexdigest()
    if any(x["sha256"] == sha for x in records(d)):
        raise ValueError("duplicate photo: " + sha[:12])
    # even first hex digit -> eval; odd -> improve, but only when consent allows it
    split = "eval" if int(sha[0], 16) % 2 == 0 or r["consent"]["scope"] != "eval+improve" else "improve"
    os.makedirs(os.path.join(d, "images"), exist_ok=True)
    with open(os.path.join(d, "images", sha + ".jpg"), "xb") as out:
        out.write(data)
    r = dict(id=sha[:12], version=1, prev=None, sha256=sha, **r, split=split, added_at=now())
    append(d, r)
    return r


def latest(d):
    out = {}
    for r in records(d):
        out[r["id"]] = r
    return out


def correct(d, rid, **changes):
    """A correction is a new version; old lines stay. shortcut: consent and split can't change here (a photo never moves split)."""
    d = field_dir(d)
    old = latest(d).get(rid)
    if not old:
        raise ValueError("no record " + rid)
    bad = set(changes) - {"problem_ar", "part", "onset", "weather", "date", "governorate", "confirmed_by", "method"}
    if bad:
        raise ValueError("can't change: " + ", ".join(sorted(bad)))
    r = dict(old, **{k: v for k, v in changes.items() if v is not None})
    check(r)
    r.update(version=old["version"] + 1, prev=old["version"], added_at=now())
    append(d, r)
    return r


def export(d, n):
    d = field_dir(d)
    out = os.path.join(d, "exports", "cases-field-v%d.json" % n)
    if os.path.exists(out):
        raise ValueError("refusing to overwrite " + out)
    labels_ar = {c["id"]: c["label"] for c in load("data/diagnose.json")["crops"]}
    cases = []
    for r in latest(d).values():
        if r["split"] != "eval":
            continue
        healthy = r["problem_ar"] == "healthy"
        cases.append({"id": "field/%s/v%d" % (r["id"], r["version"]), "file": os.path.join(d, "images", r["sha256"] + ".jpg"),
                      "crop": labels_ar[r["crop_id"]], "crop_id": r["crop_id"],
                      "problem": ("healthy-" + r["crop_id"]) if healthy else r["problem_ar"],
                      "kind": "healthy" if healthy else "disease", "family": None if healthy else [r["problem_ar"]],
                      "answers": {k: r[k] for k in ANSWERS if r[k]}, "dataset": "field", "background": "field",
                      "method": r["method"]})
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "x", encoding="utf-8") as f:
        json.dump(cases, f, ensure_ascii=False, indent=1)
    os.chmod(out, 0o444)
    return out, cases


def self_test():
    import random
    t = tempfile.mkdtemp(prefix="agromoon-field-test-")
    d, src = os.path.join(t, "field"), os.path.join(t, "src")
    os.makedirs(src)
    ok = dict(crop_id="tomato", problem_ar="الندوة المتأخرة", part="leaves", onset="week", weather="humid", date="2026-12-20",
              governorate="البحيرة", confirmed_by="م. اختبار", method="field_visit",
              consent={"by": "مزارع اختبار", "date": "2026-12-20", "scope": "eval+improve"})

    def photo(i, gps=False):
        p = os.path.join(src, "%d.jpg" % i)
        im = Image.frombytes("RGB", (64, 48), random.Random(i).randbytes(64 * 48 * 3))
        ex = Image.Exif()
        if gps:
            ex[0x010F] = "PhoneMaker"
            ex[0x8825] = {1: "N", 2: (30.0, 2.0, 0.0), 3: "E", 4: (31.0, 14.0, 0.0)}
        im.save(p, "JPEG", exif=ex)
        return p

    def refused(fn, *a, **k):
        try:
            fn(*a, **k)
        except ValueError:
            return True
        return False

    g = photo(0, gps=True)
    assert Image.open(g).getexif().get_ifd(0x8825), "test photo should carry GPS"
    r1 = add(d, g, **ok)
    stored = os.path.join(d, "images", r1["sha256"] + ".jpg")
    assert not Image.open(stored).getexif() and b"Exif" not in open(stored, "rb").read(), "EXIF left in stored photo"
    assert refused(add, d, g, **ok), "duplicate accepted"
    assert refused(add, d, photo(1), **dict(ok, consent=None)), "missing consent accepted"
    assert refused(add, d, photo(1), **dict(ok, consent=dict(ok["consent"], by=""))), "consent without a name accepted"
    assert refused(add, d, photo(1), **dict(ok, consent=dict(ok["consent"], scope="train"))), "unknown consent scope accepted"
    assert refused(add, d, photo(2), **dict(ok, confirmed_by="")), "missing confirmer accepted"
    assert refused(add, d, photo(3), **dict(ok, problem_ar="مرض من الخيال")), "unknown label accepted"
    assert refused(add, d, photo(4), **dict(ok, weather="snow")), "bad answer accepted"
    assert refused(field_dir, ROOT) and refused(field_dir, os.path.join(ROOT, "data")), "repo dir accepted"
    r2 = correct(d, r1["id"], problem_ar="الندوة المبكرة البدرية", method="lab")
    lines = [x for x in records(d) if x["id"] == r1["id"]]
    assert [x["version"] for x in lines] == [1, 2] and lines[0]["problem_ar"] == "الندوة المتأخرة" and r2["prev"] == 1
    assert refused(correct, d, r1["id"], split="improve"), "split change accepted"
    splits = {}
    for i in range(10, 40):  # enough photos to land in both splits; "eval"-only consent never goes to improve
        r = add(d, photo(i), **dict(ok, consent=dict(ok["consent"], scope="eval")) if i % 5 == 0 else ok)
        assert r["split"] == ("eval" if int(r["sha256"][0], 16) % 2 == 0 or i % 5 == 0 else "improve")
        splits[r["split"]] = splits.get(r["split"], 0) + 1
    assert splits.get("eval") and splits.get("improve"), splits
    out, cases = export(d, 1)
    evals = {r["id"] for r in latest(d).values() if r["split"] == "eval"}
    assert {c["id"].split("/")[1] for c in cases} == evals, "export is not exactly the eval split"
    assert all(c["file"].startswith(d) for c in cases) and refused(export, d, 1), "export overwrite accepted"
    print("self-test OK:", len(records(d)), "records,", splits, "->", len(cases), "eval cases in", t)


def main():
    if "--self-test" in sys.argv:
        return self_test()
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dir")
    sub = ap.add_subparsers(dest="cmd", required=True)
    a = sub.add_parser("add")
    a.add_argument("image")
    c = sub.add_parser("correct")
    c.add_argument("id")
    for p in (a, c):
        p.add_argument("--problem")
        for k in ("part", "onset", "weather"):
            p.add_argument("--" + k, choices=sorted(ANSWERS[k] - {""}))
        p.add_argument("--date"); p.add_argument("--gov"); p.add_argument("--confirmed-by"); p.add_argument("--method", choices=sorted(METHODS))
    a.add_argument("--crop", required=True)
    a.add_argument("--consent-by"); a.add_argument("--consent-date"); a.add_argument("--consent-scope", choices=sorted(SCOPES))
    a.add_argument("--source", default="")
    e = sub.add_parser("export")
    e.add_argument("n", type=int)
    x = ap.parse_args()
    try:
        if x.cmd == "add":
            r = add(x.dir, x.image, crop_id=x.crop, problem_ar=x.problem, part=x.part or "", onset=x.onset or "",
                    weather=x.weather or "", date=x.date, governorate=x.gov, confirmed_by=x.confirmed_by, method=x.method,
                    consent={"by": x.consent_by, "date": x.consent_date, "scope": x.consent_scope} if x.consent_by else None,
                    source=x.source)
            print("added", r["id"], "split", r["split"])
        elif x.cmd == "correct":
            r = correct(x.dir, x.id, problem_ar=x.problem, part=x.part, onset=x.onset, weather=x.weather, date=x.date,
                        governorate=x.gov, confirmed_by=x.confirmed_by, method=x.method)
            print("corrected", r["id"], "-> version", r["version"])
        else:
            out, cases = export(x.dir, x.n)
            print("exported", len(cases), "eval cases to", out)
    except ValueError as err:
        sys.exit("refused: %s" % err)


if __name__ == "__main__":
    main()
