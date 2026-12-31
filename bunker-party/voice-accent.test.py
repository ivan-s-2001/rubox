import importlib.util
from pathlib import Path
import unittest
p=Path(__file__).with_name('voice-accent.py')
spec=importlib.util.spec_from_file_location('accent',p);a=importlib.util.module_from_spec(spec);spec.loader.exec_module(a)
class Accents(unittest.TestCase):
 def test_marks(self):
  for tagged,expected in [('м+ука','му́ка'),('мук+а','мука́'),('з+амок','за́мок'),('зам+ок','замо́к'),('+атлас','а́тлас'),('Б+ункер','Бу́нкер')]:
   self.assertEqual(a.plus_to_acute(tagged),expected)
  self.assertEqual(a.plus_to_acute('18+; 2+2; + 5; все и всё.'),'18+; 2+2; + 5; все и всё.')
  self.assertEqual(a.reviewed_stress('за́мок и замо́к.'),'за́мок и замо́к.')
  self.assertRaises(ValueError,a.validate_marks,'м́ука')
  self.assertRaises(ValueError,a.validate_marks,'му́ка́')
  self.assertRaises(ValueError,a.validate_marks,'[[zˈamək]]')
 def test_exact_context(self):
  self.assertEqual(a.reviewed_stress('Мука для выпечки.'),'Мука́ для выпечки.')
  self.assertEqual(a.reviewed_stress('Вдали стоял замок.'),'Вдали стоял за́мок.')
  self.assertEqual(a.reviewed_stress('Замок и мука.'),'Замок и мука.')
  self.assertEqual(a.reviewed_stress('Электрощитовая и полевой атлас с картами.'),'Электрощитова́я и полево́й а́тлас с картами.')
 def test_review(self):
  r=a.review_candidate('На воротах висел замок.','на вор+отах вис+ел зам+ок.')
  self.assertEqual(r['status'],'review-stress')
  self.assertEqual(r['original'],'На воротах висел замок.')
  self.assertEqual(r['candidate'],'На воро́тах висе́л замо́к.')
  self.assertEqual(a.review_candidate('Все на местах.','Всё на местах.')['status'],'review-wording')
  self.assertEqual(a.review_candidate('Десять лет.','Десять лёт.')['status'],'review-wording')
  self.assertRaises(ValueError,a.approved_override,'Все на местах.','Всё на местах.')
  self.assertEqual(a.approved_override('Все на местах.','Все́ на места́х.'),'Все́ на места́х.')
  self.assertEqual(a.approved_override('Все готово.','Всё готово.',allow_yo=True),'Всё готово.')
if __name__=='__main__':unittest.main()
