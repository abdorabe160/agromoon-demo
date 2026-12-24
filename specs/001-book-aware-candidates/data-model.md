# Data Model: Book-aware candidate list

## Inputs (existing files, unchanged by this feature)

- `data/treatments.json` → `entries[]`: `crop` (id), `crop_ar`, `disease`, `page`, `kind`, `products[]`. The source of book names.
- `data/known-unregistered.json` → `entries[]`: `id`, `name_ar`, `crop_ar`, `aliases_ar`, `signs_ar`, `safe_steps_ar`. The source of known names.
- `data/diagnose.json` → `crops[]`: `id`, `label`. The page's crop list.

## Generated (by `tools/sync_guide_index.py`, written into `worker/worker.js`)

### CROP_LISTS

Map from page crop id to `{ book: string[], known: string[] }`.
- `book`: names from `treatments.json` whose `crop_ar` is one of the id's book crops, in file order, without duplicates.
- `known`: `name_ar` of `known-unregistered.json` entries whose `crop_ar` is one of the id's book crops, minus any name already in `book`.
- Crops with no book entries are left out of the map, so no list is sent for them.

Validation (asserted by the generator):
- Every `book` name exists in `treatments.json` for that crop.
- Every `known` name exists in `known-unregistered.json`.
- `book` + `known` is at most 40 names.

### CROP_IDS

Map from the page label to the page crop id, for clients that send only the label. The Worker compares labels with `normAr` at lookup time, so only one normalizer exists.

### Book crops of a page id

Taken from the override table in [research.md](./research.md) R2. Otherwise, the `crop_ar` values of `treatments.json` entries with `crop == id`.

## Runtime

- **Prompt list** = `book` + `known` (only when `book` is non-empty).
- **Match list** for `indexGate` = `book` only.
- **Reading** (response): unchanged shape. `index_ok` is true only when the name matched a `book` name.

## Test set (existing)

`test/vision/cases-plantdoc.json`: 81 cases, each with `class`, `crop` (page label), `family`, `kind`. This feature adds `crop_id` to each case at run time, taken from the label through `data/diagnose.json`.
