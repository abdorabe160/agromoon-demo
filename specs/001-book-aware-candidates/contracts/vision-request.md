# Contract: vision reading request (page → Worker)

`POST /` as `multipart/form-data`. CORS is limited to the allowed origins, as today.

| field | required | change | meaning |
|---|---|---|---|
| `image` | yes | none | JPEG/PNG/WebP, at most 6 MB |
| `crop` | yes | none | page label of the chosen crop, for example «طماطم» |
| `crop_id` | no | **new** | page crop id from `data/diagnose.json`, for example `tomato`. Used when it is a key of `CROP_LISTS`; otherwise the Worker looks up `CROP_IDS[normAr(crop)]` |
| `check` | no | none | `healthy` → the healthy-check prompt |
| `candidates` | no | **ignored** | was a client-supplied list. No longer read (FR-006, FR-007) |

## Response

The response shape and error codes are unchanged. Rules:

- `index_ok: true` only when `problem` matched a book name of the crop.
- `no_guide_entry: true` + `model_guess` when the model's name matched no book name (this includes known-disease names). The page then shows the known-disease block when the name matches `data/known-unregistered.json` for the crop.
- `alternatives` may contain names outside the list.
