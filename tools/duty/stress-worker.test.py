import importlib.util,unittest,json,tempfile
from pathlib import Path
spec=importlib.util.spec_from_file_location('stress_worker',Path(__file__).with_name('stress-worker.py'));w=importlib.util.module_from_spec(spec);spec.loader.exec_module(w)
class StressTest(unittest.TestCase):
 def test_align(self):
  self.assertEqual(w.lower_titles('На Двери ИИ Ёжик.'),'на двери ИИ ёжик.')
  self.assertEqual(w.transfer_stress('На двери висит замок.', 'на двер+и вис+ит зам+ок.'),'На двери́ виси́т замо́к.')
  self.assertEqual(w.transfer_stress('Елка, Ёжик.','+ёлка, +ёжик.'),'Ё́лка, Ё́жик.')
  with self.assertRaises(ValueError):w.transfer_stress('Дверь.','Дверь!')
  with self.assertRaises(ValueError):w.manual('Замок.','За́мак.')
 def test_reviewable_input_and_seed(self):
  a='Замок.';b='Голосование открыто.'
  plan={'segments':[{'renderText':s,'audioId':w.sha(s)} for s in (a,b,a)]}
  cfg={'seed':42}
  p=w.inputs(plan,{a:'Замо́к.'},cfg,lambda x:'голосов+ание откр+ыто.')
  self.assertEqual(len(p),2);self.assertEqual(p[0]['source'],'manual');self.assertEqual(p[1]['source'],'ruaccent')
  self.assertEqual(p[1]['stressInput'],'Голосова́ние откры́то.')
  w.verify_entries({'plan':plan},{'config':cfg,'entries':p})
  p[1]['seed']+=1
  with self.assertRaises(ValueError):w.verify_entries({'plan':plan},{'config':cfg,'entries':p})
 def test_prepared_spoken_text(self):
  original="Убежище рассчитано на два из пяти участников."
  speech="Убежище рассчитано на двоих из пяти участников."
  marked="Убе́жище рассчи́тано на двои́х из пяти́ уча́стников."
  aid=w.sha(original);plan={'segments':[{'renderText':original,'audioId':aid}]};cfg={'seed':42}
  ov={'speech':{original:speech},'prepared':{aid:marked}}
  p=w.inputs(plan,{original:marked},cfg,lambda _:self.fail('No reannotation'),ov['speech'],ov['prepared'])
  self.assertEqual(p[0]['speechText'],speech)
  w.verify_entries({'plan':plan},{'config':cfg,'entries':p},ov)
  p[0]['speechText']=original
  with self.assertRaises(ValueError):w.verify_entries({'plan':plan},{'config':cfg,'entries':p},ov)
if __name__=='__main__':unittest.main()
