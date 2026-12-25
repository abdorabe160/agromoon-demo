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

## R8. Plan to raise accuracy itself (2026-12-25)

**Recommendation, in order:**

1. Add the five diseases the model is not allowed to name today (option c). This is the largest group of misses and costs no money per diagnosis.
2. Gate the treatment on agreement with a second, different model (option e), after measuring `gemini-3.8-flash` on its free tier (option a).
3. Start collecting confirmed Egyptian photos now (option f). Nothing else can prove the page works in Egypt.
4. Buy a stronger model (option b) only if step 2 shows that a stronger model wins on these images.

### Where the 36 misses are

Run: `after-20261225.jsonl`, 81 images, top-1 45/81 (55.6%, 95% CI 45–66%).

| group | images | missed | what blocks it |
|---|---|---|---|
| uncovered (apple rust, corn leaf blight, tomato mosaic, TYLCV, tomato leaf mold) | 15 | 15 | The name is in neither the book list nor `known-unregistered.json`, and the prompt tells the model to choose from that list |
| healthy leaves | 30 | 12 | 8 abstained, 4 were given a disease |
| known, no registered pesticide | 18 | 6 | Look-alikes: Septoria and bacterial spot read as early or late blight; grape black rot |
| in the book | 18 | 3 | Potato early ↔ late blight |

- **Ceiling with today's names: 66/81 (81.5%)**, whatever the model.
- The gain over the first run (49.4% → 55.6%) is 9 images won and 4 lost. The confidence intervals overlap.

### Correction: what the threshold does

- The six confidently-wrong answers in the recorded file are all at **0.90**, not 0.97 or above. No answer in the file is above 0.95.
- Setting `high` just above 0.90 does remove all six, but it also removes 10 of the 11 correct treatments:

| `high` at | treatments offered | right | wrong |
|---|---|---|---|
| 0.90 (today) | 17 | 11 | 6 |
| 0.91 | 1 | 1 | 0 |
| 0.95 or 0.97 | 0 | 0 | 0 |

- The conclusion stands for a different reason: right and wrong answers share the same number, so the model's confidence cannot separate them.
- Two traps when testing a threshold. The Worker carries its own copy of `levels` (`FOCUS` in `worker.js`), so editing `focus.json` does not change the live answers. `replay` also keeps the level already recorded by the new Worker.
- **The page change made today does not remove these six.** All six are «عالية» with an exact book name, so they pass the rule. Only a second signal (option e) or fewer look-alike errors (option c) can.

### Options side by side

- "Measured" was run on these 81 images. "Estimate" is a judgement, not a result, and must be measured before it is claimed (Principle II).
- Money is per 1,000 diagnoses at list price, assuming 2,500 input tokens (1,120 for the image, the rest is an estimate for prompt and schema) and 300 output tokens. For models that think before answering, the upper figure assumes 1,000 output tokens.
- Build time is agent time, including a measurement run of about 5 minutes per model on the 81 images. Waiting for a key, an approval or a deploy is extra.

| option | top-1 change | confidently wrong (6 today) | money per 1,000 | added latency (2.8 s today) | build time |
|---|---|---|---|---|---|
| a1. `gemini-3.8-flash`, free tier | estimate +0 to +10 points | estimate 3–6 | $0 within quota | unknown, likely slower | ~10 min |
| a2. Groq `qwen/qwen3.8-27b`, free | estimate −10 to +5 | estimate 5–10 | $0, 100 a day | unknown | ~20 min |
| a3. Workers AI `gemma-4-26b-a4b-it` | estimate −15 to 0 | estimate 6–12 | $0 for ~300 a day, then ~$0.35 | unknown | ~20 min |
| a4. local DINOv2-S in `/model` | **measured 56/81 (69.1%), +13.5, inflated (see below)** | **measured 5** at ≥ 0.90 | $0 | ~0.7 s on a desktop | ~10 min, but barred by the data rule |
| b. paid `gemini-4-neon` | estimate +3 to +12 | estimate 2–5 | **~$12–23** | unknown, likely slower | ~10 min |
| c1. add the 5 missing diseases | estimate +4 to +10, max +18.5 | estimate 5–7 | $0 | none | ~20 min, plus source review |
| c2. book signs per candidate, page cited | estimate +1 to +5 | estimate 3–5 | ~$0.30 more | small | ~20 min |
| d. crop first | 0, already in place | 0 | $0 | none | 0 |
| e1. same model, two passes | ~0 | **proxy: 4 of 6 remain** | +$1.50 | none if parallel | ~15 min |
| e2. two different models, agreement gate | 0 on naming | **measured with local model: 3 of 6 remain** | +$0 to +$11 | none if parallel, the slower model decides | ~20 min |
| f. confirmed Egyptian photos | unknown until collected | the only way to calibrate it | staff time | none | tool exists; collection is field work |

