"""Pick backbone + head on validation only (PlantDoc val without the photos that have a near-twin in train). Heads are fitted on TRAIN rows only, so every
candidate, including the round 2 recipe on the shipped backbone, is judged on photos it never saw.   usage: python -I select_head.py FEATS.npz..."""
import json, os, sys, warnings
warnings.filterwarnings("ignore", category=FutureWarning)
import numpy as np
from sklearn.linear_model import LogisticRegression
T = os.path.expanduser("~/agromoon-train"); un = lambda X: X / np.linalg.norm(X, axis=1, keepdims=True)
L = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../model/plantdoc-dinov2s/labels.json"))); CL = L["classes"][:28]; HB = np.array([c in L["healthy_classes"] for c in CL]) * -.5
crop = np.array([c.split()[0].split("_")[0].lower() for c in CL]); sm = lambda x: (lambda e: e / e.sum(1, keepdims=True))(np.exp(x - x.max(1, keepdims=True)))
D = np.load(f"{T}/out/broad/probe_feats.npz", allow_pickle=True)["d"].item(); POT = [CL.index(c) for c in L["head_override"]["linear"]["proto_override_classes"]]


def score(P, y):
    M = np.where(crop[None] == crop[y][:, None], P, -1); j = M.argmax(1); s = M.max(1); ok = j == y; k = np.argsort(-s); hs = np.isin(CL, L["healthy_classes"])
    r = {"ck": ok.mean(), "nll": -np.log(P[np.arange(len(y)), y] + 1e-9).mean(), "acc@70%cov": ok[k[:int(.7 * len(y))]].mean(), "d2h": (hs[j] & ~hs[y]).sum()}
    return r | {c: ok[crop[y] == c].mean() for c in ("corn", "potato", "tomato")}, ok


def show(n, P, y): r, ok = score(P, y); print(f"{n:34s}" + " ".join(f"{k} {v:.3f}" for k, v in r.items()), flush=True); return ok


for f in sys.argv[1:]:
    z = np.load(f); F, y = z["F"], np.array([CL.index(c) for c in z["label"]]); tr, pd = z["split"] == "train", z["source"] == "plantdoc"; va = (z["split"] == "val") & pd
    A = un(np.stack([D[p][:384] for p in z["path"][tr]]).astype("f")); near = (un(np.stack([D[p][:384] for p in z["path"][va]]).astype("f")) @ A.T).max(1) > .93
    va = np.where(va)[0][~near]; X = un(F); print("==", os.path.basename(f), "train", tr.sum(), "val", len(va)); yv = y[va]
    show("onnx head", sm(F[va] @ z["W"].T + z["b"]), yv)
    pt = tr & pd; proto = un(np.stack([X[pt & (y == c)].mean(0) for c in range(28)])); pp = sm(X[va] @ proto.T * L["head_override"]["scale"] + HB)
    for name, keep, w in (("pd+plantvillage .5", tr & (pd | (z["source"] == "plantvillage")), .5), ("pd+all .5", tr, .5), ("pd+all .2", tr, .2), ("pd only", pt, 1)):
        for C in (3, 10):
            m = LogisticRegression(C=C, max_iter=400).fit(X[keep], y[keep], sample_weight=np.where(pd[keep], 1, w)); q = sm((X[va] @ m.coef_.T + m.intercept_) * 1.5 + HB)
            show(f"LR {name} C={C}", q, yv); h = q.copy(); h[:, POT] = pp[:, POT]; show("   + potato prototypes", h, yv)
