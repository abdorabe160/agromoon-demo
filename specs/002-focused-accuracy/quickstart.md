# Quickstart: validating spec 002

All commands run from the repository root. None of them publishes anything.

1. **Focus list is valid**: `python3 tools/focus_check.py`. Every name is in the book or the known file for its crop, every page matches, and every rule has a source.
2. **Focus set**:
   - `python3 test/vision/plantdoc-eval.py build-focus` → `test/vision/cases-focus-v1.json`. Run it once; it refuses to overwrite.
   - The coverage table prints per problem. Gaps are listed as gaps.
3. **No-key tests**: `node test/vision/worker-lists.test.mjs && node test/vision/worker-focus.test.mjs`. They check levels and «غير مؤكد», that all-«مش عارف» equals no answers, the tie-break on look-alike pairs, and that `unsure` never gets `index_ok`.
4. **Offline replay** of recorded answers through the new levels: `python3 test/vision/plantdoc-eval.py replay test/vision/runs/prod-baseline.jsonl`.
5. **With a key** (control first, then the change, same images):
   ```
   GEMINI_API_KEY=… node test/vision/worker-local.mjs &        # current code
   python3 test/vision/plantdoc-eval.py run http://127.0.0.1:8787/ test/vision/runs/focus-<name>.jsonl --cases test/vision/cases-focus-v1.json
   python3 test/vision/plantdoc-eval.py score test/vision/runs/focus-<name>.jsonl --cases test/vision/cases-focus-v1.json
   ```
   For the control run, check out the unchanged Worker (`git stash`) before starting the server.
6. **Field data path**, with a sample photo carrying GPS EXIF:
   - `python3 tools/field_intake.py add …` → stored without EXIF; a second `add` is refused.
   - `correct` → version 2, and version 1 is still readable.
   - `export` → `cases-field-v1.json`.
7. **Browser**: `MOCK=3 python3 test/serve.py`, then open `diagnose.html`:
   - the 3 questions show, with «مش عارف» selected;
   - the weather answer is pre-filled;
   - the result shows words, no percentage;
   - RTL holds on desktop and at 390 px.
