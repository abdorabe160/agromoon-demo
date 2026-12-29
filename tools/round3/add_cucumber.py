"""Add 3 cucumber rows to the head in labels.json. The 28 existing rows are kept byte for byte, so the ranking inside every other crop cannot change
(their scores can only drop a little, because the softmax gets 3 more classes). Fitted on cucumber TRAIN clusters; weight decay chosen on cucumber VAL clusters.
usage: python -I add_cucumber.py LABELS_IN FEATS_OTHER.npz FEATS_CUCUMBER.npz LABELS_OUT     (feats from feats.py, shipped backbone: A=0)"""
import base64, json, sys
import numpy as np, torch
from sklearn.cluster import KMeans
L = json.load(open(sys.argv[1])); o, z = np.load(sys.argv[2]), np.load(sys.argv[3]); h, l = L["head_override"], L["head_override"]["linear"]; assert len(L["classes"]) == h["n"] == 28
CUC = ["Cucumber downy mildew", "Cucumber gummy stem blight", "Cucumber leaf"]; un = lambda X: X / np.linalg.norm(X, axis=-1, keepdims=True); S = l["logit_scale"]
HB = np.array([h["healthy_bias"] * (c in L["healthy_classes"]) for c in L["classes"]]); W = np.frombuffer(base64.b64decode(l["b64"]), np.int8).reshape(28, 384) * np.array(l["row_scale"])[:, None]
fixed = lambda X: torch.tensor((X @ W.T + np.array(l["bias"])) * S + HB).float()
X, y, sp = un(z["F"]), np.array([CUC.index(c) for c in z["label"]]), z["split"]; ot = o["split"] == "train"; Xo = un(o["F"][ot]); yo = np.array([L["classes"].index(c) for c in o["label"][ot]])
tr = sp == "train"; va = (sp == "val") & (z["view"] == "c"); Xt = np.r_[X[tr], Xo]; yt = torch.tensor(np.r_[28 + y[tr], yo]); fx = fixed(Xt); xt = torch.tensor(Xt).float(); best = None
for wd in (1e-5, 1e-4, 1e-3):
    w, b = torch.zeros(3, 384, requires_grad=True), torch.zeros(3, requires_grad=True); opt = torch.optim.LBFGS([w, b], max_iter=300, line_search_fn="strong_wolfe")
    def f(): opt.zero_grad(); q = torch.nn.functional.cross_entropy(torch.cat([fx, (xt @ w.T + b) * S], 1), yt) + wd * (w ** 2).sum(); q.backward(); return q
    opt.step(f); w_, b_ = w.detach().numpy(), b.detach().numpy(); q = torch.cat([fixed(X[va]), torch.tensor((X[va] @ w_.T + b_) * S).float()], 1)
    k = (-float(torch.nn.functional.cross_entropy(q, torch.tensor(28 + y[va]))), float((q[:, 28:].argmax(1).numpy() == y[va]).mean())); print(f"wd={wd} val nll {-k[0]:.3f} crop-known {k[1]:.3f} n={va.sum()}")
    if best is None or k > best[0]: best = (k, w_, b_)
b64 = lambda M: base64.b64encode(np.round(M / np.abs(M).max(1, keepdims=True) * 127).astype(np.int8).tobytes()).decode()
join = lambda a, M: base64.b64encode(base64.b64decode(a) + base64.b64decode(b64(M))).decode(); _, w, b = best; hc = L["healthy_classes"]; b = b - np.array([h["healthy_bias"] if c == "Cucumber leaf" else 0 for c in CUC]) / S
centre = tr & (z["view"] == "c"); P = np.stack([X[centre & (y == i)].mean(0) for i in range(3)])   # page adds healthy_bias to the healthy row: removed from b above so the fit is what runs
L["classes"] += CUC; hc.append("Cucumber leaf"); h["n"] = 31; h["b64"] = join(h["b64"], P); l["b64"] = join(l["b64"], w); l["row_scale"] += (np.abs(w).max(1) / 127).tolist(); l["bias"] += b.tolist()
K = np.concatenate([KMeans(4, n_init=4, random_state=0).fit(X[centre & (y == i)]).cluster_centers_ for i in range(3)]); L["ood"]["b64"] = join(L["ood"]["b64"], K); L["ood"]["n"] += len(K)
json.dump(L, open(sys.argv[4], "w"), ensure_ascii=False); print("wrote", sys.argv[4])
