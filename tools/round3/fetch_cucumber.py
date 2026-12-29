"""All 960 rows of the 3 usable leaf classes of the Cucumber Disease Recognition Dataset (Sultana et al. 2022, Mendeley
10.17632/y6d3z6f8z9.1, CC BY 4.0) from its Hugging Face mirror. The label comes from the dataset's own named ClassLabel column.
Stored with the short side at 512 px. Resumable.   usage: python -I fetch_cucumber.py OUT_DIR"""
import concurrent.futures as cf, io, json, os, sys, time, urllib.request
from PIL import Image
API = "https://datasets-server.huggingface.co/rows?dataset=Project-AgML/cucumber_disease_classification&config=default&split=train"
NAMES = ["Anthracnose", "Bacterial_Wilt", "Belly_Rot", "Downy_Mildew", "Fresh_Cucumber", "Fresh_Leaf", "Gummy_Stem_Blight", "Pythium_Fruit_Rot"]
STARTS = [2880, 4809, 6729]; WANT = {"Downy_Mildew", "Fresh_Leaf", "Gummy_Stem_Blight"}; OUT = sys.argv[1]


def get(u, tries=5):
    for i in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "python-urllib"}), timeout=60).read()
        except Exception:
            if i == tries - 1: raise
            time.sleep(4 * (i + 1))


def one(r):
    c = NAMES[r["row"]["label"]]; p = f"{OUT}/{c}/{r['row_idx']:05d}.jpg"
    if c not in WANT or os.path.exists(p): return 0
    im = Image.open(io.BytesIO(get(r["row"]["image"]["src"]))).convert("RGB"); k = 512 / min(im.size)
    im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).save(p + ".tmp", "JPEG", quality=92); os.replace(p + ".tmp", p); return 1


for c in WANT: os.makedirs(f"{OUT}/{c}", exist_ok=True)
with cf.ThreadPoolExecutor(6) as ex:
    for s in STARTS:
        for off in range(s, s + 960, 60):   # small pages: the signed image links expire after about an hour
            n = sum(ex.map(one, json.loads(get(f"{API}&offset={off}&length={min(60, s + 960 - off)}"))["rows"])); print(off, n, flush=True)
print("DONE", {c: len(os.listdir(f"{OUT}/{c}")) for c in sorted(WANT)})
