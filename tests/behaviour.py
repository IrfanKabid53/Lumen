"""Behavioural browser test: drives the real store/renderer and checks the pixels respond physically."""
import json, threading, functools, http.server, socketserver, os
from playwright.sync_api import sync_playwright
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
socketserver.TCPServer.allow_reuse_address = True
srv = socketserver.TCPServer(("127.0.0.1", 0), functools.partial(Q, directory=root)); port = srv.server_address[1]
threading.Thread(target=srv.serve_forever, daemon=True).start()
JS = """
async (cfg) => {
  const s = await import('./src/ui/store.js');
  s.set(cfg, {history:false});
  await new Promise(r => setTimeout(r, 500));
  const c = document.querySelector('.scene-canvas'); const x = c.getContext('2d');
  const d = x.getImageData(0,0,c.width,c.height).data;
  let sum=0, dark=0, n=d.length/4, hi=0;
  for (let i=0;i<d.length;i+=4){ const y=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2]; sum+=y; if(y<8)dark++; if(y>250)hi++; }
  // sharpness of subject area: mean abs horizontal gradient in a centre strip
  let g=0,k=0; for(let yy=150;yy<300;yy+=3) for(let xx=250;xx<550;xx++){ const i=(yy*c.width+xx)*4; g+=Math.abs(d[i+1]-d[i+5]); k++; }
  // high-frequency noise in a flat sky patch
  let nz=0,m=0; for(let yy=10;yy<40;yy++) for(let xx=10;xx<200;xx++){ const i=(yy*c.width+xx)*4; nz+=Math.abs(d[i+1]-d[i+5]); m++; }
  return {mean:+(sum/n).toFixed(1), clipHigh:+(hi/n).toFixed(3), grad:+(g/k).toFixed(2), noise:+(nz/m).toFixed(2)};
}
"""
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width":1440,"height":900}); errs=[]
    pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(f"http://127.0.0.1:{port}/index.html#/simulator"); pg.wait_for_selector(".scene-canvas"); pg.wait_for_timeout(800)
    base = dict(scene="bird", lens="tele", focal=250, mode="M", tripod=True, isoAuto=False, play=False, lightPreset="cloudy", weather="sunny")
    out = {}
    out["bird_fast"] = pg.evaluate(JS, {**base, "apIdx":15, "shIdx":48, "iso":800})      # f/5.6, 1/2000
    out["bird_slow"] = pg.evaluate(JS, {**base, "apIdx":15, "shIdx":30, "iso":100})      # f/5.6, 1/30
    # exposure + noise: portrait, equal-exposure comparison ISO 100 vs ISO 1600 (4 fewer stops of light)
    pb = dict(scene="portrait", lens="prime", focal=50, mode="M", tripod=True, play=False, lightPreset="overcast", weather="sunny", focusLink=True, wb="auto")
    out["iso100"]  = pg.evaluate(JS, {**pb, "apIdx":15, "shIdx":39, "iso":100})
    out["iso1600_equiv"] = pg.evaluate(JS, {**pb, "apIdx":15, "shIdx":51, "iso":1600})
    out["iso1600_bright"] = pg.evaluate(JS, {**pb, "apIdx":15, "shIdx":39, "iso":1600})
    out["over_2stop"] = pg.evaluate(JS, {**pb, "apIdx":15, "shIdx":33, "iso":100})
    # DoF: background sharpness at f/1.4 vs f/16 (edge energy of background trees)
    BG = """async (cfg)=>{const s=await import('./src/ui/store.js');s.set(cfg,{history:false});await new Promise(r=>setTimeout(r,500));
      const c=document.querySelector('.scene-canvas');const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let g=0,k=0;
      for(let yy=120;yy<250;yy+=2)for(let xx=20;xx<200;xx++){const i=(yy*c.width+xx)*4;g+=Math.abs(d[i+1]-d[i+5]);k++;}return +(g/k).toFixed(2);}"""
    out["bg_edge_f1.4"] = pg.evaluate(BG, {**pb, "apIdx":3, "shIdx":36, "iso":100, "focal":85, "lens":"prime"})
    out["bg_edge_f16"]  = pg.evaluate(BG, {**pb, "apIdx":24, "shIdx":30, "iso":100, "focal":50})
    print(json.dumps(out, indent=1)); print("ERRORS", errs)
    # Offline: register SW, reload with network disabled
    pg.goto(f"http://127.0.0.1:{port}/index.html#/glossary"); pg.wait_for_timeout(2500)
    pg.evaluate("navigator.serviceWorker.ready.then(()=>1)"); pg.wait_for_timeout(1500)
    pg.context.set_offline(True); pg.reload(); pg.wait_for_selector(".page h1", timeout=10000)
    print("OFFLINE reload ok:", pg.inner_text(".page h1"))
    b.close()
srv.shutdown()
