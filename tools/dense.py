# Review sheets sampled from a finished video.  python3 tools/dense.py VIDEO OUTPREFIX STEP_SECONDS
import io, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw
W, H, COLS, ROWS = 384, 216, 5, 8
step = float(sys.argv[3])
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-vf', f'scale={W}:{H}', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
f = np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3)
idx = [int(round(i * step * 24)) for i in range(int(len(f) / (step * 24)) + 1)]
idx = [i for i in idx if i < len(f)]
for s in range(0, len(idx), COLS * ROWS):
    part = idx[s:s + COLS * ROWS]
    sheet = Image.new('RGB', (COLS * W + (COLS - 1) * 3, ((len(part) + COLS - 1) // COLS) * (H + 3)), (0, 0, 0))
    d = ImageDraw.Draw(sheet)
    for k, i in enumerate(part):
        x, y = (k % COLS) * (W + 3), (k // COLS) * (H + 3)
        sheet.paste(Image.fromarray(f[i]), (x, y))
        d.rectangle([x, y, x + 42, y + 14], fill=(0, 0, 0)); d.text((x + 3, y + 1), f'{i / 24:.2f}', fill=(255, 255, 255))
    name = f'{sys.argv[2]}_{s // (COLS * ROWS) + 1}.jpg'
    sheet.save(name, quality=88); print(name)
