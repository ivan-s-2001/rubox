import importlib.util, unittest
from pathlib import Path
spec=importlib.util.spec_from_file_location("worker",Path(__file__).with_name("qwen-duty-worker.py"))
w=importlib.util.module_from_spec(spec);spec.loader.exec_module(w)
class Worker(unittest.TestCase):
 def test_seed_raw_id(self):
  aid=w.sha("Дежурный на связи.")
  req={"type":"speak","id":aid,"text":"Дежу́рный на свя́зи.","settings":{"profile":"A-dry-slower"}}
  self.assertEqual(w.check_request(req),(aid,req["text"],w.seed_for(aid)))
  req["settings"]={"audioId":aid};self.assertEqual(w.check_request(req)[2],w.seed_for(aid))
 def test_reject(self):
  for x in ["3 года.", "З+амок.", "[[ raw ]]", "м́ука"]:
   with self.assertRaises(ValueError):w.check_request({"type":"speak","id":"a","text":x,"settings":{}})
  with self.assertRaises(ValueError):w.check_request({"type":"speak","id":"a","text":"Текст.","settings":{"profile":"other"}})
 def test_bounded_attempts(self):
  aid=w.sha("Текст.");base={"type":"speak","id":aid,"text":"Те́кст."}
  seeds=[]
  for i in range(3):
   r={**base,"settings":{"profile":w.PROFILE,"attempt":i}}
   seeds.append(w.check_request(r)[2])
   self.assertEqual(w.check_request(r)[2],(w.seed_for(aid)+i*0x9E3779B9)&0xffffffff)
  self.assertEqual(len(set(seeds)),3)
  for attempt in [-1,3,True,"1",1.5]:
   with self.assertRaises(ValueError):w.check_request({**base,"settings":{"attempt":attempt}})
 def test_cpu_dtype(self):
  class CPU:
   _is_avx512_bf16_supported=lambda self:False
  class Torch:
   cpu=CPU();float32="fp32";bfloat16="bf16"
  self.assertEqual(w.choose_dtype(Torch(),"cpu","auto"),"fp32")
  with self.assertRaises(ValueError):w.choose_dtype(Torch(),"cpu","bf16")
  Torch.cpu._is_avx512_bf16_supported=lambda:True
  self.assertEqual(w.choose_dtype(Torch(),"cpu","auto"),"bf16")
if __name__=="__main__":unittest.main()
