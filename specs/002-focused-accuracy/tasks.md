---
description: "Tasks for focused accuracy (spec 002)"
---

# Tasks: Focused accuracy for the photo diagnosis

**Input**: [Design documents](./)

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/vision-request.md, quickstart.md

**Tests**: included (FR-003 requires measurement; quickstart.md names the no-key tests).

**Phases and reports**: the user asked for a report after each phase. Each user-story phase ends with a report task to `~/Desktop/themes/CLAUDE-CHANNEL.md`.

## Format: `[ID] [P?] [Story] Description`

## Phase 1: Setup

- [X] T001 [P] Add `--cases FILE` to `run` and `score` in `test/vision/plantdoc-eval.py` (default: the 81-image set). Add a per-problem table and a wrong-but-confident count (wrong top-1 with confidence ≥ the «عالية» threshold).
- [X] T002 [P] Add `replay OUT.jsonl` to `test/vision/plantdoc-eval.py`: re-score recorded answers through the level rules (research.md R3) without calling the model.

## Phase 2: Foundational

- [X] T003 Create `data/focus.json` with the 14 problems of research.md R1. Fields per data-model.md: `FocusProblem.id`, `FocusProblem.crop_id`, `FocusProblem.names_ar`, `FocusProblem.name_en`, `FocusProblem.book_pages`, `FocusProblem.impact_sources`, `FocusProblem.lookalikes`, `FocusProblem.parts`, `FocusProblem.weather_favours`, `FocusProblem.rule_sources`, `FocusProblem.eval_classes`, `FocusProblem.pending`. Add `levels` with the provisional thresholds (research.md R3).
- [X] T004 Create `tools/focus_check.py`. It validates `data/focus.json` against the generated `CROP_LISTS`, `data/treatments.json` pages and `data/known-unregistered.json`, enforcing the data-model.md `FocusProblem` rules (`names_ar` membership, `book_pages` match, `rule_sources` required with `weather_favours`, `lookalikes` on the same crop).
- [X] T005 Add `build-focus` to `test/vision/plantdoc-eval.py`. It writes `test/vision/cases-focus-v1.json` (data-model.md `FocusCase.id`, `FocusCase.file`, `FocusCase.crop`, `FocusCase.crop_id`, `FocusCase.problem`, `FocusCase.dataset`, `FocusCase.licence`, `FocusCase.class`, `FocusCase.sha1`, `FocusCase.dhash`), following the source order and dedup rules of research.md R2. It refuses to overwrite and prints coverage with the gaps.
- [X] T006 Fetch about 40 images per needed class (Downy_Mildew, Gummy_Stem_Blight, Fresh_Leaf) from Project-AgML `cucumber_disease_classification` through the rows API into `~/agromoon-train/data/broad/cucumber_bd/` with a `_manifest.jsonl`. Check the Mendeley licence and record it (or `unverified`) in `~/agromoon-train/out/broad/DATASETS.md`.
- [X] T007 Run T005 once and freeze the set. Report coverage.

**Checkpoint**: the focus set is frozen before any diagnosis change.

## Phase 3: User Story 1 - Focus problems named right (P1) 🎯 MVP

- [X] T008 [US1] Offline numbers: score `prod-baseline.jsonl` per problem for the focus problems it covers; count book-matched answers that were the wrong disease (wrong treatments offered).
- [X] T009 [US1] Add the look-alike hint lines to `data/focus.json` (research.md R7), each with its source URL. Fetch and check every source before writing a line.
- [X] T010 [US1] Extend `tools/sync_guide_index.py` to embed `FOCUS` (hints per crop id, look-alike pairs, condition rules, levels) in `worker/worker.js`. In `promptFor`, add the hint block for focus crop ids only.
- [X] T011 [P] [US1] Create `test/vision/worker-focus.test.mjs`. It checks that the tomato prompt has the hint block and that the cherry and wheat prompts are byte-identical to the spec 001 prompts.
- [X] T012 [US1] Draft a TYLCV known entry with cited sources in `specs/002-focused-accuracy/tylcv-draft.json` (not in `data/`) for Abdulrahman's OK.
- [ ] T013 [US1] BLOCKED (key) Run the focus baseline (unchanged Worker) and the US1 change on `cases-focus-v1.json`, plus the 81-image set.
- [X] T014 [US1] Phase A report to the channel.

## Phase 4: User Story 2 - Three questions as signals (P1)

