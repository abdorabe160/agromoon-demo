"""Which cucumber files are copies of one photo? The dataset is 160 field photos per class, each with 5 augmented copies (flip, shear, zoom, rotation) in shuffled order.
Candidates = 15 nearest by DINOv2 CLS inside the class; a pair counts when SIFT keypoints fit one affine map (either file may be mirrored).
usage: python -I group_cuc.py CV2_DIR OUT.json   -> {path: group id}"""
import collections, json, multiprocessing as mp, os, sys, time
os.environ["OMP_NUM_THREADS"] = os.environ["OPENBLAS_NUM_THREADS"] = "1"   # one BLAS thread per worker: 3 workers x 4 threads was >10x slower
import numpy as np
sys.path.append(sys.argv[1]); import cv2
cv2.setNumThreads(1); T = os.path.expanduser("~/agromoon-train"); MIN = int(os.environ.get("INLIERS", 15))
z = np.load(f"{T}/out/r3/cuc_feats.npz"); P = z["paths"]; X = z["cls"] / np.linalg.norm(z["cls"], axis=1, keepdims=True); lab = np.array([p.split("/")[-2] for p in P])


def sift(p):
    im = cv2.imread(str(p), 0); k = 320 / min(im.shape); im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); s = cv2.SIFT_create(400); out = []
    for g in (im, im[:, ::-1].copy()):
        q, d = s.detectAndCompute(g, None); d = np.sqrt(d / d.sum(1, keepdims=True)) if len(q) else np.zeros((0, 128), "f"); out.append((np.float32([a.pt for a in q]).reshape(-1, 2), d.astype("f")))
    return out


def match(ij):
    i, j = ij; best = 0; a, da = D[i][0]
    for b, db in D[j]:
        if min(len(a), len(b)) < 8: continue
        s = da @ db.T; o = np.argpartition(-s, 1, 1)[:, :2]; r = np.arange(len(a)); s1, s2 = np.maximum(s[r, o[:, 0]], s[r, o[:, 1]]), np.minimum(s[r, o[:, 0]], s[r, o[:, 1]])
        k = (2 - 2 * s1) < .64 * (2 - 2 * s2)
        if k.sum() < 6: continue
        M, inl = cv2.estimateAffine2D(a[k], b[s.argmax(1)[k]], ransacReprojThreshold=4, maxIters=500)
        if M is not None and .2 < abs(np.linalg.det(M[:, :2])) < 5: best = max(best, int(inl.sum()))
    return i, j, best


if __name__ == "__main__":
    with mp.Pool(3) as p: D = p.map(sift, P, 20)
    t0 = time.time(); print("sift done", flush=True); S = X @ X.T; S[lab[:, None] != lab[None]] = -1; np.fill_diagonal(S, -1); nn = np.argsort(-S, 1)[:, :15]; pr = sorted({tuple(sorted((i, int(j)))) for i in range(len(P)) for j in nn[i]}); print("pairs", len(pr), flush=True)
    with mp.Pool(3) as p:     # forked after D exists
        R = []
        for r in p.imap_unordered(match, pr[::int(os.environ.get("STEP", 1))], 100):
            R.append(r)
            if len(R) % 5000 == 0: print(len(R), round(time.time() - t0), "s", flush=True)
    pr = [r[:2] for r in R]
    n = np.array([r[2] for r in R]); print("inliers histogram", dict(zip([0, 5, 8, 10, 12, 15, 20, 30, 50, 100], np.histogram(n, [0, 5, 8, 10, 12, 15, 20, 30, 50, 100, 1e9])[0].tolist())))
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    for t in sorted({10, 12, 15, 20, 30, MIN}):
        k = n >= t; e = np.array(pr)[k]; g = connected_components(coo_matrix((np.ones(len(e)), e.T), (len(P),) * 2), False)[1]
        for c in sorted(set(lab)): z_ = np.bincount(g[lab == c]); z_ = z_[z_ > 0]; print(t, c, "groups", len(z_), "sizes", sorted(collections.Counter(z_.tolist()).items())[:14], "largest", z_.max())
        if t == MIN: json.dump({str(p): int(a) for p, a in zip(P, g)}, open(sys.argv[2], "w"))
    np.savez(sys.argv[2] + ".pairs.npz", pairs=np.array(pr), n=n)
