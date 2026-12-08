# Is every frame a pure function of its number?  Render a set of frames in order, then again shuffled, and compare.
import hashlib, io, json, random, sys
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import ROOT, serve, open_page, data_url_bytes
from playwright.sync_api import sync_playwright

TL = json.loads((ROOT / 'film' / 'timeline.json').read_text())
frames = [f for _, a, b in TL['shots'] for f in (a + 3, (a + b) // 2, b - 4)]
srv, base = serve()
with sync_playwright() as p:
    def pass_(order):
        browser, page = open_page(p, base, 'w=640&ss=1', [])
        out = {f: np.asarray(Image.open(io.BytesIO(data_url_bytes(page.evaluate('(f) => window.renderFrame(f)', f)))).convert('RGB'), np.int16) for f in order}
        browser.close()
        return out
    a = pass_(frames)
    shuffled = frames[:]; random.Random(3).shuffle(shuffled)
    b = pass_(shuffled)
diff = {f: float(np.abs(a[f] - b[f]).mean()) for f in frames}
bad = {f: round(v, 3) for f, v in diff.items() if v > 0.05}
print(f'{len(frames)} frames compared, identical: {sum(v == 0 for v in diff.values())}, mean-abs-diff > 0.05: {bad}')
for f in frames:
    if diff[f] > 0:
        d = np.abs(a[f] - b[f]).max(axis=2)
        print(f'  frame {f}: mean {diff[f]:.5f}, max {int(d.max())}, pixels off by >8: {int((d > 8).sum())} of {d.size}')
