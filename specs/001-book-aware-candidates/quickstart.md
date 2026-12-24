# Quickstart: validate the book-aware candidate list

All commands run from the repository root.

## 1. Regenerate the Worker tables

```bash
python3 tools/sync_guide_index.py
```

Expected: it prints the number of crops with a list and the total book and known names. A second run changes nothing (`git diff --stat worker/worker.js` stays the same).

## 2. No-key checks

```bash
node test/vision/worker-lists.test.mjs
```

Expected: `ok` for each check in [research.md](./research.md) R6, and exit code 0.

## 3. Page check (browser)

Serve the site with `PORT=8000 python3 test/serve.py` (MOCK modes as before). Open `diagnose.html`, pick «ذرة», upload a leaf, and confirm the request sends `crop_id=corn` and no `candidates`. RTL and layout must not change.

## 4. Measurement (needs a key; nothing is deployed)

```bash
GEMINI_API_KEY=… node test/vision/worker-local.mjs &        # serves worker.js on 127.0.0.1:8787
python3 test/vision/plantdoc-eval.py run http://127.0.0.1:8787/ test/vision/runs/cands-local.jsonl
python3 test/vision/plantdoc-eval.py score test/vision/runs/cands-local.jsonl
```

Compare with the baseline: `python3 test/vision/plantdoc-eval.py score test/vision/runs/prod-baseline.jsonl`.

To control for the model, also run the unchanged Worker (`git stash` or the `main` copy) through the same runner. Baseline and candidate then differ only in the code. Pass/fail is judged against SC-001 to SC-007 in the [spec](./spec.md).
