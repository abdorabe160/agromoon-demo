# Feature Specification: Focused accuracy for the photo diagnosis

**Feature Branch**: `002-focused-accuracy` (work stays on `main`, no branch hook)

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "Own the accuracy plan end to end. (1) Narrow the scope to the 10–15 highest-impact problems across the 5 most important Egyptian crops (tomato, potato, cucumber, pepper, citrus) and make those excellent. (2) Ask 3 questions before diagnosing: plant part, when it started, current weather/conditions, used as signals. (3) Make uncertainty explicit: best guess plus alternatives with confidence, and «غير مؤكد» instead of a guess. (4) Design the data path for real Egyptian field photos with confirmed diagnoses. Measure every step on the same evaluation set, report numbers, no publishing without Abdulrahman's approval. Work in phases with a report after each one."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - A tomato, potato, cucumber, pepper or citrus farmer gets the right name for the problems that matter most (Priority: P1)

A farmer photographs a sick leaf of one of the 5 focus crops. If the problem is one of the 14 focus problems, the answer names it correctly most of the time. When the name is in the book, the answer links to the book treatment. When it is a known disease with no registered pesticide, the answer shows the safe-steps block. Crops outside the focus keep working exactly as today.

**Why this priority**: These 5 crops and 14 problems cover most of what Egyptian vegetable and citrus farmers lose money to. A wrong name on them costs the most, both in crop and in wrong sprays.

**Independent Test**: Run the fixed focus evaluation set. Compare in-scope top-1, top-3 and wrong-but-confident answers with the baseline measured on the same images before any change.

**Acceptance Scenarios**:

1. **Given** a field photo of tomato late blight, **When** the farmer picks «طماطم» and sends it, **Then** the first answer is «الندوة المتأخرة» and the book treatment is offered.
2. **Given** a photo of pepper bacterial spot, **When** it is diagnosed, **Then** the answer names it and shows the known-disease block, never a pesticide.
3. **Given** a photo of a crop outside the 5 focus crops, **When** it is diagnosed, **Then** the result is the same kind of answer as before this feature.

---

### User Story 2 - The farmer answers 3 short questions and the answers change the result when they should (Priority: P1)

Before or right after choosing the photo, the farmer answers three questions, each with a «مش عارف» choice:
- which part of the plant is affected;
- when the problem started;
- what the weather has been like.

The weather answer is pre-filled from the governorate weather the page already shows, and the farmer can change it. The answers reach the diagnosis and break ties between look-alike problems. For example, late blight needs cool, wet weather, and powdery mildew favours dry, warm days. The result says which answer it relied on.

**Why this priority**: Look-alike problems (early vs late blight, downy vs powdery mildew) are the biggest source of wrong top-1 names in the baseline. Context the photo cannot show is the cheapest way to separate them.

**Independent Test**:
- With all answers «مش عارف», results on the focus set are the same as without questions (no harm).
- With answers recorded for field cases, top-1 on look-alike pairs is measured with and without the answers.

**Acceptance Scenarios**:

1. **Given** the farmer answers nothing, **When** the photo is sent, **Then** the diagnosis works exactly as without questions.
2. **Given** a photo where the model hesitates between early and late blight and the farmer answered «جو بارد ورطوبة/ندى», **When** the result shows, **Then** late blight is ranked first and the result says the weather answer was used.
3. **Given** the farmer picked «الثمار» as the plant part, **When** the result shows, **Then** names that only affect roots are not offered first.

---

### User Story 3 - The farmer sees how sure the answer is, and «غير مؤكد» instead of a guess (Priority: P1)

The result shows one best guess and up to 2 alternatives. Each has a confidence level in words (عالية / متوسطة / ضعيفة), never a percentage. When the evidence is too weak, the result says «غير مؤكد» and asks for a better photo or an engineer instead of naming a disease. A treatment from the book is shown only for a best guess with high or medium confidence.

**Why this priority**: A confident wrong name leads to a wrong spray. An honest «غير مؤكد» costs the farmer one more photo.

**Independent Test**: Use the recorded answers of the focus set:
- for each confidence word, check how often the best guess was right;
- count how many wrong answers were shown as «عالية».

**Acceptance Scenarios**:

