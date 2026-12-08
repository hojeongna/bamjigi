# Render the film: one video segment per shot (resumable), then join and add the sound.
#   python3 tools/render.py                 render every missing segment, then assemble
#   python3 tools/render.py slash climb     re-render only these shots, then assemble
#   python3 tools/render.py --bench 300     time a few frames and stop
import argparse, json, subprocess, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import ROOT, OUT, serve, open_page, data_url_bytes
from playwright.sync_api import sync_playwright

ap = argparse.ArgumentParser()
ap.add_argument('shots', nargs='*')
ap.add_argument('--bench', type=int, nargs='*')
ap.add_argument('--width', type=int, default=1920)
ap.add_argument('--ss', type=float, default=2.0)
ap.add_argument('--no-assemble', action='store_true')
a = ap.parse_args()
TL = json.loads((ROOT / 'film' / 'timeline.json').read_text())
FPS = TL['fps']
SEG = ROOT / '.tmp' / 'seg'
SEG.mkdir(parents=True, exist_ok=True)
OUT.mkdir(exist_ok=True)

def render(names):
    srv, base = serve()
    with sync_playwright() as p:
        browser, page = open_page(p, base, f'w={a.width}&ss={a.ss}', [])
        if a.bench is not None:
            for f in a.bench:
                t0 = time.time(); page.evaluate('(f) => window.renderFrame(f)', f)
                print(f'frame {f}: {time.time() - t0:.2f}s', flush=True)
            browser.close(); return
        done = 0
        for name, f0, f1 in TL['shots']:
            if name not in names:
                continue
            part = SEG / f'{name}.part.mp4'
            enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'image2pipe', '-framerate', str(FPS), '-c:v', 'mjpeg', '-i', '-',
                                    '-vf', 'scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
                                    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
                                    '-color_range', 'tv', str(part)], stdin=subprocess.PIPE)
            t0 = time.time()
            for f in range(f0, f1):
                enc.stdin.write(data_url_bytes(page.evaluate('(f) => window.renderFrame(f)', f)))
            enc.stdin.close()
            if enc.wait() != 0:
                raise RuntimeError(f'ffmpeg failed on {name}')
            part.rename(SEG / f'{name}.mp4')
            done += f1 - f0
            print(f'{name}: {f1 - f0} frames in {time.time() - t0:.1f}s', flush=True)
        browser.close()

def run(*cmd):
    subprocess.run([str(c) for c in cmd], check=True)

def assemble():
    names = [s[0] for s in TL['shots']]
    missing = [n for n in names if not (SEG / f'{n}.mp4').exists()]
    if missing:
        raise SystemExit(f'missing segments: {missing}')
    lst = SEG / 'list.txt'
    lst.write_text(''.join(f"file '{SEG / (n + '.mp4')}'\n" for n in names))
    wav = ROOT / '.tmp' / 'a' / 'mix_raw.wav'
    wav.parent.mkdir(parents=True, exist_ok=True)
    run(sys.executable, ROOT / 'tools' / 'audio.py', wav)
    # one static gain to -14 LUFS (measured first, no dynamic processing)
    log = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(wav), '-af', 'ebur128', '-f', 'null', '-'], capture_output=True, text=True).stderr
    lufs = float([l for l in log.splitlines() if l.strip().startswith('I:')][-1].split()[1])
    gain = -14.0 - lufs
    print(f'audio {lufs} LUFS -> gain {gain:+.2f} dB')
    final = OUT / 'bamjigi.mp4'
    achain = f'volume={gain:.2f}dB,alimiter=limit=0.79:level=false'   # leave head-room for the AAC encoder
    run('ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst, '-i', wav, '-map', '0:v', '-map', '1:a',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '19', '-tune', 'animation', '-pix_fmt', 'yuv420p',
        '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
        '-af', achain, '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', '-shortest', final)
    # a copy that fits Telegram's 50 MB limit
    dur = TL['shots'][-1][2] / FPS
    kbps = int(46e6 * 8 / dur / 1000) - 192
    common = ['-c:v', 'libx264', '-preset', 'slow', '-b:v', f'{kbps}k', '-maxrate', f'{int(kbps * 1.8)}k', '-bufsize', f'{kbps * 3}k', '-pix_fmt', 'yuv420p', '-tune', 'animation',
              '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
    plog = str(ROOT / '.tmp' / 'x264pass')
    run('ffmpeg', '-v', 'error', '-y', '-i', final, *common, '-pass', '1', '-passlogfile', plog, '-an', '-f', 'null', '/dev/null')
    tg = OUT / 'bamjigi_small.mp4'
    # sound comes from the wav again, so it is only compressed once
    run('ffmpeg', '-v', 'error', '-y', '-i', final, '-i', wav, '-map', '0:v', '-map', '1:a', *common, '-pass', '2', '-passlogfile', plog,
        '-af', achain.replace('limit=0.79', 'limit=0.68'), '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-movflags', '+faststart', '-shortest', tg)
    for f in ROOT.glob('.tmp/x264pass*'):
        f.unlink()
    for f in (final, tg):
        print(f'{f.name}: {f.stat().st_size / 1e6:.1f} MB')

names = a.shots or [s[0] for s in TL['shots'] if not (SEG / f'{s[0]}.mp4').exists()]
if a.bench is not None:
    render([])
else:
    if names:
        render(names)
    if not a.no_assemble:
        assemble()
