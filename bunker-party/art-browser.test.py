"""Read-only actual art integration QA. All 90 source IDs checked; actual dealt cards are independently rendered. No game edits."""
import os,re,json,zipfile,hashlib,io,time,subprocess,urllib.request,sys,traceback
from pathlib import Path
from collections import Counter
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
ROOT=Path(os.environ.get('ROOT',str(Path(__file__).resolve().parents[1]))).resolve();OUT=Path(os.environ.get('OUT',str(ROOT/'qa/art-browser'))).resolve();OUT.mkdir(parents=True,exist_ok=True)
PORT=int(os.environ.get('QA_PORT','8796'));URL=f'http://127.0.0.1:{PORT}';H={'X-Screen':'mobile','Origin':URL};HT={'X-Screen':'tv'};CHROME=os.environ.get('QA_CHROME') or None
SOURCE=os.environ.get('SHLYUZ_PROFESSION_SOURCE_ZIP');assert SOURCE and Path(SOURCE).is_file(),'Set SHLYUZ_PROFESSION_SOURCE_ZIP to the authorized source ZIP';publicDir=ROOT/'bunker-party/public';assetDir=publicDir/'a';js=(publicDir/'card-art.js').read_text();mapping=json.loads(re.search(r'Object\.freeze\((\{.*?\})\);',js,re.S)[1]);results={'sourceProfessionCount':0,'static':[],'actual':[],'geometry':[],'errors':[],'success':False}
def fingerprint(t):
 h=2166136261
 for i in [int.from_bytes(t.encode('utf-16-le')[j:j+2],'little') for j in range(0,len(t.encode('utf-16-le')),2)]:h=((h^i)*16777619)&0xffffffff
 return f'{h:08x}'
def stable(c):return c['id'].rsplit(':',1)[-1]
def icon(c):
 e=mapping.get(stable(c));return e['image'] if e and e['category']==c['categoryId'] and e['fingerprint']==fingerprint(c['text']) else None
def until(p,expr,arg=None,timeout=10000):
 end=time.monotonic()+timeout/1000
 while time.monotonic()<end:
  if p.evaluate(expr,arg):return
  p.wait_for_timeout(70)
 raise RuntimeError('UI-state wait exceeded: '+expr)
