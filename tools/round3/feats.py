"""Final CLS features of every train/val row (never a test photo) for one backbone, from the block-8 cache.
Backbone = (1-a)*shipped + a*fine-tuned.   usage: python -I feats.py FT_DIR A OUT.npz [cucumber]   ("cucumber": only those rows, all splits, centre view + train augmented)"""
import json, os, sys
import numpy as np, timm, torch
T = os.path.expanduser("~/agromoon-train"); FT, a, OUT = sys.argv[1], float(sys.argv[2]), sys.argv[3]; cuc = "cucumber" in sys.argv[4:]
torch.set_num_threads(int(os.environ.get("THREADS", 3))); torch.set_grad_enabled(False)
R = [json.loads(l) for l in open(f"{T}/out/r3/index.jsonl")]; R = [r for r in R if (r["source"] == "cucumber") == cuc and (cuc or r["split"] != "test")]
loc, arr = {}, {}
for r in ("out/broad", "out/r3"):
    for v in "ca":
        d = f"{T}/{r}/cache/{v}"
        for j in sorted(os.listdir(d)) if os.path.isdir(d) else []:
            if j.endswith(".json"): loc.update({(v, p): (f"{d}/{j[:-5]}.npy", i) for i, p in enumerate(json.load(open(f"{d}/{j}")))})
sd = torch.load(f"{T}/out/ft_dinov2_last4_15ep/best.pt", weights_only=True)
if a: B = torch.load(f"{FT}/best.pt", weights_only=True); sd = {k: (1 - a) * sd[k] + a * B[k] for k in sd}
m = timm.create_model("vit_small_patch14_dinov2.lvd142m", pretrained=False, num_classes=28, img_size=224).eval(); m.load_state_dict(sd)
K = [("c", r) for r in R] + [("a", r) for r in R if r["split"] == "train" and r["source"] in ("plantdoc", "cucumber")]
K = sorted((k for k in K if (k[0], k[1]["path"]) in loc), key=lambda k: loc[k[0], k[1]["path"]]); out = []   # file order: far fewer disk seeks
for i in range(0, len(K), 64):
    x = np.empty((len(K[i:i + 64]), 257, 384), "f")
    for j, (v, r) in enumerate(K[i:i + 64]):
        n, q = loc[v, r["path"]]; arr[n] = arr.get(n) if n in arr else np.load(n, mmap_mode="r"); x[j] = arr[n][q]
    h = torch.from_numpy(x)
    for b in m.blocks[8:]: h = b(h)
    out.append(m.norm(h)[:, 0].numpy())
np.savez(OUT, F=np.concatenate(out), W=sd["head.weight"].numpy(), b=sd["head.bias"].numpy(), view=np.array([k[0] for k in K]),
         **{k: np.array([r[k] for _, r in K]) for k in ("path", "label", "source", "split", "cluster")}); print("feats", a, len(K))
