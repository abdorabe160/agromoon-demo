"""Head for a new backbone, in the labels.json format the page reads: logistic regression on PlantDoc + lab/regional photos (weight .5), potato from prototypes.
Per-crop answer minimum: fitted on TRAIN only, picked on clean PlantDoc VAL = lowest of .65,.70,...,.95 whose answered accuracy is >= 90% (.95 if none). Then the head is refitted on train + val.
usage: python -I make_head.py FEATS.npz C OUT_LABELS.json"""
import base64, json, os, sys, warnings
import numpy as np
from sklearn.cluster import KMeans
from sklearn.linear_model import LogisticRegression
warnings.filterwarnings("ignore"); T = os.path.expanduser("~/agromoon-train"); HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from evalhead import crop_ids, head_probs
L = json.load(open(f"{HERE}/../../model/plantdoc-dinov2s/labels.json")); CL = L["classes"][:28]; assert len(L["classes"]) == 28
z = np.load(sys.argv[1]); C = float(sys.argv[2]); un = lambda X: X / np.linalg.norm(X, axis=1, keepdims=True); X = un(z["F"]); y = np.array([CL.index(c) for c in z["label"]]); pd = z["source"] == "plantdoc"
i8 = lambda M: base64.b64encode(np.round(M / np.abs(M).max(1, keepdims=True) * 127).astype(np.int8).tobytes()).decode()


def build(k):
    m = LogisticRegression(C=C, max_iter=600).fit(X[k], y[k], sample_weight=np.where(pd[k], 1, .5)); W = m.coef_; h = L["head_override"]
    h["b64"] = i8(np.stack([X[k & pd & (y == c)].mean(0) for c in range(28)])); h["linear"].update(b64=i8(W), row_scale=(np.abs(W).max(1) / 127).tolist(), bias=m.intercept_.tolist())


build(z["split"] == "train"); D = np.load(f"{T}/out/broad/probe_feats.npz", allow_pickle=True)["d"].item(); e = lambda k: un(np.stack([D[p][:384] for p in z["path"][k]]).astype("f"))
va = np.where((z["split"] == "val") & pd)[0]; va = va[(e(va) @ e(z["split"] == "train").T).max(1) <= .93]; cid = crop_ids(); crop = np.array([cid[c] for c in CL]); P = head_probs(L, z["F"][va]); yv = y[va]
M = np.where(crop[None] == crop[yv][:, None], P, -1); ok, s = M.argmax(1) == yv, M.max(1); mins = {}
for c in sorted(set(crop[yv])):
    k = crop[yv] == c; mins[c] = next((t for t in np.arange(.65, .96, .05).round(2).tolist() if (k & (s >= t)).any() and ok[k & (s >= t)].mean() >= .9), .95); a = k & (s >= mins[c]); print(f"{c:10s} val n {k.sum():3d} ck {ok[k].mean():.3f} min {mins[c]} answered {a.sum()} acc {ok[a].mean():.3f}")
a = s >= np.array([mins[c] for c in crop[yv]]); print(f"val ALL ck {ok.mean():.3f} coverage {a.mean():.3f} answered-acc {ok[a].mean():.3f}")
build(np.ones(len(y), bool)); L["answer_min"] = .65; L["answer_min_by_crop"] = {c: t for c, t in mins.items() if t != .65}
tr = pd & (z["split"] == "train") & (z["view"] == "c"); K = np.concatenate([KMeans(min(4, (tr & (y == c)).sum()), n_init=4, random_state=0).fit(X[tr & (y == c)]).cluster_centers_ for c in range(28)]); L["ood"].update(n=len(K), b64=i8(K))
json.dump(L, open(sys.argv[3], "w"), ensure_ascii=False); print("wrote", sys.argv[3], L["answer_min_by_crop"])
