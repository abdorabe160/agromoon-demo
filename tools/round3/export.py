"""Checkpoint -> page model: logits (31 classes, temperature inside), emb, attn, sim; opset 17; dynamic int8 per channel. Same graph as round 1.
usage: python -I export.py BEST.pt HEAD.npz|- OUT_DIR     HEAD.npz (from fit.py): W [C,384], b [C], T; "-" keeps the checkpoint's own head, T=1"""
import os, sys
import numpy as np, onnxruntime as ort, timm, torch
from onnxruntime.quantization import QuantType, quantize_dynamic
ck, hd, out = sys.argv[1:4]; os.makedirs(out, exist_ok=True); torch.set_num_threads(3)
sd = torch.load(ck, weights_only=True); T = 1.0
if hd != "-": z = np.load(hd); T = float(z["T"]); sd["head.weight"], sd["head.bias"] = torch.tensor(z["W"]).float(), torch.tensor(z["b"]).float()
m = timm.create_model("vit_small_patch14_dinov2.lvd142m", pretrained=False, num_classes=len(sd["head.bias"]), img_size=224); m.load_state_dict(sd); m.eval()


class Page(torch.nn.Module):   # last block written out by hand so its attention can be returned
    def __init__(s): super().__init__(); s.m = m
    def forward(s, x):
        m = s.m; h = m.norm_pre(m._pos_embed(m.patch_embed(x)))
        for b in m.blocks[:-1]: h = b(h)
        b = m.blocks[-1]; a = b.attn; B, N, C = h.shape
        q, k, v = a.qkv(b.norm1(h)).reshape(B, N, 3, a.num_heads, a.head_dim).permute(2, 0, 3, 1, 4).unbind(0)
        w = ((q * a.scale) @ k.transpose(-2, -1)).softmax(-1)
        h = h + b.ls1(a.proj((w @ v).transpose(1, 2).reshape(B, N, C))); h = m.norm(h + b.ls2(b.mlp(b.norm2(h))))
        n = torch.nn.functional.normalize(h, dim=-1); e = n[:, 0]
        return m.head(h[:, 0]) / T, e, w[:, :, 0, 1:].mean(1), (n[:, 1:] @ e.unsqueeze(-1)).squeeze(-1)


p = Page().eval(); x = torch.randn(2, 3, 224, 224); names = ["logits", "emb", "attn", "sim"]
with torch.inference_mode(): d = float((m(x) / T - p(x)[0]).abs().max())
assert d < 1e-3, d
f, q = f"{out}/fp32.onnx", f"{out}/int8.onnx"
torch.onnx.export(p, x[:1], f, input_names=["input"], output_names=names, opset_version=17, dynamo=False, dynamic_axes={k: {0: "n"} for k in ["input", *names]})
quantize_dynamic(f, q, weight_type=QuantType.QUInt8, per_channel=True); print("graph diff", d, "int8 MB", round(os.path.getsize(q) / 2**20, 2))
