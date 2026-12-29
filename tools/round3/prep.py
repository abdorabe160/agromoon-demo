"""Round 3 training table: out/r3/index.jsonl  {path,label,source,split,cluster}.
- PlantDoc train rows come from the round 2 index (copies of test photos and photos filed under two classes already dropped);
  any row still close to one of the 236 test photos is dropped here too (dHash audit, or DINOv2 cosine > 0.93).
- val = the 352 PlantDoc-train photos that were already held out for the shipped backbone.
- cucumber: copies of the same leaf (group_cuc.py) form one group; whole groups go to train/val/test.
usage: python -I prep.py   (cucumber rows need extract_cuc.py, then group_cuc.py)"""
import collections, json, os, sys
import numpy as np
T = os.path.expanduser("~/agromoon-train"); sys.path.insert(0, f"{T}/scripts/broad")
from labelmap import label_of
ROOT = os.path.realpath(T); key = lambda p: "/".join(p.split("/")[-2:])
CLS = json.load(open(f"{T}/out/ft_dinov2_last4_15ep/train.json")) and json.load(open(os.path.expanduser("~/Desktop/agromoon-work/model/plantdoc-dinov2s/labels.json")))["classes"][:28]
SRC = {"plantvillage", "potato_tz", "potato_indo", "mixed_bd", "tomato_tuta"}; COS = 0.93
F = np.load(f"{T}/out/broad/probe_feats.npz", allow_pickle=True)["d"].item(); R = [json.loads(l) for l in open(f"{T}/out/broad/index.jsonl")]
unit = lambda X: X / np.linalg.norm(X, axis=1, keepdims=True)
te = unit(np.stack([F[r["path"]][:384] for r in R if "/plantdoc/test/" in r["path"]]).astype("f")); assert len(te) == 236
pairs = {p["train"] for p in json.load(open(f"{T}/data/test_leak_pairs.json"))}; val = set(json.load(open(f"{T}/out/ft_dinov2_last4_15ep/val_split.json"))["val"])
out, drop = [], collections.Counter()
for r in R:
    pd = r["source"] == "plantdoc"; lab = label_of(r["source"], r["src_class"])
    if "/plantdoc/test/" in r["path"] or not (pd or r["source"] in SRC) or lab not in CLS: continue
    if r["split"] in ("conflict", "pdtest"): drop[r["source"], r["split"]] += 1; continue
    near = r["path"] not in F or float((te @ unit(F[r["path"]][None, :384].astype("f"))[0]).max()) > COS
    if near or key(r["path"]) in pairs: drop[r["source"], "near a test photo"] += 1; continue
    out.append({"path": r["path"], "label": lab, "source": r["source"], "cluster": f"b{r['cluster']}", "split": ("val" if key(r["path"]) in val else "train") if pd else r["split"]})
CF = f"{T}/out/r3/cuc_feats.npz"   # without it: the 28 shipped classes only
z = np.load(CF) if os.path.exists(CF) else {"cls": np.ones((0, 384)), "paths": []}; X = unit(z["cls"]); P = z["paths"]; par = list(range(len(P)))
def find(a):
    while par[a] != a: par[a] = par[par[a]]; a = par[a]
    return a
# one group = one leaf: SIFT-verified copies (loosest cut, >= 10 inliers) or DINOv2 cosine > 0.95
if len(P):
    g = np.load(f"{T}/out/r3/cuc_groups.json.pairs.npz")
    for i, j in [*g["pairs"][g["n"] >= 10], *zip(*np.nonzero(np.triu(X @ X.T > .95, 1)))]: par[find(int(i))] = find(int(j))
cl = collections.defaultdict(list); [cl[find(i)].append(i) for i in range(len(P))]
NAME = {"Downy_Mildew": "Cucumber downy mildew", "Gummy_Stem_Blight": "Cucumber gummy stem blight", "Fresh_Leaf": "Cucumber leaf"}
rng = np.random.default_rng(0); print("cucumber clusters", len(cl), "largest", sorted(map(len, cl.values()))[-6:], "two-class clusters", sum(len({P[i].split('/')[-2] for i in v}) > 1 for v in cl.values()))
for c in NAME:
    # every real photo has 5 copies: a smaller group lost its siblings and could leak, so it is dropped
    ks = [k for k, v in cl.items() if {P[i].split("/")[-2] for i in v} == {c} and len(v) >= 5]; tot = sum(len(cl[k]) for k in ks); got = collections.Counter(); n = collections.Counter()
    for k in rng.permutation(ks):
        s = "test" if got["test"] < .25 * tot else "val" if got["val"] < .15 * tot else "train"; got[s] += len(cl[k]); n[s] += 1
        out += [{"path": str(P[i]), "label": NAME[c], "source": "cucumber", "cluster": f"c{k}", "split": s} for i in cl[k]]
    print(c, "photos", dict(got), "distinct-leaf clusters", dict(n))
open(f"{T}/out/r3/index.jsonl", "w").write("".join(json.dumps(r) + "\n" for r in out)); print("dropped", dict(drop))
for k, v in sorted(collections.Counter((r["source"], r["split"]) for r in out).items()): print(k, v)
