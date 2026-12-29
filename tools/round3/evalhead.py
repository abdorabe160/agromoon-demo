"""Page-identical scoring of labels.json (headProbs + crop filter + per-crop minimum) on saved embeddings.
usage: python -I evalhead.py labels.json EMB.npz [EXCLUDE.txt]   -> table per crop"""
import base64, collections, json, os, re, sys
import numpy as np
REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))


def sm(x): e = np.exp(x - x.max(-1, keepdims=True)); return e / e.sum(-1, keepdims=True)


def i8(b, n, d): return np.frombuffer(base64.b64decode(b), np.int8).reshape(n, d).astype(np.float32)


def head_probs(L, emb):
    h = L["head_override"]; X = emb / np.linalg.norm(emb, axis=1, keepdims=True)
    hb = np.array([h.get("healthy_bias", 0) if c in L["healthy_classes"] else 0 for c in L["classes"]])
    P = i8(h["b64"], h["n"], h["dim"]); P /= np.linalg.norm(P, axis=1, keepdims=True)
    pp = sm(X @ P.T * h["scale"] + hb); l = h.get("linear")
    if not l: return pp
    W = i8(l["b64"], h["n"], h["dim"]) * np.array(l["row_scale"])[:, None]
    q = sm((X @ W.T + np.array(l["bias"])) * l.get("logit_scale", 1) + hb)
    for c in l.get("proto_override_classes", []): i = L["classes"].index(c); q[:, i] = pp[:, i]
    return q


def crop_ids():
    """Same Arabic crop name -> crop id map the page builds at load time."""
    m = dict(re.findall(r'"([^"]+)": "([a-z]+)"', re.search(r"var map = \{(.*?)\};", open(f"{REPO}/assets/js/diagnose.js").read(), re.S)[1]))
    lab = json.load(open(f"{REPO}/data/diagnose.json"))["model"]["labels"]
    return {k: m[v["crop"]] for k, v in lab.items()}


def table(L, probs, y, crop):
    """y: class index. Per crop: n, crop-known acc, coverage, answered acc, confident errors, diseased answered as healthy."""
    C = np.array([crop[c] for c in L["classes"]]); H = np.array([c in L["healthy_classes"] for c in L["classes"]]); R = {}
    for i, t in enumerate(y):
        idx = np.where(C == C[t])[0]; j = idx[probs[i, idx].argmax()]; s = probs[i, j]
        a = s >= L.get("answer_min_by_crop", {}).get(C[t], L["answer_min"])
        for k in (C[t], "ALL"):
            r = R.setdefault(k, collections.Counter()); r["n"] += 1; r["ok"] += j == t; r["ans"] += a; r["ans_ok"] += a and j == t
            r["dis"] += not H[t]; r["d2h"] += H[j] and not H[t]; r["d2h90"] += bool(H[j] and not H[t] and s >= 0.9)
    return R


def show(R):
    print(f"{'crop':11s}{'n':>4s}  crop-known      coverage   answered-acc   conf-err/n    dis->healthy(any / >=0.90)")
    for k in sorted(R, key=lambda k: (k == "ALL", k)):
        r = R[k]; f = lambda a, b: f"{a}/{b} {100 * a / b:.1f}%" if b else "-"
        print(f"{k:11s}{r['n']:4d}  {f(r['ok'], r['n']):15s} {100 * r['ans'] / r['n']:5.1f}%   {f(r['ans_ok'], r['ans']):14s} {f(r['ans'] - r['ans_ok'], r['n']):12s}  {r['d2h']}/{r['dis']} / {r['d2h90']}/{r['dis']}")


if __name__ == "__main__":
    L = json.load(open(sys.argv[1])); z = np.load(sys.argv[2]); ps = z["paths"]
    ex = set(open(sys.argv[3]).read().split("\n")) if len(sys.argv) > 3 else set()
    k = [i for i, p in enumerate(ps) if p.split("/")[-2] in L["classes"] and "/".join(p.split("/")[-2:]) not in ex]
    y = [L["classes"].index(ps[i].split("/")[-2]) for i in k]
    show(table(L, head_probs(L, z["emb"][k]), y, crop_ids()))
