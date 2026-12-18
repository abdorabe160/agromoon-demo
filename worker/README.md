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

## الحدود

- الصورة بتتصغّر في المتصفح قبل الرفع (أطول ضلع 1024 بكسل، JPEG) وبحد أقصى 6 ميجا.
- CORS مفتوح للموقع على جيت هب ولسيرفر محلي.
- سقف داخلي: 20 طلب/ساعة لكل IP و200 طلب/يوم للـisolate، زيادة على سقف Google نفسه.
