"""Fine-tune the last 4 DINOv2 ViT-S/14 blocks + norm + head from the SHIPPED backbone, on cached block-8 tokens (frozen part unchanged).
Classes: the 28 shipped ones, plus the 3 cucumber ones unless --no-cuc. In each class PlantDoc keeps 60% of the sampling mass, so lab / other-country photos
cannot swamp it; lab photos count half. Checkpoint = best crop-known accuracy (then NLL) on the PlantDoc val split. Never opens a test photo.
usage: python -I train.py OUT_DIR EPOCHS [--no-cuc] [--pd-only] [--lr=6e-5]     (resumes after a finished epoch)"""
import collections, glob, json, math, os, sys, time
os.environ.setdefault("HF_HOME", os.path.expanduser("~/agromoon-train/cache/hf")); os.environ["HF_HUB_OFFLINE"] = "1"
import numpy as np, timm, torch
torch.set_num_threads(int(os.environ.get("THREADS", 3))); torch.manual_seed(0)
T = os.path.expanduser("~/agromoon-train"); OUT, EP = sys.argv[1], int(sys.argv[2]); A = sys.argv[3:]; os.makedirs(OUT, exist_ok=True)
LR = float(next((a[5:] for a in A if a.startswith("--lr=")), 6e-5)); BS, KEEP, P_AUG = 64, 0.5, 0.6
CROP = lambda c: c.split()[0].split("_")[0].lower().replace("soyabean", "soybean")


class Cache:
    def __init__(s, v):
        s.loc, s.arr = {}, {}
        for r in ("out/broad", "out/r3"):
            for j in sorted(glob.glob(f"{T}/{r}/cache/{v}/*.json")):
                for i, p in enumerate(json.load(open(j))): s.loc[p] = (j[:-5] + ".npy", i)
    def get(s, ps):
        o = np.empty((len(ps), 257, 384), "f")
        for k, p in enumerate(ps):
            n, i = s.loc[p]; s.arr.setdefault(n, None)
            if s.arr[n] is None: s.arr[n] = np.load(n, mmap_mode="r")
            o[k] = s.arr[n][i]
        return torch.from_numpy(o)


old_cls = json.load(open(os.path.expanduser("~/Desktop/agromoon-work/model/plantdoc-dinov2s/labels.json")))["classes"][:28]
R = [json.loads(l) for l in open(f"{T}/out/r3/index.jsonl")]
if "--no-cuc" in A: R = [r for r in R if r["source"] != "cucumber"]
if "--pd-only" in A: R = [r for r in R if r["source"] in ("plantdoc", "cucumber")]
classes = old_cls + sorted({r["label"] for r in R} - set(old_cls)); ci = {c: i for i, c in enumerate(classes)}; cc, ca = Cache("c"), Cache("a")
tr = [r for r in R if r["split"] == "train" and r["path"] in cc.loc and r["path"] in ca.loc]; va = [r for r in R if r["split"] == "val" and r["path"] in cc.loc]
assert not {r["cluster"] for r in tr if r["source"] == "cucumber"} & {r["cluster"] for r in R if r["split"] == "test"}; assert not any("/plantdoc/test/" in r["path"] for r in R)
y, yv = np.array([ci[r["label"]] for r in tr]), np.array([ci[r["label"]] for r in va]); src, sv = np.array([r["source"] for r in tr]), np.array([r["source"] for r in va])
w = np.zeros(len(tr))
for c in range(len(classes)):
    k = y == c; pd = k & np.isin(src, ["plantdoc", "cucumber"]); ot = k & ~pd; raw = np.where(np.isin(src, ["plantvillage", "mixed_bd"]), .5, 1.)
    mass = min(k.sum(), 400) ** .5
    if pd.any(): w[pd] = mass * (.6 if ot.any() else 1) / pd.sum()
    if ot.any(): w[ot] = mass * (.4 if pd.any() else 1) * raw[ot] / raw[ot].sum()
w /= w.sum(); print("train", len(tr), dict(collections.Counter(src)), "val", len(va), dict(collections.Counter(sv)), "classes", len(classes), flush=True)
m = timm.create_model("vit_small_patch14_dinov2.lvd142m", pretrained=False, num_classes=len(classes), img_size=224)
sd = torch.load(f"{T}/out/ft_dinov2_last4_15ep/best.pt", weights_only=True)
for k in ("head.weight", "head.bias"): n = getattr(m.head, k[5:]).detach().clone() * .1; n[:28] = sd[k]; sd[k] = n
m.load_state_dict(sd); bl = list(m.blocks[8:])
for p in m.parameters(): p.requires_grad = False
for mod in bl + [m.norm, m.head]:
    for p in mod.parameters(): p.requires_grad = True
