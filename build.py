#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
مولّد صفحات موقع أجرو مون.
يقرأ data/products.json وينتج كل صفحات الموقع الثابتة.
التشغيل:  python3 build.py
"""

import json
import os
from html import escape

HERE = os.path.dirname(os.path.abspath(__file__))
import re
import shutil

ROOT = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(ROOT, "data", "products.json")

BRAND = "أجرو مون"
BRAND_EN = "Agro Moon"
TAGLINE = "مدخلات زراعية موثوقة لمزارع مصري يعرف أرضه"
LOGO_LINE = "للتنمية الزراعية"  # السطر الصحيح كما أكده العميل
# أرقام الشركة الحقيقية (كما أكدها العميل)
PHONES = [
    ("0109 645 5076", "+201096455076"),
    ("0100 942 4558", "+201009424558"),
]
WA_NUMBER = "201096455076"  # واتساب على الرقم الأول


def tel_links(sep=" · "):
    """روابط tel للأرقام الحقيقية، بترتيب LTR داخل صفحة RTL."""
    parts = [
        '<a href="tel:{tel}" dir="ltr">{disp}</a>'.format(tel=tel, disp=disp)
        for disp, tel in PHONES
    ]
    return sep.join(parts)


def tel_items():
    """عناصر قائمة <li> — رقم في كل سطر للفوتر."""
    return "\n".join(
        '          <li><a href="tel:{tel}" dir="ltr">{disp}</a></li>'.format(tel=tel, disp=disp)
        for disp, tel in PHONES
    )

ONESIGNAL_APP_ID = "f2ac5bd2-27de-4c4c-b220-12280fedfbc5"
ONESIGNAL_SAFARI_ID = "web.onesignal.auto.59c3dafd-0ede-48fd-b632-a1606d17d410"
ONESIGNAL_SCOPE = "/agromoon-demo/"

# روابط المعاينة (Open Graph / Twitter) — بتتبني من عنوان الموقع الثابت ده
SITE_URL = "https://abdorabe160.github.io/agromoon-demo/"
OG_DEFAULT_IMAGE = "assets/img/hero-agromoon.webp"
OG_IMAGE_SIZES = {
    "assets/img/hero-agromoon.webp": (1896, 830),
    "assets/img/logo.png": (1057, 355),
    "assets/img/logo-mark.png": (512, 512),
    "assets/img/icon-512.png": (512, 512),
}

# Photos are used directly whenever present; these badges are only fallbacks.
BADGES = {}


def og_size(image):
    """أبعاد الصورة لو معروفة (كل صور الأكياس 900×1125)."""
    if image in OG_IMAGE_SIZES:
        return OG_IMAGE_SIZES[image]
    if image.startswith("assets/img/pack-"):
        return (900, 1125)
    return None


def og_block(title, desc, path, image, og_title=None):
    """وسوم معاينة الرابط: بتظهر في واتساب وفيسبوك وتليجرام وإكس."""
    og_title = escape(og_title or "{} | {}".format(title, BRAND), quote=True)
    og_desc = escape(desc, quote=True)
    image = image or OG_DEFAULT_IMAGE
    og_url = escape(SITE_URL + path, quote=True)
    og_image = escape(SITE_URL + image, quote=True)
    size = og_size(image)
    dims = ""
    if size:
        dims = ('\n  <meta property="og:image:width" content="%d">'
                '\n  <meta property="og:image:height" content="%d">') % size
    return """<meta property="og:type" content="website">
  <meta property="og:site_name" content="{brand}">
  <meta property="og:locale" content="ar_EG">
  <meta property="og:title" content="{t}">
  <meta property="og:description" content="{d}">
  <meta property="og:url" content="{u}">
  <meta property="og:image" content="{i}">{dims}
  <meta property="og:image:alt" content="{t}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="{t}">
  <meta name="twitter:description" content="{d}">
  <meta name="twitter:image" content="{i}">""".format(
        brand=BRAND, t=og_title, d=og_desc, u=og_url, i=og_image, dims=dims
    )

ONESIGNAL_HEAD = """<script src="https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js" defer></script>
  <script>
    window.OneSignalDeferred = window.OneSignalDeferred || [];
    OneSignalDeferred.push(async function (OneSignal) {
      await OneSignal.init({
        appId: "%s",
        safari_web_id: "%s",
        serviceWorkerPath: "%ssw.js",
        serviceWorkerParam: { scope: "%s" },
        notifyButton: { enable: false },
        promptOptions: { slidedown: { prompts: [{ type: "push", autoPrompt: false }] } }
      });
    });
  </script>""" % (ONESIGNAL_APP_ID, ONESIGNAL_SAFARI_ID, ONESIGNAL_SCOPE, ONESIGNAL_SCOPE)

CITIES = [
    ("القاهرة", 30.0444, 31.2357),
    ("الإسكندرية", 31.2001, 29.9187),
    ("طنطا", 30.7865, 31.0004),
    ("المنصورة", 31.0409, 31.3785),
    ("أسيوط", 27.1809, 31.1837),
    ("الأقصر", 25.6872, 32.6396),
]

NAV = [
    ("index.html", "الرئيسية"),
    ("products.html", "المنتجات"),
    ("diagnose.html", "تشخيص النبات"),
    ("about.html", "عن الشركة"),
    ("contact.html", "اتصل بنا"),
]

ICON_SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/></svg>'
ICON_CLOUD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M7 18h9.5a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.5-1.2A3.9 3.9 0 0 0 7 18z"/></svg>'
ICON_RAIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M7 15h9.5a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.5-1.2A3.9 3.9 0 0 0 7 15z"/><path d="M8 18.5l-.8 2M12 18.5l-.8 2M16 18.5l-.8 2"/></svg>'
ICON_PHONE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M6.6 3.6h3l1.4 3.8-2 1.3a11.5 11.5 0 0 0 5.3 5.3l1.3-2 3.8 1.4v3a2.4 2.4 0 0 1-2.6 2.4A17.4 17.4 0 0 1 4.2 6.2 2.4 2.4 0 0 1 6.6 3.6z"/></svg>'
ICON_CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="8.6"/><path d="M12 7.4V12l3.1 1.9"/></svg>'
ICON_PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M12 21s6.2-5.4 6.2-10.2a6.2 6.2 0 1 0-12.4 0C5.8 15.6 12 21 12 21z"/><circle cx="12" cy="10.8" r="2.2"/></svg>'
ICON_WA = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2.2a9.75 9.75 0 0 0-8.3 14.9L2.2 21.8l4.8-1.5a9.75 9.75 0 1 0 5.04-18.1zm0 1.72a8.03 8.03 0 1 1-4.1 14.9l-.4-.23-2.5.78.76-2.43-.24-.4a8.03 8.03 0 0 1 6.48-12.62zm-3.1 3.9c-.2 0-.5.07-.73.34-.24.28-.9.9-.9 1.9 0 1 .7 1.96.8 2.1.1.13 1.4 2.24 3.45 3.06 1.7.68 2.05.55 2.42.51.37-.03 1.2-.48 1.37-.95.17-.47.17-.87.12-.95-.05-.08-.2-.13-.4-.23l-1.37-.67c-.18-.09-.31-.13-.44.06-.13.18-.5.68-.62.82-.11.13-.23.15-.41.06a6.1 6.1 0 0 1-1.8-1.11 6.8 6.8 0 0 1-1.24-1.54c-.13-.22-.01-.34.1-.45.1-.1.23-.27.34-.4.11-.14.15-.24.23-.4.08-.17.04-.31-.02-.44l-.62-1.5c-.16-.38-.32-.33-.44-.34z"/></svg>'
ICON_WIND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h15a3 3 0 1 1-3 3"/><path d="M3 16h7"/></svg>'

WHY = [
    ("معلومات العبوة بوضوح",
     "نعرض أسماء المنتجات والتركيبات وأحجام العبوات الظاهرة على الملصق، ونوضح البيانات غير المتاحة."),
    ("لا نفترض جرعات",
     "نترك تحديد الجرعة وطريقة الاستخدام لملصق العبوة أو المهندس الزراعي؛ لا نضيف أرقامًا غير موثقة."),
    ("حالة الجو وإرشاد الرش",
     "الصفحة الرئيسية وصفحة التشخيص بتقرا الجو الحالي في المحافظة، وبتنبهك لو الوقت مش مناسب للرش."),
    ("قراءة صورة النبات على جهازك",
     "موديل تشخيص بيقرا صورة الورقة في المتصفح نفسه، والصورة مش بتترفع لأي سيرفر، والقراءة محتاجة تأكيد قبل أي علاج."),
]

PRICE_NOTE = "الأسعار غير معروضة في الكتالوج؛ تواصل معنا للاستفسار."


def load_products():
    with open(DATA, encoding="utf-8") as f:
        return json.load(f)


def egp(n):
    return "{:,}".format(int(n)) if n is not None else ""


def rel(prefix, path):
    return prefix + path


def head(title, desc, prefix, page_key, path="", image=None, og_title=None):
    nav = "\n".join(
        '        <a href="{p}{h}"{cls}>{t}</a>'.format(
            p=prefix, h=h, t=t, cls=' class="active"' if h == page_key else ""
        )
        for h, t in NAV
    )
    extra_css = ''
    if page_key == "diagnose.html":
        extra_css = '<link rel="stylesheet" href="{p}assets/css/diagnosis.css?v=20261216-01">'.format(p=prefix)
    return """<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{title} | {brand}</title>
  <meta name="description" content="{desc}">
  {og}
  <meta name="theme-color" content="#000000">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <link rel="icon" type="image/png" href="{p}assets/img/logo-mark.png">
  <link rel="apple-touch-icon" href="{p}assets/img/apple-touch-icon.png">
  {onesignal}
  <link rel="manifest" href="{p}manifest.webmanifest">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="{brand}">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <meta name="mobile-web-app-capable" content="yes">
  <link rel="stylesheet" href="{p}assets/css/style.css?v=20261216-01">
  {extra_css}