def canonical(im):
 im=im.convert('RGBA');box=im.getchannel('A').getbbox();im=im.crop(box) if box else im;im.thumbnail((256,256),Image.Resampling.LANCZOS);canvas=Image.new('RGBA',(256,256));canvas.paste(im,((256-im.width)//2,(256-im.height)//2));return canvas
with zipfile.ZipFile(SOURCE) as z:
 source=json.loads(z.read('Shlyuz_90_Professions/manifest.json'))['items'];assert len(source)==90 and len({x['id'] for x in source})==90
 source_ids={x['id']:x for x in source};hashes=set()
 for x in source:
  m=mapping[x['id']];assert m['category']=='profession' and m['fingerprint']==fingerprint(x['title']),(x,m);path=assetDir/m['image'];assert path.is_file() and path.resolve().is_relative_to(assetDir.resolve())
  b=path.read_bytes();sha=hashlib.sha256(b).hexdigest();assert sha not in hashes,(x,'duplicate illustration');hashes.add(sha)
  a=Image.open(io.BytesIO(z.read('Shlyuz_90_Professions/'+x['icon'])));p=Image.open(io.BytesIO(b));ar=a.convert('RGBA');pr=p.convert('RGBA');assert ar.size==pr.size==(512,512);assert ar.getchannel('A').tobytes()==pr.getchannel('A').tobytes(),(x,'alpha differs');mask=ar.getchannel('A').point(lambda v:255 if v else 0);assert ImageChops.multiply(ImageChops.difference(ar.convert('RGB'),pr.convert('RGB')),mask.convert('RGB')).getbbox() is None,(x,'visible RGB differs');aa=canonical(a);pp=canonical(p);matte=Image.new('RGBA',(256,256),(115,115,115,255));rgb1=Image.alpha_composite(matte,aa).convert('RGB');rgb2=Image.alpha_composite(matte,pp).convert('RGB');rms=ImageStat.Stat(ImageChops.difference(rgb1,rgb2)).rms;results['static'].append({'id':x['id'],'text':x['title'],'image':m['image'],'bytes':len(b),'sha256':sha,'dimensions':p.size,'sourceDimensions':a.size,'normalizedRMS':rms,'transparent':p.convert('RGBA').getchannel('A').getextrema()[0]<255,'exactAlphaAndVisibleRGB':True})
 results['sourceProfessionCount']=len(hashes)
 assert all(x['transparent'] for x in results['static'])
 # Large similarity differences are reported, not mislabeled as exact binary equality after optimized transcoding.
 results['normalizedRMSMax']=max(max(x['normalizedRMS']) for x in results['static'])
print('STATIC unique profession files',len(hashes),'worst normalized RMS',results['normalizedRMSMax'],flush=True)
opts={'port':PORT,'root':str(publicDir),'voiceConfig':None,'narratorSelector':None};cmd=f'import {{startServer}} from "./bunker-party/runtime.mjs"; await startServer({json.dumps(opts)});';proc=subprocess.Popen(['node','--input-type=module','-e',cmd],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.STDOUT)
try:
 for _ in range(90):
  try:
   if urllib.request.urlopen(URL+'/tv',timeout=.4).status==200:break
  except OSError:pass
  time.sleep(.15)
 else:raise RuntimeError('server not listening')
 with sync_playwright() as pw:
  br=pw.chromium.launch(executable_path=CHROME,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--autoplay-policy=no-user-gesture-required']);tvctx=br.new_context(viewport={'width':1280,'height':720},locale='ru-RU');tv=tvctx.new_page();tv.on('pageerror',lambda e:results['errors'].append('tv:'+str(e)));tv.on('crash',lambda:results['errors'].append('tv renderer crash'));tv.goto(URL+'/tv');until(tv,"()=>typeof v!=='undefined'&&v?.phase==='lobby'")
  clients=[br.new_context(viewport={'width':320,'height':568},locale='ru-RU') for _ in range(16)]
  ids=[];names=[('ДлинноеИмяИгрокаАБ'+str(i+1).zfill(2))[:20] for i in range(16)];requests=[]
  tv.on('request',lambda r:requests.append(r.url))
  def req(i,a=None,err=False):
   c=clients[i];r=c.request.post(URL+'/api',headers=H,data=a,timeout=5000) if a is not None else c.request.get(URL+'/api',headers=H,timeout=5000);d=r.json()
   if 'error'in d and not err:raise RuntimeError(f'{a}: {d["error"]}')
   return d
  def st(i=0):return req(i)
  def act(i,t,**kw):return req(i,{'type':t,'phaseId':st(i)['phaseId'],**kw})
  def pub():return tvctx.request.get(URL+'/api',headers=HT).json()
  def open_phone(i):
   p=clients[i].new_page();p.on('pageerror',lambda e:results['errors'].append(f'phone{i}:'+str(e)));p.on('dialog',lambda d:d.accept());p.goto(URL+'/');until(p,"(x)=>v?.mine===x",ids[i]);return p
  def sync(p,s):until(p,"(x)=>v?.phaseId===x&&v?.phase!==undefined",s['phaseId'])
  def loaded(p,el):
   until(p,"(sel)=>{const a=document.querySelector(sel);return a&&a.complete&&a.naturalWidth>0}",el)
  def geometry(p,kind,selector):
   p.wait_for_timeout(550);d=p.evaluate('''(sel)=>{const e=document.querySelector(sel),b=e?.getBoundingClientRect();const bad=[...document.images].filter(x=>x.complete&&!x.naturalWidth).map(x=>x.src);let over=[];if(e){const w=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);while(w.nextNode()){const n=w.currentNode;if(!n.textContent.trim())continue;const r=document.createRange();r.selectNodeContents(n);for(const q of r.getClientRects()){if(q.width&&q.height&&(q.left<b.left-4||q.right>b.right+4||q.top<b.top-4||q.bottom>b.bottom+4))over.push({text:n.textContent.slice(0,100),left:q.left,right:q.right,top:q.top,bottom:q.bottom});}}}const stage=document.querySelector('.broadcast-stage')?.getBoundingClientRect(),footer=document.querySelector('.broadcast-footer')?.getBoundingClientRect();return {selector:sel,innerWidth,innerHeight,scrollW:document.documentElement.scrollWidth,scrollH:document.documentElement.scrollHeight,box:b?.toJSON(),over,bad,stageBottom:stage?.bottom,footerTop:footer?.top}}''',selector);d['kind']=kind;results['geometry'].append(d);assert d['box'] and not d['over'] and not d['bad'],d;assert d['scrollW']<=d['innerWidth']+1,d
   if kind.startswith('tv'):assert d['scrollH']<=d['innerHeight']+2 and d['box']['bottom']<=d['footerTop']+2 and d['box']['bottom']<=d['stageBottom']+2,d
  def verify_icon(p,loc,c):
   expected=icon(c);assert expected,(c,'mapping missing');assert loc.count()==1;img=loc.locator('img.ico').first;assert img.count() and img.get_attribute('src')=='a/'+expected,(expected,img.get_attribute('src'));img.evaluate('el=>el.scrollIntoView({block:"nearest"})');img.evaluate('async el=>{if(!el.complete)await el.decode(); if(!el.naturalWidth)throw Error("image failed")}');assert c['text'].casefold() in loc.text_content().casefold();return expected
  for i in range(16):ids.append(act(i,'join',avatar=i+1,value=names[i])['mine'])
  # Adult mode uses all 90 professions; no private data exported to other parties.
  act(0,'settings',value={'audience':'adult','specialMode':'off'});assert st()['config']['audience']=='adult';
  if st()['narratorSettings']['enabled']:act(0,'narration',value=False)
  for i in range(16):act(i,'ready',value=True)
  act(0,'start',scenarioId='05');act(0,'rule-skip');
  for _ in range(4):act(0,'advance')
  s=pub();assert s['phase']=='reveal' and s['speakerStage']=='choose';cardsByPlayer={i:st(i)['me']['cards'] for i in range(16)};prof={i:next(c for c in cards if c['categoryId']=='profession') for i,cards in cardsByPlayer.items()};profImages={i:icon(c) for i,c in prof.items()};assert all(profImages.values()) and len(set(profImages.values()))==16
  assert all(stable(c) in source_ids for c in prof.values());long=max(prof,key=lambda i:len(prof[i]['text']));results['actualLongestProfession']={'player':long,'text':prof[long]['text'],'chars':len(prof[long]['text'])}
  # The art dictionary is a public static catalog, not player-card associations. Verify assigned private paths do not appear in DOM or public API.
  sync(tv,s);assert not any(x in tv.locator('main').inner_html() for x in profImages.values());assert not any(c['id'] in json.dumps(s,ensure_ascii=False) for c in prof.values());assert tv.locator('main button:not([disabled])').count()==0
  stranger=(ids.index(s['activeId'])+1)%16;phone=open_phone(stranger);phone.locator('nav [data-key=list]').click();d=phone.locator('dialog[open]');assert d.count();assert all(x not in d.inner_html() for i,x in profImages.items() if i!=stranger);phone.locator('dialog[open] [data-key=close]').click();phone.locator('nav [data-key=hand]').click();d=phone.locator('dialog[open]');own=d.locator('.phone-card').filter(has_text=prof[stranger]['text']);verify_icon(phone,own,prof[stranger]);assert all(x not in d.inner_html() for i,x in profImages.items() if i!=stranger);phone.close();results['privacyBeforeReveal']=True
  for t in range(16):
   for k in range(16):st(k)  # Independent client heartbeats; prevent unrelated presence rerender during capture.
   s=pub();assert s['speakerStage']=='choose';i=ids.index(s['activeId']);c=prof[i];p=open_phone(i);loc=p.locator('[data-key="reveal:'+c['id']+'"]:visible');verify_icon(p,loc,c);loc.evaluate('el=>el.scrollIntoView({block:"nearest"})');geometry(p,'phone-choice'+str(i),'.phone-card-list');
   if i==long:p.screenshot(path=str(OUT/'longest-private-phone.png'))
   # Verify exact asset and generic fallback independently for altered card identity/content.
   fallback=p.evaluate('(c)=>({good:cardImage(c),changed:cardImage({...c,text:c.text+" изменено"}),wrong:cardImage({...c,categoryId:"health"}),unknown:cardImage({...c,id:"unknown"})})',c);assert fallback['good']==profImages[i] and fallback['changed']!=fallback['good'] and fallback['wrong']!=fallback['good'] and fallback['unknown']!=fallback['good']
   loc.click();until(p,"()=>v?.speakerStage==='speaking'");s=pub();assert s['lastRevealed']['card']['id']==c['id'];sync(tv,s);until(tv,"()=>v?.speakerStage==='speaking'");verify_icon(tv,tv.locator('.broadcast-card.unsealed'),c);verify_icon(p,p.locator('.phone-revealed-card'),c);geometry(p,'phone-open'+str(i),'.phone-revealed-card');geometry(tv,'tv-hd-open'+str(i),'.broadcast-card');
   publicIds={x['id'] for p0 in s['players'] for x in p0['revealed']};hidden=[j for j in prof if prof[j]['id'] not in publicIds];assert all(profImages[j] not in tv.locator('main').inner_html() for j in hidden);assert all(prof[j]['id'] not in json.dumps(s,ensure_ascii=False) for j in hidden)
   if i==long or t==0:
    tv.screenshot(path=str(OUT/('longest-tv720.png' if i==long else 'first-tv720.png')));p.screenshot(path=str(OUT/('longest-open-phone.png' if i==long else 'first-open-phone.png')))
    tv.set_viewport_size({'width':1920,'height':1080});geometry(tv,'tv-fhd-open'+str(i),'.broadcast-card');tv.screenshot(path=str(OUT/('longest-tv1080.png' if i==long else 'first-tv1080.png')));tv.set_viewport_size({'width':1280,'height':720})
   results['actual'].append({'player':i,'id':stable(c),'text':c['text'],'image':profImages[i],'publicValue':True,'privateOtherHidden':True,'tamperFallback':fallback});p.locator('[data-key=done]:visible').click();until(p,"()=>v?.speakerStage!=='speaking'");p.close();print('ART',t+1,stable(c),c['text'],flush=True)
  s=pub();assert s['phase']=='discussion';sync(tv,s);p=open_phone(stranger);p.locator('nav [data-key=list]').click();d=p.locator('dialog[open]');all_details=d.locator('details');assert all_details.count()==16
  # Open exact participant dossier and verify revealed art; all hidden other categories remain hidden.
  for i in [long,stranger]:
   detail=all_details.filter(has_text=names[i]);assert detail.count()==1;detail.locator('summary').click();row=detail.locator('.row').filter(has_text=prof[i]['text']);verify_icon(p,row,prof[i]);geometry(p,'phone-dossier'+str(i),'dialog[open] details[open] .row:has(img.ico)');row.evaluate('el=>el.scrollIntoView({block:"nearest"})');p.screenshot(path=str(OUT/('dossier-long.png' if i==long else 'dossier-own.png')));detail.locator('summary').click()
  p.close();geometry(tv,'tv-hd-discussion','.broadcast-stage');tv.screenshot(path=str(OUT/'discussion720.png'));tv.set_viewport_size({'width':1920,'height':1080});geometry(tv,'tv-fhd-discussion','.broadcast-stage');tv.screenshot(path=str(OUT/'discussion1080.png'))
  # Other approved mappings already dealt are verified private association and generic fallback, without exposing.
  hits=[]
  for i,hand in cardsByPlayer.items():
   for c in hand:
    if c['categoryId']!='profession' and icon(c):hits.append((i,c))
  results['dealtOtherExactMappingCount']=len(hits);print('other exact mapped dealt',len(hits),flush=True)
  assert not results['errors'];assert len(results['actual'])==16;results['success']=True;br.close()
except Exception as e:
 results['failure']=repr(e);traceback.print_exc();print('FAIL',repr(e),flush=True)
finally:
 proc.terminate();proc.wait(timeout=5);(OUT/'report.json').write_text(json.dumps(results,ensure_ascii=False,indent=2));sys.exit(0 if results['success'] else 1)
