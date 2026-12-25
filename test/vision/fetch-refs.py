"""Download the reference photos listed in test/vision/refs/manifest.json into test/vision/refs/<class-id>/.

Files already there with the recorded size are kept. Bytes are written as served, never re-encoded.
Run: python3 test/vision/fetch-refs.py
"""
import json, os, urllib.request

REFS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "refs")

with open(os.path.join(REFS, "manifest.json"), encoding="utf-8") as f:
    entries = json.load(f)
for e in entries:
    path = os.path.join(REFS, e["class_id"], e["filename"])
    if os.path.exists(path) and os.path.getsize(path) == e["bytes"]:
        continue
    with urllib.request.urlopen(e["raw_url"], timeout=30) as r:
        data = r.read()
    if len(data) != e["bytes"] or data[:2] != b"\xff\xd8":
        raise SystemExit("unexpected content for %s: %d bytes, manifest says %d" % (e["raw_url"], len(data), e["bytes"]))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as f:
        f.write(data)
print("OK:", len(entries), "reference photos in", REFS)
