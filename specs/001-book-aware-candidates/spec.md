# Feature Specification: Book-aware candidate list for the vision model

**Feature Branch**: `001-book-aware-candidates`

**Created**: 2026-12-24

**Status**: Draft

**Input**: User description: "Book-aware candidate list for the AgroMoon vision model (brief step 2). The candidate list sent to the model for a crop = that crop's book entries plus the names of known diseases with no registered pesticide in Egypt for that crop; known names help the model name the disease but never count as a book match; the page's candidate builder must agree with the Worker; alternatives stay free. Goal: top-1 above the 49.4% baseline without top-3 dropping below 66.7% (brief target: top-3 at least 78%). Every change measured on the same 81 images. Out of scope: the percentage on the result badge."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - The diagnosis names the book disease more often (Priority: P1)

An Egyptian farmer picks a crop that the 2025 pesticide-committee book covers (for example tomato or potato), uploads a photo of a diseased leaf, and gets back the disease name exactly as the book writes it, so the recommendations guide can open the matching book table.

**Why this priority**: This is the reason for the change. Today the model names the disease freely and only about half the answers are right on the fixed test set (top-1 49.4%). A name that matches the book is what lets the farmer reach a registered treatment.

**Independent Test**: Run the fixed 81-image set against the changed reading service and compare top-1 and top-3 with the recorded baseline, overall and for the "disease in the book" group.

**Acceptance Scenarios**:

1. **Given** a crop with book entries and a photo of a disease that is in the book for that crop, **When** the farmer asks for a reading, **Then** the reading names that disease with the book's name.
2. **Given** a crop with no book entries (for example cherry or blueberry), **When** the farmer asks for a reading, **Then** the model names the problem freely, exactly as it does today.
3. **Given** any reading, **When** the model lists other possibilities, **Then** those possibilities are not limited to the candidate list.

---

### User Story 2 - Known diseases without a registered pesticide are named, never treated (Priority: P1)

A farmer's tomato leaf has Septoria (or corn rust, grey leaf spot, grape black rot, bacterial spot on tomato or pepper). None of these has an entry in the book. The reading should name the disease and show the "known disease, no registered pesticide in Egypt" block, instead of being pulled toward a book disease that the leaf does not have.

**Why this priority**: The brief's own measurement showed that giving the model only book names lowers top-3 to 69% because these diseases get forced onto wrong book names. A wrong book name is worse than no name: it points the farmer at a pesticide for a disease they do not have.

**Independent Test**: On the 18 images of the known-disease classes in the fixed set, count how often the reading names the right known disease and confirm that none of these readings is reported as a book match.

**Acceptance Scenarios**:

1. **Given** a tomato photo with Septoria, **When** the reading comes back naming Septoria, **Then** the result shows the known-disease block and no treatment, and the reading is not marked as a book match.
2. **Given** a crop that has known diseases but the leaf shows a book disease, **When** the reading comes back, **Then** the book disease is named and matched to the book as today.
3. **Given** a known-disease name for one crop, **When** the farmer picked a different crop, **Then** that name is not offered for that crop.

---

### User Story 3 - The page and the reading service agree on the list (Priority: P2)

Whatever crop the farmer picks from the list on the diagnosis page, the reading service builds the candidate list for exactly that crop, from one place, so the page and the service cannot disagree.

**Why this priority**: Today the page never sends a list (it compares crop names with and without the Arabic article «ال», so nothing matches), and the service silently fills in its own. Corn and "squash" get no list at all because their labels differ from the book's crop names. Two sources that disagree make the measurement meaningless.

**Independent Test**: For every crop in the page's crop list, take what the page sends to identify the crop and check that the service builds the list from that crop's book entries and known-disease names.

**Acceptance Scenarios**:

1. **Given** each crop in the page's crop list, **When** the page asks for a reading, **Then** the service builds the list for that crop and ignores any list sent from outside.
2. **Given** a crop whose page label differs from the book's crop name (corn = «الذرة الشامية», sweet potato, sugar beet, common bean, date palm, squash), **When** the list is built, **Then** it is built from the book's entries for that crop.

---

### Edge Cases

