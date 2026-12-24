# Research: Book-aware candidate list

## R1. Where the candidate list is built

- **Decision**: in the Worker only, from generated constants. The page sends the crop id; any `candidates` field sent by a client is ignored.
- **Rationale**:
  - Today the page never sends a list. `visionCandidates()` compares «الطماطم» with «طماطم» without dropping «ال», and the Worker silently fills in `GUIDE_INDEX`.
  - Building the list in one place makes FR-006 true by construction.
  - The Worker currently trusts a client list and puts it straight into the prompt. Ignoring it closes the only way a non-book name can reach the prompt (FR-007).
- **Alternatives considered**:
  - Page and Worker each build the list from shared JSON: two implementations of the crop mapping, so they can drift.
  - Page sends both lists and the Worker validates them: more code, and the result is the same.

## R2. Crop identity

- **Decision**: map page crop ids (from `data/diagnose.json`) to book crops by the crop name the treatments use for the same id. A short override list covers the ids that differ:

| page id | book crop(s) |
|---|---|
| `beet` | «بنجر السكر» |
| `sweetpotato` | «البطاطا» |
| `commonbean` | «الفاصوليا» |
| `palm` | «النخيل» |
| `squash` | «الكوسة»، «القرع العسلى» |
| `melon` | «الشمام» (the treatments' own `melon` id is «بطيخ اللب», a different crop) |
| `cucumber` | «الخيار»، «الكانتالوب» (the page label is «خيار وكنتالوب») |

- `corn` already resolves through the treatments' `corn` id to «الذرة الشامية». Entries filed under the second id `maize` share the same crop name, so they are included.
- The Worker also keeps a label → id table, so an old cached page that sends only the label still gets a list.
- **Rationale**: the page already has stable ids. The label «ذرة» can never equal «الذرة الشامية», with or without «ال».
- **Alternatives considered**: matching on the first word of the label breaks «فول» (faba vs soybean vs groundnut).

## R3. Known names in the list

- **Decision**: the prompt list is the book names followed by the known-disease names for the crop's book crops, without duplicates (a book name wins). `indexGate` matches only against book names.
- **Rationale**: the brief's measurement showed a book-only list pulls these diseases onto wrong book names (top-3 69%). Giving the model the right name for them should keep top-3 up. Keeping them out of `indexGate` keeps them away from any treatment (FR-003).
- **Alternatives considered**: a second, separately labelled list in the prompt. Not needed for naming, and it makes the prompt longer.

## R4. Alternatives stay free

- **Decision**: one line in the prompt: alternatives do not have to come from the list.
- **Rationale**: top-3 is scored on the alternatives. A list-only constraint was the most likely cause of the 78.6% → 69.0% drop in the brief's measurement.

## R5. Measuring without a deploy

- **Decision**: `test/vision/worker-local.mjs` imports `worker/worker.js` and serves its `fetch()` on 127.0.0.1:8787 with `env = { GEMINI_API_KEY: process.env.GEMINI_API_KEY }`. `plantdoc-eval.py run` points at it.
- **Rationale**: it measures the exact Worker code, unlike `test/serve.py`, which has its own Python copy of the prompt. It needs only the key, no Cloudflare token. Node 22 has `Request`, `FormData` and `fetch` built in.
- **Alternatives considered**:
  - `wrangler dev`: not installed and needs network installs.
  - A staging deploy: needs a Cloudflare token and an OK.

## R6. Testing without a key

- **Decision**: `test/vision/worker-lists.test.mjs` replaces `globalThis.fetch` with a stub that records the prompt and returns a fixed model answer.
- **Asserts**:
  1. Tomato's prompt contains its book names and «سبتوريا الطماطم».
  2. Cherry's prompt contains no list.
  3. A client-sent `candidates` field is ignored.
  4. A stubbed answer «سبتوريا الطماطم» comes back with `index_ok` not true.
  5. A stubbed answer «الندوة المتأخرة» for tomato comes back with `index_ok` true.
  6. For every page crop, the list equals its book names plus its known names.
- **Rationale**: covers FR-001/002/003/006/007 and SC-003/SC-006 offline.
