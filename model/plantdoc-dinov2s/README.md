# PlantDoc leaf classifier: DINOv2 ViT-S/14, fine-tuned (int8)

`plantdoc_dinov2s14_224_int8_pc.onnx` is the general leaf classifier the diagnosis page runs in the visitor's browser
(onnxruntime-web, wasm, 1 thread). It replaces `model/plantdoc/plantdoc_efnb0_seed0.onnx` (EfficientNet-B0), which stays
in the repo, unused, for rollback.

- Backbone: DINOv2 ViT-S/14, `timm/vit_small_patch14_dinov2.lvd142m` (Meta AI), **Apache-2.0**,
  https://huggingface.co/timm/vit_small_patch14_dinov2.lvd142m (official safetensors weights).
- Fine-tuned: the last 4 of 12 transformer blocks, the final norm and a new 28-class head. AdamW, 15 epochs on CPU,
  label smoothing 0.1, RandomResizedCrop, flip, colour jitter. The checkpoint (epoch 9) was picked on validation.
- Training data: **PlantDoc** (Singh et al., 2020), commit 5467f60, **CC BY 4.0**,
  https://github.com/pratikkayal/PlantDoc-Dataset. Train split only; a stratified 15% of it (352 images) was held out as
  validation for checkpoint choice, temperature and thresholds. 1990 images were used for training.
- Classes: the same 28 PlantDoc classes in the same order as the old model, so `data/diagnose.json` needs no mapping change.
- Calibration: temperature T = 0.858 (fitted on validation) is built into the graph, so softmax of `logits` is the score.
- Export: ONNX opset 17, input `input` [n,3,224,224] float32, outputs `logits` [n,28], `emb` [n,384], `attn` [n,256], `sim` [n,256]
  (see "Image checks" below; the file was re-exported on 2026-12-17 from the same checkpoint). Dynamic int8 quantisation,
  per-channel (QUInt8). 21.6 MB. The int8 file gives the same validation top-1 as fp32 (0.801), with 98.3% argmax agreement.
- Preprocessing (in `labels.json` → `preprocess`, read by `assets/js/diagnose.js`): short side 256, centre crop 224,
  ImageNet mean/std, 2 views (centre and its mirror), probabilities averaged.
- Answer threshold: `answer_min` 0.82. This is the crop-given top score needed before the page shows a diagnosis. It is the
  validation point for 95% accuracy when answered.

## Measured results (clean PlantDoc test, 220 images)

PlantDoc's test split has 236 images. 16 of them are near-copies of train images (dHash audit), so they were removed,
leaving 220 images (4 to 12 per class). The new model was scored once with every choice fixed on validation. The old model
was measured with the same code on the same images.

| metric | old EfficientNet-B0 (fp32, 6 views) | new DINOv2-S (int8, 2 views) |
|---|---|---|
| top-1 (95% CI) | 0.709 (0.650-0.768) | 0.759 (0.705-0.814) |
| top-3 | 0.886 | 0.941 |
| macro-F1 | 0.696 | 0.726 |
| healthy vs diseased | 0.941 | 0.932 |
| diseased leaf called healthy | 3.1% | 3.1% |
| top-1 when the crop is given (site flow) | 0.800 | 0.827 |
| answered / right when answered (site threshold) | 46.8% / 92.2% (at 0.60) | 55.5% / 94.3% (at 0.82) |
| file size | 15.4 MB | 21.6 MB |
| wasm, 1 thread, per photo (desktop, node) | about 0.71 s (6 x 119 ms) | about 0.71 s (2 x 357 ms) |

**Paired against the old model on the same 220 images, the gain is not statistically clear:** top-1 +5.0 points
(paired bootstrap 95% CI -1.4 to +10.9), macro-F1 +3.0 points (CI -3.7 to +10.2). Both intervals include zero. 29 images
are right only with the new model, 18 only with the old one. The new model is better on the point estimates and answers
more photos at a higher accuracy, but with this test size the difference could still be noise.

