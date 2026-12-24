---
description: "Tasks for the book-aware candidate list"
---

# Tasks: Book-aware candidate list for the vision model

**Input**: [Design documents](./)

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/vision-request.md, quickstart.md

**Tests**: included. The spec requires measurement (FR-008), and the plan names a no-key test and a local runner.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an incomplete task)
- **[Story]**: the user story the task belongs to (US1, US2, US3)

## Phase 1: Setup

- [X] T001 [P] Create the local runner `test/vision/worker-local.mjs`. It imports `worker/worker.js`, serves its `fetch()` on 127.0.0.1:8787 through Node's `http`, and passes `env = { GEMINI_API_KEY: process.env.GEMINI_API_KEY }`. It never prints the key and exits with a clear message when the key is missing (plan R5).
- [X] T002 [P] Re-score the recorded baseline with the current known-disease file and keep the output as the reference table: `python3 test/vision/plantdoc-eval.py score test/vision/runs/prod-baseline.jsonl`.

## Phase 2: Foundational (blocks all stories)

- [X] T003 Extend `tools/sync_guide_index.py` to generate `CROP_LISTS` (data-model.md `CROP_LISTS.book`, `CROP_LISTS.known`) and `CROP_IDS` (data-model.md `CROP_IDS`) from `data/diagnose.json`, `data/treatments.json` and `data/known-unregistered.json`.
  - Use the override table in research.md R2.
  - Assert the validation rules in data-model.md `CROP_LISTS`.
  - Write both constants into `worker/worker.js` in place of `GUIDE_INDEX`.
- [X] T004 Run `python3 tools/sync_guide_index.py` twice and confirm that the second run leaves `worker/worker.js` unchanged.
- [X] T005 In `worker/worker.js`, resolve the crop as described in contracts/vision-request.md: `crop_id` if it is a key of `CROP_LISTS`, otherwise `CROP_IDS[normAr(crop)]`. Stop reading the client `candidates` field.

**Checkpoint**: the Worker knows each crop's `book` and `known` lists and no longer accepts a list from the client.

## Phase 3: User Story 1 - the diagnosis names the book disease more often (P1) 🎯 MVP

**Goal**: covered crops get book names + known names in the prompt; other crops get no list; alternatives are free.

**Independent test**: `node test/vision/worker-lists.test.mjs` checks 1, 2 and 5 (research.md R6). After that, the measurement in Phase 6.

- [X] T006 [P] [US1] Create `test/vision/worker-lists.test.mjs`. It stubs `globalThis.fetch`, records the prompt sent to the model, and asserts:
  - the tomato prompt contains «الندوة المتأخرة» and «سبتوريا الطماطم»;
  - the cherry prompt contains no list;
  - a stubbed tomato answer «الندوة المتأخرة» returns `index_ok: true`.
- [X] T007 [US1] In `worker/worker.js` `promptFor`, put the prompt list (data-model.md Runtime "Prompt list" = `CROP_LISTS.book` + `CROP_LISTS.known`) in `CANDS_BLOCK` only when `book` is non-empty.
- [X] T008 [US1] In `worker/worker.js` `PROMPT` stage 2, add one line saying `alternatives` may contain names outside the list (research.md R4).

## Phase 4: User Story 2 - known diseases are named, never treated (P1)

**Goal**: a known-disease name never becomes a book match.

**Independent test**: check 4 in `test/vision/worker-lists.test.mjs`, plus the page's known-disease block in the browser.

- [X] T009 [US2] In `worker/worker.js` `indexGate`, match only against `CROP_LISTS.book` (data-model.md Runtime "Match list").
- [X] T010 [US2] Add check 4 to `test/vision/worker-lists.test.mjs`: a stubbed tomato answer «سبتوريا الطماطم» returns `index_ok` not true and `no_guide_entry: true`.

## Phase 5: User Story 3 - the page and the service agree (P2)

**Goal**: the page sends the crop's identity, and the list is built only in the Worker.

**Independent test**: checks 3 and 6 in `test/vision/worker-lists.test.mjs`; the page request in the browser.

- [X] T011 [US3] In `assets/js/diagnose.js` `visionFallback`, send `crop_id` (the selected `photoCropSel.value`) and stop sending `candidates`. Remove `visionCandidates()` if nothing else uses it.
- [X] T012 [P] [US3] Add checks 3 and 6 to `test/vision/worker-lists.test.mjs`:
  - a client `candidates` field with a fake name does not reach the prompt;
  - for every crop in `data/diagnose.json`, the list in the prompt equals `CROP_LISTS[id].book` + `CROP_LISTS[id].known`, and is empty for ids outside the book.
- [X] T013 [P] [US3] In `test/vision/plantdoc-eval.py`, send `crop_id` (the page id for the case's label, from `data/diagnose.json`) and stop sending `candidates`, as the page does.
- [X] T014 [US3] Bump `diagnose.js?v=` in `diagnose.html` and `sw.js`. (Already at `20261224-01` / `agromoon-v118` from this round, unpublished; no second bump.)

## Phase 6: Measurement (FR-008, SC-001 to SC-007)

- [X] T015 Run `node test/vision/worker-lists.test.mjs` and record the result.
- [ ] T016 BLOCKED (needs a key) Run the unchanged Worker (the `git stash` copy) through `test/vision/worker-local.mjs`, then `plantdoc-eval.py run … test/vision/runs/control-local.jsonl` and `score`.
- [ ] T017 BLOCKED (needs a key) Run the changed Worker through `test/vision/worker-local.mjs`, then `plantdoc-eval.py run … test/vision/runs/cands-local.jsonl` and `score`.
- [ ] T018 BLOCKED (after T016–T017) Compare against SC-001 to SC-007 and say which differences are a single image.

## Phase 7: Polish & cross-cutting

- [X] T019 Browser check in Chromium, desktop and mobile:
  - pick «ذرة» on `diagnose.html` against `test/serve.py` (MOCK=3) and confirm the request carries `crop_id=corn` and no `candidates`;
  - confirm RTL, layout and the known-disease block are unchanged.
- [X] T020 Confirm `test/serve.py` ignores `crop_id` without errors (its MOCK modes still answer).
- [X] T021 Append a report to `~/Desktop/themes/CLAUDE-CHANNEL.md` with changed files, the test result, the measurement status and the decision needed. Nothing is deployed.

## Dependencies & execution order

- Phase 1 tasks are independent of everything else.
- Phase 2 (T003 → T004 → T005) blocks all user stories.
- US1 (T006–T008) and US2 (T009–T010) both edit `worker/worker.js`, so they run one after the other. US3 T011, T013 and T014 touch other files and can run alongside them.
- Phase 6 T015 needs US1–US3 done. T016–T018 also need a key.
- Phase 7 comes last.

## Parallel opportunities

- T001 ∥ T002.
- T006 ∥ T011 ∥ T013 (test file, page, scorer).
- T012 ∥ T013.

## Implementation strategy

- **MVP**: Phases 1–3 (US1). The Worker sends book + known names for covered crops; verify offline with T006/T015.
- **Then**: US2 (protects against treatment for known diseases) and US3 (page identity).
- **Measurement**: Phase 6 runs as soon as a key is available. No improvement is claimed before it (Constitution II), and nothing is deployed (Constitution III).
