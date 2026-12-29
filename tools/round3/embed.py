"""Embeddings exactly like the page: short side 256, 224 corner views, ONE view per ONNX call, summed `emb` (and mean softmax).
usage: python -I embed.py MODEL.onnx LIST.txt OUT.npz [views=4|2] [procs=3]     (LIST: one image path per line)
Resumable per shard file; 1 thread per process."""
import multiprocessing as mp, os, sys
import numpy as np
sys.path.insert(0, os.path.expanduser("~/agromoon-train/scripts"))
from common import load_rgb, site_views, softmax
VIEWS = {4: [[-1, -1, 0], [1, -1, 0], [-1, 1, 0], [1, 1, 0]], 2: [[-1, -1, 0], [1, 1, 0]]}


def work(a):
    model, paths, views = a
    import onnxruntime as ort
    so = ort.SessionOptions(); so.intra_op_num_threads = 1
    s = ort.InferenceSession(model, so, providers=["CPUExecutionProvider"])
    E, P = [], []
    for p in paths:
        X = site_views(load_rgb(p), 256, 224, views=VIEWS[views])
        o = [s.run(["emb", "logits"], {"input": x[None]}) for x in X]
        E.append(np.mean([e[0][0] for e in o], 0)); P.append(np.mean([softmax(e[1][0]) for e in o], 0))
    return paths, np.array(E, "f"), np.array(P, "f")


if __name__ == "__main__":
    model, lst, out = sys.argv[1:4]; views = int(sys.argv[4]) if len(sys.argv) > 4 else 4; procs = int(sys.argv[5]) if len(sys.argv) > 5 else 3
    paths = [l.rstrip("\n") for l in open(lst) if l.strip()]; have = {}
    if os.path.exists(out):
        z = np.load(out); have = {p: (e, q) for p, e, q in zip(z["paths"], z["emb"], z["probs"])}
    todo = [p for p in paths if p not in have]; chunks = [todo[i:i + 40] for i in range(0, len(todo), 40)]

    def save():
        k = list(have); np.savez(out + ".tmp.npz", paths=np.array(k), emb=np.stack([have[p][0] for p in k]), probs=np.stack([have[p][1] for p in k])); os.replace(out + ".tmp.npz", out)
    with mp.Pool(procs) as pool:
        for n, (ps, E, P) in enumerate(pool.imap_unordered(work, [(model, c, views) for c in chunks]), 1):
            have.update({p: (e, q) for p, e, q in zip(ps, E, P)})
            if n % 10 == 0 or n == len(chunks): save(); print(n, "/", len(chunks), flush=True)
