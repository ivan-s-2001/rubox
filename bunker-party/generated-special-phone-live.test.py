"""Real LAN transport + Chromium test for enabled generated specials.
Clones catalog in RAM: no source catalog edits, no activation file writes.
Requires verified generated effects enabled in special-template-validator.mjs.
"""
import json,os,subprocess,time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent
SCRIPT="""import {startServer} from './runtime.mjs';import {loadStudioPack,createActiveStudioRecord} from './content/studio/catalog.mjs';const pack=structuredClone(await loadStudioPack());pack.files['special-cards/templates.json'].mode='generated';const studioRecord=createActiveStudioRecord(pack,{approveFamily:true});const s=await startServer({port:0,root:process.cwd()+'/public',voiceConfig:null,narratorSelector:null,studioRecord});console.log('URL='+s.port);process.on('SIGTERM',()=>s.close());"""
NEW=set(json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {newTemplateEffectIds} from './content/studio/special-template-validator.mjs';console.log(JSON.stringify(newTemplateEffectIds))"],cwd=ROOT,text=True)))
def run(n,w,h,b,require_private=False):
 for attempt in range(5):
  proc=subprocess.Popen(['node','--input-type=module','-e',SCRIPT],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
  clients=[]
  try:
   startup=[]
   while True:
    line=proc.stdout.readline()
    if not line:raise RuntimeError('runtime unavailable:\n'+''.join(startup))
    startup.append(line)
    if line.startswith('URL='):url='http://127.0.0.1:'+line.strip().split('=')[1];break
   H={'X-Screen':'mobile','Origin':url};clients=[b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce') for _ in range(n)]
   def get(i=0):return clients[i].request.get(url+'/api',headers=H).json()
   def act(i,t,**kwargs):
    r=clients[i].request.post(url+'/api',headers=H,data={'type':t,'phaseId':get(i)['phaseId'],**kwargs});assert r.status==200,(i,t,r.status,r.text());return r.json()
   for i in range(n):act(i,'join',avatar=i+1,value='Участник '+str(i+1))
   act(0,'narration',value=False);act(0,'settings',value={'rulesGuide':False,'specialMode':'abilities','storyMode':True,'secret':True});[act(i,'ready',value=True) for i in range(n)];ids=[get(i)['mine'] for i in range(n)];act(0,'start',scenarioId='05')
   found=None
   for tick in range(350):
    g=get();ph=g['phase'];round_=g['round']
    if ph in ('discussion','round') and round_>=1:
     legal=[(i,a,o) for i in range(n) for a in get(i)['me']['abilities'] if a['kind'] in NEW and a['canUse'] and not a.get('pending') and a.get('timing')=='now' for o in a['options'] if (a['kind'].startswith('grantSpecial') if require_private else o.get('cardId'))]
     if legal:
      # Favor exact publicly exposed target, then owner's closed health/phobia.
      found=max(legal,key=lambda x:(x[1]['kind'].startswith(('stealInventory','healOther','removeOther')),len(x[1]['options']),x[0]!=0));break
    if ph in ('final','threat') or round_>4:break
    if ph=='reveal':
     i=ids.index(g['activeId']);own=get(i)['me']
     if g['speakerStage']=='choose':
      cards=[c for c in own['cards'] if not c['revealed'] and (round_!=1 or c['categoryId']=='profession')];priority={'inventory':0,'health':1,'phobia':2};card=min(cards,key=lambda c:priority.get(c['categoryId'],3));act(i,'reveal',cardId=card['id'])
     elif g['speakerStage']=='announcing':act(i,'begin-speech',skipNarration=True)
     else:act(i,'done')
    elif ph=='story-vote':
     for i in range(n):
      s=get(i)
      if s['phase']!='story-vote':break
      if s['me'].get('canStoryVote'):act(i,'story-vote',targetId=next(x['id'] for x in s['story']['ballot']['options'] if x['enabled']))
     if get()['phase']=='story-vote':act(0,'advance',confirm=True)
    elif ph in ('vote','runoff'):
     for i in range(n):
      s=get(i)
      if s['phase']!=ph:break
      if s['me'].get('canVote'):
       target=next((x for x in s['candidates'] if x!=ids[i]),None)
       if target:act(i,'vote',targetId=target)
     if get()['phase']==ph:act(0,'advance',confirm=True)
    else:act(0,'advance',confirm=True,skipNarration=True)
   if not found:print(f'No eligible exact generated target in random deal {attempt+1}, {n} players; retry.',flush=True);continue
   actor,a,option=found;before=get(actor);owner=next((i for i in range(n) if ids[i]==option.get('targetId')),None);target_card=next((c for c in get(owner)['me']['cards'] if c['id']==option.get('cardId')),None) if owner is not None else None
   if require_private:assert owner is not None;old_gift_ids={x['id'] for x in get(owner)['me']['abilities']}
   bad={**option,'cardId':'forged-hidden-target','type':'ability','phaseId':before['phaseId'],'abilityId':a['id'],'confirm':True}
   rejection=clients[actor].request.post(url+'/api',headers=H,data=bad)
   assert rejection.status>=400 or rejection.json().get('error'),rejection.text()
   after_bad=get(actor);assert not next(x for x in after_bad['me']['abilities'] if x['id']==a['id'])['used'] and len(after_bad['abilityEvents'])==len(before['abilityEvents'])
   p=clients[actor].new_page();errors=[];raster=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('request',lambda r:raster.append(r.url) if r.resource_type=='image' and r.url!='data:,' else None);p.goto(url)
   p.wait_for_function('d=>typeof v!=="undefined"&&v?.mine===d.mine&&v?.phaseId===d.phaseId',arg=after_bad)
   p.locator('[data-key=hand]:visible').first.click();sel=p.locator('#power-'+a['id']);key=json.dumps([option.get('targetId'),option.get('categoryId'),option.get('cardId')],separators=(',',':'));sel.select_option(key)
   assert sel.locator('option').count()==len(a['options']);p.locator(f'[data-key="ability:{a["id"]}"]:visible').click();confirm=p.locator('.phone-power-confirm-target');assert confirm.is_visible() and (not option.get('label') or option['label'] in confirm.inner_text())
   p.locator('[data-key=action-cancel]:visible').click();assert sel.input_value()==key;p.locator(f'[data-key="ability:{a["id"]}"]:visible').click()
   with p.expect_response(lambda r:r.url.endswith('/api') and r.request.method=='POST') as event:p.locator('[data-key=action-confirm]:visible').click()
   response=event.value;assert response.status==200,response.text();body=response.json();request=response.request.post_data_json;assert request.get('cardId')==option.get('cardId') and request.get('targetId')==option.get('targetId') and request.get('categoryId')==option.get('categoryId'),request
   latest=get(actor);assert next(x for x in latest['me']['abilities'] if x['id']==a['id'])['used'],latest['me']['abilities'];assert len(latest['abilityEvents'])==len(before['abilityEvents'])+1
   # One new private special is delivered to its actual recipient, never TV or other phones.
   if require_private:
    recipient=get(owner);gifts=[x for x in recipient['me']['abilities'] if x['id'] not in old_gift_ids];assert len(gifts)==1,gifts
    gift_id=gifts[0]['id'];observer=next(i for i in range(n) if i not in (owner,actor));observer_doc=get(observer)
    assert not any(x['id']==gift_id for x in observer_doc['me']['abilities']);event=latest['abilityEvents'][-1];assert gift_id not in json.dumps(event,ensure_ascii=False),event
    tv=clients[observer].request.get(url+'/api',headers={'X-Screen':'tv','Origin':url});assert tv.status==200
    assert gift_id not in json.dumps(tv.json().get('abilityEvents'),ensure_ascii=False)
    assert all(not x.get('abilities') for x in tv.json().get('players',[]))
    # Inspect the real recipient phone after polling/rejoin, not just HTTP payload.
    receiver=p if owner==actor else clients[owner].new_page()
    if owner!=actor:receiver.goto(url)
    receiver.wait_for_function('x=>v?.me?.abilities?.some(a=>a.id===x)',arg=gift_id)
    if not receiver.locator('dialog[open]').count():receiver.locator('[data-key=hand]:visible').first.click()
    assert receiver.locator('.phone-special h3').filter(has_text=gifts[0]['title']).count()>=1
   assert not errors and not raster,(errors,raster);assert p.evaluate('document.documentElement.scrollWidth')<=w
   if os.environ.get('QA_SCREENSHOTS'):p.screenshot(path=str(Path(os.environ['QA_SCREENSHOTS'])/f'generated-special-{n}.png'))
   print(f'PASS {n}@{w}: actual generated {a["kind"]}, exact option tuple, cancel, HTTP forged target rejected, '+('recipient-only gift privacy verified' if require_private else 'public target')+', real action applied.',flush=True);return
  finally:
   for c in clients:c.close()
   if proc.poll() is None:proc.terminate();proc.wait(timeout=10)
 raise AssertionError(f'No legal generated exact target found in five deals at {n} players')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
 for args in [(5,320,568),(16,390,844)]:run(*args,b)
 run(16,390,844,b,require_private=True)
 b.close()
