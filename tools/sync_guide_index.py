"""Rebuild CROP_LISTS + CROP_IDS in worker/worker.js (spec 001-book-aware-candidates, data-model.md).

CROP_LISTS: page crop id (data/diagnose.json) -> {book: names in the 2025 book for its book crops,
known: data/known-unregistered.json names for the same crops}. Crops with no book names are left out.
CROP_IDS: page label -> page crop id, for clients that send only the label.

BOOK_ONLY lists book diseases (data/book-reference.json) the site has no treatment row for. Each one drops out
automatically once treatments.json has the same crop + name. Entries that exist in treatments.json under a
different spelling (الإحفار/الحفار, الأشنات/الأشنة, المانجو/الماجنو ...) are deliberately not here.
Run: python3 tools/sync_guide_index.py
"""
import json, os, re

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# (crop key as in treatments.json, name as printed in the book, book page). Empty since round 39 (2026-12-24):
# - the 9 verified rows are in treatments.json now.
# - dropped after the visual check (book-reference.json puts them under the wrong crop): اللفت ص117 (= الجزر)،
#   البسلة ص170 (= اللوبيا)، المشمش ص260 (= الخوخ)، الموز ص261 (= المشمش).
# - not added until a page check: قصب السكر/عفن الجذور ص53، الطماطم/دودة اللوز الأمريكية ص72.
BOOK_ONLY = []


def norm(t):  # same folding as normAr in worker.js
    t = re.sub("[\u064B-\u0652\u0640]", "", str(t or "")).lower()
    t = re.sub("[أإآ]", "ا", t).replace("ى", "ي").replace("ة", "ه")
    return " ".join(w[2:] if w.startswith("ال") and len(w) > 4 else w for w in re.sub(r"[^\w\u0600-\u06FF ]+", " ", t).split())


# Page ids whose book crop is not found by the treatments' own id (research.md R2).
OVERRIDES = {
    "beet": ["بنجر السكر"], "sweetpotato": ["البطاطا"], "commonbean": ["الفاصوليا"], "palm": ["النخيل"],
    "squash": ["الكوسة", "القرع العسلى"],
    "melon": ["الشمام"],  # treatments id "melon" is بطيخ اللب (seed watermelon), not الشمام
    "cucumber": ["الخيار", "الكانتالوب"],  # page label is «خيار وكنتالوب»
}
MAX_NAMES = 40


def load(rel):
    return json.load(open(os.path.join(ROOT, rel), encoding="utf-8"))


def build():
    index = {}
    for e in json.load(open(os.path.join(ROOT, "data/treatments.json"), encoding="utf-8"))["entries"]:
        lst = index.setdefault(e["crop_ar"], [])
        if e["disease"] not in lst:
            lst.append(e["disease"])
    book = {(norm(s["crop_ar"]), norm(x["name_ar"])): x["page"]
            for s in json.load(open(os.path.join(ROOT, "data/book-reference.json"), encoding="utf-8"))["sections"] for x in s["entries"]}
    for crop, name, page in BOOK_ONLY:
        assert book.get((norm(crop), norm(name))) == page, (crop, name, page)  # must be in the book on that page
        assert crop in index, crop
        if norm(name) not in {norm(d) for d in index[crop]}:
            index[crop].append(name)
    return index


def crop_lists():
    index = build()
    treat = load("data/treatments.json")["entries"]
    known = load("data/known-unregistered.json")["entries"]
    names_by_crop = {}
    for e in treat:
        names_by_crop.setdefault(e["crop_ar"], set()).add(e["disease"])
    lists, ids = {}, {}
    for c in load("data/diagnose.json")["crops"]:
        ids[c["label"]] = c["id"]
        crops = OVERRIDES.get(c["id"]) or sorted({e["crop_ar"] for e in treat if e["crop"] == c["id"]})
        book, seen = [], set()
        for cr in crops:
            assert cr in index, (c["id"], cr)
            for n in index[cr]:
                if norm(n) not in seen:
                    seen.add(norm(n)); book.append(n)
        if not book:
            continue
        kn = []
        for k in known:
            if k["crop_ar"] in crops and norm(k["name_ar"]) not in seen:
                seen.add(norm(k["name_ar"])); kn.append(k["name_ar"])
        for n in book:  # every book name is in treatments.json (or BOOK_ONLY, page-checked) for one of these crops
            assert any(n in names_by_crop.get(cr, ()) for cr in crops) or any(n == b[1] for b in BOOK_ONLY), (c["id"], n)
        assert len(book) + len(kn) <= MAX_NAMES, (c["id"], len(book) + len(kn))
        lists[c["id"]] = {"book": book, "known": kn}
    used = {k["crop_ar"] for k in known}
    assert used <= {cr for cid in lists for cr in (OVERRIDES.get(cid) or [e["crop_ar"] for e in treat if e["crop"] == cid])}, used
    return lists, ids


