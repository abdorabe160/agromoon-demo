"""Block-8 tokens (centre + one augmented view, same recipe as round 2's extract.py) and pretrained CLS features of the cucumber photos.
usage: python -I extract_cuc.py IMAGE_DIR   -> r3/cache/{c,a}/00000.npy|json, r3/cuc_feats.npz"""
import glob, json, os, sys, zlib
os.environ.setdefault("HF_HOME", os.path.expanduser("~/agromoon-train/cache/hf")); os.environ["HF_HUB_OFFLINE"] = "1"
sys.path.insert(0, os.path.expanduser("~/agromoon-train/scripts"))
import numpy as np, timm, torch, torchvision.transforms as T
from common import load_rgb, site_views
torch.set_num_threads(3); O = os.path.expanduser("~/agromoon-train/out/r3"); ps = sorted(glob.glob(os.path.realpath(sys.argv[1]) + "/*/*.jpg"))
aug = T.Compose([T.RandomResizedCrop(224, scale=(0.3, 1.0), interpolation=T.InterpolationMode.BICUBIC), T.RandomHorizontalFlip(), T.ColorJitter(0.2, 0.2, 0.2, 0.02),
                 T.ToTensor(), T.Normalize((0.485, 0.456, 0.406), (0.229, 0.224, 0.225))])
m = timm.create_model("vit_small_patch14_dinov2.lvd142m", pretrained=True, num_classes=0, img_size=224).eval()
for v in "ca":
    os.makedirs(f"{O}/cache/{v}", exist_ok=True); out = np.zeros((len(ps), 257, 384), np.float16); cls = []
    with torch.inference_mode():
        for i in range(0, len(ps), 32):
            X = []
            for p in ps[i:i + 32]:
                torch.manual_seed(zlib.crc32(p.encode())); im = load_rgb(p); X.append(torch.from_numpy(site_views(im, 256, 224, views=[[0, 0, 0]])[0]) if v == "c" else aug(im))
            h = m.norm_pre(m._pos_embed(m.patch_embed(torch.stack(X))))
            for b in m.blocks[:8]: h = b(h)
            out[i:i + 32] = h.numpy()
            if v == "c":
                for b in m.blocks[8:]: h = b(h)
                cls.append(m.norm(h)[:, 0].numpy())
            if i % 640 == 0: print(v, i, len(ps), flush=True)
    np.save(f"{O}/cache/{v}/00000.npy", out); json.dump(ps, open(f"{O}/cache/{v}/00000.json", "w"))
    if v == "c": np.savez(f"{O}/cuc_feats.npz", cls=np.concatenate(cls), paths=np.array(ps))
print("DONE", len(ps))