1. **Given** a clear photo of a focus problem, **When** the result shows, **Then** the best guess has a word level and up to 2 alternatives with their own word levels, and no percentage appears anywhere under the photo.
2. **Given** a blurry or ambiguous photo, **When** the result shows, **Then** it says «غير مؤكد», names no disease as the answer, and offers no treatment.

---

### User Story 4 - Confirmed Egyptian field photos can be added and used (Priority: P2)

An agronomist confirms the diagnosis of a field photo, for example after a field visit or a lab test. The photo is added to a private, versioned collection together with the confirmed name, crop, plant part, date, governorate, the answers to the 3 questions, who confirmed it, and how. Location data inside the photo is removed. Nothing is ever overwritten: corrections create a new version. The collection feeds a field evaluation set, and later improvements to the diagnosis, without mixing the two.

**Why this priority**: Every image in the current sets comes from outside Egypt. Only Egyptian photos with confirmed answers can show whether the diagnosis works for Egyptian farmers. They also fill the gaps no public set covers.

**Independent Test**:
- Add a sample photo through the intake path. Check that location data is gone, the record is complete, and a second add of the same photo is refused.
- Add a correction. Check that it creates a new version.

**Acceptance Scenarios**:

1. **Given** a photo with GPS data and a confirmed label, **When** it is added, **Then** the stored copy has no location data and the record lists who confirmed it and how.
2. **Given** an existing record, **When** a correction is added, **Then** the old record stays readable and the new version is used from then on.
3. **Given** a photo without the farmer's consent recorded, **When** someone tries to add it, **Then** it is refused.

---

### Edge Cases

- **A focus problem with no images in any set** (tomato powdery mildew, citrus scale insects, cucumber powdery mildew on cucumber itself). It is reported as "not measured", never as 0% or 100%, until field photos arrive.
- **The farmer picks a focus crop but the photo shows another crop.** The crop check that exists today still applies.
- **Weather pre-fill is unavailable** (offline, or the API fails). The question falls back to «مش عارف» and the diagnosis still runs.
- **The farmer's answers contradict the photo** (says «ثمار» but sends a leaf). The photo wins. The answer only breaks ties and never overrides clear visual evidence.
- **A new known disease** (for example TYLCV) is needed in the focus list but is not in the book or the known-diseases file. It is drafted with cited sources and added only after Abdulrahman's OK. Until then it does not appear as an answer.
- **The same image appears in two public sets** (mirrors). Exact duplicates are dropped when the evaluation set is built.
- **Augmented copies** (rotated or cropped versions of one photo) in a public set must not fill a class. Near-duplicates are dropped.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The focus list MUST name 10–15 problems across tomato, potato, cucumber, pepper and citrus. Each entry has a cited reason for its impact in Egypt, its book page or known-disease entry, and how many evaluation images cover it.
- **FR-002**: A fixed focus evaluation set MUST be built once, before any diagnosis change, from field photos with recorded source and licence. It MUST contain about 10 images per in-scope problem with images, plus healthy leaves for each focus crop. It is never edited afterwards; a new set gets a new version name.
- **FR-003**: Every phase MUST report top-1, top-3, abstain count, wrong-but-confident count and average time on the focus set (overall, per crop and per problem). It MUST also report on the old 81-image set, so that out-of-scope crops are checked for no regression.
- **FR-004**: The photo flow MUST ask the 3 questions (plant part, when it started, weather), each with «مش عارف», and MUST NOT block the diagnosis when they are skipped.
- **FR-005**: The weather question MUST be pre-filled from the governorate weather already on the page when available, and the farmer MUST be able to change it.
- **FR-006**: The answers MUST reach the diagnosis. They MUST be able to change the ranking between look-alike problems only through stated, sourced condition rules. The result MUST say which answer was used.
- **FR-007**: The result MUST show one best guess plus up to 2 alternatives, each with a confidence word (عالية / متوسطة / ضعيفة). No percentage may appear under the photo.
- **FR-008**: When the evidence is below the agreed level, the result MUST say «غير مؤكد», name no disease as the answer, and offer no treatment. The level MUST be chosen from measured data, not guessed.
- **FR-009**: A book treatment MUST only be offered for a best guess that matched a book name with confidence «عالية». On the recorded live baseline, «عالية + متوسطة» offered 17 treatments with 12 wrong, and «عالية» only offered 5 with 2 wrong. The allowed levels are one value in the focus data file, pending Abdulrahman's confirmation.
- **FR-010**: The field-photo collection MUST record for each photo:
  - confirmed name, crop, plant part, date and governorate;
  - the answers to the 3 questions;
  - who confirmed it and how;
  - consent;
  - source.
