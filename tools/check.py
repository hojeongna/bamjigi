# Look for single-frame glitches (one frame unlike both neighbours) and frozen stretches in a rendered film.
import subprocess, sys, json
from pathlib import Path
import numpy as np
W, H = 192, 108
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', sys.argv[1], '-vf', f'scale={W}:{H}', '-pix_fmt', 'gray', '-f', 'rawvideo', '-'], capture_output=True, check=True).stdout
f = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
d = np.abs(np.diff(f, axis=0)).mean((1, 2))
skip = np.abs(f[2:] - f[:-2]).mean((1, 2))
print('frames', len(f))
tl = json.loads((Path(__file__).resolve().parent.parent / 'film' / 'timeline.json').read_text())
shot = lambda i: next(n for n, a, b in tl['shots'] if a <= i < b)
spikes = [(i, shot(i), round(float(d[i - 1]), 1), round(float(d[i]), 1), round(float(skip[i - 1]), 1)) for i in range(1, len(f) - 1) if min(d[i - 1], d[i]) > 14 and skip[i - 1] < 0.45 * min(d[i - 1], d[i])]
print('one-frame spikes (frame, shot, diff_before, diff_after, neighbours_diff):', spikes)
dark = [i for i in range(len(f)) if f[i].mean() < 6]
print('near-black frames:', len(dark), dark[:5], '...', dark[-5:])
run, still = 0, []
for i, v in enumerate(d):
    if v < 0.15:
        run += 1
    else:
        if run >= 24:
            still.append((i - run, i, shot(i - run)))
        run = 0
if run >= 24:
    still.append((len(d) - run, len(d), shot(len(d) - run)))
print('frozen >= 1 s:', still)
