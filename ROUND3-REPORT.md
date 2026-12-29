# AgroMoon diagnosis, round 3 report (2026-12-29)

## Result

- **Cucumber: added.** Three classes, shown as a preliminary reading only. No existing crop's answer changed on the 236 test photos.
- **Corn, potato, tomato: not improved.** A new model was trained and tested. It did not beat the current one, so it was rejected and the current model file stays.
- **diagnose.js: seven fixes**, covered by a browser test (8 of 8 checks pass).
- **Ready to upload: yes**, for cucumber and the page fixes, once you approve. Nothing was pushed or deployed. `build.py` was not run.

## Before and after (frozen PlantDoc test, 236 photos, crop chosen by the visitor)

"Before" is commit 9e54cc3. "Rejected" is the new model that will not ship.

| | Before | **After (ready to ship)** | Rejected model |
|---|---|---|---|
| Correct, all crops | 203/236 (86.0%) | **203/236 (86.0%)** | 202/236 (85.6%) |
| Corn | 17/26 (65.4%) | **17/26 (65.4%)** | 19/26 (73.1%) |
| Potato | 11/16 (68.8%) | **11/16 (68.8%)** | 11/16 (68.8%) |
| Tomato | 52/69 (75.4%) | **52/69 (75.4%)** | 49/69 (71.0%) |
| Photos over the score limit (coverage) | 161 (68.2%) | **158 (66.9%)** | 174 (73.7%) |
| Correct when over the limit | 145/161 (90.1%) | **142/158 (89.9%)** | 155/174 (89.1%) |
| Confident errors | 16 (6.8%) | **16 (6.8%)** | 19 (8.1%) |
| Diseased read as healthy, score 0.90 or more | 0/146 | **0/146** | 2/146 |
| Diseased read as healthy, any score | 3/146 | **3/146** | 3/146 |
| Cucumber, 76 held-out leaves | not supported | **97.6%** | not tested |
| Model file | 21.55 MB | **same file** | 21.55 MB |

Per crop, after:

| Crop | Coverage | Correct when over the limit | Confident errors |
|---|---|---|---|
| Corn | 65.4% | 12/17 (70.6%) | 5/26 |
| Potato | 50.0% | 4/8 (50.0%) | 4/16 |
| Tomato | 46.4% | 27/32 (84.4%) | 5/69 |

- The earlier stated figure was 85.6%. We measure 86.0%, a difference of one photo.
- The 3 photos lost from coverage are 1 apple and 2 squash. Both crops have under 5 classes, so the page already showed them as preliminary only.
- These figures score the general model alone. On the page, corn also goes through the maize specialist model first.

## Leakage

- 16 of the 236 test photos have near-copies in PlantDoc's own training folder. The current model's round 2 head was trained with them, so its 86.0% is slightly flattered on those. Without them, both models get 195/220 (88.6%).
- Round 3 training excluded those copies and any photo with DINOv2 similarity above 0.93 to a test photo. The highest remaining similarity is 0.922.
- Round 2 adjusted its score limits after looking at this same test set (its own notes say so). Its coverage and correct-when-answered figures are therefore a little optimistic.

## Corn, potato, tomato: what was tried

- Training photos: 6,531 (PlantDoc 1,912; PlantVillage 2,564; mixed Bangladesh set 779; potato Tanzania 761; tomato leafminer 280; potato Indonesia 235). Validation: 323 clean PlantDoc photos, after dropping 17 with a near-twin in training.
- Fine-tuning ran for 6 epochs, resumed from the epoch 3 checkpoint after the disconnect. Epoch 3 stayed best at 86.2% on validation, equal to the starting model.
- 3 backbones (current, 50/50 blend, fine-tuned) were compared, each with 17 head variants. The blend won on validation: 87.0%, against 85.4% for the round 2 recipe. That is about 5 photos.
- The pass rule was fixed before the test was opened: more correct overall, none of the three crops lower, no more confident errors, no diseased leaf called healthy at 0.90 or more. The blend was scored once and failed. Against the current model it gains 6 photos and loses 7 (-0.4 points, 95% CI -3.4 to +2.5).
- No second candidate was tried on the test, because that would be tuning to it.
- All 51 variants landed between 84.5% and 87.0% on validation, so the public data looks exhausted. The next real gain needs labelled Egyptian field photos, above all potato early and late blight, tomato diseases, and corn grey spot against blight.

## Cucumber

- **Data:** Cucumber Disease Recognition Dataset (Sultana et al., 2022), doi:10.17632/y6d3z6f8z9.1. Licence **CC BY 4.0**, confirmed at the DOI registry (DataCite). Credit was added to the site data and READMEs.
- **Classes used:** downy mildew, gummy stem blight, healthy leaf; 960 files each, 2,880 in total. The fruit and whole-plant classes do not fit a leaf reader. Anthracnose was left out because several photos look like insect damage.
- **Copies:** most files are augmented copies of about 160 photos per class. Copies were matched by image detail and kept on one side of the split. 51 files whose copies could not be found were dropped.

| | Train | Validation | Test |
|---|---|---|---|
| Leaves | 170 | 54 | 76 |
| Files | 1,677 | 434 | 718 |

- **Test result:** 707/718 files correct; averaged by leaf 97.6% (95% CI 93.9 to 100). Downy mildew 91.3%, gummy stem blight 100%, healthy 100%. No diseased leaf was read as healthy.
- **Read this figure with care.** All photos come from one dataset with similar conditions. Expect less on Egyptian phone photos.
- **Missing diseases:** there is no powdery mildew, mosaic virus or spider mite class, so those leaves will be read as one of the three. This is why the page shows cucumber as preliminary, gives no treatment, and offers the cloud reading.
- The menu item is "cucumber and cantaloupe", but no cantaloupe photo was tested.

## diagnose.js fixes

1. The "this may not be a leaf" warning stays when the same photo is read again or the visitor presses continue.
2. The focus map and small-leaf warning now line up with the four views the model reads.
3. Crops without photo reading no longer trigger the 22 MB model download.
4. The model stays cached when the site updates.
5. Changing the crop on the same photo reuses the reading instead of running the model again.
6. A preliminary reading stays preliminary when reopened from history, and the text now gives the right reason.
7. The head in `labels.json` may have more classes than the ONNX file. Before, adding a class would have silently switched every crop to the weaker built-in head.

No timing was measured for the speed changes (3, 4 and 5).

## Files changed since 9e54cc3

- Page: `assets/js/diagnose.js`, `diagnose.html`, `sw.js`
- Model and data: `model/plantdoc-dinov2s/labels.json`, `data/diagnose.json`, `data/book-gate.json`
- Tests and tools: `test/diagnose-local.test.js`, `tools/build_book_gate.py`, `tools/round3/` (new; `fit.py` there is an earlier approach and is not used)
- Docs: `README.md`, `model/plantdoc-dinov2s/README.md`, `ROUND3-REPORT.md`

## Before uploading

- `diagnose.html` still says the general model has 28 classes; it is now 31. The sentence has a recorded audio clip, so text and audio should be changed together.
- Nothing was tested on a real phone.
- The non-plant check used 90 product photos that an earlier session read from `~/Desktop/themes`. Nothing in that folder was changed.