- **FR-011**: The field-photo collection MUST strip location and device data from photos, refuse exact duplicates, and never overwrite: corrections are new versions.
- **FR-012**: Field photos MUST be kept out of the public site and the public repository.
- **FR-013**: Crops outside the 5 focus crops MUST keep today's behaviour.
- **FR-014**: New farmer-facing sentences MUST be listed as missing audio clips. The audio system itself is not changed.
- **FR-015**: External datasets MUST be used only for comparison or evaluation. Nothing may be trained, fine-tuned or given labels derived from them. Only field records with a named confirmer and confirmation method may feed improvement (the `improve` split).

### Key Entities

- **Focus problem**:
  - crop, Arabic name as in the book or the known-diseases file, and English name;
  - impact source;
  - book page or known entry;
  - look-alike partners;
  - condition rules (part, onset, weather) with sources;
  - number of evaluation images.
- **Focus evaluation case**: image, crop, true problem (or healthy), source dataset, licence, field or plain background.
- **Farmer answers**: plant part, onset, weather; each may be «مش عارف»; whether the weather was pre-filled.
- **Diagnosis result**: best guess, alternatives, confidence word for each, whether it is «غير مؤكد», which answers were used.
- **Field photo record**:
  - id, image fingerprint, confirmed name, crop, part, date, governorate, answers;
  - confirmer and method;
  - consent;
  - version and the previous version.

## Success Criteria *(mandatory)*

### Measurable Outcomes

The baseline is the unchanged diagnosis on the focus set, measured once before any change.

- **SC-001**: In-scope top-3 on the focus set reaches at least 90%, and in-scope top-1 rises by at least 10 points over the baseline.
- **SC-002**: Wrong answers shown with «عالية» are at most 5% of in-scope answers.
- **SC-003**: When the result says «عالية», the best guess is right at least 90% of the time on the focus set.
- **SC-004**: «غير مؤكد» is shown for at most 15% of in-scope photos.
- **SC-005**: The 81-image set does not get worse: top-1 at least 49.4% and top-3 at least 66.7%, within one image (1.2 points).
- **SC-006**: Answering the 3 questions takes a farmer under 20 seconds, and skipping them costs nothing: all-«مش عارف» results equal no-question results on the focus set.
- **SC-007**: Average time from sending the photo to the result stays within 1 second of the baseline.
- **SC-008**: 100% of stored field photos have no location data, and 0 records are overwritten.

## Assumptions

- **Focus list.** The proposed 14 problems:
  - tomato: late blight, early blight, TYLCV, powdery mildew, Tuta absoluta;
  - potato: late blight, early blight;
  - cucumber: downy mildew, powdery mildew, gummy stem blight;
  - pepper: powdery mildew, bacterial spot;
  - citrus: mites, scale insects.

  The list includes two pests (Tuta, mites/scale) because they are top visual problems on these crops. Abdulrahman can change the list; the plan does not depend on the exact names.
- **TYLCV** is not in the book or the known-diseases file. It enters only through a cited known entry approved by Abdulrahman. Its vector, whitefly, is in the book.
- **No Egyptian field photos with confirmed labels exist yet.** Until they do, the focus set uses public field datasets (CC BY 4.0 where recorded). The cucumber set's licence is verified before use.
- **The effect of the 3 answers can only be measured on cases that carry real answers.** Public images don't, so that effect is reported as "waiting for field cases". Only the no-harm check runs now.
- **Measuring any change to the diagnosis needs a Gemini key**, which is not available yet. Offline work runs now: building the set, replaying recorded answers, calibrating the confidence words. Live runs wait for the key. The control run uses the unchanged code on the same images.
- **Consent and confirmation** for field photos are collected by AgroMoon staff (agronomists), not by the public site. The site does not store farmers' photos today, and this feature does not change that.
