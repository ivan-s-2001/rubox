"""Offline structural validation tests; real worker smoke separately runs in CI."""
import array,hashlib,importlib.util,io,json,math,tempfile,unittest,wave
from pathlib import Path
spec=importlib.util.spec_from_file_location('renderer',Path(__file__).with_name('render-duty-bank.py'));r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r)
def wav(amplitude=2500,rate=24000,n=24000):
 buffer=io.BytesIO();pcm=array.array('h',(int(amplitude*math.sin(2*math.pi*i*190/rate)) for i in range(n)))
 with wave.open(buffer,'wb') as w:w.setparams((1,2,rate,n,'NONE','not compressed'));w.writeframes(pcm.tobytes())
 return buffer.getvalue()
class Checks(unittest.TestCase):
 def test_valid(self):self.assertEqual(r.inspect_pcm(wav(),'Проверка записи.')['rate'],24000)
 def test_reject(self):
  for data in [wav(0),wav(32767),wav()[:-10],wav(n=100)]:
   with self.assertRaises((ValueError,wave.Error)):r.inspect_pcm(data,'Проверка записи.')
 def test_cache(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);text='Проверка записи.';key=r.sha(text.encode());data=wav();meta=r.inspect_pcm(data,text);(p/(key+'.wav')).write_bytes(data);(p/(key+'.json')).write_text(json.dumps({'identity':'one','attempt':1,**meta}));entry={'id':key,'text':text}
   self.assertEqual(r.get_cached(p,entry,'one'),{**meta,'attempt':1});self.assertIsNone(r.get_cached(p,entry,'two'));(p/(key+'.wav')).write_bytes(data[:-2]);self.assertIsNone(r.get_cached(p,entry,'one'))
 def test_plan(self):
  text='Проверка записи.';id=r.sha(text.encode());p={'renders':[{'id':id,'text':text}],'segments':[{'id':id,'text':text,'renderText':text,'audioId':id,'pauseMs':120}]}
  with tempfile.TemporaryDirectory() as d:
   f=Path(d)/'plan.json';f.write_text(json.dumps(p));self.assertEqual(r.validate_plan(f),p);p['segments'][0]['audioId']='x';f.write_text(json.dumps(p));self.assertRaises(ValueError,r.validate_plan,f)
 def test_retry_and_merge(self):
  import argparse,base64
  with tempfile.TemporaryDirectory() as d:
   root=Path(d);model=root/'model';model.mkdir();(model/'model.safetensors').write_bytes(b'x');(model/'speech_tokenizer').mkdir();(model/'speech_tokenizer/model.safetensors').write_bytes(b'x')
   text='Проверка записи.';stressed='Прове́рка за́писи.';key=r.sha(text.encode());entry={'id':key,'text':text,'stressInput':stressed,'stressInputSha256':r.sha(stressed.encode())};plan={'renders':[entry],'segments':[{'id':key,'text':text,'renderText':text,'audioId':key,'pauseMs':120}]};file=root/'plan.json';file.write_text(json.dumps(plan))
   trace=root/'attempts.txt';worker=root/'worker.py';good=base64.b64encode(wav()).decode();silence=base64.b64encode(wav(0)).decode()
   worker.write_text('import json,sys\nfrom pathlib import Path\nprint(json.dumps({"type":"ready","protocol":1}),flush=True)\nfor ln in sys.stdin:\n q=json.loads(ln);a=q["settings"]["attempt"];assert q["text"]=='+repr(stressed)+' and q["id"]=='+repr(key)+'\n with Path('+repr(str(trace))+').open("a") as f:f.write(str(a))\n if a==0:r={"type":"speech","id":q["id"],"ok":False}\n else:r={"type":"speech","id":q["id"],"ok":True,"wav":'+repr(silence)+' if a==1 else '+repr(good)+'}\n print(json.dumps(r),flush=True)\n')
   out=root/'qwen-shard-0';args=argparse.Namespace(plan=file,out=out,models=model,reference_dir=Path(__file__).with_name('content')/'voice-reference',dtype='bf16',worker=worker,deps='fixture',shard=0,shards=1)
   r.run(args);self.assertEqual(trace.read_text(),'012');self.assertEqual(json.loads((out/'shard.json').read_text())['clips'][0]['attempt'],2)
   r.run(args);self.assertEqual(trace.read_text(),'012')
   merged=root/'merged';r.merge(argparse.Namespace(plan=file,input=root,out=merged,shards=1));self.assertEqual(json.loads((merged/'render-report.json').read_text())['clipAttempts'][key],2)
if __name__=='__main__':unittest.main()
