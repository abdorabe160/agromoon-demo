"""Everything after fine-tuning, chosen on validation only:
 1. weight-space ensemble  (1-a)*shipped + a*fine-tuned  (same file size), a picked by PlantDoc-val crop-known accuracy, then NLL;
 2. three cucumber rows added to the head; the 28 existing rows stay as they are, so the ranking inside every other crop cannot change;
 3. one temperature on PlantDoc val.
usage: python -I fit.py FT_DIR OUT_DIR   -> OUT_DIR/model.pt, head.npz (for export.py)"""
import json, os, sys
import numpy as np, timm, torch
T = os.path.expanduser("~/agromoon-train"); FT, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True); torch.set_num_threads(3)
OLD = json.load(open(f"{FT}/train.json"))["classes"]; CUC = ["Cucumber downy mildew", "Cucumber gummy stem blight", "Cucumber leaf"]
R = [json.loads(l) for l in open(f"{T}/out/r3/index.jsonl")]; loc, arr = {}, {}
for r in ("out/broad", "out/r3"):
    for v in "ca":
        d = f"{T}/{r}/cache/{v}"
        for j in sorted(os.listdir(d)) if os.path.isdir(d) else []:
            if j.endswith(".json"): loc.update({(v, p): (f"{d}/{j[:-5]}.npy", i) for i, p in enumerate(json.load(open(f"{d}/{j}")))})
m = timm.create_model("vit_small_patch14_dinov2.lvd142m", pretrained=False, num_classes=len(OLD), img_size=224).eval()


def feats(keys):
    out = []
    for i in range(0, len(keys), 64):
        x = np.empty((len(keys[i:i + 64]), 257, 384), "f")
        for k, key in enumerate(keys[i:i + 64]):
            n, j = loc[key]
            if n not in arr: arr[n] = np.load(n, mmap_mode="r")
            x[k] = arr[n][j]
        h = torch.from_numpy(x)
        with torch.inference_mode():
            for b in m.blocks[8:]: h = b(h)
            out.append(m.norm(h)[:, 0].numpy())
    return np.concatenate(out)


def nll(L, y, t=1.0): z = L / t; z = z - z.max(1, keepdims=True); return float(-(z[np.arange(len(y)), y] - np.log(np.exp(z).sum(1))).mean())


crop = np.array([c.split()[0].split("_")[0].lower() for c in OLD]); va = [r for r in R if r["split"] == "val" and r["source"] == "plantdoc"]
yv = np.array([OLD.index(r["label"]) for r in va]); A, B = (torch.load(p, weights_only=True) for p in (f"{T}/out/ft_dinov2_last4_15ep/best.pt", f"{FT}/best.pt")); best = None
for a in (0, .3, .5, .7, 1):
    sd = {k: (1 - a) * A[k] + a * B[k] for k in A}; m.load_state_dict(sd); F = feats([("c", r["path"]) for r in va]); L = F @ sd["head.weight"].numpy().T + sd["head.bias"].numpy()
    M = np.where(crop[None] == crop[yv][:, None], L, -1e9); ok = M.argmax(1) == yv; key = (round(float(ok.mean()), 4), -nll(L, yv))
    print(f"a={a} val crop-known {ok.mean():.4f} nll {-key[1]:.4f} " + " ".join(f"{c} {ok[crop[yv] == c].mean():.3f}" for c in ("corn", "potato", "tomato")), flush=True)
    if best is None or key > best[0]: best = (key, a, sd, L, F)
_, a, sd, Lv, Fv = best; print("picked a =", a); m.load_state_dict(sd); W, b = sd["head.weight"].numpy(), sd["head.bias"].numpy()
C = {s: [r for r in R if r["source"] == "cucumber" and r["split"] == s] for s in ("train", "val")}
if C["train"]:
    rng = np.random.default_rng(0); oth = [r for r in R if r["split"] == "train" and r["source"] != "cucumber"]; oth = [oth[i] for i in rng.permutation(len(oth))[:2000]]
    ks = [(v, r["path"]) for r in C["train"] for v in "ca"] + [("c", r["path"]) for r in oth]
    X = torch.from_numpy(feats(ks)); y = torch.tensor([28 + CUC.index(r["label"]) for r in C["train"] for _ in "ca"] + [OLD.index(r["label"]) for r in oth])
    Fc = feats([("c", r["path"]) for r in C["val"]]); yc = np.array([CUC.index(r["label"]) for r in C["val"]]); fix = X @ torch.tensor(W).T + torch.tensor(b); pick = None
    for wd in (1e-3, 1e-2, 1e-1):
        w = torch.zeros(3, 384, requires_grad=True); c = torch.zeros(3, requires_grad=True); opt = torch.optim.LBFGS([w, c], max_iter=200, line_search_fn="strong_wolfe")
        def f(): opt.zero_grad(); l = torch.nn.functional.cross_entropy(torch.cat([fix, X @ w.T + c], 1), y) + wd * (w ** 2).sum(); l.backward(); return l
        opt.step(f); w_, c_ = w.detach().numpy(), c.detach().numpy(); full = np.c_[Fc @ W.T + b, Fc @ w_.T + c_]; k = (round(float((full[:, 28:].argmax(1) == yc).mean()), 4), -nll(full, yc + 28))
        print(f"cucumber wd={wd} val crop-known {k[0]:.4f} nll {-k[1]:.4f}", flush=True)
        if pick is None or k > pick[0]: pick = (k, w_, c_)
    Lv = np.c_[Lv, Fv @ pick[1].T + pick[2]]; W, b = np.r_[W, pick[1]], np.r_[b, pick[2]]
t = min(np.arange(.4, 2.5, .02), key=lambda t: nll(Lv, yv, t)); print("temperature", round(float(t), 2), "val nll", round(nll(Lv, yv, t), 4))
torch.save(sd, f"{OUT}/model.pt"); np.savez(f"{OUT}/head.npz", W=W, b=b, T=t); json.dump({"classes": OLD + CUC * bool(C["train"]), "alpha": a, "T": float(t)}, open(f"{OUT}/fit.json", "w"))