</head>
<body>
<header class="site-header">
  <div class="wrap header-inner">
    <a class="brand" href="{p}index.html" aria-label="{brand} — الصفحة الرئيسية">
      <img class="brand-mark" src="{p}assets/img/logo-mark.png" width="44" height="44" alt="" aria-hidden="true">
      <span class="brand-text"><b>{brand}</b><span>{logoline}</span></span>
    </a>
    <button class="nav-toggle" type="button" aria-label="القائمة" aria-expanded="false" aria-controls="site-nav">
      <span></span>
    </button>
    <nav class="site-nav" id="site-nav" aria-label="التنقل الرئيسي">
{nav}
    </nav>
  </div>
</header>
""".format(title=title, desc=desc, p=prefix, brand=BRAND, logoline=LOGO_LINE, nav=nav, onesignal=ONESIGNAL_HEAD,
                og=og_block(title, desc, path, image, og_title), extra_css=extra_css)


def footer(prefix):
    return """
<footer class="site-footer">
  <div class="wrap">
    <div class="footer-top">
      <div>
        <div class="footer-brand"><img class="brand-mark" src="{p}assets/img/logo-mark.png" width="44" height="44" alt="" aria-hidden="true"><b>{brand}</b><span class="footer-tagline">{logoline}</span></div>
        <p style="margin:0;max-width:26em;color:#b7c4b4;font-size:.82rem">
          مدخلات زراعية بمعلومات واضحة عن التركيب وحجم العبوة، مع إرشادات الرش وتشخيص النبات.
        </p>
      </div>
      <div>
        <h4>الصفحات</h4>
        <ul class="footer-links">
          <li><a href="{p}index.html">الرئيسية</a></li>
          <li><a href="{p}products.html">المنتجات</a></li>
          <li><a href="{p}diagnose.html">تشخيص النبات</a></li>
          <li><a href="{p}about.html">عن الشركة</a></li>
          <li><a href="{p}contact.html">اتصل بنا</a></li>
        </ul>
      </div>
      <div>
        <h4>تواصل</h4>
        <ul class="footer-links">
{phones}
          <li><a href="https://wa.me/{wa}" target="_blank" rel="noopener">واتساب</a></li>
          <li><span style="font-size:.8rem">من السبت إلى الخميس، 9 ص – 5 م</span></li>
        </ul>
      </div>
    </div>
    <div class="footer-qr">
      <img src="{p}assets/img/qr-site.png" width="132" height="132" alt="كود QR يفتح موقع أجرو مون" loading="lazy">
      <div>
        <b>الكود بيوصل للموقع</b>
        <p>صوّر الكود وابعته للمزارع أو للعميل، أو حمّله وحطه على الكارت والبوستر. بيفتح نفس الصفحة اللي إنت فيها دلوقتي.</p>
        <div class="qr-actions">
          <a class="btn btn-ghost btn-sm" href="{p}assets/img/qr-site.png" download="agromoon-qr.png">حمّل الكود</a>
          <a class="btn btn-primary btn-sm" href="https://wa.me/?text=%D8%B4%D9%88%D9%81%20%D9%85%D9%88%D9%82%D8%B9%20%D8%A3%D8%AC%D8%B1%D9%88%20%D9%85%D9%88%D9%86%3A%20https%3A%2F%2Fabdorabe160.github.io%2Fagromoon-demo%2F" target="_blank" rel="noopener">شارك على واتساب</a>
        </div>
      </div>
    </div>
