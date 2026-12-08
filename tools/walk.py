# Contact sheets for a frame-by-frame walk through a film.
#   python3 tools/walk.py VIDEO OUTDIR [--step 3] [--from s] [--to s] [--cols 4] [--rows 6] [--width 480] [--crop w:h:x:y]
import argparse, subprocess
from pathlib import Path
from PIL import Image, ImageDraw

ap = argparse.ArgumentParser()
ap.add_argument('video'); ap.add_argument('outdir')
ap.add_argument('--step', type=int, default=3)           # 24 fps / 3 = 8 stills a second
ap.add_argument('--from', dest='t0', type=float, default=0); ap.add_argument('--to', dest='t1', type=float, default=1e9)
ap.add_argument('--cols', type=int, default=4); ap.add_argument('--rows', type=int, default=6)
ap.add_argument('--width', type=int, default=480); ap.add_argument('--crop')
a = ap.parse_args()
W, H = a.width, a.width * 9 // 16
first, last = round(a.t0 * 24), round(min(a.t1, 1e6) * 24)
vf = f"select='gte(n,{first})*lt(n,{last})*not(mod(n-{first},{a.step}))'," + (f'crop={a.crop},' if a.crop else '') + f'scale={W}:{H}'
p = subprocess.Popen(['ffmpeg', '-v', 'error', '-i', a.video, '-vf', vf, '-fps_mode', 'passthrough', '-pix_fmt', 'rgb24', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
out = Path(a.outdir); out.mkdir(parents=True, exist_ok=True)
per, k, sheet, names = a.cols * a.rows, 0, None, []

def save():
    name = out / f's{len(names) + 1:02d}.jpg'
    sheet.save(name, quality=86); names.append(name.name)

while True:
    buf = p.stdout.read(W * H * 3)
    if len(buf) < W * H * 3:
        break
    if k % per == 0:
        sheet = Image.new('RGB', (a.cols * W + (a.cols - 1) * 4, a.rows * H + (a.rows - 1) * 4), (0, 190, 0))
    x, y = (k % a.cols) * (W + 4), (k % per // a.cols) * (H + 4)
    sheet.paste(Image.frombytes('RGB', (W, H), buf), (x, y))
    f = first + k * a.step
    d = ImageDraw.Draw(sheet)
    d.rectangle([x, y, x + 78, y + 14], fill=(0, 0, 0)); d.text((x + 3, y + 1), f'{f / 24:6.2f} f{f}', fill=(255, 255, 255))
    k += 1
    if k % per == 0:
        save()
if k % per:
    save()
p.wait()
print(k, 'stills,', len(names), 'sheets in', out)
