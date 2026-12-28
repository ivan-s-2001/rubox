import threading,json,time,os
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2];proof=Path(os.environ.get('CLOSEST_3D_PROOF','/tmp/closest-3d-proof'));proof.mkdir(exist_ok=True,parents=True)
s=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)));threading.Thread(target=s.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
        for w,h,name,query in [(1920,1080,'fhd',''),(800,600,'compact',''),(800,600,'fallback','?fallback')]:
            p=b.new_page(viewport={'width':w,'height':h});errors=[];p.on('pageerror',lambda e: errors.append(str(e)));p.goto(f'http://127.0.0.1:{s.server_port}/lab/closest-3d/index.html'+query);p.wait_for_function('window.__stageDiagnostics && __stageDiagnostics().phase==="collect"');p.evaluate('document.fonts.ready');p.wait_for_timeout(250);d=p.evaluate('__stageDiagnostics()');assert d['webgl']==(not query),d;assert 'answer' not in d['publicState'];assert all('value' not in a for a in d['publicState']['players']);assert '1 440' not in p.locator('body').inner_text();p.screenshot(path=str(proof/(name+'-collect.png')));p.locator('#advance').click();p.wait_for_timeout(1700);d=p.evaluate('__stageDiagnostics()');assert d['phase']=='reveal' and d['publicState']['answer']==1440;assert 'Ближе всех' in p.locator('#roster').inner_text();p.screenshot(path=str(proof/(name+'-reveal.png')));print(name,json.dumps(d,ensure_ascii=False),flush=True);prev=d.get('renders');p.wait_for_timeout(450);assert p.evaluate('__stageDiagnostics()').get('renders')==prev;assert not errors,errors;p.locator('#advance').click();assert 'answer' not in p.evaluate('__stageDiagnostics()')['publicState'];assert '1 440' not in p.locator('body').inner_text();p.close()
        b.close()
finally:s.shutdown()