<div class="notify-card" id="notify-card" hidden>
  <div class="notify-text">
    <b>تنبيهات أجرو مون</b>
    <span id="notify-state">حالة الجو كل ١٠ دقايق وتحديثات المنتجات. تقدر توقفها في أي وقت.</span>
  </div>
  <div class="notify-actions">
    <button class="btn btn-primary btn-sm" type="button" id="notify-go">فعّل التنبيهات</button>
    <button class="btn btn-ghost btn-sm" type="button" id="notify-off" hidden>إيقاف</button>
  </div>
</div>
    <div class="footer-bottom">
      <span class="footer-legal">© 2026 {brand} — جميع الحقوق محفوظة</span>
    </div>
  </div>
</footer>
<div class="install-bar" id="install-bar" hidden>
  <img src="{p}assets/img/icon-192.png" width="40" height="40" alt="" aria-hidden="true">
  <div class="install-text">
    <b>ثبّت أجرو مون على شاشتك</b>
    <span>يفتح من الأيقونة زي أي تطبيق، وأسرع في الفتح.</span>
  </div>
  <div class="install-actions">
    <button class="btn btn-primary btn-sm" type="button" id="install-go">تثبيت</button>
    <button class="btn btn-ghost btn-sm" type="button" id="install-later">مش دلوقتي</button>
  </div>
</div>
<script src="{p}assets/js/audio-clips.js?v=20261212-23" defer></script>
<script src="{p}assets/js/speak.js?v=20261216-01" defer></script>
<script src="{p}assets/js/site.js?v=20261212-06" defer></script>
<script src="{p}assets/js/governorates.js?v=20261212-06" defer></script>
<script src="{p}assets/js/place.js?v=20261212-06" defer></script>
<script src="{p}assets/js/spray.js?v=20261216-01" defer></script>
<script src="{p}assets/js/weather.js?v=20261216-02" defer></script>
<script src="{p}assets/js/pwa.js?v=20261212-06" defer data-sw="{p}sw.js"></script>
</body>
</html>
""".format(brand=BRAND, logoline=LOGO_LINE, p=prefix, phones=tel_items(), wa=WA_NUMBER)


def write_governorates_js():
    govs = json.load(open(os.path.join(HERE, "data", "governorates.json"), encoding="utf-8"))
    payload = json.dumps(govs, ensure_ascii=False)
    with open(os.path.join(HERE, "assets", "js", "governorates.js"), "w", encoding="utf-8") as f:
        f.write("// مولَّد من data/governorates.json — متعدلش هنا\n")
        f.write("window.AGRO_GOVERNORATES = " + payload + ";\n")


def weather_block(prefix, compact=False):
    govs = json.load(open(os.path.join(HERE, "data", "governorates.json"), encoding="utf-8"))
    opts = "\n".join(
        '          <option value="{i}">{n}</option>'.format(i=i, n=g["gov"])
        for i, g in enumerate(govs)
    )
    return """<section class="weather" id="weather" aria-live="polite">
        <div class="weather-top">
          <div class="weather-title">{icon}حالة الجو الآن</div>
          <select class="city-select" id="city-select" aria-label="اختر المحافظة">
{opts}
          </select>
        </div>
        <div class="weather-body">
          <div class="weather-main">
            <div class="weather-temp" id="w-temp">—<span>°</span></div>
            <div>
              <div class="weather-cond" id="w-cond">جارٍ تحميل بيانات الطقس…</div>
              <div class="weather-cond" id="w-place" style="font-size:.78rem;opacity:.8">{city}</div>
            </div>
            <div class="weather-icon" id="w-icon" aria-hidden="true">{icon}</div>
          </div>
          <div class="weather-grid">
            <div><b id="w-hum">—</b>الرطوبة</div>
            <div><b id="w-wind">—</b>سرعة الرياح</div>
            <div><b id="w-rain">—</b>فرصة الأمطار</div>
          </div>
          <div class="weather-advice" id="w-advice">{icon}<span>جارٍ تقييم ظروف الرش…</span></div>
        </div>
        <p class="weather-note">أوقات القاهرة تتغير تلقائيًا مع التوقيت الصيفي · الرش ممنوع من 12 ظهرًا حتى الغروب</p>
      </section>""".format(opts=opts, icon=ICON_SUN, city=govs[0]["capital"])


def pack_html(p, cls="", prefix=""):
    shape = p["pack"]["shape"]
    photos = p.get("images") or ["assets/img/pack-" + p["slug"] + ".jpg"]
    shot = photos[0]
    if os.path.exists(os.path.join(HERE, shot)):
        return ('<div class="pack pack-photo %s"><img src="%s%s" alt="عبوة %s" '
                'width="900" height="1125" loading="lazy" decoding="async"></div>'
                % (cls, prefix, shot, p["name"]))
    c1, c2, c3 = p["pack"]["c1"], p["pack"]["c2"], p["pack"]["c3"]
    badge = BADGES.get(p["slug"], "")
    style = ' style="--pk1:{c1};--pk2:{c2};--pk3:{c3}"'.format(c1=c1, c2=c2, c3=c3)
    inner = """<span class="pack-brand">{brand}</span>
      <span class="pack-name">{name}</span>
      <span class="pack-badge">{badge}</span>
      <span class="pack-weight">{w}</span>""".format(
        brand=BRAND, name=p["short_name"], badge=badge, w=p["pack"]["weight"]
    )
    if shape == "sack":
        return '<div class="pack %s"><div class="pack-sack"%s>%s</div></div>' % (cls, style, inner)
    if shape == "bottle":
        return ('<div class="pack %s"><div class="pack-bottle"%s><div class="cap"></div>'
                '<div class="neck"></div><div class="body">%s</div></div></div>') % (cls, style, inner)
    return ('<div class="pack %s"><div class="pack-jar"%s><div class="lid"></div>'
            '<div class="body">%s</div></div></div>') % (cls, style, inner)


def product_card(p, prefix):
    price_html = (
        '<span class="price"><span dir="ltr">{amount}</span> ج.م<small>سعر توضيحي</small></span>'.format(amount=egp(p.get("price")))
        if not p.get("catalog_only") and p.get("price") is not None
        else '<span class="card-pack-note">العبوة: {}</span>'.format(p["pack"]["weight"])
    )
    description_html = (
        '<p class="card-description">{}</p>'.format(p.get("desc", [""])[0])
        if p.get("catalog_only") and p.get("desc") else ""
    )
    return """<a class="card" href="{p}products/{slug}.html">
        <div class="card-media">{pack}</div>
        <div class="card-body">
          <span class="card-kind">{tag}</span>
          <h3>{name}</h3>
          <div class="card-analysis">{analysis}</div>
          {description_html}
          <div class="card-foot">
            {price_html}
            <span class="card-link">التفاصيل ←</span>
          </div>
        </div>
      </a>""".format(
        p=prefix, slug=p["slug"], tag=p["tags"][0], pack=pack_html(p, prefix=prefix),
        name=p["name"], analysis=p["analysis"], price_html=price_html,
        description_html=description_html,
    )


def page_home(products):
    prefix = ""
    featured = "\n".join(product_card(p, prefix) for p in products[:4])
    why = "\n".join(
        """<div class="why-item">
          <div class="why-ico">{ico}</div>
          <div><h3>{t}</h3><p>{d}</p></div>
        </div>""".format(ico=ICON_SUN, t=t, d=d)
        for t, d in WHY
    )
    body = """
