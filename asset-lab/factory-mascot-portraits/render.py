"""Render exact approved GLB head/shoulders using original game-equivalent Three lighting.
Requires local Three.js at ./three, exact GLBs at ./models, Python playwright + pillow.
Set CHROME_PATH environment variable to use existing Chromium; otherwise Playwright browser.
"""
import os, threading, json
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw
root=Path(__file__).resolve().parent;out=root/'out';out.mkdir(exist_ok=True)
ids=['01-binokl','02-metronom','03-stoyka','04-radio','05-kaska','06-manometr','07-zazhim','08-shpulka','09-kaplya','10-pruzhina']
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
results=[]
with sync_playwright() as pw:
    options=dict(args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])
    if os.getenv('CHROME_PATH'): options['executable_path']=os.environ['CHROME_PATH']
    browser=pw.chromium.launch(**options);p=browser.new_page(viewport={'width':384,'height':384});errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.goto(f'http://127.0.0.1:{server.server_port}');p.locator('body[data-ready=true]').wait_for(timeout=20000)
    for id in ids:
        info=p.evaluate('(id)=>window.renderPortrait(id)',id);path=out/(id+'.png');p.screenshot(path=str(path),omit_background=True)
        im=Image.open(path).convert('RGBA').resize((192,192),Image.Resampling.LANCZOS);im.save(path);bbox=im.getchannel('A').getbbox();info['alphaBounds']=bbox;assert bbox[0]>2 and bbox[1]>2 and bbox[2]<190, (id,bbox);results.append(info)
    assert not errors,errors;browser.close()
server.shutdown()
sheet=Image.new('RGB',(1000,460),'#e7e2d9');draw=ImageDraw.Draw(sheet)
for i,r in enumerate(results):
    id=r['id'];x=(i%5)*200+4;y=(i//5)*230+4;im=Image.open(out/(id+'.png'));sheet.paste(im,(x,y),im);draw.text((x+10,y+198),id,fill='#28303f')
sheet.save(out/'contact.png');(out/'validation.json').write_text(json.dumps(results,indent=2)); print(json.dumps(results,indent=2))
# Stable runtime seat index: approved original five first, companion five after.
runtime=root/'lab-portraits';runtime.mkdir(exist_ok=True)
seat_ids=ids[5:]+ids[:5];sheet=Image.new('RGB',(800,116),'#263244');mapping={}
for i,id in enumerate(seat_ids):
    n=f'{i+1:02}';im=Image.open(out/(id+'.png')).convert('RGBA');im.save(runtime/f'{n}.webp',lossless=True,method=6);mapping[n]=id
    small=im.resize((64,64),Image.Resampling.LANCZOS);sheet.paste(small,(i*80+8,4),small)
    tiny=im.resize((40,40),Image.Resampling.LANCZOS);sheet.paste(tiny,(i*80+20,72),tiny)
(runtime/'manifest.json').write_text(json.dumps(mapping,indent=2));sheet.save(out/'hud-small-preview.png')
