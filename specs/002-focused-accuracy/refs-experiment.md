# Reference-image compare pass: measured, no gain, dropped

Date: 2026-12-25. Owner's instruction: collect labelled plant-disease images and pass reference
photos alongside the user's photo so the model compares instead of guessing.

## What was built (commit e897180, reverted in the commit after this one)
`REFS_MODE=compare` in the Worker: when the second-pass gate fires, fetch up to 2 PlantVillage
reference photos for each of the model's own top-3 candidate classes (max 6 images) and send them
in the same Gemini call, user photo first, then a labelled text part per class, then its photos.
Fallback to the text-only second pass on any fetch failure. Off by default.
Refs: 12 PlantVillage photos (CC BY-SA 3.0, photographer + licence + source URL per file) for 6
classes: potato-early-blight, potato-late-blight, tomato-early-blight, tomato-late-blight,
tomato-septoria, tomato-bacterial-spot. Leaf mold, squash powdery mildew and apple scab have no
class id in the app's own disease lists, so they can never be a candidate and get no refs.

## Measurement (real model, local Worker on 127.0.0.1:8787, same scorer)
81 tuned set
  gate only, 11:45        53.1% / 61.7% / abstain 16 / conf-wrong 5 / wrong-tx 5 / 4.53s
  gate + refs, 15:16      58.0% / 67.9% / abstain 13 / conf-wrong 4 / wrong-tx 4 / 4.86s
  gate only, control 15:18 58.0% / 66.7% / abstain 13 / conf-wrong 6 / wrong-tx 6 / 4.17s
27 held-out
  gate only, 11:45        63.0% / 70.4% / abstain 3 / conf-wrong 0 / wrong-tx 0 / 4.24s
  gate + refs, 15:16      55.6% / 66.7% / abstain 3 / conf-wrong 0 / wrong-tx 0 / 3.29s
  gate only, control 15:18 63.0% / 70.4% / abstain 4 / conf-wrong 0 / wrong-tx 0 / 4.09s
Refs engaged on 17 of 22 gate firings (9 with 4 images, 8 with 6); 5 firings had no refs because
the candidate class has none.

## Conclusion
Top-1 on the 81 is identical with and without the refs (58.0% both), so the apparent +4.9 over the
11:45 run was run-to-run variation, not the reference photos. Confident-wrong swings 4-6 across
runs of the same code, so the 4-vs-6 difference is noise. On the held-out 27 the refs run is two
images worse (15/27 against 17/27); at 27 images that is not established either, but the burden of
proof sits on the change and it shows no gain anywhere it can be trusted. Dropped.

The photos, manifest and downloader remain in git history at e897180 if the idea is revisited.
Runs kept: test/vision/runs/refs-81.jsonl, refs-27.jsonl, control-81.jsonl, control-27.jsonl.
