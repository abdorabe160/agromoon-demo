#!/usr/bin/env python3
"""Local test server for the AgroMoon diagnosis page.

Serves the repo statically and mirrors the Cloudflare Worker at POST /api/vision
(same contract as worker/worker.js) so the page can be tested end to end with a
real Gemini call. The API key comes from the GEMINI_API_KEY env var; nothing is
written to disk.
"""
import json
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
MODEL = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")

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

PROMPT = """أنت مساعد تشخيص زراعي لمزارع مصري. الصورة صورة ورقة أو نبات فيها مشكلة.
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


def call_gemini(image_bytes, mime, crop):
    import base64
    body = {
        "contents": [{
            "role": "user",
            "parts": [
                {"text": PROMPT.replace("%CROP%", crop or "غير محدد")},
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


def normalise(raw, crop_asked):
    allowed = ["fungal", "pest", "deficiency", "stress", "unknown"]
    conf = raw.get("confidence", 0)
    try:
        conf = float(conf)
    except Exception:
        conf = 0.0
    if conf > 1:
        conf = conf / 100.0
    conf = max(0.0, min(1.0, conf))
    return {
        "crop": str(raw.get("crop") or crop_asked)[:60],
        "problem": str(raw.get("problem") or "مش واضح")[:120],
        "type": raw.get("type") if raw.get("type") in allowed else "unknown",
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
        image, mime, crop = None, "", ""
        for part in msg.walk():
            if part.get_content_maintype() == "multipart":
                continue
            name = part.get_param("name", header="content-disposition")
            if name == "image":
                image = part.get_payload(decode=True)
                mime = part.get_content_type()
            elif name == "crop":
                crop = (part.get_payload(decode=True) or b"").decode("utf-8", "replace").strip()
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
            result = normalise(call_gemini(image, mime or "image/jpeg", crop), crop)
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
