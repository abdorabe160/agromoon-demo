# Implementation Plan: Focused accuracy for the photo diagnosis

**Branch**: `002-focused-accuracy` (on `main`, no branch hook) | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-focused-accuracy/spec.md`

## Summary

The work narrows to 14 problems on tomato, potato, cucumber, pepper and citrus. One data file holds the focus list: names, book pages, sources, look-alike pairs and condition rules. The Worker and the scorer both read it. A frozen focus evaluation set (about 150 field images) is built before any change.

Four phases, each with a report:
- **A**: focus list, focus set, scorer upgrades, offline numbers, plus per-crop look-alike hints in the prompt for the 5 focus crops.
- **B**: the 3 questions and the deterministic tie-break.
- **C**: confidence words, «غير مؤكد» and no treatment when unsure, replacing the percentage badge.
- **D**: the private field-photo intake and export.

Model runs wait for a Gemini key. Replay and no-key tests run now.

## Technical Context

**Language/Version**: plain JavaScript (ES2019, no build) for the page and the Worker; Python 3.12 for tools and the scorer; Node 22 for the Worker tests.

**Primary Dependencies**: none new. Pillow (already used by the scorer) for image hashing and EXIF stripping; Open-Meteo (already used by `weather.js`) for the weather pre-fill.

**Storage**: JSON files in the repository (`data/focus.json`, case files). Field photos live in a private folder outside the repository.

**Testing**:
- `node test/vision/*.test.mjs`, with the model stubbed;
- `python3 -I tools/*_check.py` self-checks;
- Chromium through `playwright-core` for the UI.

**Target Platform**: GitHub Pages (static site) and a Cloudflare Worker.

**Project Type**: static web site + a single-file Worker.

**Performance Goals**: average photo-to-result time within 1 s of the baseline (SC-007). The prompt grows by about 15 lines for focus crops only.

**Constraints**:
- no percentages under the photo;
- book-only pesticides;
- RTL and 390 px layout;
- the audio system is untouched;
- the key comes from env only;
- no publishing without OK.

**Scale/Scope**: 14 focus problems, 5 crops, about 150 evaluation images; field photos start at 0.

## Constitution Check

| principle | gate | status |
|---|---|---|
| I. Book-only pesticides | Treatments only for book matches at «عالية» or «متوسطة». TYLCV enters only as a sourced known entry with no pesticide, after OK. Condition rules carry sources. | PASS |
| II. Measure before claiming | A frozen focus set before any change. Every phase is reported on the focus set and the 81-image set. Gaps are labelled "not measured". Unmeasured model changes are reported as unmeasured. | PASS |
| III. No publish without OK | Nothing is deployed or pushed. The report goes to the channel. | PASS |
| IV. Farmer-facing UI | Words replace the percentage, which fixes an existing violation. The 3 questions default to «مش عارف». Checked in Chromium at desktop and 390 px. New sentences are listed as missing audio clips; the audio code is untouched. | PASS |
| V. Secrets | No new secret. Field photos stay outside the repository and are EXIF-stripped. | PASS |

Re-checked after design: PASS, no exceptions.

## Project Structure

### Documentation (this feature)

```text
specs/002-focused-accuracy/
├── spec.md, plan.md, research.md, data-model.md, quickstart.md
├── contracts/vision-request.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
data/focus.json                      # new: focus list, levels, condition rules (data-model.md FocusProblem)
data/known-unregistered.json         # TYLCV entry only after Abdulrahman's OK
worker/worker.js                     # focus hints in prompt, answers, alternatives_conf, level, tie-break
tools/sync_guide_index.py            # also embeds FOCUS (hints, pairs, rules, levels) into worker.js
tools/focus_check.py                 # new: validates data/focus.json against the book + known file
tools/field_intake.py                # new: add / correct / export field photos (private dir)
assets/js/diagnose.js                # 3 questions, weather pre-fill, words instead of percentage
diagnose.html, sw.js                 # question markup, version bump
test/vision/plantdoc-eval.py         # --cases, build-focus, per-problem table, wrong-but-confident, replay
test/vision/cases-focus-v1.json      # new, frozen
test/vision/worker-focus.test.mjs    # new: no-key tests for levels, answers, tie-break
```

**Structure Decision**: keep the existing layout. The focus list is data, read by the tools and embedded in the Worker by the existing generator, so the Worker stays one file.

## Complexity Tracking

No constitution violations.
