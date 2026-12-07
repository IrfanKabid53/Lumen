"""Browser smoke test. Serves the project folder in-process on 127.0.0.1 for the duration of the run only,
loads a route, records console errors, optionally applies UI actions, and saves screenshots.
usage: smoke.py OUTDIR ROUTE [js-to-eval-before-second-shot]"""
import sys, json, threading, functools, http.server, socketserver, os
from playwright.sync_api import sync_playwright

out, route = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else "simulator")
script = sys.argv[3] if len(sys.argv) > 3 else None
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass

handler = functools.partial(Quiet, directory=root)
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.TCPServer(("127.0.0.1", 0), handler)
port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()

try:
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1440, "height": 900})
        errs = []
        pg.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
        pg.goto(f"http://127.0.0.1:{port}/index.html#/{route}")
        pg.wait_for_selector(".page h1", timeout=15000)
        pg.wait_for_timeout(1500)
        pg.screenshot(path=f"{out}/{route}-1.png")
        if script:
            print("EVAL:", json.dumps(pg.evaluate(script)))
            pg.wait_for_timeout(800)
            pg.screenshot(path=f"{out}/{route}-2.png")
        print("ERRORS:", json.dumps(errs, indent=1))
        b.close()
finally:
    srv.shutdown()