<main>
  <section class="hero">
    <div class="wrap hero-inner">
      <span class="eyebrow"><i></i>أسمدة ومحسّنات تربة · مصر</span>
      <h1>مدخلات زراعية<br><em>معلوماتها واضحة</em>.</h1>
      <p>اكتشف منتجات أجرو مون من صور العبوات ومعلومات التركيب الظاهرة، واستخدم أدوات الموقع لمتابعة الطقس وقراءة أولية لصورة النبات.</p>
      <div class="hero-actions">
        <a class="btn btn-primary" href="products.html">شوف الكتالوج</a>
        <a class="btn btn-ghost" href="diagnose.html">ابدأ تشخيص نباتك</a>
        <a class="hero-link" href="https://wa.me/{wa}" target="_blank" rel="noopener">أو اسأل على واتساب ←</a>
      </div>
      <div class="hero-facts">
        <div><b>4</b>منتجات مصوّرة</div>
        <div><b>عبوات متعددة</b>أحجام واضحة بالصور</div>
        <div><b>على جهازك</b>قراءة صورة النبات</div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      {weather}
    </div>
  </section>

  <section class="section" style="padding-top:6px">
    <div class="wrap">
      <div class="section-head">
        <div>
          <span class="kicker">الكتالوج</span>
          <h2>منتجات مختارة</h2>
          <p>صور المنتجات وأسماؤها وأحجام العبوات الظاهرة.</p>
        </div>
        <a class="link-more" href="products.html">كل المنتجات ←</a>
      </div>
      <div class="products-strip">
{featured}
      </div>
    </div>
  </section>

  <section class="section why">
    <div class="wrap">
      <div class="section-head">
        <div>
          <span class="kicker">لماذا أجرو مون</span>
          <h2>أشياء صغيرة تفرق في الأرض</h2>
        </div>
      </div>
      <div class="why-grid">
{why}
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="cta-band">
        <div>
          <h2>عندك تحليل تربة أو برنامج تسميد؟</h2>
          <p>ابعتهولنا ونراجعه معاك قبل ما تحدد الكميات.</p>
        </div>
        <div class="cta-actions">
          <a class="btn btn-primary" href="contact.html">اتصل بنا</a>
          <a class="btn btn-wa" href="https://wa.me/{wa}" target="_blank" rel="noopener">واتساب</a>
        </div>
      </div>
    </div>
  </section>
</main>
""".format(weather=weather_block(prefix), featured=featured, why=why, wa=WA_NUMBER)
    return head("الرئيسية", "منتجات أجرو مون الزراعية بالصور والتركيبات والأحجام الظاهرة، مع إرشادات الطقس وتشخيص النبات.", prefix, "index.html",
                image="assets/img/hero-agromoon.webp", og_title="أجرو مون — المنتجات والإرشاد الزراعي") + body + footer(prefix)


def page_products(products):
    prefix = ""
    cards = "\n".join(product_card(p, prefix) for p in products)
    body = """
<main>
  <section class="page-head">
    <div class="wrap">
      <h1>المنتجات</h1>
      <p>تعرّف على المنتجات وتركيباتها وأحجام العبوات الظاهرة. للاستفسار عن السعر تواصل معنا.</p>
    </div>
  </section>

  <section class="section" style="padding-bottom:8px">
    <div class="wrap">
      {weather}
    </div>
  </section>

  <section class="section" style="padding-top:14px">
    <div class="wrap">
      <div class="section-head">
        <div>
          <span class="kicker">{count} منتجات</span>
          <h2>الكتالوج الكامل</h2>
          <p>{note}</p>
        </div>
      </div>
      <div class="catalog-grid">
{cards}
      </div>
      <p class="note-line" style="margin-top:22px">
        صور المنتجات الجديدة مأخوذة من الصور المرفقة، وتفاصيل التحليل والجرعات لا تُضاف إلا إذا ظهرت على ملصق العبوة أو وردت في مصدر موثوق.
      </p>
    </div>
  </section>
</main>
""".format(weather=weather_block(prefix), cards=cards, count=len(products), note=PRICE_NOTE)
    return head("المنتجات", "منتجات أجرو مون وتركيباتها وأحجام العبوات الظاهرة في الصور، بلا أسعار أو جرعات غير مؤكدة.", prefix, "products.html", path="products.html", image=OG_DEFAULT_IMAGE) + body + footer(prefix)


def page_about(products):
    prefix = ""
    values = "\n".join(
        "<li>{}</li>".format(v) for v in [
            "نعرض التركيبة وحجم العبوة فقط عندما تظهر بوضوح في الصور المتاحة.",
            "لا نضيف أسعارًا أو جرعات غير مؤكدة إلى صفحات المنتجات.",
            "تُراجع تعليمات الاستخدام على ملصق العبوة قبل التطبيق.",
            "التشخيص المصوّر إرشادي، وقد يحتاج إلى مراجعة مهندس زراعي.",
        ]
    )
    body = """
