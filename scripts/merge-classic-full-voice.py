#!/usr/bin/env python3
"""Merge the verified original 40-clip bank with exactly matching extended cues."""
from pathlib import Path
import argparse,hashlib,json,math,re,shutil,subprocess
ROOT=Path(__file__).resolve().parents[1]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def strsha(s):return hashlib.sha256(s.encode()).hexdigest()
def probe(p):
 return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(p)],text=True))
def check_speech(p):
 # Detect accidental empty/silent render; does not claim subjective accuracy.
 log=subprocess.run(['ffmpeg','-hide_banner','-i',str(p),'-af','volumedetect','-f','null','-'],capture_output=True,text=True,check=True).stderr
 mean=re.search(r'mean_volume: (-?[\d.]+) dB',log)
 assert mean and float(mean.group(1))>-45,(p,'silent audio')
 return float(mean.group(1))
def main():
 a=argparse.ArgumentParser()
 a.add_argument('--base',required=True,type=Path);a.add_argument('--ext',required=True,type=Path);a.add_argument('--out',required=True,type=Path)
 a=a.parse_args()
 base_plan=json.loads((ROOT/'narration/classic-voice-lines.json').read_text())
 ext_plan=json.loads((ROOT/'narration/classic-voice-extension-lines.json').read_text())
 assert base_plan['voices']==ext_plan['voices']
 expected={**{'classic-'+c['id']:{**c,'id':'classic-'+c['id']} for c in base_plan['lines']},**{x['id']:x for x in ext_plan['lines']}}
 assert len(expected)==192
 base=json.loads((a.base/'manifest.json').read_text())
 assert base['model_license']=='Apache-2.0' and base['language']=='Russian'
 assert base['license_sha256']==sha(ROOT/'licenses/Qwen-Apache-2.0.txt')
 models=base['models']
 refs={r['speaker']:r for r in base['references']}
 assert set(refs)==set(base_plan['voices']) and len(refs)==5
 assert len({r['sha256'] for r in refs.values()})==5,'Duplicate synthetic reference'
 assert len(base['clips'])==40
 a.out.mkdir(parents=True,exist_ok=True)
 clips={};levels=[]
 def add(clip,folder,id):
  assert id in expected and id not in clips
  for k in ['host','cue','text']:
   assert clip[k]==expected[id][k],(id,k)
  assert clip['text_sha256']==strsha(clip['text'])
  spoken=clip.get('spoken',clip['text'])
  if 'spoken_sha256' in clip:assert clip['spoken_sha256']==strsha(spoken)
  p=folder/clip['file']
  assert p.name in {id+'.ogg',id.removeprefix('classic-')+'.ogg'} and p.read_bytes()[:4]==b'OggS'
  assert sha(p)==clip['sha256']
  d=probe(p);assert math.isfinite(d) and abs(d-clip['seconds'])<.010 and d>.35
  levels.append(check_speech(p))
  dest=a.out/p.name;assert not dest.exists();shutil.copyfile(p,dest)
  clips[id]={k:v for k,v in clip.items() if k not in ['id','kind']}
 for c in base['clips']:add(c,a.base,'classic-'+c['id'])
 dirs=sorted(a.ext.glob('classic-ext-*'))
 assert len(dirs)==10,dirs
 for folder in dirs:
  m=json.loads((folder/'manifest.json').read_text())
  assert m['models']==models and m['model_license']=='Apache-2.0'
  assert m['license_sha256']==base['license_sha256']
  ref=m['references'][0];host=ref['speaker'];known=refs[host]
  for k in ['sha256','text_sha256','design_sha256','speaker']:
   assert ref[k]==known[k],(folder,k)
  assert sha(folder/ref['file'])==known['sha256']
  for c in m['clips']:
   assert c['host']==host
   add(c,folder,c['id'])
 assert set(clips)==set(expected),(set(expected)-set(clips),set(clips)-set(expected))
 assert len({c['sha256'] for c in clips.values()})==len(clips),'Identical byte renders across distinct cues'
 shutil.copyfile(ROOT/'licenses/Qwen-Apache-2.0.txt',a.out/'Qwen-Apache-2.0.txt')
 manifest={'version':1,'language':'Russian','models':models,'model_license':'Apache-2.0','model_license_file':'Qwen-Apache-2.0.txt','license_sha256':base['license_sha256'],'audio_provenance':base['audio_provenance'],'references':list(refs.values()),'clips':clips}
 (a.out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n','utf-8')
 print('Verified',len(clips),'distinct cues; five unchanged synthetic voices;',round(sum(c['seconds'] for c in clips.values()),1),'seconds. Non-silent mean dB',min(levels),'to',max(levels),'; all hashes and exact cue texts match.')
if __name__=='__main__':main()
