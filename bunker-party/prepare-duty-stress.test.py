import importlib.util,unittest,hashlib
from pathlib import Path
spec=importlib.util.spec_from_file_location("prep",Path(__file__).with_name("prepare-duty-stress.py"))
p=importlib.util.module_from_spec(spec);spec.loader.exec_module(p)
def fixture(text):
 aid=p.sha(text)
 return {"version":1,"renders":[{"id":aid,"text":text}],"segments":[{"id":aid,"text":text,"renderText":text,"audioId":aid}]}
class Tests(unittest.TestCase):
 def test_safe(self):
  x="Все десять лет. Замок."
  def analyze(_):
   return [{"start":0,"end":3,"out":"всё","source":"homograph","prob":.99},
    {"start":4,"end":10,"out":"д+есять","source":"dict","prob":1.},
    {"start":11,"end":14,"out":"лёт","source":"homograph","prob":.99},
    {"start":16,"end":21,"out":"зам+ок","source":"homograph","prob":.96}]
  plan=p.prepare_plan(fixture(x),analyze);a=plan["renders"][0]
  self.assertEqual(a["stressInput"],"Все де́сять лет. Замо́к.")
  self.assertEqual(a["id"],p.sha(x));self.assertEqual(a["stressInputSha256"],p.sha(a["stressInput"]))
  self.assertEqual(plan["segments"][0]["stressInput"],a["stressInput"])
  self.assertEqual(plan["stressPreparation"]["stats"]["wordingRejected"],2)
 def test_low_confidence(self):
  a=p.prepare_plan(fixture("Замок."),lambda _: [{"start":0,"end":5,"out":"з+амок","prob":.7,"source":"homograph"}])
  self.assertEqual(a["renders"][0]["stressInput"],"Замок.")
  self.assertEqual(a["stressPreparation"]["stats"]["lowConfidence"],1)
 def test_reviewed(self):
  a=p.prepare_plan(fixture("Вдали стоял замок."),lambda _: [{"start":12,"end":17,"out":"зам+ок","prob":.99,"source":"homograph"}])
  self.assertEqual(a["renders"][0]["stressInput"],"Вдали стоял за́мок.")
 def test_reject(self):
  self.assertRaises(ValueError,p.prepare_plan,fixture("3 года."),lambda _:[])
  a=fixture("Текст.");a["renders"][0]["id"]="bad";self.assertRaises(ValueError,p.prepare_plan,a,lambda _:[])
if __name__=="__main__":unittest.main()