<main>
  <section class="page-head">
    <div class="wrap">
      <h1>عن الشركة</h1>
      <p>يعرض موقع أجرو مون المنتجات الزراعية ومعلومات العبوات المتاحة، إلى جانب أدوات الطقس والتشخيص الإرشادي للنبات.</p>
    </div>
  </section>

  <section class="section">
    <div class="wrap split">
      <div class="panel prose">
        <h2>ما نفعله</h2>
        <p>يضم الكتالوج المنتجات التي أُضيفت صورها، مع الاسم والتركيبة وحجم العبوة الظاهرين. وإذا لم تظهر بيانات الاستخدام أو الجرعة، نوضح ذلك بدلًا من تخمينها.</p>
        <p>يمكن استخدام أدوات الموقع لمتابعة الطقس والحصول على قراءة أولية لصورة النبات. تُراجع تعليمات الاستخدام على الملصق، ويُستعان بمهندس زراعي عند الحاجة.</p>

        <h2>كيف نعمل</h2>
        <p>للاستفسار عن منتج أو معلومات غير ظاهرة في الصور، تواصل عبر بيانات الاتصال المنشورة في الموقع.</p>

        <h2>ما لا نفعله</h2>
        <p>لا نعرض أسعارًا غير مؤكدة ولا ننشر جرعات غير موثقة. لا تكفي صورة واحدة لتأكيد تشخيص مرض نباتي أو وصف علاج.</p>

        <h2>قيم نعمل بها</h2>
        <ul class="value-list">
{values}
        </ul>
      </div>

      <div>
        {weather}
        <div class="panel" style="margin-top:14px">
          <h3 style="margin-bottom:8px">تغطية التوريد</h3>
          <p style="font-size:.86rem;color:var(--ink-soft);margin:0">
            للاستفسار عن التوصيل ونطاقه وموعده، يُرجى التواصل عبر الهاتف أو واتساب.
          </p>
        </div>
      </div>
    </div>
  </section>

  <section class="section" style="padding-top:0">
    <div class="wrap">
      <div class="cta-band">
        <div>
          <h2>تحب نراجع برنامج التسميد معاك؟</h2>
          <p>ابعت المحصول والمساحة ونوع التربة، ونرجع لك بالكميات المقترحة.</p>
        </div>
        <div class="cta-actions">
          <a class="btn btn-primary" href="contact.html">اتصل بنا</a>
          <a class="btn btn-wa" href="https://wa.me/{wa}" target="_blank" rel="noopener">واتساب</a>
        </div>
      </div>
    </div>
  </section>
</main>
""".format(weather=weather_block(prefix), values=values, wa=WA_NUMBER)
    return head("عن الشركة", "أجرو مون: شركة مدخلات زراعية تعمل على وضوح التحليل والجرعة في كل منتج.", prefix, "about.html", path="about.html") + body + footer(prefix)


def page_contact(products):
    prefix = ""
    govs = ["البحيرة", "الدقهلية", "الغربية", "الشرقية", "القليوبية", "المنوفية", "كفر الشيخ", "دمياط", "الإسكندرية",
            "الجيزة", "القاهرة", "الفيوم", "بني سويف", "المنيا", "أسيوط", "سوهاج", "قنا", "الأقصر", "أسوان", "محافظة أخرى"]
    gov_opts = "\n".join('            <option value="{g}">{g}</option>'.format(g=g) for g in govs)
    body = """
<main>
  <section class="page-head">
    <div class="wrap">
      <h1>اتصل بنا</h1>
      <p>اسأل عن الأسعار أو التوصيل أو برنامج تسميد لمحصولك. أسرع طريقة للرد على واتساب في مواعيد العمل.</p>
    </div>
  </section>

  <section class="section">
    <div class="wrap split">
      <div class="panel">
        <h2 style="font-size:1.1rem">أرسل استفسارك</h2>
        <form class="form-grid" id="contact-form" novalidate>
          <div class="field">
            <label for="f-name">الاسم</label>
            <input id="f-name" name="name" type="text" placeholder="اكتب اسمك" autocomplete="name">
          </div>
          <div class="field">
            <label for="f-phone">رقم الموبايل</label>
            <input id="f-phone" name="phone" type="tel" inputmode="tel" placeholder="01xxxxxxxxx" autocomplete="tel">
          </div>
          <div class="field">
            <label for="f-gov">المحافظة</label>
            <select id="f-gov" name="gov">
              <option value="">اختر المحافظة</option>
{govs}
            </select>
          </div>
          <div class="field">
            <label for="f-topic">نوع الاستفسار</label>
            <select id="f-topic" name="topic">
              <option value="price">أسعار وكميات</option>
              <option value="delivery">توصيل</option>
              <option value="advice">استشارة فنية وبرنامج تسميد</option>
              <option value="other">استفسار آخر</option>
            </select>
          </div>
          <div class="field">
            <label for="f-msg">الرسالة</label>
            <textarea id="f-msg" name="msg" placeholder="المحصول، المساحة، ونوع التربة إن كان معروفًا"></textarea>
          </div>
          <button class="btn btn-primary" type="submit">إرسال الاستفسار</button>
          <p class="form-status" id="form-status" role="status"></p>
          <p class="form-note">حاليًا لا تُرسل بيانات النموذج ولا تُحفظ.</p>
        </form>
      </div>

      <div>
        <div class="panel">
          <h2 style="font-size:1.05rem">بيانات التواصل</h2>
          <ul class="contact-lines">
            <li>{icon_wa}<div><b>واتساب</b><a href="https://wa.me/{wa}" target="_blank" rel="noopener">مراسلة على واتساب</a></div></li>
            <li>{icon_phone}<div><b>الهاتف</b>{phones}</div></li>
            <li>{icon_clock}<div><b>مواعيد العمل</b>من السبت إلى الخميس، 9 ص – 5 م</div></li>
            <li>{icon_pin}<div><b>التغطية</b>الدلتا والقاهرة الكبرى والصعيد حسب الكمية</div></li>
          </ul>
          <a class="btn btn-wa" style="width:100%;margin-top:14px" href="https://wa.me/{wa}" target="_blank" rel="noopener">تواصل على واتساب</a>
        </div>
        <div style="margin-top:14px">
          {weather}
        </div>
      </div>
    </div>
  </section>
</main>
""".format(
        govs=gov_opts, weather=weather_block(prefix), wa=WA_NUMBER, phones=tel_links(),
        icon_wa=ICON_WA, icon_phone=ICON_PHONE, icon_clock=ICON_CLOCK, icon_pin=ICON_PIN,
    )
    return head("اتصل بنا", "تواصل مع أجرو مون: واتساب، هاتف، ونموذج استفسار توضيحي.", prefix, "contact.html", path="contact.html") + body + footer(prefix)


def page_catalog_product(p):
    prefix = "../"
    images = p.get("images", [])
    labels = p.get("image_labels", [])
    extra = []
    for i, image in enumerate(images[1:], start=1):
        label = labels[i] if i < len(labels) else "صورة العبوة"
        extra.append(
            '<figure><img src="{prefix}{image}" alt="{name} — {label}" loading="lazy" decoding="async">'
            '<figcaption>{label}</figcaption></figure>'.format(
                prefix=prefix, image=image, name=p["name"], label=label
            )
        )
    gallery = ('<section class="product-gallery" aria-label="أحجام العبوة">' + "".join(extra) + '</section>') if extra else ""
    desc = "\n".join("<p>{}</p>".format(item) for item in p.get("desc", []))
    tags = "\n".join("<li>{}</li>".format(tag) for tag in p.get("tags", []))
    body = """
