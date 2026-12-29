"""Cucumber on held-out leaves (page views, int8 model), per photo and per leaf, plus the "is it a known leaf" check.  usage: python -I eval_cucumber.py LABELS_NEW LABELS_OLD EMB.npz"""
import collections, json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from evalhead import head_probs, i8
L, O, z = json.load(open(sys.argv[1])), json.load(open(sys.argv[2])), np.load(sys.argv[3]); idx = {r["path"]: r for r in map(json.loads, open(os.path.expanduser("~/agromoon-train/out/r3/index.jsonl")))}
R = [idx[p] for p in z["paths"]]; assert all(r["split"] == "test" for r in R); C = L["classes"][28:]; y = np.array([C.index(r["label"]) for r in R]); g = np.array([r["cluster"] for r in R]); P = head_probs(L, z["emb"]); Q = P[:, 28:]; j, s = Q.argmax(1), Q.max(1); ok = j == y
leaf = {k: ok[g == k].mean() for k in set(g)}; v = np.array(list(leaf.values())); b = np.random.default_rng(0).choice(v, (5000, len(v))).mean(1)
print(f"photos {ok.sum()}/{len(ok)} {ok.mean():.3f} | leaves {len(v)} mean {v.mean():.3f} (95% CI {np.percentile(b, 2.5):.3f}-{np.percentile(b, 97.5):.3f}) | score>=.65: coverage {(s >= .65).mean():.3f} acc {ok[s >= .65].mean():.3f}")
for i, c in enumerate(C): k = y == i; lv = [leaf[a] for a in set(g[k])]; print(f"  {c:28s} leaves {len(lv):2d} acc by leaf {np.mean(lv):.3f} photos {ok[k].sum()}/{k.sum()} read as {dict(collections.Counter(C[a] for a in j[k]))}")
print("diseased read as healthy", ((j == 2) & (y != 2)).sum(), "/", (y != 2).sum(), " with score >=.90:", ((j == 2) & (y != 2) & (s >= .9)).sum())
E1 = z["emb"] / np.linalg.norm(z["emb"], axis=1, keepdims=True)
for n, M in (("old", O), ("new", L)): K = i8(M["ood"]["b64"], M["ood"]["n"], 384); K /= np.linalg.norm(K, axis=1, keepdims=True); print(f"known-leaf check, {n} prototypes: {((E1 @ K.T).max(1) >= M['ood']['min_cos']).mean():.3f} pass")
N = np.load(os.path.expanduser("~/agromoon-train/out/r3/neg.npz"))["emb"]; N /= np.linalg.norm(N, axis=1, keepdims=True); print("non-plant photos passing: old/new", [int(((N @ (lambda K: K / np.linalg.norm(K, axis=1, keepdims=True))(i8(M["ood"]["b64"], M["ood"]["n"], 384)).T).max(1) >= .45).sum()) for M in (O, L)], "of", len(N))