- [X] T015 [US2] Add the 3 questions to `diagnose.html` near the photo crop field: native selects defaulting to «مش عارف», values per data-model.md Answers (`part`, `onset`, `weather`).
- [X] T016 [US2] In `assets/js/diagnose.js`, send `part`, `onset`, `weather`, `weather_auto` (contracts/vision-request.md). Pre-fill weather from Open-Meteo `past_days=3` for the governorate selected in the weather box (research.md R4); fall back to «مش عارف».
- [X] T017 [US2] In `worker/worker.js`, read the answers (unknown values → empty) and add the context line to the prompt only when at least one is set. Add the deterministic tie-break for look-alike pairs using `FOCUS` rules and set `used_answers`.
- [X] T018 [US2] Show «استخدمنا إجابتك: …» in `renderVision` when `used_answers` is set.
- [X] T019 [P] [US2] Add to `test/vision/worker-focus.test.mjs`:
  - all-empty answers → prompt and result identical to no fields;
  - an unknown value is ignored;
  - pepper bacterial spot → powdery mildew swap on `weather=hot_dry` only (the tomato early↔late swap was dropped: UC IPM says both blights favour cool, humid weather, research.md R4); no swap for tomato early blight + late blight on `hot_dry`;
  - no swap on non-focus crops.
- [X] T020 [US2] Browser check (desktop + 390 px): questions, pre-fill, request fields, RTL.
  - Done 2026-12-24 with `/tmp/agro-shot/shot-questions.js` (stubbed `/api/vision`): prefill Cairo → «برد» + note; fields `part=leaves onset=week weather=cold weather_auto=1`; manual change → `auto=0`, note hidden; RTL, no horizontal scroll at 390 px.
- [X] T021 [US2] Phase B report to the channel (no-harm result; effect = waiting for field cases).

## Phase 5: User Story 3 - Words and «غير مؤكد» (P1)

- [X] T022 [US3] In `worker/worker.js`:
  - add `alternatives_conf` to `SCHEMA` and the prompt;
  - a weather-swapped answer (`swapped_from` set) is at most «متوسطة» and never gets a treatment (today `indexGate` still sets `index_ok` on the swapped book name; the live page shows no pesticide on the vision path, so this lands with the level gate here);
  - compute `level` and `alternatives_level` from `FOCUS.levels` (data-model.md Result additions);
  - when `level == "unsure"`, clear `index_ok`, `guide_match` and `no_guide_entry`.
- [X] T023 [US3] In `assets/js/diagnose.js` `renderVision`:
  - replace the «ثقة الموديل N%» badge with the word;
  - show alternatives with their words;
  - show «غير مؤكد» plus next steps for `unsure`;
  - offer the book treatment only for levels in `treatment_levels` (FR-009: «عالية» only). Done in the Worker via `index_ok`; the vision path on the page shows no pesticide table today, so nothing more on the page.
- [X] T024 [P] [US3] Add to `test/vision/worker-focus.test.mjs`: thresholds → words; `unsure` never `index_ok`; an alternative's word never above the best guess's.
- [X] T025 [US3] Replay `prod-baseline.jsonl` through the levels (T002) and report precision per word, the «غير مؤكد» rate, and wrong treatments before vs after.
- [X] T026 [US3] Browser check: no `%` anywhere in `#dx-vision`; RTL; 390 px.
- [X] T027 [US3] List new farmer-facing sentences as missing audio clips. Phase C report to the channel.

## Phase 6: User Story 4 - Field-photo data path (P2)

- [X] T028 [US4] Create `tools/field_intake.py` with `add`, `correct`, `export`, following data-model.md `FieldRecord.id`, `FieldRecord.version`, `FieldRecord.prev`, `FieldRecord.sha256`, `FieldRecord.crop_id`, `FieldRecord.problem_ar`, `FieldRecord.part`, `FieldRecord.onset`, `FieldRecord.weather`, `FieldRecord.date`, `FieldRecord.governorate`, `FieldRecord.confirmed_by`, `FieldRecord.method`, `FieldRecord.consent`, `FieldRecord.split`, `FieldRecord.source`, `FieldRecord.added_at`. It works on a private dir (`AGROMOON_FIELD_DIR`, default `~/agromoon-field`) and refuses a dir inside the repository.
- [X] T029 [US4] Add an assert-based self-test in `tools/field_intake.py --self-test` on a temp dir:
  - a GPS-tagged image comes out with no EXIF;
  - a duplicate is refused;
  - missing consent is refused;
  - a correction creates version 2 and version 1 stays;
  - export gives the eval split only.
- [X] T030 [US4] Write `docs/field-photos.md` for the agronomists: how to add a photo, the consent wording, the confirmation methods.
- [X] T031 [US4] Phase D report to the channel.

## Phase 7: Polish

- [X] T032 Run every no-key test plus `tools/focus_check.py` and `tools/field_intake.py --self-test`.
- [X] T033 Final report: all numbers so far, what is blocked on the key, and decisions for Abdulrahman (focus list, TYLCV entry, publish).

## Dependencies

- Setup → Foundational (T003–T007) → US1 → US2 → US3 → US4. US2 and US3 both edit `worker.js` and `diagnose.js`, so they run in sequence. US4 is independent of US1–US3 after Foundational.
- Every BLOCKED task needs `GEMINI_API_KEY`.

## Parallel opportunities

- T001 ∥ T002.
- T011 ∥ T012.
- US4 (T028–T030) can run alongside US2/US3.

## Implementation strategy

- **MVP**: Foundational + US1. The frozen focus set and offline numbers come first, because every later claim needs them.
- **Then**: US2, then US3, then US4, with a report after each.