- A page crop that maps to more than one book crop (the page's "كوسة وقرع" covers the book's «الكوسة» and «القرع العسلى»): the list is the union of both, without duplicates.
- A crop whose book entries are all insects or mites (corn has four insects and root rots, no leaf disease): the crop is still "covered by the book" and gets a list; the effect on corn leaf diseases is reported separately in the measurement.
- The same disease name appears in the book and in the known-disease file for one crop: the book wins and it counts as a book match.
- The model answers with a name that is in neither list: the answer is kept as the model's guess, shown as "not in the book", as today.
- The reading service is busy or fails: behaviour stays as today (clear "no answer" message, no weaker substitute reading).
- A photo that is not a leaf: still rejected as today; a candidate list must not make the model name a disease on a non-leaf photo.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: For a crop that has entries in the 2025 book, the model MUST be given a candidate list made of that crop's book entries plus the known-disease names for that crop.
- **FR-002**: For a crop with no book entries, the model MUST NOT be given a candidate list.
- **FR-003**: A reading whose name comes from the known-disease list MUST NOT be reported as a book match and MUST NOT lead to any treatment, pesticide or dose.
- **FR-004**: A reading that names a known disease for the chosen crop MUST show the existing known-disease block (name, signs, safe steps, "no registered pesticide in Egypt — see an agronomist").
- **FR-005**: The other possibilities the model returns MUST NOT be restricted to the candidate list.
- **FR-006**: The page MUST identify the crop by its identity, not only by its display text. The candidate list MUST be built in one place from that identity, and a list sent from outside MUST be ignored.
- **FR-007**: The candidate list MUST contain only names from the book or from the known-disease file. No other disease name may be added.
- **FR-008**: Every change MUST be measured on the same fixed 81-image set and reported as top-1, top-3, abstain count and average response time, overall and per group (disease in the book, known disease, not covered, healthy), together with the baseline. Reports MUST say when a difference is a single image (1.2 points).
- **FR-009**: Nothing MAY be published or deployed without Abdulrahman's explicit OK; the measurement of the changed service MUST run on a local copy or a separate test deployment.

### Key Entities

- **Book entry**: a crop + disease/pest name as printed in the 2025 book, with its page. Comes from the site's treatment data.
- **Known disease without registered pesticide**: a crop + disease name, signs and safe steps, with no pesticide. Six entries today (corn rust, corn grey leaf spot, grape black rot, tomato Septoria, tomato bacterial spot, pepper bacterial spot).
- **Candidate list**: for one crop, the book entries followed by the known-disease names; empty for crops outside the book.
- **Fixed test set**: 81 PlantDoc test images, 3 per class, 27 classes, each with its crop and the words that make an answer correct.
- **Measurement report**: top-1, top-3, abstain, average time, per group, with the baseline next to it.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the fixed set, top-1 is above the baseline of 49.4% (more than 40 of 81 images right).
- **SC-002**: On the fixed set, top-3 does not fall below the baseline of 66.7% (54 of 81). The brief's stretch target is 78% (64 of 81).
- **SC-003**: Zero readings in the fixed set are reported as a book match when the named disease is only in the known-disease file.
- **SC-004**: The abstain count on the fixed set does not rise above the baseline of 11.
- **SC-005**: Average response time stays within 1 second of the baseline 4.13 s.
- **SC-006**: For 100% of the crops in the page's crop list, the list the service builds equals that crop's book entries plus its known-disease names, and nothing else.
- **SC-007**: For the "disease in the book" group, top-1 does not fall below its baseline of 61.1% (11 of 18).

## Assumptions

- The baseline is the live reading service measured on 24 December 2026 on the fixed set: top-1 49.4%, top-3 66.7%, abstain 11, average 4.13 s; book group 61.1%/94.4%; known-disease group 44.4%/66.7% (before pepper was added to the known list, the group had 15 images; it now has 18).
- Scoring follows the existing scorer: a reading is right at top-1 when its main name contains one of the class's words; top-3 also looks at the other possibilities; healthy classes count when the reading says "healthy".
- "Covered by the book" means the crop has at least one entry in the site's treatment data, whatever the entry type.
- The measurement of the changed service needs a model-provider key on this machine or a separate test deployment. Neither is available yet; the code and the measurement script are prepared so the numbers can be produced as soon as one is.
- The percentage on the result badge, the audio clips, and any change to the book data are out of scope.
