# Field-photo probe: real photos, not PlantDoc

Date: 2026-12-25. Question: does the tuned behaviour survive real photos of these diseases?

## The set
- 84 licensed photos catalogued: iNaturalist research grade (CC0 / CC BY / CC BY-SA) and Wikimedia
  Commons categories, all 600px or larger.
- 46 after removing 19th-century book scans, diagrams, SEMs, models and duplicate observations.
- 33 after reading every image by eye. `manifest-verified.json` records verdict, organ and a note per
  image; `manifest-clean.json` holds the 33 kept.
- Only 16 of the 33 are usable in a run: apple scab (10), tomato leaf mold (5) and squash powdery
  mildew (2) have no class id in the app's own lists, so the app can never name them.
- Per-image photographer, licence, licence URL and source page live in the agent workspace at
  /workspace/agromoon-field/manifest-verified.json. Every case in `cases-field.json` carries its
  download URL, so the set can be rebuilt from this repo.
- Crop passed with each photo comes from the source page description when it names the host. Two
  Commons files (Alternaria solani 01.JPG) and two iNaturalist late blight observations do not name
  the host and were passed as potato; a wrong crop would be our error, not the model's.

## The run
Local Worker on 127.0.0.1:8787, gate code at 423d15b, REFS off, real Gemini, scorer unchanged:

    python3 test/vision/plantdoc-eval.py run http://127.0.0.1:8787/ \
      test/vision/runs/field-16.jsonl --cases test/vision/cases-field.json

## Results, per image
| expected | photo | answer | level | right |
|---|---|---|---|---|
| early blight | tomato leaf lesions | early blight 0.88 | medium | yes |
| early blight | potato leaf, field | early blight 0.88 | medium | yes |
| early blight | tomato leaf, top surface | early blight 0.90 | high | yes (second pass) |
| early blight | tomato leaves, field | early blight 0.88 | medium | yes |
| early blight | tomato leaf, bottom surface | late blight 0.90 (early blight #2 at 0.40) | medium | no |
| early blight | tomato stem lesion | late blight 0.85 (early blight #2 at 0.45) | medium | no |
| early blight | host not stated | late blight 0.88 (early blight #2 at 0.45) | medium | no |
| early blight | tomato fruit rot | fruit rots 0.88 | medium | no |
| early blight | tomato fruit rot | fruit rots 0.85 | medium | no |
| late blight | potato foliage | unsure, needs another photo | unsure | abstained |
| late blight | potato foliage | unsure, needs another photo | unsure | abstained |
| late blight | potato tuber rot | dry rot 0.88 | medium | no |
| late blight | tomato, late blight | fruit rots 0.90 (second pass moved it off late blight 0.40) | medium | no |
| septoria | tomato leaf spot | early blight 0.88 (septoria #3 at 0.35) | medium | no |
| septoria | tomato leaf spot | early blight 0.85 (septoria #3 at 0.30) | medium | no |
| septoria | tomato leaf spot | early blight 0.88 (septoria #2 at 0.35) | medium | no |

Totals: top-1 4/16, top-3 12/16, 2 abstentions, 0 confident-wrong, 0 wrong treatments.
Speed: average 6.10s, worst 32.5s, second worst 11.0s, two Gemini 503 retries inside the run.

## What this says
- The PlantDoc numbers do not carry over. 4 of 16 here against 58% there, and late blight is 0 for 4.
- The right answer is in the top-3 on 12 of 16, so the model usually sees it and picks another.
- Two systematic errors rather than noise: early blight lesions called late blight on bottom-of-leaf
  and stem views, and septoria called early blight on all three photos.
- It never answers confidently wrong on real photos. That is the one property that held.

## Caveats that stop this being a test set
- 3 to 10 images per class. One image is 6.2 points on the full set, so no percentage here is worth
  quoting; the per-image calls above are the result.
- These photos are not the user's crops and were not diagnosed by an agronomist. They are
  comparison images with a published label, which is what the licence and the source page support.
