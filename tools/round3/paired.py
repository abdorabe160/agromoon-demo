"""Paired comparison of two models on the frozen test.  usage: python -I paired.py OLD_LABELS OLD_EMB NEW_LABELS NEW_EMB"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from evalhead import crop_ids, head_probs
cid = crop_ids(); ok = []
for lab, emb in (sys.argv[1:3], sys.argv[3:5]):
    L, z = json.load(open(lab)), np.load(emb); o = np.argsort(z["paths"]); y = np.array([L["classes"].index(p.split("/")[-2]) for p in z["paths"][o]]); C = np.array([cid[c] for c in L["classes"]]); P = head_probs(L, z["emb"][o]); ok.append(np.where(C[None] == C[y][:, None], P, -1).argmax(1) == y)
a, b = ok; d = b.astype(int) - a; r = np.random.default_rng(0).choice(d, (10000, len(d))).mean(1) * 100
print(f"only old right {(a & ~b).sum()}, only new right {(b & ~a).sum()}, diff {100 * d.mean():+.1f} pts, 95% CI {np.percentile(r, 2.5):+.1f}..{np.percentile(r, 97.5):+.1f}")
