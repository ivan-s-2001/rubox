#!/usr/bin/env python3
"""Same browser profile, five game content banks, actual editor back + collection return."""
import argparse,json,time
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
from oss_smoke import GAME,launcher,until,get_download,import_pack,request_guard,watch

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--base',default='http://127.0.0.1:8765')
    p.add_argument('--hub',required=True)
    p.add_argument('--chromium')
    p.add_argument('--out',type=Path,default=Path('qa-evidence/isolation.json'))
    args=p.parse_args()
    args.out.parent.mkdir(parents=True,exist_ok=True)
    results={};errors=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=args.chromium or None,args=['--no-sandbox'])
        ctx=browser.new_context(viewport={'width':1920,'height':1080},accept_downloads=True)
        request_guard(ctx,{urlparse(args.base).netloc,urlparse(args.hub).netloc},errors,'all')
        def page():
            p=ctx.new_page(); p.on('dialog',lambda d:d.accept());watch(p,errors,'all')
            return p
        tv=page()
        def ensure_launcher(tv):
            tv.wait_for_timeout(300)
            if '/oss-games/' in tv.url and tv.locator('.game[data-game]').count()==5:
                tv.locator('#hub').select_option(args.hub.rstrip('/'))
            else:
                launcher(tv,args)
        for game in GAME:
            ensure_launcher(tv)
            tv.locator(f'.game[data-game="{game}"] .edit').click();tv.locator('[data-a="export"]').wait_for()
            base=get_download(tv,'[data-a="export"]');new={**base,'title':'Isolation-'+game};import_pack(tv,new)
            until(lambda:'Сохранено' in tv.locator('[role=status]').inner_text())
            assert get_download(tv,'[data-a="export"]')['title']==new['title']
            tv.locator('header a').first.click();tv.locator('.tv-stage').wait_for();tv.wait_for_timeout(400)
            explicit=tv.locator('[data-id="collection"]')
            if explicit.count() and explicit.first.is_visible(): explicit.first.click();mode='explicit'
            else: tv.keyboard.press('Escape');mode='escape'
            tv.wait_for_timeout(250)
            # Some games guard the home exit with a visible confirmation.
            if not tv.is_closed() and tv.get_by_text('Выйти',exact=True).count() and tv.get_by_text('Выйти',exact=True).last.is_visible():
                tv.get_by_text('Выйти',exact=True).last.click()
            if not tv.is_closed(): tv.wait_for_timeout(1500)
            returned=not tv.is_closed() and '/oss-games/' in tv.url and tv.locator('.game[data-game]').count()==5
            results[game]={'return_mode':mode,'returned_to_collection':returned}
            print('RETURN',game,mode,returned,flush=True)
            if tv.is_closed(): tv=page()
        ensure_launcher(tv)
        storage=tv.evaluate('''()=>Object.keys(localStorage).filter(k=>k.startsWith('rubox.oss.')&&k.endsWith('.pack.v1')).map(k=>{let p=JSON.parse(localStorage[k]);return [k,p.game,p.title,p.items.length]})''')
        assert len(storage)==5 and all(x[2]=='Isolation-'+x[1] for x in storage),storage
        for game in GAME:
            tv.locator(f'.game[data-game="{game}"] .edit').click();tv.locator('[data-a="export"]').wait_for()
            p=get_download(tv,'[data-a="export"]');assert p['title']=='Isolation-'+game
            results[game]['storage_isolated']=True;results[game]['items']=len(p['items'])
            ensure_launcher(tv)
        out={'games':results,'storage':storage,'errors':errors}
        print(json.dumps(out,ensure_ascii=False,indent=2))
        args.out.write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf-8')
        browser.close()
    return int(not all(g['returned_to_collection'] and g['storage_isolated'] for g in results.values()) or any('pageerror' in e or 'external_request' in e for e in errors))
if __name__=='__main__':raise SystemExit(main())
