# Data Model: Focused accuracy

## FocusProblem — `data/focus.json` → `problems[]`

| field | type | rule |
|---|---|---|
| `id` | string | unique slug, e.g. `tomato-late-blight` |
| `crop_id` | string | a page crop id from `data/diagnose.json`; one of `tomato`, `potato`, `cucumber`, `pepper`, `citrus` |
| `names_ar` | string[] | ≥ 1. Every name is a book name for that crop (in `CROP_LISTS[crop_id].book`) or a `known-unregistered.json` `name_ar`. TYLCV stays `pending: true` until its known entry exists |
| `name_en` | string | |
| `book_pages` | int[] | the page of every book name; empty for known entries |
| `impact_sources` | url[] | ≥ 1 |
| `lookalikes` | string[] | ids of other focus problems on the same crop |
| `parts` | enum[] ⊆ {leaves, stem, fruit, roots} | the parts where it shows |
| `weather_favours` | enum[] ⊆ {humid, hot_dry, mild, cold} | from the sources in `rule_sources` |
| `weather_against` | enum[] ⊆ {humid, hot_dry, mild, cold} | weather the source says works against it; disjoint from `weather_favours` |
| `weather_ar` | string | the source's conditions in Arabic, sent to the model only when the farmer answered the weather question |
| `rule_sources` | url[] | required when any `weather_*` or `parts` is set |
| `eval_classes` | string[] | `dataset:class` names that count as this problem in the evaluation |
| `match` | string[] | ≥ 1 keyword; an answer naming the problem contains one of them after `normAr`-style folding (used by the scorer, like `family` in the 81-image set) |
| `pending` | bool | true = not shown as an answer yet |

Top level also has `levels` (`high`, `unsure_below`: numbers in [0, 1]) and `healthy` (`crop_id` → `dataset:class` list).

## FocusCase — `test/vision/cases-focus-v1.json` (frozen)

| field | type | rule |
|---|---|---|
| `id` | string | `<dataset>/<class>/<file>` |
| `file` | path | local, outside the repository |
| `crop` | string | page label (as in the 81-image set) |
| `crop_id` | string | page id |
| `problem` | string | FocusProblem `id`, or `healthy-<crop_id>` |
| `dataset`, `licence`, `class` | string | from `DATASETS.md`; `licence` may be `"unverified"` |
| `sha1`, `dhash` | hex | used for deduplication at build time |

## Answers (request fields, all optional)

- `part`: `leaves` / `stem` / `fruit` / `roots` / empty.
- `onset`: `days` / `week` / `weeks` / empty.
- `weather`: `humid` / `hot_dry` / `mild` / `cold` / empty.
- `weather_auto`: `1` when pre-filled and not changed by the farmer.

Empty means «مش عارف».

## Result additions (response)

- `alternatives_conf`: number[], parallel to `alternatives`. Returned by the model and clamped to [0, 1].
- `level`: `high` / `medium` / `unsure`, for the best guess, from the thresholds in `data/focus.json` → `levels`.
- `alternatives_level`: `high` / `medium` / `low` for each alternative, never above `level`.
- `used_answers`: string[], the answers that changed the ranking (for example `["weather"]`).
- When `level == "unsure"`: `index_ok` is false, so no treatment is offered, and the page says «غير مؤكد».

## FieldRecord — `<field dir>/records.jsonl` (append-only)

| field | type | rule |
|---|---|---|
| `id` | string | stable across versions |
| `version` | int | starts at 1, +1 per correction |
| `prev` | int or null | the version this replaces |
| `sha256` | hex | hash of the stripped image; unique across `id`s |
| `crop_id`, `problem_ar` | string | `problem_ar` is a book or known name for the crop, or `healthy` |
| `part`, `onset`, `weather` | enum or "" | same values as Answers |
| `date` | YYYY-MM-DD | when the photo was taken |
| `governorate` | string | |
| `confirmed_by`, `method` | string, enum {field_visit, lab, agronomist_photo_review} | required |
| `consent` | {by, date, scope ∈ {eval, eval+improve}} | required |
| `split` | `eval` / `improve` | from the first hex digit of `sha256` (even → eval); `improve` only if consent allows, otherwise `eval` |
| `source`, `added_at` | string, ISO time | |
