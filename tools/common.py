# Shared helpers: static server for film/ and a headless Chromium with the Metal GPU backend.
import functools, http.server, os, socketserver, sys, threading, base64, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FILM = ROOT / 'film'
OUT = ROOT / 'out'
ARGS = ['--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--disable-gpu-sandbox']

class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.json': 'application/json'}
    def log_message(self, *a):
        pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

def serve():
    handler = functools.partial(Quiet, directory=str(FILM))
    class S(socketserver.ThreadingMixIn, http.server.HTTPServer):
        daemon_threads = True
        request_queue_size = 128   # the page asks for all its modules at once
    srv = S(('127.0.0.1', 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f'http://127.0.0.1:{srv.server_address[1]}'

def open_page(p, base, query='', log=None, tries=3):
    browser = p.chromium.launch(headless=True, args=ARGS)
    errors = log if log is not None else []
    for attempt in range(tries):
        page = browser.new_page(viewport={'width': 1280, 'height': 720})
        page.set_default_timeout(600000)
        seen = len(errors)
        page.on('console', lambda m: errors.append(f'[{m.type}] {m.text}') if m.type in ('error', 'warning', 'log') else None)
        page.on('pageerror', lambda e: errors.append(f'[pageerror] {e}'))
        page.goto(f'{base}/index.html?{query}', wait_until='load')
        # fail fast: a syntax error or a dropped module request never reaches main.js
        deadline = time.time() + 90
        failed = None
        while not page.evaluate('window.FILM_READY === true || !!window.FILM_ERROR'):
            page.wait_for_timeout(200)
            new = errors[seen:]
            failed = next((m for m in new if m.startswith('[pageerror]') or 'Failed to load resource' in m), None)
            if failed or time.time() > deadline:
                failed = failed or 'film page did not become ready in 90s'
                break
        failed = failed or page.evaluate('window.FILM_ERROR || null')
        if not failed:
            return browser, page
        print(f'page load attempt {attempt + 1} failed: {failed}', flush=True)
        page.close()
    browser.close()
    raise RuntimeError(failed)

def data_url_bytes(u):
    return base64.b64decode(u.split(',', 1)[1])
