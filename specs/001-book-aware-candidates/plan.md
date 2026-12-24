# Implementation Plan: Book-aware candidate list for the vision model

**Branch**: `001-book-aware-candidates` (work is still on `main`; no branch hook is installed) | **Date**: 2026-12-24 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-book-aware-candidates/spec.md`

## Summary

The model gets a candidate list for crops the book covers. The list is the crop's book entries followed by the known-disease
names for that crop. Only book entries can produce a book match (`index_ok`); known names only help naming.

The list is built in one place, the Worker, from tables generated out of `data/treatments.json`,
`data/known-unregistered.json` and `data/diagnose.json`:
- The page sends the crop id it already has.
- The Worker ignores any list sent from outside.
- Alternatives are free.

Measurement runs the real `worker.js` locally through a small Node runner, so no deploy is needed, only a key.

## Technical Context

**Language/Version**: JavaScript (Cloudflare Worker ES module; plain ES5-style browser JS on the page), Python 3.12 for data tools and scoring, Node 22 for local tests

**Primary Dependencies**: none new. Node 22 built-ins (`fetch`, `Request`, `FormData`, `http`); Pillow (already used by `test/vision/plantdoc-eval.py`)

**Storage**: static JSON files in `data/`; generated constants inside `worker/worker.js`

**Testing**: Node assert script with a stubbed model call (no key); `test/vision/plantdoc-eval.py` on the fixed 81-image set (needs a key)

**Target Platform**: Cloudflare Workers (service); mobile and desktop browsers (page, served by GitHub Pages)

**Project Type**: static web site + one serverless function

**Performance Goals**: average response time within 1 s of the 4.13 s baseline (SC-005)

**Constraints**: no deploy without Abdulrahman's OK; key only from `env.GEMINI_API_KEY`; prompt list capped at 40 names; audio untouched

**Scale/Scope**: 62 page crops, 62 book crops, 256 book names, 6 known-disease entries

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Status |
|---|---|---|
| I. Book only | List = book names + known-disease names only. Known names never produce `index_ok` or a treatment. No pesticide or dose is involved. | PASS |
| II. Measure before claiming | The fixed 81-image set, the same scorer and the baseline are named. The "after" measurement is a task that is blocked until a key is available, and no improvement is claimed before it runs. | PASS (blocked task, no claim) |
| III. No publish without OK | Local runner only. Deploy is not a task in this plan. | PASS |
| IV. Farmer-facing UI | The only page change is one extra form field. No visible text change, RTL and layout untouched, audio untouched. A browser check is still a task. | PASS |
| V. Secrets | The local runner passes `process.env.GEMINI_API_KEY` into the Worker's `env` and never prints it. | PASS |

Post-design re-check (after Phase 1): unchanged, all PASS.

## Project Structure

### Documentation (this feature)

```text
specs/001-book-aware-candidates/
├── plan.md              # this file
├── research.md          # Phase 0
├── data-model.md        # Phase 1
├── quickstart.md        # Phase 1
├── contracts/
│   └── vision-request.md
├── checklists/
│   └── requirements.md
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
worker/worker.js                  # CROP_LISTS + CROP_IDS replace GUIDE_INDEX; promptFor/indexGate use them
tools/sync_guide_index.py         # generates CROP_LISTS + CROP_IDS (was: GUIDE_INDEX)
assets/js/diagnose.js             # sends crop_id; stops sending candidates
diagnose.html, sw.js              # script version bump
test/vision/worker-local.mjs      # NEW: runs worker.js's fetch() on 127.0.0.1:8787 (needs key)
test/vision/worker-lists.test.mjs # NEW: no-key checks with a stubbed model call
test/vision/plantdoc-eval.py      # sends crop_id like the page; scorer unchanged
```

**Structure Decision**: keep the existing layout: static site at the root, Worker in `worker/`, tools in `tools/`, tests in `test/vision/`. Two new test files, no new project.

## Complexity Tracking

No constitution violations to justify.