### Through the page itself (Chromium, 2026-12-17)

All 220 clean test images were also run through `diagnose.html` in headless Chromium: crop picked, photo uploaded, the
shown label and score read back from the page. Canvas resizing in the browser is not identical to the PIL resizing used
above, so these numbers differ slightly:

- 6 of 220 photos were refused by the page's existing minimum-size check (shorter side under 160 px) and count as misses.
- Crop-given top-1 0.809 (178 of 220). The page answered 115 photos (52.3%) and was right on 93.9% of them.
- Desktop timings (2014 i7, local server): first photo about 5.2 s, including the ONNX Runtime wasm download from the CDN
  (about 2.9 s, 1.9 MB compressed) and the 21.6 MB model (local). Later photos about 0.8-0.9 s each for the whole page flow
  (plant check, 2 views, inference).

## Image checks (second pass, 2026-12-17)

The file was re-exported from the same `best.pt` with the same temperature. Only the last block is written out by hand
so its attention weights can be returned. New outputs:

- `emb` [n,384]: L2-normalised CLS token after the final norm (the head's input).
- `attn` [n,256]: last-block CLS-to-patch attention, mean over the 6 heads, as a 16x16 grid over the 224 crop.
- `sim` [n,256]: cosine of each final patch token with the CLS token, 16x16.

Logits parity with the previous int8 file (native ORT, 2 views per call): 100% argmax agreement on val (352) and test
(220), max prob difference 3e-4 / 5e-4. Size 21.6 MB (was 21.6 MB), same per-channel dynamic int8.

**Leaf check (replaces the colour guard on the page).** `labels.json` → `ood` holds 109 int8 prototypes: up to 4 k-means
centres per class from the 1990 TRAIN embeddings. The score is the max cosine between the photo embedding (mean of the
views) and the prototypes. Threshold 0.45 = the 1% point of the 352 validation leaves. Negatives: 483 non-plant photos
(theme product and banner images, 3 screenshots; md5 + dHash deduplicated; every photo with a plant, flower, leaf
print, fruit or nuts removed by eye), split 241 for choosing / 242 for reporting only. Design-time (native) AUROC val
vs neg_val: centroids 0.999, 4 prototypes per class 0.9997, max softmax 0.984, energy 0.985.

Measured through `diagnose.html` in Chromium (old page = commit da09f71 with the colour guard):

| set | colour guard (before) | leaf check (after) |
|---|---|---|
| val leaves stopped (345 readable) | 16 (4.6%) | 5 (1.4%) |
| test leaves stopped (214 readable) | 6 (2.8%) | 5 (2.3%) |
| non-plants passed, choosing half (241) | 4 (1.7%) | 3 (1.2%) |
| non-plants passed, reporting half (242) | 8 (3.3%) | 1 (0.4%) |
| green non-plant objects passed (7) | 2 | 0 |

Corn accepts either check, because healthy corn is not in PlantDoc; on that path 7/241 and 9/242 non-plants pass.
Rice and wheat keep the colour guard only. The negatives are product photos, not field clutter (soil, hands, weeds,
tools), so the false-accept rate on real farm photos is not measured.

**Quality check (page only, no model).** Short side 256, centre 224, luminance; sharpness = 90th percentile of the
Laplacian variance over an 8x8 tile grid, scaled by (128/mean)^2. Stops at sharpness < 4, mean < 10, or > 95% clipped;
warns at < 15, < 40, > 80%. Chosen on val photos and synthetic blur / dark / bright copies (Python and Chromium agree in
the blur range). No val or test leaf was stopped; 2 val and 6 test leaves got a warning. On JPEG q90 blurred val copies
the stop rate is 2% at sigma 2 px, 24% at 3, 54% at 4, 85% at 6 (at sigma 4 the model answers only 14.5% of photos, at
80% accuracy). Real phone blur, noise and low light were not measured.

**Small leaf warning.** Warns when the box of `sim` cells >= min + 0.5 (max - min) covers under 40% of the grid: 0.3% of
val photos, 48% of synthetic copies with the photo shrunk to 45% on a blurred background.

**Focus map.** `attn`, normalised between its median and 97th percentile, drawn over the square the model reads. It is
an explanation aid only; it has not been checked against lesion masks.

**Smart crop: tried, not shipped.** Crops from the `sim` map, the `attn` map and a green/yellow/brown colour mask, each
fused with the full frame (weights 0.5 / 1) or alone. On val the crop-given top-1 moved by -1.1 to +1.4 points (-0.6 to
+3.1 on synthetic small-leaf copies); 2 of the 18 paired CIs excluded zero, and the coverage at 95% accuracy, with the threshold chosen on one half of val and measured on the
other, was 47.2% without a crop against 45.5-49.5% with one. Answered-at-0.82 rates did not improve. A crop pass doubles the reading time, so it was left out.

**Test (scored once at the end).** The published harness ran 16 photos per ONNX call. With dynamic int8 the activation
ranges are shared across that batch, so results depend on the batch. In that harness the new file reproduces the
published numbers exactly: top-1 0.759, crop-given 0.827, answered 55.5% at 94.3%. Read one view per call, like the
page, both the old and the new file give top-1 0.750, crop-given 0.823, answered 55.9% at 94.3%. Through the page:
crop-given top-1 0.809 for both, answered 115 -> 114 photos (52.3% -> 51.8%), right when answered 93.9% for both. One
borderline photo moved from 83% to 81%; in wasm nine photos moved by 1-5 points. Median page time over 40 val photos in
one session: 1.04 s before, 1.02 s after.

## Cucumber rows (2026-12-29)

`labels.json` has 31 classes; the ONNX file still outputs 28 logits. The page takes its scores from the head in `labels.json`
(`emb` x weights), where three cucumber rows were added: downy mildew, gummy stem blight, healthy leaf. The first 28 rows are unchanged.
Data: Cucumber Disease Recognition Dataset (Sultana, Shorif, Akter, Uddin, 2022), doi:10.17632/y6d3z6f8z9.1, **CC BY 4.0**.
76 held-out leaves: 97.6% (one dataset, so optimistic). Cucumber has under 5 classes, so the page shows it as a preliminary reading only.
See `ROUND3-REPORT.md`; scripts are in `tools/round3/`.

## Limits

- The test set is small (220 images) and comes from the same source as the training data (web field photos). It is not an
  independent check on Egyptian fields, cultivars or phone cameras. The test set has also now been looked at twice (a
  3-epoch pilot and this model), so further tuning against it would overfit it.
- Weakest classes on test (recall, n): tomato bacterial spot 0.14 (7), potato late blight 0.20 (5), potato early blight
  0.40 (5), tomato mosaic virus 0.40 (10), healthy apple 0.56 (9), corn leaf blight 0.56 (9).
- No healthy class exists for corn, potato or squash. The page uses the maize specialist in `model/maize-health/` to
  confirm healthy corn, and it uses that specialist alone for rice and wheat.
- Validation (352 images) was used for both the epoch choice and the thresholds, so validation coverage and accuracy are
  slightly optimistic. On test, the 92% and 95% points held within about 1.5 points.
- Phone latency was not measured on a phone. It is inferred from desktop wasm timing.
- The score is a calibrated model output, not a guarantee of accuracy for a given photo.

Credit: DINOv2 weights © Meta Platforms, Inc., Apache License 2.0. PlantDoc dataset by Davinder Singh, Naman Jain,
Pranjali Jain, Pratik Kayal, Sudhakar Kumawat and Nipun Batra, CC BY 4.0. This fine-tuned derivative was trained by
AgroMoon on 2026-12-17.
