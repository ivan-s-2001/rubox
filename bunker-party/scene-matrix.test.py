"""Asset-led scene presentation QA: actual engine snapshots, not network gameplay.
8 deterministic parties × all stages, TV HD/FHD & phone 320/390/844 landscape.
Real live voice, shared motion and special card tests are separate.
"""
import json,os,pathlib,subprocess,threading,time,collections
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(os.environ.get('ROOT',str(pathlib.Path(__file__).resolve().parents[1]))).resolve()
PARTIES=json.loads(subprocess.check_output(['node',str(ROOT/'bunker-party/rebrand-fixtures.mjs')],cwd=ROOT,text=True))
class H(SimpleHTTPRequestHandler):
 def __init__(self,*x,**k):super().__init__(*x,directory=str(ROOT/'bunker-party/public'),**k)
 def do_GET(self):
  path=self.path.split('?')[0]
  if path in ('/','/tv'):self.path='/index.html'
  elif path in ('/new/style.css','/new/phone.css'):self.path=path[4:]
  try:return super().do_GET()
  except (BrokenPipeError,ConnectionResetError):pass
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start();URL=f'http://127.0.0.1:{srv.server_port}'
REPORT=pathlib.Path(os.environ.get('QA_REPORT','/tmp/shlyuz-rebrand-matrix.json'));SHOTS=pathlib.Path(os.environ.get('QA_SHOTS','/tmp/shlyuz-rebrand-matrix-shots'));SHOTS.mkdir(parents=True,exist_ok=True)
TVROOTS={'lobby':'.broadcast-lobby','rules':'.broadcast-rules','catastrophe':'.broadcast-catastrophe','shelter':'.broadcast-shelter','briefing':'.broadcast-brief','round':'.broadcast-round','reveal':'.rebrand-reveal,.broadcast-reveal','discussion':'.broadcast-discussion','vote':'.broadcast-vote','runoff':'.broadcast-vote','defense':'.broadcast-vote','elimination':'.broadcast-verdict','threat':'.broadcast-threat','final':'.broadcast-final'}
PHONEROOTS={'lobby':'.phone-lobby-actions,.phone-lobby','rules':'.phone-rules','catastrophe':'.phone-catastrophe','shelter':'.phone-shelter','briefing':'.phone-briefing','round':'.phone-round-intro','reveal':'.phone-turn','discussion':'.phone-discuss-actions','vote':'.phone-vote','runoff':'.phone-vote','defense':'.phone-vote','elimination':'.phone-elimination','threat':'.phone-threat','final':'.phone-final'}
METRIC=r'''([selector,sentinel])=>{
 const root=document.querySelector(selector);const rect=e=>{if(!e)return null;let b=e.getBoundingClientRect();return[b.left,b.top,b.right,b.bottom,b.width,b.height]},s=e=>getComputedStyle(e),visible=e=>{if(!e||!e.getClientRects().length)return false;for(let q=e;q&&q!==document.body;q=q.parentElement){let z=s(q);if(z.display==='none'||z.visibility==='hidden'||Number(z.opacity)===0)return false}return true},inside=(a,b,t=4)=>a&&b&&b[0]>=a[0]-t&&b[1]>=a[1]-t&&b[2]<=a[2]+t&&b[3]<=a[3]+t;
 const main=document.querySelector('main'),stage=document.querySelector('.broadcast-stage,.broadcast-lobby'),footer=document.querySelector('footer'),header=document.querySelector('header'),W=innerWidth,H=innerHeight;let bad=[],clip=[],small=[],contrast=[];
 const scope=root||main;const vw=[0,0,W,H,W,H];
 const walker=document.createTreeWalker(scope,NodeFilter.SHOW_TEXT);while(walker.nextNode()){const node=walker.currentNode,e=node.parentElement;if(!node.textContent.trim()||!visible(e)||e.closest('.sr,[aria-hidden=true]'))continue;const st=s(e),range=document.createRange();range.selectNodeContents(node);let lines=[...range.getClientRects()].filter(r=>r.width>0&&r.height>0).map(r=>[r.left,r.top,r.right,r.bottom,r.width,r.height]);if(!lines.length)continue;
 const intentional=st.textOverflow==='ellipsis'&&st.overflowX==='hidden';if(lines.some(l=>l[0]<-3||l[2]>W+3||(v.tv&&(l[1]<-3||l[3]>H+3)))&&!intentional)bad.push([e.className||e.tagName,node.textContent.slice(0,100),lines]);
 for(let q=e;q&&q!==document.body;q=q.parentElement){let qs=s(q);if(['hidden','clip','auto','scroll'].includes(qs.overflowX)||['hidden','clip','auto','scroll'].includes(qs.overflowY)){const qb=rect(q);if(!intentional&&lines.some(l=>l[0]<qb[0]-4||l[2]>qb[2]+4||((qs.overflowY==='hidden'||qs.overflowY==='clip')&&(l[1]<qb[1]-4||l[3]>qb[3]+4))))clip.push([e.className||e.tagName,node.textContent.slice(0,100),q.className||q.tagName,lines,qb]);}}
 const font=parseFloat(st.fontSize);if(font<(v.tv?12:11)&&node.textContent.trim().length>1)small.push([e.className||e.tagName,node.textContent.slice(0,40),font]);
 // Only compare colors with a truly opaque resolved background and no gradient.
 function rgb(x){let m=x.match(/[\d.]+/g);return m?.map(Number)}function lum(a){let x=a.slice(0,3).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);return x[0]*.2126+x[1]*.7152+x[2]*.0722}
 let fg=rgb(st.color),bg=null;for(let q=e;q;q=q.parentElement){let qs=s(q);if(qs.backgroundImage!=='none'){bg=null;break}let z=rgb(qs.backgroundColor);if(z&&z.length>=3&&(z.length===3||z[3]===1)){bg=z;break}if(z?.[3]>0){bg=null;break}}
 if(fg&&bg&&!e.closest(':disabled')){let a=lum(fg),b=lum(bg),ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(ratio<(font>=24?3:4.5)&&node.textContent.trim().length>1)contrast.push([e.className||e.tagName,node.textContent.slice(0,60),ratio,st.color,bg]);}
 }
 const images=[...main.querySelectorAll('img')].filter(e=>visible(e)&&rect(e)?.[4]>1).map(e=>({src:e.getAttribute('src'),ok:e.complete&&e.naturalWidth>0,rect:rect(e),fit:s(e).objectFit}));
 const controls=[...main.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled)')].filter(visible).map(e=>({key:e.dataset.key||e.getAttribute('aria-label')||e.textContent?.trim().slice(0,40),rect:rect(e)}));
 const hiddenPrivate=[main.innerText,...images.map(i=>i.src||'')].some(x=>x.includes(sentinel));
 const candidates=[...document.querySelectorAll('.broadcast-vote .candidates .broadcast-player')].map(e=>e.dataset.player||'');const ballots=[...document.querySelectorAll('.broadcast-poll .broadcast-bar')].map(e=>e.innerText);
 const dossiers=[...document.querySelectorAll('.broadcast-grid.dossiers article,.broadcast-discussion .broadcast-player')].map(e=>({player:e.dataset.player,ids:[...e.querySelectorAll('.broadcast-open')].map(c=>c.dataset.card),more:Number(e.querySelector('.broadcast-more')?.textContent.match(/[0-9]+/)?.[0]||0)}));
 return {root:rect(root),stage:rect(stage),footer:rect(footer),header:rect(header),viewport:[W,H],scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],bad,clip,small,contrast,images,controls,hiddenPrivate,candidates,ballots,dossiers,timer:document.querySelector('#timer')?.innerText||'',palette:s(document.body).backgroundColor,sceneOpacity:document.querySelector('#scene')?s(document.querySelector('#scene')).opacity:null,animationCount:document.getAnimations().length,cardValue:document.querySelector('.broadcast-card.unsealed .dossier-value,.broadcast-card.unsealed .broadcast-title,.phone-revealed-card b')?.textContent?.trim()||'',sealed:!!document.querySelector('.broadcast-card.sealed'),keyText:scope.innerText.slice(0,300)};
}'''
rows=[];fails=[];shots=set();audits=collections.Counter();contrastRows=[]
def check(party,state,kind,snap,m):
 tag=state['tag'];phase=snap['phase'];key=(party['n'],party['winter'],party['audience'],tag,kind,m['viewport']);is_tv=kind=='tv';w,h=m['viewport']
 def bad(reason,value=None):
  fails.append({'key':key,'reason':reason,'value':value})
  if len(fails)<=6:print('EARLY FAIL',reason,key,str(value)[:350],flush=True)
 if not m['root']:bad('missing phase root',m['keyText'])
 if m['scroll'][0]>w+2 or (is_tv and m['scroll'][1]>h+2):bad('document overflow',m['scroll'])
 if m['bad']:bad('offscreen text',m['bad'][:3])
 # Clip observations from text metrics are checked against actual visible clipping ancestors,
 # not ascender/descender overflow in a regular visible line box.
 if m['clip']:bad('text clipped by container',m['clip'][:3])
 if m['small']:audits['small text observations']+=len(m['small'])
 if m['contrast']:contrastRows.append({'key':key,'values':m['contrast']});audits['contrast observations']+=len(m['contrast']);bad('deterministic text contrast',m['contrast'][:4])
 if any(not x['ok'] for x in m['images']):bad('missing visible image',[x['src'] for x in m['images'] if not x['ok']][:8])
 if m['hiddenPrivate'] and (is_tv or snap['mine']!=party['owner']):bad('private hidden card leaked')
 if is_tv:
  if m['sceneOpacity']=='0':bad('scene backdrop hidden',m['sceneOpacity'])
  if m['root'] and m['footer'] and m['footer'][4]>0 and m['footer'][5]>0 and m['root'][3]>m['footer'][1]+3:bad('phase root overlaps visible footer',[m['root'],m['footer']])
  if phase in ('vote','runoff') and 'сек' not in m['timer']:bad('ballot countdown missing',m['timer'])
  if phase not in ('vote','runoff') and 'сек' in m['timer']:bad('timer outside ballots',m['timer'])
  expected_candidates=(snap.get('result') or {}).get('tiedIds',[]) if phase=='defense' else snap.get('candidates',[])
  if phase in ('vote','runoff','defense') and set(m['candidates'])!=set(expected_candidates):bad('candidate IDs not all visible',[m['candidates'],expected_candidates])
  if phase=='reveal' and snap['speakerStage']=='choose' and not m['sealed']:bad('closed dossier absent')
  if phase=='reveal' and snap['speakerStage'] in ('announcing','speaking') and m['cardValue']!=snap['lastRevealed']['card']['text']:bad('revealed public card text mismatch',[m['cardValue'],snap['lastRevealed']['card']['text']])
  if phase=='discussion':
   for d in m['dossiers']:
    if not d['player']:continue
    public={c['id'] for p in snap['players'] if p['id']==d['player'] for c in p['revealed'] if c['revealed']}
    if not set(d['ids'])<=public:bad('unrevealed dossier content',d)
  if m['animationCount']:bad('reduced-motion context still animates',m['animationCount'])
 else:
  # Phone is intentionally scrollable. Only controls in actual rendered app need a touch target.
  tiny=[x for x in m['controls'] if x['rect'] and min(x['rect'][4:])<43.5 and x['key'] not in ('',None)]
  if tiny:audits['small controls']+=len(tiny); 
  if tiny and os.environ.get('QA_STRICT_TOUCH')=='1':bad('small touch target',tiny[:4])
 rows.append({'key':key,'metrics':m})
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
  devices=[('tv',1280,720),('tv',1920,1080),('phone',320,568),('phone',390,844),('phone',844,390)]
  for kind,w,h in devices:
   if os.environ.get('QA_DEVICE') and kind!=os.environ['QA_DEVICE']:continue
   for winter in [False,True]:
    batch=[p for p in PARTIES if p['winter']==winter];limit=int(os.environ.get('QA_LIMIT','0'));context=browser.new_context(viewport={'width':w,'height':h},reduced_motion='reduce');page=context.new_page();err=[];page.on('pageerror',lambda e:err.append(str(e)));state={}
    page.add_init_script("""(()=>{const original=window.setInterval;window.setInterval=function(callback,ms,...args){if(ms===550)return 0;return original.call(this,callback,ms,...args)}})()""")
    def feed(s):
     state.clear();state.update(s);now=int(time.time()*1000);state.update(urls=[URL],serverNow=now,clock=now,audioSettings={'muted':True,'master':95,'music':80,'ambience':0,'sfx':100,'voice':100});
     if state.get('deadline'):state['deadline']=now+20000
    def api(route):
     if route.request.method!='GET':route.fulfill(status=403);return
     route.fulfill(status=200,content_type='application/json',body=json.dumps(state,ensure_ascii=False))
    page.route('**/api*',api);feed(batch[0]['states'][0][kind]);page.goto(URL+('/tv' if kind=='tv' else '/'));page.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp&&document.getElementById('theme-style')?.sheet!==null");page.evaluate('()=>document.fonts.ready')
    for party in batch:
     for st in party['states'][:limit if limit else None]:
      roles=[kind]
      if kind=='phone' and st['phoneId']!=st['hostId'] and st['tv']['phase'] in ('lobby','rules','round','discussion','vote','runoff','defense','elimination','threat','final'):roles.append('phoneHost')
      for role in roles:
       snap=st[role];feed(snap);phase=snap['introBeat'] if snap.get('phase')=='intro' else snap.get('phase');selector=(TVROOTS if kind=='tv' else PHONEROOTS)[phase]
       if kind=='tv' and st['tag']=='ability-used':selector='.broadcast-ability-takeover'
       try:
        page.evaluate('d=>{v=d;render(false)}',state)
        if kind=='tv':
         page.wait_for_function("()=>document.querySelector('#scene')?.dataset.id===sceneArt()",timeout=5000)
         assert page.evaluate("async()=>{const i=new Image();i.src=sceneArt();try{await i.decode();return i.naturalWidth>0}catch{return false}}"), 'actual scene art missing'
        # Allow cached/new relevant art to decode; use actual image completion.
        page.evaluate('''()=>Promise.all([...document.querySelectorAll('main img')].map(i=>i.decode?.().catch(()=>{})))''')
        m=page.evaluate(METRIC,[selector,party['sentinel']]);check(party,st,role,snap,m)
        tag=st['tag'];kindtag=tag if tag.startswith('intro') or tag.startswith('rules') or tag.startswith('final') or tag in ('defense','runoff','threat','final','ability-used','lobby-ready') else tag.rsplit('-',1)[0]
        shotkey=(kind,w,winter,party['n'],kindtag)
        if shotkey not in shots and party['audience']=='family' and role==kind and (w in (1280,390)):
         shots.add(shotkey);page.screenshot(path=str(SHOTS/f'{kind}-{w}-{int(winter)}-{party["n"]}-{kindtag}.jpg'),type='jpeg',quality=82,full_page=kind=='phone')
        if kind=='tv' and st['tag']=='ability-used':
         page.wait_for_function("()=>!document.querySelector('.broadcast-ability-takeover')",timeout=12000)
       except Exception as e:fails.append({'reason':'browser case error','key':[kind,w,winter,party['n'],st['tag']],'error':str(e)});print('CASE ERROR',str(e)[:250],flush=True)
     print(kind,w,winter,party['n'],party['audience'],'rows',len(rows),'failures',len(fails),flush=True)
    fails.extend({'reason':'JS error','error':x} for x in err);context.close()
  browser.close()
finally:
 srv.shutdown();REPORT.write_text(json.dumps({'parties':len(PARTIES),'rows':rows,'failures':fails,'audits':dict(audits),'contrast':contrastRows},ensure_ascii=False,indent=2));print('Parties',len(PARTIES),'Rows',len(rows),'Failures',len(fails),'Audits',dict(audits));print(*fails[:12],sep='\n')
if fails:raise SystemExit(1)
