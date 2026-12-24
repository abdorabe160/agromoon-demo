#!/usr/bin/env python3
"""Local test server for the AgroMoon diagnosis page.

Serves the repo statically and mirrors the Cloudflare Worker at POST /api/vision
(same contract as worker/worker.js) so the page can be tested end to end with a
real Gemini call. The API key comes from the GEMINI_API_KEY env var; nothing is
written to disk.
"""
import json
import re
import mimetypes
import os
import sys
import time
from email.parser import BytesParser
from email.policy import default as email_policy
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import urllib.request
import urllib.error

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEY = os.environ.get("GEMINI_API_KEY", "")
MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.1-flash-lite")

SCHEMA = {
    "type": "object",
    "properties": {
        "crop": {"type": "string"},
        "problem": {"type": "string"},
        "type": {"type": "string", "enum": ["fungal", "pest", "deficiency", "stress", "unknown"]},
        "confidence": {"type": "number"},
        "visual_signs": {"type": "array", "items": {"type": "string"}},
        "needs_another_photo": {"type": "boolean"},
        "safe_steps": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["crop", "problem", "type", "confidence", "visual_signs", "needs_another_photo", "safe_steps"],
}

PROMPT_V1 = """أنت مساعد تشخيص زراعي لمزارع مصري. الصورة صورة ورقة أو نبات فيها مشكلة.
المحصول اللي اختاره المزارع: %CROP%

اقرا الصورة وارجع النتيجة بالمخطط المطلوب، وكل النصوص بالعربي المصري البسيط:
- crop: المحصول اللي تشوفه فعلًا في الصورة (لو مختلف عن اللي اختاره المزارع، اكتب اللي تشوفه).
- problem: أقصر اسم للمشكلة (مرض، حشرة، نقص عنصر، إجهاد). لو الصورة مش واضحة اكتب "مش واضح".
- type: واحدة بس من fungal أو pest أو deficiency أو stress أو unknown.
- confidence: رقم من 0 لـ 1، وكن متحفظ: لو الصورة بعيدة أو مش واضحة خليه أقل من 0.5.
- visual_signs: من 2 لـ 4 نقاط قصيرة تصف اللي شايفه في الصورة نفسها.
- needs_another_photo: true لو الصورة مش كفاية (بعيدة، مش واضحة، مش ورقة نبات، أو محتاج صورة للجزء المصاب عن قرب).
- safe_steps: من 2 لـ 5 خطوات آمنة عملية. ممنوع تذكر أي اسم مبيد أو جرعة أو مادة كيميائية؛ قل "راجع مهندس زراعي أو ملصق العبوة" بدلًا من كده.

لو الصورة مش نبات أو مش ورقة نبات: type = unknown، problem = "الصورة مش واضحة كنبات"، needs_another_photo = true.
متخمنش اسم مرض بثقة عالية من غير علامات واضحة في الصورة."""

PROMPT_V2 = 'أنت مساعد تشخيص زراعي لمزارع مصري. الصورة صورة ورقة أو نبات فيها مشكلة.\nالمحصول اللي اختاره المزارع: %CROP%\n%CANDS%\nالمطلوب منك تشخيص باسم محدد، مش وصف عام:\n- ممنوع تحط في problem وصف عام زي «بقعة بنية» أو «بقع» أو «عفن» أو «احمرار» أو «اصفرار» أو «تغير لون» أو «حشرة» أو «مشكلة». لازم اسم مرض أو حشرة أو نقص عنصر معروف.\n- لو في قائمة مرشحين فوق، اختار منها بالظبط الاسم اللي أقرب للي شايفه. لو مفيش قائمة، اكتب الاسم المتعارف عليه بالعربي المصري.\n- لو مش قادر تحدد اسم محدد من العلامات اللي شايفها: problem = "مش واضح"، type = "unknown"، confidence أصغر من 0.35، needs_another_photo = true.\n- قيم confidence كده: 0.85–0.95 لو فيه علامتين مميزتين أو أكتر للمرض وواضحين في الصورة؛ 0.65–0.8 لو علامة قوية واحدة؛ 0.45–0.6 لو العلامات موحية بس؛ أقل من 0.45 لو مش متأكد.\n- visual_signs: من 2 لـ 4 نقاط تصف اللي شايفه في الصورة نفسها، وفيها علامة واحدة على الأقل هى سبب تسمية المرض.\n- safe_steps: من 2 لـ 5 خطوات آمنة عملية. ممنوع تذكر أي اسم مبيد أو جرعة أو مادة كيميائية؛ قل "راجع مهندس زراعي أو ملصق العبوة" بدلًا من كده.\n- crop: المحصول اللي تشوفه فعلًا في الصورة (لو مختلف عن اللي اختاره المزارع، اكتب اللي تشوفه).\n\nلو الصورة مش نبات أو مش ورقة نبات: type = unknown، problem = "الصورة مش ورقة نبات"، needs_another_photo = true، confidence أصغر من 0.3.\nلو الصورة كوز أو ثمرة أو ساق أو تربة أو إيد أو نبات كامل من بعيد: متشخصش أي مرض ورقة ومتذكرش اسم مرض خالص.\n\nقواعد «سليمة» — مهمة جدًا:\n- type = healthy و problem = "الورقة سليمة" بس لو الورقة نضيفة فعلًا: مفيش انتفاخ ولا بثور ولا زغب ولا بقع ولا تغيّر في اللون أو الملمس.\n- ممنوع تقول سليمة لو شايف أي انتفاخ (بثور) أو زغب أو بقع أو خطوط أو تجاعيد غير طبيعية، حتى لو خفيفة أو على جزء صغير من الورقة. في الحالة دي لازم تحدد المشكلة (pest أو fungal) وتقول العلامات اللي شوفتها.\n- الأكاروس والبياض الزغبي بيبدأوا خفيف وباينين كأن الورقة سليمة من بعيد. بص على السطحين: الانتفاخات البارزة من فوق ومعاها زغب على السفلي علامة إصابة مش سلامة.\n- للعنب تحديدًا: انتفاخات على السطح العلوي وتحت الورقة زغب أبيض أو لبني كثيف = أكاروس الحلم (pest، problem: "أكاروس الحلم"). بقع صفراء باهتة على العلوي مع زغب رمادي أو أبيض = البياض الزغبي (fungal، problem: "بياض زغبي"). الاتنين مش سليمة، ومتقولش عنهم سليمة أبدًا.\nقواعد تفريق مهمة (لما الصورة فيها تغيّر لون مش بقع):\n- احمرار أو اصفرار بين العروق في ورق العنب مش «عفن أسود». لازم تفرّق كده:\n  * العفن الأسود: بقع بنية دائرية واضحة على الورقة، وجواها نقط سودا صغيرة (أجسام الفطر)، والحافة بتبقى بنية غامقة.\n  * فيروس الالتفاف (leafroll): احمرار (أو اصفرار في الأصناف البيضا) بين العروق، والعروق نفسها تفضل خضرا، والورقة بتلتف لتحت وتتقصف، من غير أي بقع أو نقط سودا.\n  * نقص البوتاسيوم: احتراق على حواف الورقة مع اصفرار أو احمرار بين العروق، وبيبدأ في الأوراق القديمة الأول.\n  * الشيخوخة الطبيعية: تغيّر لون متساوي في أوراق القاعدة في آخر الموسم من غير بقع ولا التفاف.\n  لو الأعراض بين العروق من غير بقع ونقط سودا: متقولش «عفن أسود». اكتب أقرب سبب (فيروس أو نقص بوتاسيوم أو شيخوخة) واذكر إن التأكيد محتاج فحص معملي أو مهندس.\n- نفس المبدأ في أي محصول: تغيّر لون منتشر بين العروق ≠ بقعة مرضية. البقعة ليها حدود وحافة، والنقص أو الفيروس منتشر ومتماثل على الورقة.\n%CHECK%'
CANDS_BLOCK = '\nقائمة أسماء الأمراض والآفات المسجلة للمحصول ده في دليل التوصيات (اختار منها لو ممكن):\n%LIST%\n'
PROMPT_VERSION = os.environ.get("PROMPT_VERSION", "v2")


def _v3_prompt():
    import re
    src = open(os.path.join(ROOT, "worker", "worker.js"), encoding="utf-8").read()
    m = re.search(r"const PROMPT = `(.*?)`;", src, re.S)
    return m.group(1) if m else ""


def prompt_for(crop, candidates, check=False):
    if PROMPT_VERSION == "v3":
        lst = []  # التسمية حرة: قائمة الدليل مبقتش تتقال للموديل
        cands = CANDS_BLOCK.replace("%LIST%", "\n".join("- " + c[:60] for c in lst)) if lst else ""
        return (_v3_prompt().replace("%CROP%", crop or "غير محدد")
                .replace("%CANDS%", cands)
                .replace("%CHECK%", CHECK_HEALTHY if check else ""))
    if PROMPT_VERSION == "v1":
        return PROMPT_V1.replace("%CROP%", crop or "غير محدد")
    lst = [c for c in (candidates or []) if c][:12]
    cands = CANDS_BLOCK.replace("%LIST%", "\n".join("- " + str(c)[:60] for c in lst)) if lst else ""
    return PROMPT_V2.replace("%CROP%", crop or "غير محدد").replace("%CANDS%", cands).replace("%CHECK%", "")



GENERIC_HEADS = ["بقع", "بقعة", "عفن", "احمرار", "اصفرار", "تغير لون", "تشوه", "ذبول", "حشرة", "حشرات", "مشكلة", "مش واضح", "نقص عنصر", "إجهاد", "أعراض", "ضرر", "تلف"]
SPECIFIC = ["بياض", "لفحة", "ندوة", "صدأ", "جرب", "تبقع", "تفحم", "انثراكنوز", "تجعد", "تقزم", "تقرح", "تصمغ", "عنكبوت", "أكاروس", "اكاروس", "حلم", "تربس", "ذبابة", "دودة", "نيماتودا", "فيروس", "بكتيريا", "سوسة", "قشرية", "حفار"]


def _norm(t):
    t = str(t or "")
    for a, b in (("أ", "ا"), ("إ", "ا"), ("آ", "ا"), ("ى", "ي"), ("ة", "ه")):
        t = t.replace(a, b)
    return " ".join(t.split())


def looks_generic(problem):
    p = _norm(problem)
    if not p:
        return True
    if any(_norm(k) in p for k in SPECIFIC):
        return False
    if any(p == _norm(g) or p.startswith(_norm(g)) for g in GENERIC_HEADS):
        return True
    return len(p) <= 8


def enforce_evidence(out):
    if not out or out.get("error") or out.get("type") == "healthy":
        return out
    if looks_generic(out.get("problem")):
        out = dict(out)
        out.update({"problem": "مش واضح — الأدلة في الصورة مش كفاية", "type": "unknown",
                    "confidence": min(float(out.get("confidence") or 0), 0.35), "needs_another_photo": True})
    return out


def call_gemini(image_bytes, mime, crop, candidates=None):
    import base64
    body = {
        "contents": [{
            "role": "user",
            "parts": [
                {"text": prompt_for(crop, candidates)},
                {"inline_data": {"mime_type": mime, "data": base64.b64encode(image_bytes).decode()}},
            ],
        }],
        "generationConfig": {
            "temperature": 0.2,
            "maxOutputTokens": 900,
            "responseMimeType": "application/json",
            "responseSchema": SCHEMA,
        },
    }
    req = urllib.request.Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
        data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "x-goog-api-key": KEY},
    )
    with urllib.request.urlopen(req, timeout=60) as r:
        data = json.load(r)
    text = "".join(p.get("text", "") for p in data["candidates"][0]["content"]["parts"])
    return json.loads(text)


