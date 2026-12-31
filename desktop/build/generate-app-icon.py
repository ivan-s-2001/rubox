"""Render Windows icon directly from the approved in-game CSS vault artwork."""
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
import io
root=Path(__file__).resolve().parents[2]
src=root/'bunker-party'/'approved-source'
out=Path(__file__).resolve().parent
js='\n'.join((src/p).read_text(encoding='utf-8') for p in ['assets/core/primitives.js','assets/props/valve.js','assets/props/alarm.js','assets/world/vault.js'])
css='\n'.join((src/p).read_text(encoding='utf-8') for p in ['styles/stage.css','styles/primitives.css'])
html='<!doctype html><meta charset="utf-8"><style>'+css+'\nhtml,body{margin:0;width:512px;height:512px;background:transparent;overflow:hidden}.approved-icon{position:absolute;width:960px;height:960px;left:0;top:0;transform-origin:0 0;transform:scale(.5333333333)}.approved-icon *{animation:none!important;transition:none!important}</style><div class="approved-icon" id="icon"></div><script>'+js+'\ndocument.querySelector("#icon").innerHTML=vault(480,480,.98,false)</script>'
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',headless=True)
    page=browser.new_page(viewport={'width':512,'height':512},device_scale_factor=1,reduced_motion='reduce')
    page.set_content(html)
    assert page.locator('[data-art="vault"]').count()==1
    assert page.locator('[data-art="wheel"]').count()==1
    png=page.screenshot(omit_background=True)
    browser.close()
im=Image.open(io.BytesIO(png)).convert('RGBA')
assert im.size==(512,512) and im.getpixel((0,0))[3]==0
assert im.getbbox() and im.getbbox()[2]-im.getbbox()[0]>400
im.save(out/'icon.png')
im.save(out/'icon.ico',sizes=[(16,16),(24,24),(32,32),(48,48),(64,64),(128,128),(256,256)])
assert Image.open(out/'icon.ico').ico.sizes()=={(n,n) for n in (16,24,32,48,64,128,256)}
print('Rendered original approved vault; seven ICO sizes and native window PNG')