opt = torch.optim.AdamW([{"params": [p for b in bl for p in b.parameters()], "lr": LR}, {"params": [*m.norm.parameters(), *m.head.parameters()], "lr": 5e-4}], weight_decay=.05)
base = [g["lr"] for g in opt.param_groups]; spe = len(tr) // BS; tot = EP * spe; st = {"ep": 0, "log": [], "best": None}; ck = f"{OUT}/ckpt.pt"
if os.path.exists(ck): s = torch.load(ck, weights_only=False); m.load_state_dict(s["m"]); opt.load_state_dict(s["o"]); st = s["st"]; print("resumed", st["ep"], flush=True)


def fwd(h):
    for b in bl: h = b(h)
    return m.head(m.norm(h)[:, 0])


crops = np.array([CROP(c) for c in classes])


def ev():
    m.eval()
    with torch.inference_mode(): L = np.concatenate([fwd(cc.get([r["path"] for r in va[i:i + 64]])).numpy() for i in range(0, len(va), 64)])
    m.train(); M = L.copy(); M[crops[None] != crops[yv][:, None]] = -1e9; ok = M.argmax(1) == yv; q = np.exp(L - L.max(1, keepdims=True)); q /= q.sum(1, keepdims=True)
    e = {"pd_nll": -np.log(q[np.arange(len(yv)), yv] + 1e-9)[sv == "plantdoc"].mean(), "pd_ck": ok[sv == "plantdoc"].mean()}
    e |= {f"pd_{c}": ok[(sv == "plantdoc") & (crops[yv] == c)].mean() for c in ("corn", "potato", "tomato")} | {f"{s}_ck": ok[sv == s].mean() for s in sorted(set(sv)) if s != "plantdoc"}
    return {k: round(float(v), 4) for k, v in e.items()}


if not st["ep"]: print("start", json.dumps(ev()), flush=True)
for ep in range(st["ep"], EP):
    rng = np.random.default_rng(ep + 1); torch.manual_seed(ep + 1); t0 = time.time(); ls = []
    for i in range(spe):
        ix = rng.choice(len(tr), BS, p=w); a = rng.random(BS) < P_AUG; ix = np.r_[ix[a], ix[~a]]; na = int(a.sum())
        x = torch.cat([ca.get([tr[j]["path"] for j in ix[:na]]), cc.get([tr[j]["path"] for j in ix[na:]])])
        k = torch.argsort(torch.rand(BS, 256), 1)[:, :int(256 * KEEP)] + 1; x = torch.cat([x[:, :1], x.gather(1, k[:, :, None].expand(-1, -1, 384))], 1)
        s = ep * spe + i; f = min(1, (s + 1) / 40) * .5 * (1 + math.cos(math.pi * s / tot))
        for g, b0 in zip(opt.param_groups, base): g["lr"] = b0 * f
        loss = torch.nn.functional.cross_entropy(fwd(x), torch.from_numpy(y[ix]), label_smoothing=.1); opt.zero_grad(); loss.backward(); opt.step(); ls.append(loss.item())
        if i % 25 == 24: print(f"ep {ep + 1} {i + 1}/{spe} loss {np.mean(ls[-25:]):.3f} {(i + 1) * BS / (time.time() - t0):.1f} img/s", flush=True)
    e = ev(); st["ep"] = ep + 1; st["log"].append(e); print("EPOCH", ep + 1, json.dumps(e), flush=True); key = [e["pd_ck"], -e["pd_nll"]]
    if st["best"] is None or key > st["best"]: st["best"] = key; torch.save(m.state_dict(), f"{OUT}/best.pt"); print("  new best", flush=True)
    torch.save({"m": m.state_dict(), "o": opt.state_dict(), "st": st}, ck + ".t"); os.replace(ck + ".t", ck)
torch.save(m.state_dict(), f"{OUT}/last.pt"); json.dump({"classes": classes, "log": st["log"], "n_train": len(tr)}, open(f"{OUT}/train.json", "w"), indent=1); print("TRAIN DONE")
