#!/usr/bin/env python3
"""بيربط مقاطع الصوت بالـ id في الـ HTML نفسه: data-clip="index-17" أو data-clip="index-17,index-18".

الفكرة: المقطع بيتعلق بالعنصر وبترتيب الجملة جواه، مش بنص الجملة. أي تعديل في
الكلام بعد كده مش بيكسر الصوت بصمت، وtools/check-audio.py بيفشل لو الجملة
اتغيّرت والمقطع بقى بيقول حاجة تانية.

الاستخدام:
  python3 tools/bind-audio.py            # يكتب الـ data-clip في الصفحات
  python3 tools/bind-audio.py --dry-run  # يقول هيعمل إيه من غير كتابة
"""
import io
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib.util

spec = importlib.util.spec_from_file_location(
    "checkaudio", os.path.join(os.path.dirname(os.path.abspath(__file__)), "check-audio.py"))
checkaudio = importlib.util.module_from_spec(spec)
spec.loader.exec_module(checkaudio)

ROOT = checkaudio.ROOT


def offset_of(lines, pos):
    line, col = pos
    return sum(len(x) + 1 for x in lines[:line - 1]) + col


def bind_page(page, recorded, dry=False):
    path = os.path.join(ROOT, page)
    src = io.open(path, encoding="utf-8").read()
    lines = src.split("\n")

    tree = checkaudio.Tree()
    tree.feed(src)
    els = []
    checkaudio.collect(tree.root, els)

    inserts = []      # (offset, length_to_replace, text)
    bound = skipped = 0
    for el in els:
        if checkaudio.skip(el) or el.tag == "th":
            continue
        if "dx-top" in checkaudio.classes(el) and el.tag == "li":
            continue
        if el.parent is not None and "contact-lines" in checkaudio.classes(el.parent):
            continue
        text = checkaudio.build_text(el)
        if not text:
            continue
        sents = checkaudio.split_sentences(text)
        if not sents:
            continue
        ids = []
        for s, e in sents:
            body = text[s:e].strip()
            ids.append(next((k for k, v in recorded.items() if v == body), None))
        if not any(ids):
            skipped += 1
            continue
        value = ",".join(i or "" for i in ids)
        start = offset_of(lines, el.pos)
        tag_end = src.index(">", start)
        head = src[start:tag_end]
        existing = re.search(r'\s+data-clip="[^"]*"', head)
        if existing:
            inserts.append((start + existing.start(), existing.end() - existing.start(),
                            ' data-clip="%s"' % value))
        else:
            name_end = start + 1 + len(el.tag)
            inserts.append((name_end, 0, ' data-clip="%s"' % value))
        bound += 1

    for off, ln, txt in sorted(inserts, reverse=True):
        src = src[:off] + txt + src[off + ln:]
    if not dry and inserts:
        io.open(path, "w", encoding="utf-8").write(src)
    return bound, skipped


def main():
    dry = "--dry-run" in sys.argv
    recorded = checkaudio.load_clips()
    total_b = total_s = 0
    for page in checkaudio.PAGES:
        b, s = bind_page(page, recorded, dry)
        total_b += b
        total_s += s
        print("%-42s عناصر مربوطة %3d · بدون صوت %3d" % (page, b, s))
    print("%-42s %3d / %3d" % ("الإجمالي", total_b, total_b + total_s))
    return 0


if __name__ == "__main__":
    sys.exit(main())