<main>
  <div class="wrap">
    <nav class="crumbs" aria-label="مسار التنقل">
      <a href="../index.html">الرئيسية</a><span>/</span><a href="../products.html">المنتجات</a><span>/</span>{name}
    </nav>
    <section class="product-hero">
      <div class="product-media">{pack}<span class="photo-note">صورة المنتج المرفقة</span></div>
      <div>
        <ul class="chips">{tags}</ul>
        <h1 class="product-title">{name}</h1>
        <p class="product-lead">{lead}</p>
        <p class="card-pack-note">العبوة الظاهرة: {weight}</p>
        <div class="hero-actions" style="margin-top:16px">
          <a class="btn btn-primary" href="../contact.html">استفسر عن المنتج</a>
          <a class="btn btn-ghost" href="../products.html">العودة للكتالوج</a>
        </div>
      </div>
    </section>
    {gallery}
    <section class="block">
      <h2>وصف المنتج</h2>
      {desc}
    </section>
    <section class="section" style="padding:6px 0 18px"><div style="max-width:470px">{weather}</div></section>
  </div>
</main>
""".format(
        name=p["name"], pack=pack_html(p, cls="product-main", prefix=prefix), tags=tags,
        lead=p.get("lead", ""), weight=p["pack"]["weight"], gallery=gallery, desc=desc,
        weather=weather_block(prefix),
    )
    return head(
        p["name"], p.get("lead", ""), prefix, "products.html",
        path="products/{}.html".format(p["slug"]),
        image=images[0] if images else None,
    ) + body + footer(prefix)


def page_product(p, products, index):
    if p.get("catalog_only"):
        return page_catalog_product(p)
    prefix = "../"
    comp_rows = "\n".join(
        "<tr><td>{k}</td><td>{v}</td></tr>".format(k=k, v=v) for k, v in p["composition"]
    )
    crop_rows = "\n".join(
        "<tr><td>{c}</td><td class=\"rate\" data-label=\"الجرعة\">{r}</td><td data-label=\"ملاحظات\"><small>{n}</small></td></tr>".format(c=c, r=r, n=n)
        for c, r, n in p["crops"]
    )
    timing_rows = "\n".join(
        "<tr><td>{s}</td><td data-label=\"التوقيت\">{t}</td><td data-label=\"الفاصل\"><small>{i}</small></td></tr>".format(s=s, t=t, i=i)
        for s, t, i in p["timing"]["rows"]
    )
    desc = "\n".join("<p>{}</p>".format(d) for d in p["desc"])
    usage = "\n".join("<li>{}</li>".format(u) for u in p["usage"])
    warns = "\n".join("<li>{}</li>".format(w) for w in p["warnings"])
    good = "\n".join("<li>{}</li>".format(g) for g in p["compat"]["good"])
    care = "\n".join("<li>{}</li>".format(c) for c in p["compat"]["care"])
    avoid = "\n".join("<li>{}</li>".format(a) for a in p["compat"]["avoid"])
    tags = "\n".join("<li>{}</li>".format(t) for t in p["tags"])

    others = [q for q in products if q["slug"] != p["slug"]][:3]
    related = "\n".join(product_card(q, prefix) for q in others)

    body = """
<main>
  <div class="wrap">
    <nav class="crumbs" aria-label="مسار التنقل">
      <a href="{p}index.html">الرئيسية</a><span>/</span><a href="{p}products.html">المنتجات</a><span>/</span>{name}
    </nav>

    <section class="product-hero">
      <div class="product-media">{pack_big}<span class="photo-note">صورة توضيحية — تصميم استوديو للعبوة</span></div>
      <div>
        <ul class="chips">{tags}</ul>
        <h1 class="product-title">{name}</h1>
        <p class="product-lead">{lead}</p>
        <div class="price-block">
          <span class="price" style="font-size:1.3rem"><span dir="ltr">{amount}</span> ج.م<small>{weight} · سعر توضيحي للنموذج</small></span>
        </div>
        <div class="hero-actions" style="margin-top:16px">
          <a class="btn btn-wa" href="https://wa.me/{wa}" target="_blank" rel="noopener">اطلب على واتساب</a>
          <a class="btn btn-ghost" href="{p}contact.html">اتصل بنا</a>
        </div>
      </div>
    </section>

    <section class="section" style="padding:6px 0 18px">
      <div style="max-width:470px">{weather}</div>
    </section>

    <section class="block">
      <h2><span class="num">1</span>وصف قصير</h2>
      {desc}
    </section>

    <section class="block">
      <h2><span class="num">2</span>التركيب والتحليل</h2>
      <div class="table-wrap">
        <table>
          <tbody>
{comp_rows}
          </tbody>
        </table>
      </div>
      <p class="note-line">{comp_note}</p>
    </section>

    <section class="block">
      <h2><span class="num">3</span>المحاصيل والجرعات</h2>
      <div class="table-wrap">
        <table class="stack">
          <thead><tr><th>المحصول</th><th>الجرعة</th><th>ملاحظات</th></tr></thead>
          <tbody>
{crop_rows}
          </tbody>
        </table>
      </div>
      <p class="note-line">الجرعات بالكيلوجرام أو اللتر للفدان المصري (4200 م²) ما لم يُذكر غير ذلك، وهي المعدلات المنشورة للمحصول.</p>
    </section>

    <section class="block">
      <h2><span class="num">4</span>طريقة الاستخدام</h2>
      <ol class="steps">
{usage}
      </ol>
    </section>

    <section class="block">
      <h2><span class="num">5</span>معاد الرش والتوقيت</h2>
      <p>{timing_intro}</p>
      <div class="table-wrap">
        <table class="stack">
          <thead><tr><th>المرحلة</th><th>التوقيت</th><th>الفاصل</th></tr></thead>
          <tbody>
{timing_rows}
          </tbody>
        </table>
      </div>
      <p class="note-line">{interval}</p>
    </section>

    <section class="block">
      <h2><span class="num">6</span>التحذيرات</h2>
      <ul class="warn-list">
{warns}
      </ul>
    </section>

    <section class="block">
      <h2><span class="num">7</span>التوافق مع المبيدات والأسمدة الأخرى</h2>
      <div class="compat-grid">
        <div class="compat-box">
          <h4>يمكن خلطه أو تجاوره</h4>
          <ul>{good}</ul>
        </div>
        <div class="compat-box">
          <h4>بحذر (تجربة خلط أولًا)</h4>
          <ul>{care}</ul>
        </div>
        <div class="compat-box bad">
          <h4>لا يُخلط</h4>
          <ul>{avoid}</ul>
        </div>
        <div class="compat-box">
          <h4>قاعدة عامة</h4>
          <p style="margin:0">أي خلط غير مذكور في الملصق يحتاج تجربة صغيرة في وعاء قبل استخدامه في الخزان.</p>
        </div>
      </div>
    </section>

    <p class="label-disclaimer">
      <b>الجرعة النهائية</b>
      الجرعة النهائية تتبع ملصق العبوة وتوصية الإرشاد الزراعي في منطقتك، والجداول هنا للاسترشاد فقط.
    </p>

    <section class="section" style="padding-top:20px">
      <div class="section-head">
        <div>
          <span class="kicker">منتجات أخرى</span>
          <h2>قد تحتاجها معه</h2>
        </div>
        <a class="link-more" href="{p}products.html">كل المنتجات ←</a>
      </div>
      <div class="products-strip">
{related}
      </div>
    </section>
  </div>