### a) Free models

- **Other Gemini free tiers.** `gemini-3.8-flash`, `gemini-3.6-flash` and `gemini-4-hydrogen` have a free tier ([pricing](https://aistudio.google.com/docs/pricing)).
  - Try `gemini-3.8-flash` first: it only needs the `GEMINI_MODELS` variable, and possibly a higher `maxOutputTokens` (900 today).
  - Google uses free-tier content to improve its products. That already applies to today's model if the key is on the free tier, and it matters for farmers' photos.
  - The page read for [rate limits](https://aistudio.google.com/docs/rate-limits) did not give free limits for these models. Check them in AI Studio before relying on them.
- **Groq.** `qwen/qwen3.8-27b` accepts images ([vision](https://console.groq.com/docs/vision)). The [limits page](https://console.groq.com/docs/rate-limits) shows 10 requests a minute, 100 a day and 8K tokens a minute, without saying clearly which plan the table is for. At about 4K tokens per photo that is 2 a minute. Enough for a test, not for the site.
- **Cloudflare Workers AI.** 10,000 free neurons a day ([pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)), about 300 diagnoses a day on `gemma-4-26b-a4b-it`.
  - The Workers AI model used before was removed on 2026-12-21 after it named grey mould and black rot on a strawberry leaf with purple spot. The newer model is untested here.
- **Local models already in `/model`**, measured today with the crop given:

| model | top-1 | top-3 | answered at its threshold | wrong when answered |
|---|---|---|---|---|
| DINOv2-S int8 (0.82) | 56/81 (69.1%) | 75/81 | 44 | 5 |
| EfficientNet-B0 (0.60) | 57/81 (70.4%) | 67/81 | 37 | 5 |

  - **These numbers flatter the local models.** They were trained on PlantDoc's training split, 9 of the 81 images are near-copies of training images, and their only possible answers are PlantDoc's own classes. Expect lower results on Egyptian photos.
  - **The data rule bars them from the live path**: they learned from public labels with no named confirmer (constitution 1.1.0).
  - The maize model has no result here: its own README limits it to confirming healthy maize.

### b) A paid model (the owner's choice)

| model | list price in / out per 1M tokens | per 1,000 diagnoses |
|---|---|---|
| `gemini-3.5-flash-lite` (today's model, paid tier) | $0.30 / $2.50 | ~$1.50 |
| `gemini-3.8-flash` (price from 2027-01-01) | $1.50 / $7.50 | ~$6–11 |
| `claude-sonnet-5-6` | $2 / $10 | ~$8–15 |
| **`gemini-4-neon`** | $3 / $15 | **~$12–23** |
| `claude-opus-5-6` | $4 / $20 | ~$16–30 |

- `gemini-4-neon` is the named candidate because it uses the same key, request format and Worker code. The Claude models need a second provider, and photos would go to a second company.
- We found no published zero-shot PlantDoc score for any of these models. A test on the 81 images costs under $3 for any row, so measure before choosing.
- Ceiling: 81.5% with today's names. Better look-alike separation can win at most the 9 covered disease misses; the other possible gain is the 12 healthy leaves.
- What it buys besides accuracy: paid-tier content is not used to improve Google's products.

### c) Retrieval from the 2025 book and `disease-knowledge.json`

- **Restricting names per crop is already live** (spec 001). All six confidently-wrong names were on the crop's list, so a stricter list alone fixes none of them.
- **c1. Add the missing names.** Apple rust, corn leaf blight, tomato mosaic, TYLCV and tomato leaf mold are 15 of the 36 misses.
  - They go in `known-unregistered.json` with sources and no pesticide. `tylcv-draft.json` is already waiting for Abdulrahman's OK.
  - Trade-off: more names per crop means more look-alikes, mainly on tomato. Leaf mold and mosaic could draw answers away from blight.
  - Add a disease because it matters in Egypt, not because it is in PlantDoc. Otherwise this fits the list to the test.
- **c2. Give the model each candidate's signs.** No search engine is needed: the longest list is 15 book names, so all the signs fit in the prompt.
  - Join by crop and exact name to `disease-knowledge.json` (260 entries, each with signs and a book page), and ask the model to say which sign it saw.
  - The page number is added by the Worker from the joined entry, never written by the model.
  - Trade-off: the book often describes symptoms briefly, and signs alone do not guarantee the model sees them. Hints for the 5 focus crops are already live, and potato early ↔ late blight is still confused.

### d) Crop first

- **Already in place**: the page requires the crop, and this measurement sent it. No further gain on this set.
- The model's own reading of the crop never truly disagreed with the chosen crop in the 81 answers, so a mismatch check would have caught nothing here. It could still help on real photos where the farmer picks the wrong crop.
- Narrowing by plant part is possible with the existing question, but almost every image here is a leaf, so this set cannot measure it.

### e) Ensembling with an agreement gate

The names stay on the page as possibilities. Only the treatment needs both readings to agree.

| gate on the 17 treatments | shown | right | wrong |
|---|---|---|---|
| none (today) | 17 | 11 | 6 |
| same Gemini model, second reading (proxy: the earlier recorded run, older prompt) | 12 | 8 | 4 |
| Gemini + local DINOv2-S | 13 | 10 | 3 |
| Gemini + local EfficientNet-B0 | 13 | 10 | 3 |

- **Two passes of one model do not help**: it repeats its own mistake, and precision stays at about two in three.
- **Two different models halve the wrong treatments** and lose one correct one. Across all named answers, agreement raises precision from 45/64 (70%) to 39/44 (89%).
- The local models show the mechanism but cannot ship (data rule). The live version needs a second general model: `gemini-3.8-flash` ($0 on the free tier, or ~$6–11 paid) is the first to test, and its agreement rate is unknown. Two Gemini models may share mistakes; Groq's model is the independent check.
- Costs: twice the calls against the same quota, and more «غير مؤكد». If the second model fails, the page must show no treatment.
- Spec 002 rejected a second call because of latency (SC-007). Running both in parallel removes most of that objection.

### f) Labelled Egyptian field photos

- **How many:**

| goal | photos needed | why |
|---|---|---|
| Know top-1 within ±5 points | ~380 for evaluation | 81 images give about ±11 points |
| Show that under 5% of treatments are wrong | ~290 for evaluation, with zero wrong | needs 60 clean treatments in a row, and 17 of 81 photos reach a treatment |
| Fine-tune a small model for the focus list | ~1,350 for training | 19 classes × ~70, the density that gave our own model 76% on PlantDoc |

  - `field_intake.py` splits photos about half and half between evaluation and improvement, so plan for **~760 in total for the first goal and ~2,700 for training**.
  - The first 100 are already useful: they show whether the PlantDoc numbers carry over to Egypt at all.
- **Where from:** AgroMoon's own engineers on farm visits, partner farms and input dealers, agricultural extension offices, and plant-pathology departments or clinics that can confirm by lab. Each photo needs a named confirmer and the farmer's consent (`docs/field-photos.md`). `~/agromoon-field` does not exist on this machine yet.
- **Bias to avoid:** photos confirmed only from the picture repeat the limits of the picture. Use a field visit or lab test for look-alikes, and include healthy leaves and early infections.
- **Why prompting cannot replace them:**
  - A prompt can only use what the model already knows. It adds no examples of Egyptian varieties, phones, dust or mixed infections.
  - Without confirmed answers, a better prompt cannot be told apart from a lucky one. Tuning prompts on these 81 images fits the prompt to PlantDoc.
  - Confidence words can only be calibrated on real outcomes. Today 0.90 means right about two times in three for a named disease (15 of 22).

### Next measurements

1. `gemini-3.8-flash` alone on the 81 images and the focus set, through `worker-local.mjs`. Needs the key.
2. Its agreement with the recorded answers, using the table in (e).
3. c1 after the owner approves the names, reported with and without the 15 uncovered images so the gain is not hidden by the list change.
