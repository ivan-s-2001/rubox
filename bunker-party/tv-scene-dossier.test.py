"""Illustrated TV reveal: longest actual category records and public engine reveal actions.
Browser presentation uses public snapshots, not full network matches; no private data.
Run: QA_CHROME=/path/to/chromium python bunker-party/tv-scene-dossier.test.py
"""
import json,os,pathlib,subprocess,threading,time,collections,statistics
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(os.environ.get('ROOT',str(pathlib.Path(__file__).resolve().parents[1]))).resolve()
CASES=json.loads(subprocess.check_output(['node',str(ROOT/'bunker-party/tv-dossier-fixtures.mjs')],cwd=ROOT,text=True))
class H(SimpleHTTPRequestHandler):
 def __init__(self,*x,**k):super().__init__(*x,directory=str(ROOT/'bunker-party/public'),**k)
 def do_GET(self):
  path=self.path.split('?')[0]
  if path=='/tv':self.path='/index.html'
  elif path in ('/new/style.css','/new/phone.css'):self.path=path[4:]
  try:return super().do_GET()
  except (BrokenPipeError,ConnectionResetError):pass
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start();URL=f'http://127.0.0.1:{srv.server_port}'
REPORT=pathlib.Path(os.environ.get('QA_REPORT','/tmp/shlyuz-dossier-report.json'));SHOTS=pathlib.Path(os.environ.get('QA_SHOTS','/tmp/shlyuz-dossier-shots'));SHOTS.mkdir(parents=True,exist_ok=True)
METRIC='''([selector,sentinel])=>{
 const root=document.querySelector(selector); if(!root)return {missingRoot:true};
 const rect=e=>{if(!e)return null;const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom,b.width,b.height]};
 const style=e=>e?getComputedStyle(e):null,contains=(outer,inner,tol=2)=>outer&&inner&&inner[0]>=outer[0]-tol&&inner[1]>=outer[1]-tol&&inner[2]<=outer[2]+tol&&inner[3]<=outer[3]+tol;
 const arr=[...root.querySelectorAll('.dossier-art,.dossier-copy,.dossier-category,.dossier-value,.rebrand-card-status,.winter-card-note')];
 const items=arr.map(e=>{let b=rect(e),s=style(e),range=document.createRange();range.selectNodeContents(e);let lines=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0).map(r=>[r.left,r.top,r.right,r.bottom,r.width,r.height]);let bad=[];if(e.matches('.dossier-category,.dossier-value,.rebrand-card-status,.winter-card-note')){for(let q=e.parentElement;q&&q!==document.body;q=q.parentElement){let qs=style(q);if(['hidden','clip','auto','scroll'].includes(qs.overflowX)||['hidden','clip','auto','scroll'].includes(qs.overflowY)){const qb=rect(q);if(lines.some(l=>!contains(qb,l,3)))bad.push(q.className||q.tagName)}}}return {cls:e.className,text:e.innerText,rect:b,lines,font:parseFloat(s.fontSize),lineHeight:parseFloat(s.lineHeight),color:s.color,background:s.backgroundColor,visibility:s.visibility,overflow:[e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight],bad};});
 const art=root.querySelector('.dossier-art'),copy=root.querySelector('.dossier-copy'),img=art?.querySelector('img'),artR=rect(art),copyR=rect(copy),imgR=rect(img),rootR=rect(root);const ir=img?style(img):null;
 const footer=document.querySelector('.broadcast-footer'),stage=document.querySelector('.broadcast-stage');let corners=[];if(img?.complete&&img.naturalWidth){const canvas=document.createElement('canvas');canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;let ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);for(let [x,y] of [[0,0],[canvas.width-1,0],[0,canvas.height-1],[canvas.width-1,canvas.height-1]])corners.push([...ctx.getImageData(x,y,1,1).data]);}
 const visiblePrivate=[document.body.innerText,...[...document.images].map(x=>x.alt||'')].some(s=>s.includes(sentinel));
 const paper=root.closest('.rebrand-frame')||root;return {root:rootR,paper:rect(paper),rootBg:style(document.body).backgroundColor,category:root.dataset.cardCategory||null,art:artR,copy:copyR,img:imgR,imgSrc:img?.getAttribute('src')||null,imgNatural:[img?.naturalWidth||0,img?.naturalHeight||0],imgCorners:corners,imgBg:ir?.backgroundColor||null,imgBorder:ir?.borderTopWidth||null,imgFit:ir?.objectFit||null,imgDisplay:ir?.display||null,imgLoaded:!!img?.complete&&img.naturalWidth>0,items,footer:rect(footer),stage:rect(stage),viewport:[innerWidth,innerHeight],scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],private:visiblePrivate};
}'''
rows=[];fails=[];ratios=collections.defaultdict(list);shots=set()
def width(r):return r[4]
def height(r):return r[5]
def inside(a,b,t=3):return a and b and b[0]>=a[0]-t and b[1]>=a[1]-t and b[2]<=a[2]+t and b[3]<=a[3]+t
def check(case,shot,m):
 key=(case['n'],case['winter'],case['audience'],case['category'],case['cardId'],shot,m.get('viewport'))
 def bad(reason,value=None):
  fails.append({'key':key,'reason':reason,'value':value})
  if len(fails)<=4:print('EARLY FAIL',reason,key,str(value)[:350],flush=True)
 if m.get('missingRoot'):bad('missing root');return
 if m['private']:bad('private hidden text leaked')
 if m['rootBg']!='rgb(11, 16, 14)':bad('scene background mismatch',m['rootBg'])
 art_style=next((x for x in m['items'] if 'dossier-art' in x['cls'].split()),None)
 if art_style and art_style['background'] not in ('rgba(0, 0, 0, 0)','rgb(244, 240, 231)'):bad('nested art background',art_style['background'])
 if m['category']!=case['category']:bad('wrong card category',m['category'])
 if m.get('paper') and not inside(m['paper'],m['root']):bad('inner dossier outside shared paper',m['root'])
 if not m['root'] or not m['art'] or not m['copy'] or not m['img'] or len(m['items'])<4:bad('missing shared structure',m);return
 w,h=m['viewport'];root=m['root'];viewport=[0,0,w,h,w,h]
 for label,r in [('root',root),('art',m['art']),('copy',m['copy']),('image',m['img'])]:
  if not inside(viewport,r):bad(label+' outside viewport',r)
  if label!='root' and not inside(root,r):bad(label+' outside dossier',r)
 if m['img'][2]>m['copy'][0]+3:bad('art overlaps copy',[m['img'],m['copy']])
 if m['scroll'][0]>w+2 or m['scroll'][1]>h+2:bad('document overflow',m['scroll'])
 if shot=='detail' and m['footer'] and root[3]>m['footer'][1]+2:bad('dossier overlaps footer',root)
 if not m['imgLoaded']:bad('image did not decode',m['imgSrc'])
 if m['imgBg']!='rgb(233, 225, 206)' or not m['imgBorder'] or float(m['imgBorder'].replace('px',''))<1:bad('atlas frame not visible',[m['imgBg'],m['imgBorder']])
 if not m['imgCorners'] or all(c[3]>200 and max(abs(c[i]-[233,225,206][i]) for i in range(3))>8 for c in m['imgCorners']):bad('opaque mismatched image backing',m['imgCorners'])
 if m['imgFit'] not in ('contain','scale-down') and m['imgNatural'][0] and abs(width(m['img'])/height(m['img'])-m['imgNatural'][0]/m['imgNatural'][1])>.03:bad('image stretching',m['imgFit'])
 by={x['cls'].split()[0]:x for x in m['items']}
 value=next((x for x in m['items'] if 'dossier-value' in x['cls'].split()),None);category=next((x for x in m['items'] if 'dossier-category' in x['cls'].split()),None)
 def normalized(s):return ' '.join(s.split()).casefold()
 if not value or normalized(value['text'])!=normalized(case['text']):bad('wrong/missing full card value',value)
 if not category or normalized(case['categoryTitle']) not in normalized(category['text']):bad('wrong/missing category title',category)
 if value and value['font']< (23 if w<=1280 else 34):bad('main value below readability floor',value['font'])
 if category and category['font']<(16 if w<=1280 else 23):bad('category below readability floor',category['font'])
 if case['description']:
  note=next((x for x in m['items'] if 'winter-card-note' in x['cls'].split()),None)
  if not note or normalized(case['description']) not in normalized(note['text']):bad('winter description missing',note)
 for x in m['items']:
  if any(k in x['cls'].split() for k in ('dossier-category','dossier-value','rebrand-card-status','winter-card-note')):
   if x['visibility']=='hidden':bad('text hidden',x['cls'])
   if x['bad']:bad('clipped text lines',x)
   if not inside(root,x['rect']):bad('text element outside root',x)
   if any(not inside(root,l,3) for l in x['lines']):bad('text lines outside root',x)
   # Visible font ascenders/descenders can exceed the line box without clipping.
   if x['overflow'][0]>3:bad('horizontal text overflow',x)
 ratio=width(m['art'])/(width(m['art'])+width(m['copy']));ratios[(shot,w,h,case['n'],case['winter'],case['audience'])].append((case['category'],ratio))
 if ratio<.30 or ratio>.48:bad('unexpected art/copy proportion',ratio)
 rows.append({'key':key,'font':value['font'] if value else None,'ratio':ratio,'image':m['imgSrc'],'assetFit':m['imgFit'],'root':root,'art':m['art'],'copy':m['copy'],'text':case['text'],'description':case['description'],'metrics':m})
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
  for w,h in [(1280,720),(1920,1080)]:
   for winter in [False,True]:
    batch=[max([x for x in CASES if x['winter']==winter and x['n']==n and x['category']==cat and x['audience']==aud],key=lambda x:len(x['text'])+len(x['description'])) for n in (5,16) for cat in sorted(set(x['category'] for x in CASES)) for aud in ('family','adult')];context=browser.new_context(viewport={'width':w,'height':h},reduced_motion='no-preference');p=context.new_page();err=[];p.on('pageerror',lambda e:err.append(str(e)));state={}
    p.add_init_script("""(()=>{const original=window.setInterval;window.setInterval=function(callback,ms,...args){if(ms===550)return 0;return original.call(this,callback,ms,...args)}})()""")
    def feed(s):
     state.clear();state.update(s);now=int(time.time()*1000);state.update(urls=[URL],serverNow=now,clock=now,audioSettings={'muted':True,'master':95,'music':80,'ambience':0,'sfx':100,'voice':100})
    def api(route):
     if route.request.method!='GET':route.fulfill(status=403);return
     route.fulfill(status=200,content_type='application/json',body=json.dumps(state,ensure_ascii=False))
    def apply(s):feed(s);p.evaluate('d=>{v=d;render(false)}',state)
    def measure(case,selector,shot):
     # Only settle appearance animations for a static layout stress test. Actual
     # elapsed motion and voice timing are covered by tv-round-morph/live tests.
     p.evaluate('''sel=>{let e=document.querySelector(sel)?.closest('.broadcast-cinematic')||document.querySelector(sel);if(e){for(let a of e.getAnimations({subtree:true})){try{if(a.effect.getTiming().iterations!==Infinity)a.finish()}catch{}}}}''',selector)
     p.wait_for_function("sel=>{let e=document.querySelector(sel),i=e?.querySelector('.dossier-art img');return !!e&&!!i&&i.complete&&i.naturalWidth>0}",arg=selector,timeout=5000)
     m=p.evaluate(METRIC,[selector,case['sentinel']]);check(case,shot,m)
     longest=max((len(x['text'])+len(x['description']) for x in batch if x['category']==case['category'] and x['n']==5 and x['audience']=='family'),default=0);variant='long' if len(case['text'])+len(case['description'])==longest else 'short';shotkey=(w,winter,case['category'],shot,variant)
     if shotkey not in shots and case['n']==5 and case['audience']=='family':
      shots.add(shotkey);p.screenshot(path=str(SHOTS/f'{w}-{int(winter)}-{case["category"]}-{shot}-{variant}.jpg'),type='jpeg',quality=84)
     return m
    p.route('**/api*',api);feed(batch[0]['choose']);p.goto(URL+'/tv');p.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp&&document.getElementById('theme-style')?.sheet!==null");p.evaluate('()=>document.fonts.ready')
    for i,case in enumerate(batch):
     try:
      apply(case['choose']);apply(case['announce']);slate=measure(case,'.broadcast-cinematic[data-cinematic-kind=card-open] .rebrand-frame-focus .broadcast-card.rebrand-feature','slate');
      apply(case['speak']);detail=measure(case,'.broadcast-card.unsealed','detail');
      if slate.get('imgSrc')!=detail.get('imgSrc'):fails.append({'reason':'same category image differs between shots','card':case['cardId'],'assets':[slate.get('imgSrc'),detail.get('imgSrc')]})
      if p.locator('.broadcast-cinematic,.broadcast-morph-layer').count():fails.append({'reason':'announcing scene remains over speaker','card':case['cardId']})
     except Exception as e:fails.append({'reason':'browser case error','card':case['cardId'],'error':str(e)})
     if (i+1)%25==0:print(w,winter,'cases',i+1,'/',len(batch),'failures',len(fails),flush=True)
    fails.extend({'reason':'JS error','error':x} for x in err);context.close();print(w,winter,'finished',len(batch),'failures',len(fails),flush=True)
  browser.close()
finally:
 srv.shutdown()
 for key,vals in ratios.items():
  medians=[statistics.median(v for cat,v in vals if cat==c) for c in set(c for c,_ in vals)]
  if max(medians)-min(medians)>.09:fails.append({'reason':'category-dependent layout proportions','key':key,'medians':medians})
 REPORT.write_text(json.dumps({'cases':len(CASES),'rows':rows,'failures':fails},ensure_ascii=False,indent=2));print('Cases',len(CASES),'Rows',len(rows),'Failures',len(fails));print(*fails[:12],sep='\n')
if fails:raise SystemExit(1)
