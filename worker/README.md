# agromoon-vision — قراءة احتياطية بموديل رؤية خارجي

Cloudflare Worker بيستقبل صورة + المحصول، بينادي Gemini، وبيرجع JSON ثابت:

```json
{"crop":"","problem":"","type":"fungal|pest|deficiency|stress|unknown","confidence":0.0,
 "visual_signs":[],"needs_another_photo":false,"safe_steps":[]}
```

## المزوّد والموديلات

- القراءة كلها على Google Gemini بمفتاح `GEMINI_API_KEY` (secret). مفيش مزوّد تاني في مسار التشخيص.
- ترتيب المحاولة الافتراضي (أذكى موديل أولًا):
  `gemini-4-carbon` ← `gemini-4-neon` ← `gemini-4-hydrogen` ← `gemini-3.8-flash`
  ← `gemini-3.5-flash-lite` ← `gemini-3.1-flash-lite`.
  يتبدّل بـ `GEMINI_MODELS` (قائمة بفواصل) أو `GEMINI_MODEL` (بيتحط أول القائمة).
- موديلات Gemini 4 مدفوعة فقط (carbon الأقوى والأغلى). لو المفتاح على الـfree tier هترجع
  403/PERMISSION_DENIED، والـWorker بينزل تلقائيًا لـ `gemini-3.8-flash` (ليه free tier) من غير
  أي فشل باين للمستخدم، وبيتخطى الموديل المرفوض ساعة في نفس الـisolate. تفعيل billing مدفوع
  على مفتاح Gemini هو اللي بيفتح carbon فعليًا — وساعتها كل قراءة سحابة بتتحاسب بفلوس.
- موديلات Gemini 4 بتتنادى بتفكير `thinkingLevel: HIGH` ومهلة أوسع؛ باقي الموديلات من غير
  إعدادات تفكير. النزول للموديل اللي بعده بيحصل على 403/404/429/503 والمهلة وأخطاء الشبكة.

## النشر

```bash
cd worker
npx wrangler login            # أو CLOUDFLARE_API_TOKEN
npx wrangler secret put GEMINI_API_KEY   # يحط المفتاح كـ secret، مش في الكود
npx wrangler deploy

```

الرابط اللي بيطلع (https://agromoon-vision.<account>.workers.dev) بيتحط في
`VISION_URL` في `assets/js/diagnose.js`. الطبقة المجانية من Cloudflare مش محتاجة كارت.

## القراءة التانية والعلامات

- لو القراءة الأولى «عالية» ومعاها علاج من الكتاب، بيتعمل نداء تاني بسؤال مختلف (وبموديل تاني من `GEMINI_MODELS` لو متاح).
  اتفقوا على نفس الاسم = «عالية». اختلفوا أو النداء فشل = «متوسطة» من غير علاج. «سليمة» أو «مش واضح» = «غير مؤكد».
- النداء التاني محسوب من `DAILY_CAP` وجوه نفس المهلة `GEMINI_BUDGET_MS`.
- الرد فيه `decided_by` و`second_pass`، ونفس القرار بيتكتب في اللوج (`vision_decision`) من غير صورة ولا IP.
- `CANDIDATE_SIGNS=1`: كل اسم في القائمة معاه علامة قصيرة. من غيره البرومبت زي ما هو. العلامات بتتولّد بـ `python3 tools/sync_guide_index.py`.
- الاختبار من غير شبكة: `node --test test/vision/worker-second-pass.test.mjs`

## الحدود

- الصورة بتتصغّر في المتصفح قبل الرفع (أطول ضلع 1024 بكسل، JPEG) وبحد أقصى 6 ميجا.
- CORS مفتوح للموقع على جيت هب ولسيرفر محلي.
- سقف داخلي (حماية من إساءة/حلقة غلط، والحصة الحقيقية عند Google): الافتراضي في الكود
  2000 طلب/يوم للـisolate، 60/ساعة لكل IP، 120/يوم لكل IP. ملحوظة: `wrangler.toml`
  حاليًا بيفرض `PER_IP_HOURLY=500` و`DAILY_CAP=2000` كـvars، فالفعلي عند النشر بيه
  500/ساعة لكل IP (وسقف 120/يوم لكل IP من الكود لسه شغال). أخطاء السقف بترجع `retry_after`.

Auto-deploy: Cloudflare Workers Builds deploys this Worker from main (root directory: worker).
