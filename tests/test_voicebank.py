"""Offline smoke tests: fixtures are silence, never distributed as narration."""
import importlib.util
import json
from pathlib import Path
import tempfile
import subprocess
import unittest
HERE=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('pack',HERE/'scripts/merge-rubox-voice.py');pack=importlib.util.module_from_spec(spec);spec.loader.exec_module(pack)
g=pack.gen
class Verify(unittest.TestCase):
 def test_plan(self):
  p=g.load_plan();self.assertEqual(len(p['lines']),36);self.assertEqual(len(p['voices']),4)
 def test_bank_pack_and_tamper(self):
  with tempfile.TemporaryDirectory() as work:
   root=Path(work)/'input';root.mkdir();out=Path(work)/'bundle'
   sample=Path(work)/'test-only-silent.ogg';refsample=Path(work)/'test-only-silent.wav'
   subprocess.run(['ffmpeg','-hide_banner','-v','error','-f','lavfi','-i','anullsrc=r=24000:cl=mono','-t','0.8','-c:a','libvorbis','-y',str(sample)],check=True)
   subprocess.run(['ffmpeg','-hide_banner','-v','error','-i',str(sample),'-y',str(refsample)],check=True)
   p=g.load_plan()
   for sp,v in p['voices'].items():
    d=root/sp;d.mkdir();(d/'references').mkdir()
    file='references/'+sp+'.wav';(d/file).write_bytes(refsample.read_bytes())
    ref={'speaker':sp,'file':file,'sha256':g.digest(refsample.read_bytes()),'text':v['reference'],'text_sha256':g.digest(v['reference'].encode()),'design_sha256':g.digest(v['description'].encode())}
    clips=[]
    for line in (x for x in p['lines'] if x['speaker']==sp):
     f=d/(line['id']+'.ogg');f.write_bytes(sample.read_bytes())
     clips.append({**line,'part':line.get('part',1),'file':f.name,'sha256':g.digest(f.read_bytes()),'seconds':g.check_clip(f,line['text']),'text_sha256':g.digest(line['text'].encode())})
    (d/'manifest.json').write_text(json.dumps({'models':g.MODELS,'license_sha256':g.digest(g.LICENSE.read_bytes()),'references':[ref],'clips':clips}))
   pack.merge(root,out);merged=json.loads((out/'manifest.json').read_text())
   self.assertEqual(len(merged['clips']),36)
   self.assertEqual([x['part'] for x in merged['cues']['wave']['intro']],[1,2,3])
   target=next((root/'nadya').glob('*.ogg'));target.write_bytes(b'wrong')
   with self.assertRaises(ValueError):pack.merge(root,out)
if __name__=='__main__':unittest.main()