</main>
""".format(
        weather=weather_block(prefix), amount=egp(p["price"]),
        p=prefix, name=p["name"], lead=p["lead"], tags=tags, pack_big=pack_html(p, prefix=prefix),
        weight=p["pack"]["weight"], wa=WA_NUMBER, desc=desc, comp_rows=comp_rows,
        comp_note=p["composition_note"], crop_rows=crop_rows, usage=usage,
        timing_intro=p["timing"]["intro"], timing_rows=timing_rows, interval=p["timing"]["interval"],
        warns=warns, good=good, care=care, avoid=avoid, related=related,
    )
    title = p["name"]
    desc_meta = p["lead"][:150]
    return head(
        title,
        desc_meta,
        prefix,
        "products.html",
        path="products/{}.html".format(p["slug"]),
        image="assets/img/pack-{}.jpg".format(p["slug"]),
    ) + body + footer(prefix)


def page_diagnose(products):
    prefix = ""
    body = """
<main>
  <section class="page-head">
    <div class="wrap">
      <h1>تشخيص النبات</h1>
      <p>صوّر ورقة النبات وشوف أقرب تصنيف يدعمه الموديل على جهازك. الإرشادات بتظهر بعد ما تأكد إن المحصول والصورة مطابقين. ولو النتيجة مش مدعومة، استخدم الإرشاد اليدوي حسب الأعراض.</p>
    </div>
  </section>

  <section class="section" style="padding-top:14px">
    <div class="wrap">
      <div class="dx-layout" id="dx">
        <div class="card dx-card">
          <div class="dx-step"><span>1</span><b>صورة النبات</b></div>
          <div class="field">
            <label for="dx-photo">صورة النبات المصاب — من الكاميرا أو من صور جهازك</label>
            <input type="file" id="dx-photo" accept="image/*" class="dx-file-input">
            <div class="dx-file">
              <label class="btn btn-primary btn-sm dx-file-btn" for="dx-photo" id="dx-photo-btn" role="button" tabindex="0">اختار صورة أو صوّر النبات</label>
              <span class="dx-file-meta" id="dx-file-meta">مفيش صورة مختارة</span>
            </div>
            <p class="form-note">صوّر ورقة واضحة في ضوء طبيعي، وخليها قريبة في أغلب الصورة. الفحص الأولي لوني وتقريبي؛ الورقة الصفراء أو البنية ممكن تحتاج تجاوز الفحص بزر المتابعة. الموديل بيشتغل على جهازك، والصورة لا تُرفع لأي سيرفر.</p>
          </div>
          <div class="dx-preview" id="dx-preview-wrap" hidden>
            <img id="dx-preview" alt="معاينة صورة النبات المختارة">
            <div class="dx-preview-foot">
              <span id="dx-preview-name">الصورة على جهازك فقط — مش بتترفع لأي سيرفر</span>
              <button type="button" class="btn btn-ghost btn-sm" id="dx-photo-clear">امسح الصورة</button>
            </div>
            <div class="dx-read-confirm" id="dx-read-confirm" hidden>
              <p class="dx-read-confirm-msg" id="dx-read-confirm-msg" aria-live="polite"></p>
              <ul class="dx-quality" id="dx-read-quality" aria-live="polite" hidden></ul>
              <div class="dx-read-confirm-btns">
                <button type="button" class="btn btn-primary btn-sm" id="dx-read-start">ابدأ القراءة</button>
                <button type="button" class="btn btn-ghost btn-sm" id="dx-read-change">غيّر الصورة</button>
              </div>
            </div>
          </div>

          <div class="dx-ai" id="dx-ai" hidden>
            <div class="dx-ai-head">
              <b>قراءة الصورة</b>
              <span class="dx-ai-badge" id="dx-ai-badge" hidden></span>
            </div>
            <p class="dx-guard" id="dx-guard" hidden></p>
            <button class="btn btn-ghost btn-sm dx-guard-continue" id="dx-guard-continue" type="button" hidden>الصورة لورقة نبات؛ كمّل مع التنبيه</button>
            <div class="dx-bar" id="dx-ai-bar-wrap" hidden><span id="dx-ai-bar"></span></div>
            <p class="dx-ai-msg" id="dx-ai-msg" aria-live="polite"></p>
            <ol class="dx-top" id="dx-ai-top" hidden></ol>
          </div>

          <p class="dx-status" id="dx-status" aria-live="polite"></p>
          <details class="dx-manual" id="dx-manual">
            <summary><span class="dx-manual-number">2</span><span>إرشاد يدوي حسب الأعراض</span></summary>
            <div class="dx-manual-body">
              <p class="form-note">ده مسار مستقل عن قراءة الصورة، وبيعرض احتمالات عامة حسب العرض مع ملاحظات للمحصول والعضو.</p>
              <div class="form-grid dx-form">
                <div class="field">
                  <label for="dx-crop">المحصول</label>
                  <select id="dx-crop"></select>
                </div>
                <div class="field">
                  <label for="dx-organ">العضو المصاب</label>
                  <select id="dx-organ"></select>
                </div>
                <div class="field">
                  <label for="dx-symptom">العرض الأساسي</label>
                  <select id="dx-symptom"></select>
                </div>
              </div>
              <div class="form-grid dx-context-grid">
                <div class="field"><label for="dx-pattern">شكل انتشار المشكلة</label><select id="dx-pattern"><option value="">اختياري — مش متأكد</option><option value="few">نبات أو نباتات قليلة</option><option value="patch">بقعة في جزء من الحقل</option><option value="uniform">معظم نباتات المحصول بنفس الشكل</option><option value="different-crops">محاصيل مختلفة في نفس المكان</option></select></div>
                <div class="field"><label for="dx-recent-change">هل حصل تغيير قبل ظهور العرض؟</label><select id="dx-recent-change"><option value="">اختياري — مش متأكد</option><option value="spray">رش مبيد أو خلط مواد</option><option value="fertilizer">إضافة سماد</option><option value="irrigation">تغيير في الري أو المياه</option><option value="weather">حر أو برد أو رياح شديدة</option><option value="none">مفيش تغيير واضح</option></select></div>
                <div class="field"><label for="dx-progression">المشكلة بتتطور إزاي؟</label><select id="dx-progression"><option value="">اختياري — مش متأكد</option><option value="spreading">بتزيد أو بتنتشر لنباتات جديدة</option><option value="stable">مستقرة من غير انتشار واضح</option><option value="sudden">ظهرت فجأة</option></select></div>
              </div>
              <p class="form-note">المعلومات دي تساعد على كشف احتمال إجهاد الري أو الجو أو ضرر الرش. سجّلها قبل أي علاج؛ الأعراض وحدها مش كفاية لاختيار مبيد.</p>
            </div>
          </details>
          <details class="dx-reference" id="dx-reference"><summary>فهرس أمراض وآفات المحاصيل في المرجع الزراعي</summary><div class="dx-reference-body"><p class="form-note">فهرس أسماء فقط من إصدار 2025، لا يشخّص المرض ولا يثبت أن الآفة موجودة في نباتك. بعض الأسماء نُقلت من ملف نصي وقد تحتاج مراجعة صفحة الكتاب. التوصية الكيميائية لازم تطابق المحصول والآفة وتُراجع من لجنة المبيدات.</p><div class="form-grid dx-reference-controls"><div class="field"><label for="dx-book-crop">المحصول في الفهرس</label><select id="dx-book-crop"><option value="">كل المحاصيل</option></select></div><div class="field"><label for="dx-book-search">ابحث باسم مرض أو آفة</label><input type="search" id="dx-book-search" placeholder="مثال: صدأ أو من"></div></div><p class="dx-reference-status" id="dx-book-status" aria-live="polite">جارٍ تحميل الفهرس…</p><ul class="dx-reference-results" id="dx-book-results"></ul><a class="dx-reference-source" href="https://misrelzraea.com/wp-content/uploads/2026/07/Recomm25_compressed.pdf" target="_blank" rel="noopener">افتح كتاب التوصيات 2025 كاملًا</a><a class="dx-reference-source" href="https://www.apc.gov.eg/" target="_blank" rel="noopener">موقع لجنة مبيدات الآفات الزراعية — راجع أحدث التوصيات</a></div></details>
        </div>

        <aside class="dx-side">
          <h3>إزاي تستخدم الصفحة</h3>
          <ol class="dx-list dx-list-num">
            <li>صوّر ورقة واضحة في ضوء النهار وخليها قريبة في أغلب الصورة.</li>
            <li>الصورة بتتعالج على جهازك؛ الموديل الأساسي حوالي 16 ميجا، وبعض المحاصيل لها موديل متخصص إضافي حوالي 6.3 ميجا.</li>
            <li>اختيار المحصول الصحيح والصورة الواضحة يقلل خلط أنواع الأوراق.</li>
            <li>لو التصنيف غير مدعوم أو الدرجة قليلة، افتح الإرشاد اليدوي.</li>
          </ol>
          <p class="note-line">يستخدم الموقع موديلًا عامًا من 28 فئة، وموديلًا متخصصًا من 13 فئة للذرة والأرز والقمح. لا يغطي ذلك كل النباتات؛ النتيجة احتمال أولي وليست نسبة دقة مضمونة، ولا تظهر خطوات مرضية إلا عند مطابقة مرجع الإرشاد.</p>
        </aside>
      </div>

      <div class="dx-result" id="dx-result" hidden></div>

      <div class="dx-weather-section">
        {weather}
      </div>

      <p class="note-line dx-attrib">الموديل الأساسي: PlantDoc EfficientNet-B0 من إعداد MHkhan50 (CC BY 4.0). الموديل المتخصص للمحاصيل من إعداد Wambugu Kinyua (MIT). المعالجة تتم على جهازك ولا تُرفع الصورة.</p>
    </div>
  </section>