def norm_ar(t):
    t = str(t or "").lower()
    t = re.sub(r"[\u064B-\u0652\u0640]", "", t)
    for a, b in (("أ", "ا"), ("إ", "ا"), ("آ", "ا"), ("ى", "ي"), ("ة", "ه"), ("ئ", "ي"), ("ؤ", "و")):
        t = t.replace(a, b)
    t = re.sub(r"[^\w\u0600-\u06FF ]+", " ", t)
    return " ".join(w[2:] if w.startswith("ال") and len(w) > 4 else w for w in t.split()).strip()


def guide_match(problem, candidates):
    p = norm_ar(problem)
    if not p:
        return None
    for c in (candidates or []):
        n = norm_ar(c)
        if not n:
            continue
        if n in p or (len(p) >= 4 and p in n):
            return c
    return None


def normalise(raw, crop_asked):
    allowed = ["fungal", "pest", "deficiency", "stress", "healthy", "unknown"]
    conf = raw.get("confidence", 0)
    try:
        conf = float(conf)
    except Exception:
        conf = 0.0
    if conf > 1:
        conf = conf / 100.0
    conf = max(0.0, min(1.0, conf))
    problem = str(raw.get("problem") or "مش واضح")[:120]
    typ = raw.get("type") if raw.get("type") in allowed else "unknown"
    # تطبيع: رد معناه «مفيش أعراض» = سليمة، مش unknown
    NO_SYMPTOMS = ("لا توجد أعراض", "لا يوجد أعراض", "مفيش أعراض", "لا أعراض", "بدون أعراض",
                   "لا تظهر أعراض", "لا توجد اعراض", "لا يوجد اعراض", "سليمة", "صحية", "healthy", "no symptoms")
    if typ != "healthy" and conf >= 0.6 and any(k in problem.lower() for k in NO_SYMPTOMS):
        typ = "healthy"
        problem = "الورقة سليمة"
    return {
        "crop": str(raw.get("crop") or crop_asked)[:60],
        "problem": problem,
        "type": typ,
        "confidence": round(conf, 2),
        "visual_signs": [str(s)[:160] for s in (raw.get("visual_signs") or [])][:4],
        "needs_another_photo": bool(raw.get("needs_another_photo")),
        "safe_steps": [str(s)[:220] for s in (raw.get("safe_steps") or [])][:5],
    }


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (self.address_string(), fmt % args))

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        if self.path.startswith("/ort/"):
            name = self.path.split("?")[0][5:]
            f = os.path.join("/tmp/ort/package/dist", name)
            if os.path.isfile(f):
                data = open(f, "rb").read()
                ctype = "text/javascript" if name.endswith(".mjs") else "application/wasm" if name.endswith(".wasm") else "application/octet-stream"
                self.send_response(200)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(data)))
                self._cors()
                self.end_headers()
                self.wfile.write(data)
                return
            self.send_error(404)
            return
        return SimpleHTTPRequestHandler.do_GET(self)

    def do_POST(self):
        if self.path.split("?")[0] != "/api/vision":
            self.send_error(404)
            return
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length)
        ctype = self.headers.get("Content-Type", "")
        msg = BytesParser(policy=email_policy).parsebytes(
            b"Content-Type: " + ctype.encode() + b"\r\n\r\n" + raw
        )
        image, mime, crop, candidates = None, "", "", []
        for part in msg.walk():
            if part.get_content_maintype() == "multipart":
                continue
            name = part.get_param("name", header="content-disposition")
            if name == "image":
                image = part.get_payload(decode=True)
                mime = part.get_content_type()
            elif name == "crop":
                crop = (part.get_payload(decode=True) or b"").decode("utf-8", "replace").strip()
            elif name == "candidates":
                try:
                    candidates = json.loads((part.get_payload(decode=True) or b"[]").decode("utf-8", "replace"))
                except Exception:
                    candidates = []
        if not image:
            self._json({"error": "missing_image"}, 400)
            return
        if os.environ.get("MOCK") == "2":
            # رد عام زي اللي الموديل بيرجعه كتير: اسم عرض مش تشخيص
            self._json({"crop": crop or "طماطم", "problem": "بقعة بنية", "type": "fungal",
                        "confidence": 0.7, "visual_signs": ["بقعة بنية دائرية على الورقة", "حواف البقعة غامقة", "الورقة مش ملتفة"],
                        "needs_another_photo": False,
                        "safe_steps": ["اعزل الورقة المصابة وشيلها", "قلل رطوبة الأوراق", "راجع مهندس زراعي قبل أي رش"]}, 200)
            return
        if os.environ.get("MOCK") == "3":
            # اسم مش في الكتاب بس موجود في data/known-unregistered.json (زي رد indexGate في الـWorker)
            self._json({"crop": crop or "طماطم", "problem": os.environ.get("MOCK_PROBLEM", "تبقع الأوراق السبتوري"), "type": "fungal",
                        "confidence": 0.8, "visual_signs": ["بقع دائرية صغيرة رمادي بحافة بني غامق", "البقع على الأوراق السفلية"],
                        "needs_another_photo": False, "index_ok": False, "no_guide_entry": True,
                        "model_guess": "تبقع الأوراق السبتوري", "safe_steps": ["خطوة من الموديل لازم تختفي"]}, 200)
            return
        if os.environ.get("MOCK") == "1":
            self._json({"crop": crop or "طماطم", "problem": "لفحة متأخرة (اختبار واجهة)", "type": "fungal",
                        "confidence": 0.71, "visual_signs": ["بقع بنية كبيرة على حواف الورقة", "هالة صفراء حول البقع", "الورقة فيها جفاف"],
                        "needs_another_photo": False,
                        "safe_steps": ["اعزل الورقة المصابة وشيلها من الحقل", "قلل رطوبة الأوراق وبلاش ري بالرشاش", "راجع مهندس زراعي قبل أي رش"]}, 200)
            return
        if not KEY:
            self._json({"error": "server_not_configured"}, 500)
            return
        started = time.time()
        try:
            result = enforce_evidence(normalise(call_gemini(image, mime or "image/jpeg", crop, candidates), crop))

            result["guide_match"] = guide_match(result.get("problem"), candidates)
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", "replace")[:300]
            self._json({"error": "upstream_error", "status": e.code, "detail": body}, 502)
            return
        except Exception as e:  # noqa: BLE001
            self._json({"error": "upstream_unreachable", "detail": str(e)[:200]}, 502)
            return
        result["_ms"] = int((time.time() - started) * 1000)
        self._json(result, 200)

    def _json(self, body, status):
        data = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self._cors()
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "8000"))
    print(f"serving {ROOT} on http://127.0.0.1:{port} (model={MODEL}, key={'set' if KEY else 'MISSING'})", flush=True)
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
