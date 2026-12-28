#!/usr/bin/env python3
"""Verify independently generated original host cues and package the exact runtime bank."""
from pathlib import Path
import argparse,hashlib,json,math,shutil,subprocess
ROOT=Path(__file__).resolve().parents[1]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def duration(p):return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(p)],text=True))
def main():
 a=argparse.ArgumentParser()
 a.add_argument('--input',required=True,type=Path)
 a.add_argument('--out',required=True,type=Path)
 a=a.parse_args()
 plan=json.loads((ROOT/'narration/classic-voice-lines.json').read_text())
 expected={x['id']:x for x in plan['lines']}
 assert len(expected)==40
 clips=[];references=[];models=None;seen=set()
 for host,voice in plan['voices'].items():
  root=a.input/('classic-voice-'+host)
  doc=json.loads((root/'manifest.json').read_text())
  assert doc['model_license']=='Apache-2.0' and doc['language']=='Russian'
  if models is None:models=doc['models']
  assert models==doc['models']
  assert len(doc['references'])==1 and doc['references'][0]['speaker']==host
  ref=doc['references'][0];p=root/ref['file']
  assert sha(p)==ref['sha256']
  assert hashlib.sha256(voice['reference'].encode()).hexdigest()==ref['text_sha256']
  assert hashlib.sha256(voice['description'].encode()).hexdigest()==ref['design_sha256']
  assert doc['license_sha256']==sha(ROOT/'licenses/Qwen-Apache-2.0.txt')
  references.append({k:v for k,v in ref.items() if k!='file'})
  assert len(doc['clips'])==8
  for c in doc['clips']:
   id=c['id'];assert id in expected and id not in seen and c['host']==host,(host,id)
   assert all(c[k]==v for k,v in expected[id].items()),id
   p=root/c['file'];assert p.name==id+'.ogg' and p.read_bytes()[:4]==b'OggS'
   d=duration(p);assert math.isfinite(d) and abs(d-c['seconds'])<.010 and d>.35
   assert sha(p)==c['sha256'];assert hashlib.sha256(c['text'].encode()).hexdigest()==c['text_sha256']
   dest=a.out/p.name;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(p,dest)
   clips.append(c);seen.add(id)
 assert seen==set(expected)
 a.out.mkdir(parents=True,exist_ok=True)
 shutil.copyfile(ROOT/'licenses/Qwen-Apache-2.0.txt',a.out/'Qwen-Apache-2.0.txt')
 bank={'schema':1,'language':'Russian','models':models,'model_license':'Apache-2.0','model_license_file':'Qwen-Apache-2.0.txt','license_sha256':sha(a.out/'Qwen-Apache-2.0.txt'),'audio_provenance':'Original synthesized fictional character performances; generated synthetic reference voices and original Russian text; no human voice recordings.','references':references,'clips':clips}
 (a.out/'manifest.json').write_text(json.dumps(bank,ensure_ascii=False,indent=2)+'\n','utf-8')
 print('Verified',len(clips),'distinct cues;',len(references),'original voices;',round(sum(c['seconds'] for c in clips),1),'seconds; all SHA256 and durations match.')
if __name__=='__main__':main()