</main>
<script src="assets/js/diagnosis-audio-clips.js?v=20261212-24" defer></script>
<script src="assets/js/diagnose.js?v=20261216-02" defer></script>
""".format(weather=weather_block(prefix))
    return head(
        "تشخيص النبات",
        "صوّر ورقة النبات وشوف أقرب تصنيف يدعمه الموديل على جهازك، ثم أكّد المحصول والصورة قبل عرض الإرشادات الزراعية.",
        prefix,
        "diagnose.html",
        path="diagnose.html",
        image="assets/img/logo-mark.png",
    ) + body + footer(prefix)


def fix_percent(html):
    """يضبط اتجاه النسب المئوية داخل النص العربي (33.5% بدل %33.5)."""
    parts = re.split(r"(<[^>]*>)", html)
    for i, seg in enumerate(parts):
        if seg.startswith("<"):
            continue
        parts[i] = re.sub(r"(\d+(?:[.,]\d+)?)\s?%", r'<span dir="ltr">\1%</span>', seg)
    return "".join(parts)


def main():
    write_governorates_js()
    products = load_products()
    out_dir = ROOT
    prod_dir = os.path.join(ROOT, "products")
    os.makedirs(prod_dir, exist_ok=True)

    pages = {
        "index.html": page_home(products),
        "products.html": page_products(products),
        "diagnose.html": page_diagnose(products),
        "about.html": page_about(products),
        "contact.html": page_contact(products),
    }
    for i, p in enumerate(products):
        pages[os.path.join("products", p["slug"] + ".html")] = page_product(p, products, i)

    for path, html in pages.items():
        cut = html.find("</head>")
        if cut != -1:
            html = html[:cut + 7] + fix_percent(html[cut + 7:])
        html = "\n".join(line.rstrip() for line in html.splitlines()) + "\n"
        full = os.path.join(out_dir, path)
        with open(full, "w", encoding="utf-8") as f:
            f.write(html)
        print("wrote", os.path.relpath(full, ROOT))


if __name__ == "__main__":
    main()
