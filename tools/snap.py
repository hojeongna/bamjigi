# Render review stills.  python3 tools/snap.py OUTDIR [--query q] [--sheet name.jpg] [--cols n] ARG...
# ARG is passed to window.snap(): a number (film time in seconds) or a test-view string.
import argparse, io, json, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import serve, open_page, data_url_bytes
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

ap = argparse.ArgumentParser()
ap.add_argument('outdir'); ap.add_argument('args', nargs='+')
ap.add_argument('--query', default=''); ap.add_argument('--sheet'); ap.add_argument('--cols', type=int, default=3)
ap.add_argument('--width', type=int, default=640); ap.add_argument('--keep', action='store_true')
a = ap.parse_args()
out = Path(a.outdir); out.mkdir(parents=True, exist_ok=True)
srv, base = serve()
log = []
shots = []
with sync_playwright() as p:
    t0 = time.time()
    browser, page = open_page(p, base, a.query, log)
    print(f'ready in {time.time()-t0:.1f}s')
    for arg in a.args:
        try:
            v = float(arg)
        except ValueError:
            v = arg
        t0 = time.time()
        url = page.evaluate('(v) => window.snap(v)', v)
        img = Image.open(io.BytesIO(data_url_bytes(url))).convert('RGB')
        shots.append((arg, img))
        if a.keep or not a.sheet:
            img.save(out / f'{arg}.jpg', quality=92)
        print(f'{arg}: {time.time()-t0:.2f}s')
    browser.close()
if a.sheet:
    w = a.width
    h = int(w * shots[0][1].height / shots[0][1].width)
    cols = a.cols
    rows = (len(shots) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * w + (cols - 1) * 4, rows * h + (rows - 1) * 4), (0, 0, 0))
    d = ImageDraw.Draw(sheet)
    for i, (label, img) in enumerate(shots):
        x, y = (i % cols) * (w + 4), (i // cols) * (h + 4)
        sheet.paste(img.resize((w, h), Image.LANCZOS), (x, y))
        d.rectangle([x, y, x + 8 * len(label) + 8, y + 15], fill=(0, 0, 0))
        d.text((x + 4, y + 2), label, fill=(255, 255, 255))
    sheet.save(out / a.sheet, quality=90)
    print('sheet', out / a.sheet)
msgs = [m for m in log if not m.startswith('[log]')]
for m in (msgs[:15]):
    print(m[:600])
for m in [m for m in log if m.startswith('[log]')][:30]:
    print(m[:300])
