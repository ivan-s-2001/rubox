"""Browser contract regression for expanded ability target tuples (fixture transport).
Uses real renderer and a real projected party; only ability options/receipt are
controlled test data so duplicate categories and stale targets are deterministic.
LAN and effect rules are separately exercised by phone-actions and engine tests.
"""
import copy,json,os,subprocess,time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent
SCRIPT="import {startServer} from './runtime.mjs';const s=await startServer({port:0,root:process.cwd()+'/public',voiceConfig:null,narratorSelector:null});console.log('URL='+s.port);process.on('SIGTERM',()=>s.close());"
proc=subprocess.Popen(['node','--input-type=module','-e',SCRIPT],cwd=ROOT,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True)
try:
 while True:
  line=proc.stdout.readline()
  if not line:raise RuntimeError('runtime unavailable')
  if line.startswith('URL='):url='http://127.0.0.1:'+line.strip().split('=')[1];break
 parties=json.loads(subprocess.check_output(['node','rebrand-fixtures.mjs'],cwd=ROOT,text=True))
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('QA_CHROME'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
  for n,w,h in [(5,320,568),(16,390,844)]:
   party=next(x for x in parties if x['n']==n and x['audience']=='family')
   baseline=copy.deepcopy(next(x['phoneHost'] for x in party['states'] if x['tag']=='discussion-1'))
   mine=baseline['mine'];other=[x['id'] for x in baseline['players'] if x['id']!=mine];target=other[-1]
   options=[{'targetId':i,'categoryId':'inventory','cardId':f'public:{i}:{j}','label':f'Предмет {j}'} for i in other for j in (1,2)]
   chosen=options[-1]
   ability={'id':'fixture-select','kind':'peekOther','title':'Выбор предмета','description':'Только доступные варианты.','canUse':True,'used':False,'pending':False,'timing':'now','options':options}
   baseline['me'].update(abilities=[ability,{'id':'no-target','kind':'discoverNext','title':'Недоступная карта','description':'Нет законных целей.','canUse':True,'used':False,'pending':False,'options':[],'notice':'Сейчас недоступна.'}]); baseline['stamp']='fixture-start'
   state=copy.deepcopy(baseline);commands=[];errors=[];p=b.new_page(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,reduced_motion='reduce')
   p.on('pageerror',lambda e:errors.append(str(e)))
   p.add_init_script("(()=>{const orig=setInterval;window.setInterval=function(f,ms,...a){return ms===550?0:orig.call(this,f,ms,...a)}})()")
   def route(r):
    if r.request.method=='POST':commands.append(r.request.post_data_json)
    r.fulfill(status=200,content_type='application/json',body=json.dumps(state,ensure_ascii=False))
   p.route('**/api*',route);p.goto(url);p.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp==='fixture-start'")
   def click(key):p.locator(f'[data-key="{key}"]:visible').first.click(timeout=5000)
   def feed(data):
    state.clear();state.update(copy.deepcopy(data));p.evaluate('d=>{v=d;render(false)}',state)
   click('hand');sel=p.locator('#power-fixture-select');assert sel.locator('option').count()==len(options)
   assert sel.locator('optgroup').count()==(len(other) if len(options)>12 else 0)
   assert p.locator('[data-key="ability:no-target"]').count()==0
   key=json.dumps([chosen['targetId'],chosen['categoryId'],chosen['cardId']],separators=(',',':'))
   sel.select_option(key);click('ability:fixture-select');assert 'Предмет 2' in p.locator('.phone-power-confirm-target').inner_text();click('action-cancel');assert sel.input_value()==key
   # Selecting the second of two items in the same category must submit its exact ID.
   click('ability:fixture-select');click('action-confirm');p.wait_for_timeout(200)
   assert commands[-1]['cardId']==chosen['cardId'] and commands[-1]['targetId']==target and commands[-1]['categoryId']=='inventory',commands
   # Stale option disappearing while the hand is open does not substitute another.
   click('hand');sel.select_option(key)
   stale=copy.deepcopy(state);stale['stamp']='fixture-stale';stale['me']['abilities'][0]['options']=options[:-1]
   # Explicit snapshot/mount exercises the same polling refresh path.
   p.evaluate('d=>{const snap=phoneHandSnapshot();v=d;render(false);openPhoneHand(snap)}',stale);state.clear();state.update(stale)
   assert sel.input_value()==''; before=len(commands);click('ability:fixture-select');assert len(commands)==before
   # Assert private diff by card ID, with 0 -> 2 and 2 -> 0 inventory cards.
   old=copy.deepcopy(state);old['me']['cards']=[c for c in old['me']['cards'] if c['categoryId']!='inventory'];old['abilityEvents']=[]
   new=copy.deepcopy(old);orig=next(c for c in baseline['me']['cards'] if c['categoryId']=='inventory')
   new['me']['cards'] += [{**orig,'id':'private-a','text':'Первый предмет','revealed':False},{**orig,'id':'private-b','text':'Второй предмет','revealed':False}]
   new['abilityEvents']=[{'id':'receipt1','playerId':mine,'title':'Изменения','kind':'privateChange','round':new['round']}]
   report=p.evaluate('([a,b])=>{v=b;rememberPrivateAbility(a,b);return {html:phonePrivateAbility(),count:phoneAbilityReceipt.changed.length}}',[old,new]);assert report['count']==2 and 'Первый предмет' in report['html'] and 'Второй предмет' in report['html']
   removed=copy.deepcopy(old);removed['abilityEvents']=[*new['abilityEvents'],{'id':'receipt2','playerId':mine,'title':'Изменения','kind':'privateChange','round':new['round']}]
   report=p.evaluate('([a,b])=>{v=b;rememberPrivateAbility(a,b);return {html:phonePrivateAbility(),count:phoneAbilityReceipt.changed.length}}',[new,removed]);assert report['count']==2 and report['html'].count('Карта выбыла')==2
   # Gift/queue cancel must be visible only in this phone's private receipt.
   gift=copy.deepcopy(old);gift['me']['abilities'][0]['pending']={'sequence':1};gift['abilityEvents']=[]
   gift_after=copy.deepcopy(gift);gift_after['me']['abilities'][0].update(pending=False,used=True,notice='Отменено другим участником.');gift_after['me']['abilities'].append({'id':'gift-private','title':'Секретное распоряжение','description':'Только владельцу','kind':'discoverNext'});gift_after['abilityEvents']=[{'id':'receipt3','playerId':other[0],'title':'Закрытое распоряжение','kind':'privateChange','round':gift['round']}]
   report=p.evaluate('([a,b])=>{v=b;rememberPrivateAbility(a,b);return phonePrivateAbility()}',[gift,gift_after]);assert 'Секретное распоряжение' in report and 'Отменено другим участником' in report
   # Public ban state suppresses the vote action and gives its owner a clear reason.
   vote=copy.deepcopy(next(x['phoneHost'] for x in party['states'] if x['tag'].startswith('vote-')));vote['me']['canVote']=False;vote['voteConstraints']={'bannedIds':[vote['mine']]};vote['stamp']='fixture-banned';feed(vote);assert 'бюллетень заблокирован спецкартой' in p.locator('main').inner_text();assert not p.locator('main button[data-key^="vote:"]:visible:not(:disabled)').count()
   queued=copy.deepcopy(vote);queued['paused']=True;queued['me']['abilities']=[{**ability,'pending':True,'timing':'queued','used':False,'canUse':False,'options':[]}]
   feed(queued);p.evaluate('()=>openPhoneHand()');assert p.locator('[data-key="cancel-ability:fixture-select"]').is_disabled()
   assert p.get_by_text('Игра на паузе. Отменить можно после её снятия.',exact=True).count()
   queued['paused']=False;queued['me']['alive']=False;feed(queued);p.evaluate('()=>openPhoneHand()');assert p.locator('[data-key="cancel-ability:fixture-select"]').is_disabled()
   assert p.evaluate('document.documentElement.scrollWidth')<=w and not errors,errors
   print(f'PASS {n} @ {w}: target triples, grouped server choices, private exact selection receipt, stale unavailable, duplicate categories',flush=True)
   p.close()
  b.close()
finally:
 proc.terminate();proc.wait(timeout=10)
