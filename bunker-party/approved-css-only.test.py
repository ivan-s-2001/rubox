"""No raster graphics on real TV/phone entry points. Actual engine projections,
real runtime asset delivery, automated modal clicks. Network/API actions are
stubbed for presentation fixtures, preserving existing HTTP/gameplay tests.
Set QA_OBSERVE_ONLY=1 for diagnostics during migration; default is strict.
"""
import json,os,pathlib,subprocess,time,re,collections
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent
OUT=pathlib.Path(os.environ.get('QA_REPORT','/tmp/shlyuz-css-only-report.json'))
CHROME=os.environ.get('QA_CHROME')
OBSERVE=os.environ.get('QA_OBSERVE_ONLY')=='1'
QUICK=os.environ.get('QA_QUICK')=='1'
SCRIPT="import {startServer} from './runtime.mjs';const s=await startServer({port:0,root:process.cwd()+'/public',recordedOnly:true,ip:'192.168.60.10',networkInterfaces:()=>({})});console.log('URL='+s.port);process.on('SIGTERM',()=>s.close());"
PROC=subprocess.Popen(['node','--input-type=module','-e',SCRIPT],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
def allowed(url):return url=='data:,' or re.search(r'/qr\d+(?:[?#].*)?$',url,re.I) is not None
def blocked(url,kind=''):
 return bool(url) and not allowed(url) and (kind=='image' or re.search(r'(?:\.(?:png|webp|jpe?g|gif|bmp|ico|avif|svg)(?:[?#]|$)|data:image/)',url,re.I))
METRIC=r"""()=>{const found=[],keys=new Set(),isGraphics=s=>/url\(/i.test(s)||/image-set\(/i.test(s),record=(p,v,e)=>{if(!isGraphics(v))return;const key=p+'|'+v;if(!keys.has(key)){keys.add(key);found.push({property:p,value:v,node:e.tagName+'.'+String(e.className||'').slice(0,100)})}};for(const e of document.querySelectorAll('img,svg image,source,link[rel~="icon"],video[poster]')){const v=e.currentSrc||e.getAttribute('src')||e.getAttribute('href')||e.getAttribute('poster')||e.getAttribute('srcset');if(v)found.push({property:'element-image',value:v,node:e.tagName+'.'+String(e.className||'').slice(0,100)});};for(const e of document.querySelectorAll('body,body *')){const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden')continue;if(!e.getClientRects().length&&cs.display!=='contents')continue;const styles=[['',cs],['::before',getComputedStyle(e,'::before')],['::after',getComputedStyle(e,'::after')]];if(['auto','scroll'].includes(cs.overflowY)||['auto','scroll'].includes(cs.overflowX))for(const pseudo of ['::-webkit-scrollbar','::-webkit-scrollbar-thumb','::-webkit-scrollbar-track'])styles.push([pseudo,getComputedStyle(e,pseudo)]);for(const [pseudo,st] of styles)for(const p of ['background-image','border-image-source','mask-image','-webkit-mask-image','list-style-image','content','cursor'])record(p+pseudo,st.getPropertyValue(p),e);}return found}"""
findings=[]; coverage=collections.Counter();errors=[];modalCoverage=collections.Counter();network=[];qrResponses=[]
def refs(s):
 if 'url(' in s:return [m.strip('"\' ') for m in re.findall(r'url\(([^)]+)\)',s)]
 return [s]
try:
 while True:
  line=PROC.stdout.readline()
  if not line:raise RuntimeError('runtime unavailable')
  if line.startswith('URL='):
   port=line.strip().split('=')[1];URL='http://127.0.0.1:'+port;LAN_URL='http://192.168.60.10:'+port;break
 cases=json.loads(subprocess.check_output(['node','rebrand-fixtures.mjs'],cwd=ROOT,text=True))
 ballots=json.loads(subprocess.check_output(['node','scene-ballot-fixtures.mjs'],cwd=ROOT,text=True))
 powers=json.loads(subprocess.check_output(['node','tv-ability-fixtures.mjs'],cwd=ROOT,text=True))
 # Full phases across the complete family/adult × neutral/winter matrix,
 # plus both vote modes and concentrated 15-vote piles.
 batches=[*cases,*[c for c in ballots if c['campVotes'] and (not QUICK or not c['winter'])]]
 if QUICK:batches=[c for c in batches if c.get('audience')=='family' and not c['winter']]
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=CHROME,args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
  for role,w,h in [('tv',1280,720),('phone',390,844)]:
   p=b.new_page(viewport={'width':w,'height':h},reduced_motion='reduce')
   p.add_init_script("(()=>{const orig=setInterval;window.setInterval=function(f,ms,...a){return ms===550?0:orig.call(this,f,ms,...a)}})()")
   state={};key=[]
   p.on('pageerror',lambda e:errors.append({'key':key[:],'error':str(e)}))
   p.on('response',lambda r:qrResponses.append({'key':key[:],'status':r.status,'type':r.headers.get('content-type'),'url':r.url}) if allowed(r.url) and '/qr' in r.url else None)
   p.on('request',lambda r:network.append({'key':key[:],'url':r.url,'kind':r.resource_type}) if blocked(r.url,r.resource_type) else None)
   p.route('**/api*',lambda route:route.fulfill(status=200,content_type='application/json',body=json.dumps(state,ensure_ascii=False)) if route.request.method=='GET' else route.fulfill(status=403))
   def feed(s):
    now=int(time.time()*1000);state.clear();state.update(s);state.update(urls=[LAN_URL] if role=='tv' else [],clock=now,serverNow=now,audioSettings={'muted':True,'master':95,'music':80,'ambience':0,'sfx':100,'voice':100})
    if state.get('deadline'):state['deadline']=now+20000
    if p.url=='about:blank':
     p.goto(URL+('/tv' if role=='tv' else '/'));p.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp")
    p.evaluate('d=>{v=d;render(false)}',state)
   def audit(where):
    coverage[where]+=1
    for hit in p.evaluate(METRIC):
     urls=refs(hit['value'])
     bad=[u for u in urls if not allowed(u)]
     if bad:findings.append({'key':key[:],'where':where,'refs':bad,**hit})
   def close():
    if p.locator('dialog[open]').count():
     p.locator('dialog[open] [data-key=close]').first.click()
   def modal_action(k):
    close()
    controls=p.locator('main button[data-key="'+k+'"]:visible:not(:disabled)')
    if not controls.count():return False
    controls.first.click()
    p.locator('dialog[open]').wait_for(timeout=2000)
    modalCoverage[k]+=1;audit('modal-'+k)
    if k=='host':
     for sub in ('settings','manage','stories'):
      el=p.locator('dialog[open] button[data-key="'+sub+'"]:visible:not(:disabled)')
      if el.count():
       el.first.click();modalCoverage[sub]+=1;audit('modal-'+sub);close()
       controls.first.click()
    if k=='profile-edit':
     el=p.locator('dialog[open] button[data-key^=profile-av]:visible:not(:disabled)')
     if el.count():el.last.click();modalCoverage['profile-avatar']+=1;audit('modal-profile-avatar')
    if k=='hand':
     el=p.locator('dialog[open] button[data-key^="ability"]:visible:not(:disabled)')
     if el.count():
      el.first.click();modalCoverage['ability-confirm']+=1;audit('modal-ability-confirm')
    close();return True
   for c in batches:
    for st in c['states']:
     if QUICK and st['tag'] not in ('lobby-ready','intro-catastrophe','intro-shelter','intro-briefing','round-1','reveal-choose-1','reveal-announce-1','discussion-1','vote-3','threat','final','vote-partial','runoff-concentrated'):continue
     for actual in [role]+(['phoneHost'] if role=='phone' and st['phoneId']!=st['hostId'] and st['tag'] in ('lobby-ready','discussion-1','vote-3','final') else []):
      key[:]=[role,actual,c['n'],c['winter'],c.get('audience'),c.get('anonymousVote'),st['tag']]
      close();feed(st[actual]);audit('phase')
      if role=='phone':
       tag=st['tag']
       if tag=='lobby-ready':
        if actual==role:
         guest={**st[actual],'mine':None,'me':None};guest.pop('me',None);feed(guest);audit('guest-join');feed(st[actual])
        for k in ('profile-edit','host','help','settings','manage','stories'):modal_action(k)
       if tag in ('intro-briefing','reveal-choose-1','discussion-1','vote-3','threat','final','runoff-concentrated'):
        for k in ('hand','list','info','journal','impression','resources','host'):modal_action(k)
       if tag=='reveal-choose-1':
        el=p.locator('main button[data-key^="reveal:"]:visible:not(:disabled)')
        if el.count():el.first.click();modalCoverage['reveal-confirm']+=1;audit('modal-reveal-confirm');close()
       if tag=='final':
        el=p.locator('main button[data-key^="support-plan:"]:visible:not(:disabled)')
        if el.count():el.first.click();modalCoverage['plan-confirm']+=1;audit('modal-plan-confirm');close()
       if tag in ('vote-3','vote-partial'):
        el=p.locator('main button[data-key^="vote:"]:visible:not(:disabled)')
        if el.count():el.first.click();modalCoverage['vote-confirm']+=1;audit('modal-vote-confirm');close()
    print(role,'n',c['n'],'winter',c['winter'],'audience',c.get('audience'),'mode',c.get('anonymousVote'),'phase checks',coverage['phase'],'graphics',len(findings)+len(network),flush=True)
   if role=='tv' and not QUICK:
    for i,c in enumerate(powers['cases']):
     key[:]=['tv','special',c['n'],c['kind']];feed(c['after']);audit('ability-effect')
    for tag in ('before','after','paused','resumed'):
     key[:]=['tv','queue',tag];feed(powers['queue'][tag]);audit('ability-queue')
   p.close()
  b.close()
except Exception as ex:
 errors.append({'key':key[:] if 'key' in locals() else [],'error':str(ex)})
 raise
finally:
 PROC.terminate();PROC.wait(timeout=10)
 summary={'checks':dict(coverage),'modals':dict(modalCoverage),'findingCount':len(findings),'networkCount':len(network),'findings':findings,'network':network,'errors':errors,'qrResponses':qrResponses}
 OUT.write_text(json.dumps(summary,ensure_ascii=False,indent=2))
 print('checks',dict(coverage),'modals',dict(modalCoverage),'findings',len(findings),'network',len(network),'errors',len(errors))
 unique=collections.Counter(x for f in findings for x in f['refs']);print('Graphics computed:',unique.most_common(30))
 print('Graphics requests:',collections.Counter(r['url'].split('/')[-1] for r in network).most_common(30))
 if errors:print('Page errors:',errors[:8])
if not OBSERVE:
 assert coverage['phase']>30 and coverage['guest-join']>0,coverage
 if not QUICK:assert coverage['ability-effect']==94 and coverage['ability-queue']==4,coverage
 for required in ('profile-edit','settings','hand','list','info','journal','ability-confirm','reveal-confirm','vote-confirm'):
  assert modalCoverage[required]>0,(required,modalCoverage)
 assert qrResponses and all(x['status']==200 and x['type']=='image/svg+xml' for x in qrResponses),qrResponses
if errors or (not OBSERVE and (findings or network)):raise SystemExit(1)
