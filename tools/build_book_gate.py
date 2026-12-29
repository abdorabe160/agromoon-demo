#!/usr/bin/env python3
"""Build data/book-gate.json from data/book-reference.json.

The reference file is the book itself (crops and pest/disease entries with page
numbers). This script only maps the 28 PlantDoc class names the site's model can
output onto a book crop and entry, and verifies every mapping against the
reference before writing it. If a crop or entry disappears from the reference,
the class falls out of the gate on the next run: no code change needed.

Run: python3 tools/build_book_gate.py
"""
import json, os, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REF = os.path.join(ROOT, "data", "book-reference.json")
OUT = os.path.join(ROOT, "data", "book-gate.json")

# PlantDoc class -> (book crop, book entry). "HEALTHY" means the class is a
# healthy leaf: the crop is in the book, no disease entry is needed.
# None means the book has no such entry (or no such crop): the class is refused.
CLASS_MATCH = {
    "Apple Scab Leaf": ("التفاح", "الجرب"),
    "Apple leaf": ("التفاح", "HEALTHY"),
    "Apple rust leaf": (None, None),
    "Bell_pepper leaf": ("الفلفل", "HEALTHY"),
    "Bell_pepper leaf spot": (None, None),
    "Blueberry leaf": (None, None),
    "Cherry leaf": (None, None),
    "Corn Gray leaf spot": (None, None),
    "Corn leaf blight": (None, None),
    "Corn rust leaf": (None, None),
    "Peach leaf": ("الخوخ", "HEALTHY"),
    "Potato leaf early blight": ("البطاطس", "الندوة المبكرة البدرية"),
    "Potato leaf late blight": ("البطاطس", "الندوة المتأخرة"),
    "Raspberry leaf": (None, None),
    "Soyabean leaf": ("فول الصويا", "HEALTHY"),
    "Squash Powdery mildew leaf": ("القرع العسلى", "البياض الدقيقى"),
    "Strawberry leaf": ("الفراولة", "HEALTHY"),
    "Tomato Early blight leaf": ("الطماطم", "الندوة المبكرة البدرية"),
    "Tomato Septoria leaf spot": (None, None),
    "Tomato leaf": ("الطماطم", "HEALTHY"),
    "Tomato leaf bacterial spot": (None, None),
    "Tomato leaf late blight": ("الطماطم", "الندوة المتأخرة"),
    "Tomato leaf mosaic virus": (None, None),
    "Tomato leaf yellow virus": (None, None),
    "Tomato mold leaf": (None, None),
    "Tomato two spotted spider mites leaf": ("الطماطم", "العنكبوت الأحمر"),
    "grape leaf": ("العنب", "HEALTHY"),
    "grape leaf black rot": (None, None),
    "Cucumber downy mildew": ("الخيار", "البياض الزغبى"),
    "Cucumber gummy stem blight": ("الخيار", "لفحة الساق الصمغية"),
    "Cucumber leaf": ("الخيار", "HEALTHY"),
    # Specialist ViT classes for maize, rice, and wheat.
    "Corn___Common_Rust": (None, None),
    "Corn___Gray_Leaf_Spot": (None, None),
    "Corn___Healthy": ("الذرة الشامية", "HEALTHY"),
    "Invalid": (None, None),
    "Potato___Early_Blight": ("البطاطس", "الندوة المبكرة البدرية"),
    "Potato___Healthy": ("البطاطس", "HEALTHY"),
    "Potato___Late_Blight": ("البطاطس", "الندوة المتأخرة"),
    "Rice___Brown_Spot": (None, None),
    "Rice___Healthy": ("الأرز", "HEALTHY"),
    "Rice___Leaf_Blast": ("الأرز", "اللفحة"),
    "Wheat___Brown_Rust": (None, None),
    "Wheat___Healthy": ("القمح", "HEALTHY"),
    "Wheat___Yellow_Rust": ("القمح", "الصدأ الأصفر المخطط"),
}


def norm(s):
    return " ".join((s or "").split())


def main():
    ref = json.load(open(REF, encoding="utf-8"))
    crops = {}
    for sec in ref["sections"]:
        if sec.get("kind") != "pest":
            continue
        crops[norm(sec["crop_ar"])] = {
            "ar": norm(sec["crop_ar"]),
            "en": sec.get("crop_en", ""),
            "page": sec.get("page"),
            "entries": [{"ar": norm(e["name_ar"]), "type": e.get("type_ar", ""), "page": e["page"]}
                        for e in sec["entries"]],
        }

    labels_path = os.path.join(ROOT, "model", "plantdoc-dinov2s", "labels.json")
    labels = json.load(open(labels_path, encoding="utf-8"))["classes"]
    specialist_labels_path = os.path.join(ROOT, "model", "maize-health", "labels.json")
    specialist_labels = json.load(open(specialist_labels_path, encoding="utf-8"))["classes"]
    labels.extend(label for label in specialist_labels if label not in labels)

    class_map, dropped = {}, []
    for label in labels:
        crop, entry = CLASS_MATCH.get(label, (None, None))
        if crop is None:
            class_map[label] = None
            dropped.append((label, "not in book"))
            continue
        c = crops.get(norm(crop))
        if not c:
            class_map[label] = None
            dropped.append((label, "crop missing from reference: " + crop))
            continue
        if entry == "HEALTHY":
            class_map[label] = {"crop_ar": c["ar"], "entry_ar": None, "healthy": True,
                                "crop_page": c["page"], "entry_page": None}
            continue
        hit = [e for e in c["entries"] if norm(e["ar"]) == norm(entry)]
        if not hit:
            class_map[label] = None
            dropped.append((label, "entry missing from reference: %s / %s" % (crop, entry)))
            continue
        class_map[label] = {"crop_ar": c["ar"], "entry_ar": hit[0]["ar"], "healthy": False,
                            "crop_page": c["page"], "entry_page": hit[0]["page"], "entry_type": hit[0]["type"]}

    gate = {
        "source": ref.get("title_ar", ""),
        "generated_from": "data/book-reference.json",
        "note": "A prediction is accepted only when its crop and its disease both exist in the book. "
                "class_map[label] is null when the book does not cover that class.",
        "counts": {
            "crops": len(crops),
            "entries": sum(len(c["entries"]) for c in crops.values()),
            "accepted_classes": sum(1 for v in class_map.values() if v),
            "refused_classes": sum(1 for v in class_map.values() if not v),
        },
        "crops": sorted(crops.values(), key=lambda c: (c["page"] or 0)),
        "class_map": class_map,
    }
    json.dump(gate, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("wrote", OUT, gate["counts"])
    for label, why in dropped:
        print("  refused:", label, "-", why)


if __name__ == "__main__":
    main()