def focus_block():
    """FOCUS for worker.js (spec 002): sourced look-alike hints per page crop id (pending problems left out) + levels."""
    f = load("data/focus.json")
    hints, weather, rules = {}, {}, {}
    for p in f["problems"]:
        if p["pending"]:
            continue
        label = "أكاروس الموالح" if p["id"] == "citrus-mites" else p["names_ar"][0]
        hints.setdefault(p["crop_id"], []).extend(label + ": " + h["ar"] for h in p.get("hints", []))
        if p.get("weather_ar"):
            weather.setdefault(p["crop_id"], []).append(label + ": " + p["weather_ar"])
        rules.setdefault(p["crop_id"], []).append({"id": p["id"], "names": p["names_ar"], "lookalikes": p["lookalikes"],
                                                   "favours": p.get("weather_favours", []), "against": p.get("weather_against", [])})
    return {"hints": hints, "weather": weather, "rules": rules,
            "levels": {k: f["levels"][k] for k in ("high", "unsure_below", "treatment_levels")}}


SIGN_MAX = 100  # characters per sign, cut at a word


def signs(lists):
    """SIGNS for worker.js: page crop id -> {candidate name: its first sign}. Book names from data/disease-knowledge.json
    (same crop + name), known names from data/known-unregistered.json. No matching entry = no sign, never a guess."""
    treat, out = load("data/treatments.json")["entries"], {}
    know = {(norm(e["crop_ar"]), norm(e["disease_ar"])): e["signs"] for e in load("data/disease-knowledge.json")["entries"]}
    know.update({(norm(e["crop_ar"]), norm(e["name_ar"])): e["signs_ar"] for e in load("data/known-unregistered.json")["entries"]})
    for cid, l in lists.items():
        crops = OVERRIDES.get(cid) or sorted({e["crop_ar"] for e in treat if e["crop"] == cid})
        for n in l["book"] + l["known"]:
            found = next((know[k] for k in ((norm(c), norm(n)) for c in crops) if know.get(k)), None)
            if found:
                t = found[0]
                out.setdefault(cid, {})[n] = t if len(t) <= SIGN_MAX else t[:SIGN_MAX].rsplit(" ", 1)[0] + "…"
    return out


if __name__ == "__main__":
    path = os.path.join(ROOT, "worker/worker.js")
    src = open(path, encoding="utf-8").read()
    lists, ids = crop_lists()
    sg = signs(lists)
    dump = lambda o: json.dumps(o, ensure_ascii=False, separators=(",", ":"))
    block = "const CROP_LISTS = " + dump(lists) + ";\nconst CROP_IDS = " + dump(ids) + ";\nconst FOCUS = " + dump(focus_block()) + ";\nconst SIGNS = " + dump(sg) + ";\n"
    new, k = re.subn(r"const (GUIDE_INDEX|CROP_LISTS) = \{.*?\};\n(const CROP_IDS = \{.*?\};\n)?(const FOCUS = \{.*?\};\n)?(const SIGNS = \{.*?\};\n)?", lambda m: block, src, count=1)
    assert k == 1
    open(path, "w", encoding="utf-8").write(new)
    print("CROP_LISTS:", len(lists), "page crops,", sum(len(v["book"]) for v in lists.values()), "book names,",
          sum(len(v["known"]) for v in lists.values()), "known names; CROP_IDS:", len(ids), "labels; SIGNS:", sum(len(v) for v in sg.values()))
