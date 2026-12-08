# Per-section RMS / peak of a wav, to check the balance without ears.
import sys
import numpy as np
from scipy.io import wavfile
sr, x = wavfile.read(sys.argv[1]); x = x.astype(float) / 32768
parts = [(0, 10, 'sleep'), (10, 18.3, 'nightmare'), (18.3, 26.7, 'transform'), (26.7, 44.7, 'battle'), (45.8, 51.8, 'memories'), (52.5, 56.4, 'charge'),
         (56.5, 59.2, 'explode'), (59.2, 64.2, 'farewell'), (64.2, 70.8, 'morning'), (70.8, 73.6, 'quiet'), (73.6, 75.8, 'hug'), (75.8, 81.7, 'runs'), (81.7, 88, 'stars')]
for a, b, n in parts:
    s = x[int(a * sr):int(b * sr)]
    print(f'{n:10s} rms {20 * np.log10(np.sqrt((s ** 2).mean()) + 1e-9):6.1f} dB  peak {20 * np.log10(np.abs(s).max() + 1e-9):6.1f}')
