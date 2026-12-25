# agromoon-vision — قراءة احتياطية بموديل رؤية خارجي

Cloudflare Worker بيستقبل صورة + المحصول، بينادي Gemini، وبيرجع JSON ثابت:

```json
{"crop":"","problem":"","type":"fungal|pest|deficiency|stress|unknown","confidence":0.0,
 "visual_signs":[],"needs_another_photo":false,"safe_steps":[]}
```

## المزوّد

- لو `GEMINI_API_KEY` متظبط: بيستخدم Google Gemini (الموديل من `GEMINI_MODEL`، الافتراضي gemini-2.5-flash).
- لو مفيش مفتاح وفيه binding اسمه `AI`: بيستخدم Workers AI على نفس حساب كلاودفلير (بدون أي مفتاح)،
  والموديل من `CF_VISION_MODEL` والافتراضي `@cf/meta/llama-3.2-11b-vision-instruct`.

## النشر

```bash
cd worker
npx wrangler login            # أو CLOUDFLARE_API_TOKEN
npx wrangler secret put GEMINI_API_KEY   # يحط المفتاح كـ secret، مش في الكود
npx wrangler deploy

# للتبديل لمزوّد Workers AI بدون مفتاح: أضف في wrangler.toml
# [ai]
# binding = "AI"
```

الرابط اللي بيطلع (https://agromoon-vision.<account>.workers.dev) بيتحط في
`VISION_URL` في `assets/js/diagnose.js`. الطبقة المجانية من Cloudflare مش محتاجة كارت.

## القراءة التانية والعلامات

- لو القراءة الأولى «عالية» ومعاها علاج من الكتاب، بيتعمل نداء تاني بسؤال مختلف (وبموديل تاني من `GEMINI_MODELS` لو متاح).
  اتفقوا على نفس الاسم = «عالية». اختلفوا أو النداء فشل = «متوسطة» من غير علاج. «سليمة» أو «مش واضح» = «غير مؤكد».
- النداء التاني محسوب من `DAILY_CAP` وجوه نفس المهلة `GEMINI_BUDGET_MS`.
- الرد فيه `decided_by` و`second_pass`، ونفس القرار بيتكتب في اللوج (`vision_decision`) من غير صورة ولا IP.
- `CANDIDATE_SIGNS=1`: كل اسم في القائمة معاه علامة قصيرة. من غيره البرومبت زي ما هو. العلامات بتتولّد بـ `python3 tools/sync_guide_index.py`.
- `REFS_MODE=compare`: القراءة التانية بتاخد كمان صور مرجعية (لحد صورتين لكل اسم من أعلى 3 أسماء) من `REFS_BASE` + `index.json`.
  أي تحميل فشل = نفس القراءة التانية من غير صور. عدد الصور في `second_pass.refs_used`. من غيره الطلب زي ما هو.
  الدستور 1.1.0 بيمنع أمثلة few-shot من داتا عامة، فصور PlantVillage في `test/vision/refs` للقياس المحلي بس لحد قرار صريح.
- الاختبار من غير شبكة: `node --test test/vision/worker-second-pass.test.mjs test/vision/worker-refs.test.mjs`

## الحدود

- الصورة بتتصغّر في المتصفح قبل الرفع (أطول ضلع 1024 بكسل، JPEG) وبحد أقصى 6 ميجا.
- CORS مفتوح للموقع على جيت هب ولسيرفر محلي.
- سقف داخلي: 20 طلب/ساعة لكل IP و200 طلب/يوم للـisolate، زيادة على سقف Google نفسه.

## Reference photos are comparison material only
The photos in `test/vision/refs/` are PlantVillage comparison images (CC BY-SA 3.0; photographer, licence and source URL per file in `manifest.json`). They are few-shot comparison material for the compare pass, authorised by the owner on 2026-12-25. They are NOT confirmed diagnoses of the owner's own crops and must never be presented to the user as such.
