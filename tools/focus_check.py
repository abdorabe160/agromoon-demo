"""Validate data/focus.json (spec 002, data-model.md FocusProblem) against the book and the known-disease file.
Run: python3 tools/focus_check.py   -> prints OK or fails on the first broken rule.
"""
import json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
from sync_guide_index import crop_lists  # noqa: E402

CROPS = {"tomato", "potato", "cucumber", "pepper", "citrus"}
PARTS = {"leaves", "stem", "fruit", "roots"}
WEATHER = {"humid", "hot_dry", "mild", "cold"}
DATA = os.path.expanduser("~/agromoon-train/data")
DIRS = {"plantdoc": DATA + "/plantdoc/test"}  # other datasets live in DATA/broad/<name>


def load(rel):
    return json.load(open(os.path.join(ROOT, rel), encoding="utf-8"))


def check():
    focus, lists = load("data/focus.json"), crop_lists()[0]
    treat, known = load("data/treatments.json")["entries"], load("data/known-unregistered.json")["entries"]
    page_ids = {c["id"] for c in load("data/diagnose.json")["crops"]}
    lv = focus["levels"]
    assert 0 < lv["unsure_below"] < lv["high"] <= 1, lv
    assert set(focus["healthy"]) == CROPS, focus["healthy"].keys()
    probs = {p["id"]: p for p in focus["problems"]}
    assert len(probs) == len(focus["problems"]) and 10 <= len(probs) <= 15, len(probs)
    for p in probs.values():
        pid, cid = p["id"], p["crop_id"]
        assert cid in CROPS and cid in page_ids and cid in lists, (pid, cid)
        assert p["names_ar"] and p["match"] and p["name_en"], pid
        assert p["impact_sources"] and all(u.startswith("https://") for u in p["impact_sources"]), pid
        book = [n for n in p["names_ar"] if n in lists[cid]["book"]]
        if not p["pending"]:
            for n in p["names_ar"]:
                assert n in book or (n in lists[cid]["known"] and any(k["name_ar"] == n for k in known)), (pid, n)
        assert len(p["book_pages"]) == len(book), (pid, p["book_pages"], book)
        for n, page in zip(book, p["book_pages"]):  # the page printed for that name on one of the crop's book crops
            pages = {e.get("pdf_page") or e.get("page") for e in treat if e["disease"] == n and e["crop"] == cid}
            assert page in pages, (pid, n, page, pages)
        for o in p["lookalikes"]:
            assert o in probs and probs[o]["crop_id"] == cid and pid in probs[o]["lookalikes"], (pid, o)
        assert set(p.get("parts", [])) <= PARTS and set(p.get("weather_favours", [])) | set(p.get("weather_against", [])) <= WEATHER, pid
        assert not set(p.get("weather_favours", [])) & set(p.get("weather_against", [])), pid
        if p.get("weather_favours") or p.get("weather_against") or p.get("parts") or p.get("weather_ar"):
            assert p.get("rule_sources") and all(u.startswith("https://") for u in p["rule_sources"]), (pid, "rule needs a source")
        for h in p.get("hints", []):
            assert h.get("ar") and str(h.get("source", "")).startswith("https://"), (pid, h)
    for cls in [c for p in probs.values() for c in p["eval_classes"]] + [c for v in focus["healthy"].values() for c in v]:
        ds, _, name = cls.partition(":")
        assert ds and name, cls
        if os.path.isdir(DATA):  # local data only; skipped where the image sets are not present
            d = os.path.join(DIRS.get(ds, os.path.join(DATA, "broad", ds)), name)
            assert os.path.isdir(d) or ds == "cucumber_bd", ("missing class dir", d)
    return probs


if __name__ == "__main__":
    probs = check()
    gaps = [p for p in probs if not probs[p]["eval_classes"]]
    print("OK:", len(probs), "focus problems;", sum(probs[p]["pending"] for p in probs), "pending; no eval images:", ", ".join(gaps))
