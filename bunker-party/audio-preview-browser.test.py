"""Voice effect controls in actual phone/TV UI, using fixture API and fixed silent WAV."""
import io,json,os,pathlib,subprocess,threading,time,wave
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parent
st=json.loads(subprocess.check_output(['node','rebrand-fixtures.mjs'],cwd=ROOT,text=True))[0]['states']
lobby=next(x for x in st if x['tag']=='lobby-ready')
defaults={'master':95,'voice':85,'music':70,'ambience':20,'sfx':75,'voiceSpace':66,'voiceMetal':45,'voicePresence':40,'voiceTempo':100,'muted':False}
class H(SimpleHTTPRequestHandler):
 def __init__(self,*x,**k):super().__init__(*x,directory=str(ROOT/'public'),**k)
 def do_GET(self):
  if self.path.split('?')[0] in ('/tv','/'):self.path='/index.html'
  return super().do_GET()
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start()
base='http://127.0.0.1:'+str(srv.server_port)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.getenv('QA_CHROME'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
  errors=[];phone=b.new_page(viewport={'width':320,'height':568});tv=b.new_page(viewport={'width':1280,'height':720})
  requests=[];preview_fetches=[];audio=dict(defaults);revision=0;preview_until=0;phase='lobby'
  def current(role):
   d=dict(lobby[role]);d.update(phase=phase,urls=[base],audioSettings=dict(audio),audioPreviewAvailable=True,audioPreviewRevision=revision,audioPreviewUntil=preview_until,audioChannels={'voice':True,'voiceSpace':True,'voiceMetal':True,'voicePresence':True,'voiceTempo':True,'music':True,'ambience':True,'sfx':True},clock=int(time.time()*1000),narrator={'enabled':True,'cue':None},narration={'enabled':True,'state':'caption'})
   return d
  def handler(role):
   def handle(r):
    global revision,preview_until
    if r.request.method=='POST':
     a=r.request.post_data_json;requests.append(a)
     if a['type']=='audio-settings':audio.update(a['value'])
     if a['type']=='audio-preview':revision+=1;preview_until=int(time.time()*1000)+8000
    r.fulfill(status=200,content_type='application/json',body=json.dumps(current(role),ensure_ascii=False))
   return handle
  wav=io.BytesIO()
  with wave.open(wav,'wb') as f:f.setnchannels(1);f.setsampwidth(2);f.setframerate(16000);f.writeframes(b'\x00\x00'*32000)
  tv.route('**/tts-preview',lambda r:(preview_fetches.append(r.request.url),r.fulfill(status=200,content_type='audio/wav',body=wav.getvalue())))
  for pg,role in [(phone,'phoneHost'),(tv,'tv')]:
   pg.route('**/api*',handler(role));pg.on('pageerror',lambda e:errors.append(str(e)));pg.goto(base+('/tv' if role=='tv' else '/'));pg.wait_for_function("()=>typeof v!=='undefined'&&v?.stamp")
  phone.evaluate("()=>{show(settings());modal.dataset.menu='settings'}")
  for key,value in [('voiceSpace','66'),('voiceMetal','45'),('voicePresence','40'),('voiceTempo','100')]:
   loc=phone.locator('input[data-audio-level='+key+']');assert loc.input_value()==value
  phone.locator('[data-key="audio-fx:dry"]').click();phone.wait_for_function("()=>Object.values(v.audioSettings).length>0&&v.audioSettings.voiceSpace===0&&v.audioSettings.voiceMetal===0&&v.audioSettings.voicePresence===0&&v.audioSettings.voiceTempo===0")
  phone.locator('[data-key="audio-fx:default"]').click();phone.wait_for_function("()=>v.audioSettings.voiceSpace===66&&v.audioSettings.voiceMetal===45&&v.audioSettings.voicePresence===40&&v.audioSettings.voiceTempo===100")
  button=phone.locator('[data-key="audio-preview"]');button.click()
  phone.wait_for_function("()=>v.audioPreviewRevision===1")
  assert button.is_disabled()
  tv.wait_for_function("()=>v.audioPreviewRevision===1")
  tv.wait_for_timeout(600)
  assert len(preview_fetches)==1,preview_fetches
  # Live update is coalesced and applied without closing/rebuilding the settings dialog.
  phone.locator('input[data-audio-level=voiceMetal]').evaluate("(e)=>{e.value='72';e.dispatchEvent(new Event('input',{bubbles:true}))}")
  phone.wait_for_function("()=>v.audioSettings.voiceMetal===72")
  assert phone.locator('.voice-fx').count()==1 and phone.locator('dialog').evaluate('(e)=>e.open')
  assert requests[-1]['value']=={'voiceMetal':72}
  tempo=phone.locator('input[data-audio-level=voiceTempo]');assert tempo.get_attribute('aria-label')=='Темп речи'
  tempo.evaluate("(e)=>{e.value='50';e.dispatchEvent(new Event('input',{bubbles:true}))}")
  phone.wait_for_function("()=>v.audioSettings.voiceTempo===50")
  assert requests[-1]['value']=={'voiceTempo':50} and phone.locator('dialog').evaluate('(e)=>e.open')
  assert requests.count(next(a for a in requests if a['type']=='audio-preview'))==1
  assert all(set(a)<= {'type','phaseId','value'} for a in requests)
  assert not errors,errors
  b.close()
finally:srv.shutdown()
print('Voice controls: presets, bounded live updates, fixed single TV preview, retained dialog passed')
