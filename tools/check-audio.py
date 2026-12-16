#!/usr/bin/env python3
"""فحص تغطية الصوت في صفحات أجرو مون.

بيقرا صفحات HTML، ويقسّم الكلام لنفس الجمل اللي speak.js بيقسّمها،
ويقول لكل جملة: لها مقطع مربوط بالـ id ولا لأ.

الاستخدام:
  python3 tools/check-audio.py            # تقرير
  python3 tools/check-audio.py --json     # نفس التقرير JSON
"""
import json
import os
import re
import sys
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

PAGES = ["index.html", "products.html", "about.html", "contact.html", "diagnose.html"] + [
    "products/" + f for f in sorted(os.listdir(os.path.join(ROOT, "products")))
    if f.endswith(".html")
]

TAP_SEL = ["h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "td", "dt", "dd",
           "blockquote", "figcaption", "div.hero-facts", "div#dx-result .eyebrow"]

BLOCK = set("ADDRESS ARTICLE ASIDE BLOCKQUOTE BR DD DIV DL DT FIGCAPTION FIGURE FOOTER "
            "H1 H2 H3 H4 H5 H6 HR LI MAIN NAV OL P SECTION TABLE TBODY TD TFOOT TH THEAD TR UL".split())

SKIP_ANCESTOR = {"a", "button", "input", "select", "textarea", "label", "svg", "script", "style", "form"}
SKIP_CLASS = {"tts-ui", "site-nav", "footer-links", "qr-actions", "notify-card", "install-bar",
              "weather-title"}

TERMINATORS = ".!?؟…"


class Node:
    __slots__ = ("tag", "attrs", "children", "parent", "text", "pos")

    def __init__(self, tag, attrs, parent, pos):
        self.tag = tag
        self.attrs = dict(attrs)
        self.children = []
        self.parent = parent
        self.text = None
        self.pos = pos


class Tree(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.root = Node("#root", [], None, 0)
        self.stack = [self.root]
        self.void = {"br", "img", "input", "meta", "link", "hr", "source", "area", "base", "col",
                     "embed", "param", "track", "wbr"}

    def handle_starttag(self, tag, attrs):
        n = Node(tag.lower(), attrs, self.stack[-1], self.getpos())
        self.stack[-1].children.append(n)
        if tag.lower() not in self.void:
            self.stack.append(n)

    def handle_startendtag(self, tag, attrs):
        n = Node(tag.lower(), attrs, self.stack[-1], self.getpos())
        self.stack[-1].children.append(n)

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, 0, -1):
            if self.stack[i].tag == tag.lower():
                del self.stack[i:]
                return

    def handle_data(self, data):
        n = Node("#text", [], self.stack[-1], self.getpos())
        n.text = data
        self.stack[-1].children.append(n)


def classes(node):
    return set((node.attrs.get("class") or "").split())


def skip(node):
    """نفس شروط speak.js: عناصر جوّه لينكات/أزرار/فورم/الواجهة."""
    cur = node
    while cur is not None:
        if cur.tag in SKIP_ANCESTOR:
            return True
        if cur.tag == "h4" and cur.parent is not None and classes(cur.parent) and "site-footer" in classes(cur.parent):
            return True
        if classes(cur) & SKIP_CLASS:
            return True
        if cur.attrs.get("hidden") is not None or cur.attrs.get("aria-hidden") == "true":
            return True
        cur = cur.parent
    return False


def build_text(el):
    """نفس buildMap: نص العنصر، مع مسافة مكان كل عنصر بلوك."""
    out = []

    def sep():
        if out and not out[-1].endswith(" "):
            out.append(" ")

    def walk(node):
        for c in node.children:
            if c.tag == "#text":
                out.append(c.text or "")
                continue
            if c.tag in ("script", "style", "noscript", "textarea", "svg"):
                continue
            if c.attrs.get("aria-hidden") == "true":
                continue
            if "tts-ui" in classes(c):
                continue
            if "num" in classes(c) and c.parent is not None and c.parent.tag == "h2":
                continue
            if c.tag.upper() in BLOCK:
                sep()
            walk(c)
            if c.tag.upper() in BLOCK:
                sep()

    walk(el)
    return re.sub(r"\s+", " ", "".join(out)).strip()


def split_sentences(text):
    out, start, i, n = [], 0, 0, len(text)
    while i < n:
        ch = text[i]
        if ch in TERMINATORS:
            j = i + 1
            while j < n and text[j] in TERMINATORS:
                j += 1
            if j >= n or text[j].isspace():
                out.append((start, j))
                while j < n and text[j].isspace():
                    j += 1
                start = i = j
                continue
        i += 1
    if start < n:
        out.append((start, n))
    return [(s, e) for s, e in out if len(text[s:e].strip()) > 1]


