# Research: Focused accuracy

## R1. The focus list (14 problems)

| crop | problem (name as in the book / known file) | book page | why (impact in Egypt) |
|---|---|---|---|
| tomato | الندوة المتأخرة | 84 | "the most destructive tomato disease" in Egypt, range expanded since the 1990s ([ISHS 914_57](https://ishs.org/ishs-article/914_57/)) |
| tomato | الندوة المبكرة البدرية | 81 | 5–50% loss (Alternaria), common in Egyptian open fields |
| tomato | فيروس تجعد واصفرار أوراق الطماطم (TYLCV) | — (vector «الذبابة البيضاء» p. 62) | Major yield losses in Egypt ([Plant Disease 1992](https://www.apsnet.org/publications/plantdisease/backissues/Documents/1992Abstracts/PD_76_538E.htm)); 32,000 ha affected in 1988 (Nakhla 1994, cited [here](https://www.researchgate.net/publication/225825536)). **Needs a known entry and Abdulrahman's OK.** |
| tomato | البياض الدقيقى | 79 | In the book; common in dry seasons |
| tomato | حشرة توتا أبسليوتا | 67 | Tomato leafminer, in the book with 4 products; visible leaf mines |
| potato | الندوة المتأخرة | 106 | Same pathogen as tomato |
| potato | الندوة المبكرة البدرية | 102 | Same pathogen as tomato |
| cucumber | البياض الزغبى | 136 | Ranked first in Egypt, 80–100% loss in bad years ([CGC 1990](https://cucurbit.info/1990/07/breeding-cucumbers-for-fresh-market-production-in-egypt/)) |
| cucumber | البياض الدقيقى | 134 | "the most destructive cucumber foliar disease", Kafr El-Sheikh isolate ([EJPP 2022](https://link.springer.com/article/10.1007/s10658-022-02612-9)); 30–80% with downy ([MDPI 2022](https://www.mdpi.com/2311-7524/8/12/1143)) |
| cucumber | لفحة الساق الصمغية | 139 | Fifth on the Egyptian list ([CGC 1990](https://cucurbit.info/1990/07/breeding-cucumbers-for-fresh-market-production-in-egypt/)); in the book |
| pepper | البياض الدقيقى | 121 | In the book |
| pepper | التبقع البكتيري في الفلفل | — (known entry) | Already in `known-unregistered.json` with sources |
| citrus | أكاروس الموالح (صدأ / بنى / أحمر) | 204–206 | Rust mite is "an important pest" in Egypt ([Lucidcentral](https://apps.lucidcentral.org/ppp_v9/text/web_full/entities/citrus_rust_mite_344.htm)) |
| citrus | الحشرات القشرية | 199 | "among the most common insect pests of citrus" in El Beheira ([ResearchGate](https://www.researchgate.net/publication/310235902)) |

- **Decision**:
  - The 14 above, kept in a single data file the Worker and the scorer both read.
  - Two are pests (Tuta, mites/scale) because they are top visual problems on these crops.
  - Citrus mites count as one problem: the three book names share one visual sign (stippled, bronzed or silvered leaves).
- **Alternatives considered**:
  - Diseases only. The citrus diseases in the book (gummosis, fruit rots, navel rot) show on bark and fruit, not on the leaf photos farmers send most.
  - Including tomato Septoria. It is a known entry, but there's no evidence that it is common in Egypt.

## R2. The focus evaluation set

- **Decision**: build once, freeze as `test/vision/cases-focus-v1.json`.
  - Up to 10 images per problem.
  - Take PlantDoc test images first, then the other field sets in the order listed below.
  - Exact duplicates (sha1) and near-duplicates (difference hash, Hamming ≤ 6, within a class) are dropped.
  - No plain-background or lab images (PlantVillage, `citrus_pk`).

| problem | sources (all CC BY 4.0 unless noted) | images |
|---|---|---|
| tomato late blight | PlantDoc test | 10 |
| tomato early blight | PlantDoc test | 9 |
| TYLCV | PlantDoc «yellow virus» 6 + `mixed_bd` «leaf curl virus» | 10 |
| tomato powdery mildew | — | **gap** |
| Tuta absoluta | `tomato_tuta` | 10 |
| potato late blight | PlantDoc 8 + `potato_tz` | 10 |
| potato early blight | PlantDoc 8 + `potato_tz` | 10 |
| cucumber downy mildew | Project-AgML `cucumber_disease_classification` (Sultana et al. 2023; licence **to verify**) | 10 |
| cucumber powdery mildew | — (squash only, already in the 81-image set) | **gap** |
| gummy stem blight | same cucumber set | 10 |
| pepper powdery mildew | `chili_cold` | 10 |
| pepper bacterial spot | PlantDoc test | 9 |
| citrus mites | `lemon_bd` «Spider Mites» | 10 |
| citrus scale insects | — | **gap** |
| healthy, per crop | PlantDoc + `mixed_bd` / `potato_tz` / cucumber «Fresh_Leaf» / PlantDoc + `chili_cold` / `lemon_bd` | 10 × 5 |

- **Rationale**:
  - The 81-image set has no cucumber or citrus and only 3 images per problem (one image = 33 points per class).
  - 10 images per problem is the smallest set where one image is 10 points per class and about 0.6 points overall.
- **Images stay outside the repository.** The case file holds only paths and sources.

## R3. Confidence words and «غير مؤكد»

Measured on the recorded live baseline (81 images, model-reported confidence, answered cases only):

| confidence | answered | right |
|---|---|---|
| ≥ 0.90 | 30 | 28 (93%) |
| 0.85–0.90 | 16 | 3 (19%) |
| 0.75–0.85 | 3 | 1 |
| 0.45–0.60 (mostly capped at 0.5 by the gate) | 21 | 8 (38%) |

- **Decision**:
  - The words come from fixed thresholds chosen on the **focus-set baseline**, by this procedure:
    - «عالية» = the lowest threshold where the best guess is right in at least 90% of cases.
    - «غير مؤكد» = the highest threshold that keeps «غير مؤكد» at or under 15% of in-scope photos.
    - «متوسطة» = between the two. «ضعيفة» is used only for alternatives.
  - Until the focus baseline exists, the provisional values from the table above are عالية ≥ 0.90 and غير مؤكد < 0.60.
  - **Open decision (constitution 1.1.0, data rule):** choosing thresholds on public images is a fit to external data. Until Abdulrahman decides, the thresholds stay fixed at the round values 0.90 and 0.60. The focus set only *evaluates* them and does not re-tune them. Re-tuning later uses field records with named confirmers.
- **Alternatives**: the model returns one number for each alternative (a new field, `alternatives_conf`). Its word is capped at the best guess's word.
- **Percentages**: the «ثقة الموديل 80%» badge is replaced by the word. This also fixes the brief's no-percentage rule.
- **Book treatment** only when the best guess matched the book and its word is «عالية». Replay of the live baseline: any book match gave 17 treatments, 12 wrong; «عالية» only gave 5, 2 wrong.
- **The level uses the model's own number.** The gate caps confidence at 0.5 when no book name matched (30 of 81 recorded answers), so the Worker must keep the uncapped value (`model_confidence`) and compute the level from it. A replay of old records can't do that, so it overstates «غير مؤكد» (32 of 81).
- **Rationale**:
  - The model's number is strongly bimodal: 0.9+ is mostly right, and 0.85–0.9 is mostly wrong.
  - In the same baseline, 17 answers matched a book name and only **5 were the right disease**, so a treatment was offered for the wrong disease 12 times. Tying treatments to the word is the main safety gain.
- **Alternatives considered**: a second model call to verify. It doubles cost and latency, which breaks SC-007.

## R4. The 3 questions as signals

- **Questions**, each with «مش عارف» (the default):
  - **Part**: أوراق / ساق / ثمار / جذور. The same list as the manual guide.
  - **Onset**: من يومين تلاتة / من حوالي أسبوع / من أكتر من أسبوعين.
  - **Weather in the last days**: رطوبة أو ندى أو مطر / حر وجاف / معتدل / برد.
- **Weather pre-fill**:
  - Source: the weather API the page already uses (Open-Meteo), with `past_days=3` (daily mean humidity, min and max temperature, rain) for the governorate already selected in the weather box.
  - Rule: humidity mean ≥ 80% or rain > 1 mm → رطوبة; max ≥ 32 °C and humidity < 50% → حر وجاف; min < 12 °C → برد; otherwise معتدل.
  - Marked as pre-filled; the farmer can change it.
- **Use**:
  1. **Prompt context.** A short line in the prompt gives the answers and says they only break ties and never beat clear visual signs.
  2. **Deterministic tie-break in the Worker**, for look-alike pairs in the focus list only:
     - Applies when the best guess and an alternative are a known pair, the answer contradicts the best guess's condition rule and supports the alternative's.
     - Then the two swap, and the result gets `used_answers`.
     - The pairs: early ↔ late blight (tomato, potato); downy ↔ powdery mildew (cucumber); pepper bacterial spot ↔ powdery mildew.
     - Condition rules with sources live in the focus data file.
- **Measurement**:
  - No-harm is measured now: all-«مش عارف» must give byte-identical prompts and results to no questions.
  - The effect needs cases with real answers (field data, R5) and is reported as "waiting for field cases" until there are at least 30.
- **Alternatives considered**:
  - Free text. Can't be used as a signal reliably.
  - More than 3 questions. The user asked for 3, and every extra question loses farmers.

## R5. Field-photo data path

- **Storage**: a private folder outside the repository and the site (default `~/agromoon-field/`; it can be a private drive):
  - `images/<sha256>.jpg`: the photo re-encoded without EXIF, so GPS and device data are gone.
  - `records.jsonl`: append-only, one JSON record per version.
- **Tool**: `tools/field_intake.py`:
  - `add` validates the label against the book names and known names for the crop, requires consent and the confirmer, strips EXIF, refuses duplicates (by the hash of the stripped image), and appends a record.
  - `correct` appends a new version that points at the old one.
  - `export` writes a frozen `cases-field-vN.json` that the scorer reads like any other case file.
- **Split**: each image goes to `eval` or `improve` by the first hex digit of its hash (even → eval). The assignment is stable and never mixes. `improve` feeds future rules, few-shot examples or training. `eval` only measures.
- **Consent and confirmation**:
  - Consent: who agreed, the date, and the scope (`eval`, or `eval+improve`).
  - Confirmation method: `field_visit`, `lab`, or `agronomist_photo_review`, plus the confirmer's name.
  - Collected by AgroMoon staff, not by the public site.
- **Alternatives considered**:
  - Upload from the public site. It would store farmers' photos, which the site promises not to do today, and it needs a consent flow and a server. Out of scope.

## R6. Measuring without a key

- **Measurable offline now**:
  - building the focus set and its coverage;
  - replaying recorded answers through the new word thresholds, the «غير مؤكد» rule and the tie-break;
  - no-harm tests with a stubbed model;
  - checks on the data path.
- **Needs the key**: the focus baseline (unchanged code), and every change to the prompt or schema. Both run locally through `test/vision/worker-local.mjs` (spec 001), so the control and the change use the same images and the same machine.

## R7. Look-alike hints in the prompt (focus crops only)

- **Decision**:
  - For the 5 focus crops, the prompt gets a short block of telling signs for each focus problem and its look-alikes. Example: late blight has large water-soaked lesions with white growth underneath, early blight has concentric rings with a yellow halo on older leaves first.
  - It follows the same pattern as the existing grape rules in the prompt.
  - Every hint line is taken from a cited extension source (UC IPM, NC State, Cornell, Iowa State), recorded in `data/focus.json` next to the line.
  - Other crops get no block, so their prompt is unchanged (FR-013).
- **Rationale**:
  - In the baseline, wrong top-1 names on these crops are mostly look-alike swaps: early ↔ late blight, Septoria ↔ early blight, and the mildews.
  - The model already gets the names; it lacks the deciding sign.
- **Measurement**: needs the key (prompt change). The focus-set control and the change run on the same images.
