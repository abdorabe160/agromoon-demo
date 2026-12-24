# Contract: vision request — additions for spec 002

Everything in [spec 001's contract](../../001-book-aware-candidates/contracts/vision-request.md) stays. Additions:

## Request (multipart, all optional)

| field | values | empty means |
|---|---|---|
| `part` | `leaves` `stem` `fruit` `roots` | «مش عارف» |
| `onset` | `days` `week` `weeks` | «مش عارف» |
| `weather` | `humid` `hot_dry` `mild` `cold` | «مش عارف» |
| `weather_auto` | `1` | the farmer set or cleared it |

Unknown values are treated as empty. When all three are empty, the prompt and the result are exactly what they would be without these fields.

## Response additions

| field | type | meaning |
|---|---|---|
| `level` | `high` `medium` `unsure` | confidence word for the best guess |
| `alternatives_conf` | number[] | parallel to `alternatives` |
| `alternatives_level` | (`high` `medium` `low`)[] | parallel to `alternatives`, never above `level` |
| `used_answers` | string[] | answers that changed the ranking |

Rules:
- `level == "unsure"` → `index_ok` is not true, and `no_guide_entry` is not set, because «غير مؤكد» is not a name.
- The page shows the word, never a number. `confidence` stays in the response for measurement only.