def matches(node, sel):
    """مطابقة مبسّطة للـ TAP_SEL."""
    if sel.startswith("div#"):
        rest = sel[4:]
        cls = None
        if " ." in rest:
            rest, cls = rest.split(" .", 1)
        if node.tag != "div" or node.attrs.get("id") != rest:
            return False
        return True
    if sel.startswith("div."):
        return node.tag == "div" and sel[3:] in classes(node)
    return node.tag == sel


def collect(node, out):
    for c in node.children:
        if c.tag == "#text":
            continue
        if any(matches(c, s) for s in TAP_SEL):
            out.append(c)
        collect(c, out)


def load_clips():
    """text -> id، من الملفين اللي في الموقع."""
    rec = {}
    for f in ("assets/js/audio-clips.js", "assets/js/diagnosis-audio-clips.js"):
        raw = open(os.path.join(ROOT, f), encoding="utf-8").read()
        m = re.search(r"=\s*(\{.*\})\s*;?\s*$", raw, re.S)
        data = json.loads(m.group(1))
        for k, v in data.items():
            rec[v] = k          # id -> النص المسجّل
    return rec


def parse_clip_attr(value):
    """'index-17' أو 'index-17,index-18' أو 'index-17,' -> قائمة (None لو مفيش مقطع)."""
    if value is None:
        return None
    return [p.strip() or None for p in value.split(",")]


def audit():
    recorded = load_clips()
    report = []
    for page in PAGES:
        path = os.path.join(ROOT, page)
        tree = Tree()
        tree.feed(open(path, encoding="utf-8").read())
        els = []
        collect(tree.root, els)
        rows = []
        for el in els:
            if skip(el):
                continue
            if el.tag == "th":
                continue
            if "dx-top" in classes(el) and el.tag == "li":
                continue
            if "contact-lines" in classes(el.parent) if el.parent else False:
                continue
            text = build_text(el)
            if not text:
                continue
            sents = split_sentences(text)
            if not sents:
                continue
            declared = parse_clip_attr(el.attrs.get("data-clip"))
            items = []
            for idx, (s, e) in enumerate(sents):
                body = text[s:e].strip()
                want = declared[idx] if declared and idx < len(declared) else None
                if declared is not None:
                    ok = want is not None and want in recorded
                    says = recorded.get(want) if want else None
                    items.append({"i": idx, "text": body, "id": want,
                                  "ok": ok, "recorded": says,
                                  "exact": says == body if ok else False})
                else:
                    ids = [k for k, v in recorded.items() if v == body]
                    items.append({"i": idx, "text": body, "id": ids[0] if ids else None,
                                  "ok": bool(ids), "recorded": body if ids else None,
                                  "exact": bool(ids)})
            rows.append({"tag": el.tag, "text": text, "sents": items,
                         "declared": declared is not None,
                         "line": el.pos[0]})
        report.append({"page": page, "elements": rows})
    return report


def main():
    rep = audit()
    if "--json" in sys.argv:
        print(json.dumps(rep, ensure_ascii=False, indent=1))
        return 0

    total = voiced = 0
    problems = []
    unbound = []
    print("%-34s %6s %6s %6s" % ("صفحة", "جمل", "بصوت", "من غيره"))
    for p in rep:
        t = sum(len(e["sents"]) for e in p["elements"])
        v = sum(1 for e in p["elements"] for s in e["sents"] if s["ok"])
        total += t
        voiced += v
        print("%-34s %6d %6d %6d" % (p["page"], t, v, t - v))
        for e in p["elements"]:
            for s in e["sents"]:
                if s["ok"] and not s["exact"]:
                    problems.append((p["page"], e["line"], "المقطع بيقول نص مختلف: " + s["text"]))
                elif not s["ok"] and not e["declared"] and s["id"]:
                    unbound.append((p["page"], e["line"], s["text"]))
                if s["ok"] and not os.path.exists(os.path.join(ROOT, "assets/audio", s["id"] + ".mp3")):
                    problems.append((p["page"], e["line"], "ملف المقطع ناقص: " + s["id"]))
    print("%-34s %6d %6d %6d" % ("الإجمالي", total, voiced, total - voiced))

    if unbound:
        print("\nجمل ليها تسجيل بس مش مربوطة بالـ id (%d) — شغّل tools/bind-audio.py:" % len(unbound))
        for b in unbound[:10]:
            print("  %s:%s %s" % (b[0], b[1], b[2][:60]))
    if problems:
        print("\nمشاكل لازم تتصلّح (%d):" % len(problems))
        for b in problems[:20]:
            print("  %s:%s %s" % (b[0], b[1], b[2][:70]))
    return 1 if (problems or unbound) else 0


if __name__ == "__main__":
    sys.exit(main())
