#!/usr/bin/env python3
"""VoiceDesign -> wholly synthetic reference -> stable clone voice -> mono Ogg Vorbis.

No microphone, human recording, scraped audio, external TTS service or music.
"""
from pathlib import Path
import argparse, gc, hashlib, json, math, re, shutil, subprocess
ROOT=Path(__file__).resolve().parents[1]
BANK=ROOT/'narration/classic-voice-extension-lines.json'
MODELS={
 'design':{'id':'Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign','revision':'adb6d71dada2ab59e5f54add4140dd0605e8a5cf','license':'Apache-2.0'},
 'clone':{'id':'Qwen/Qwen3-TTS-12Hz-1.7B-Base','revision':'fd4b254389122332181a7c3db7f27e918eec64e3','license':'Apache-2.0'}
}
LICENSE=ROOT/'licenses/Qwen-Apache-2.0.txt'
HOSTS=['board','word','popular','closest','quiz']
CUES={'welcome','rules-0','rules-1','rules-2','open','next','reveal','finish'}
def digest(data):return hashlib.sha256(data).hexdigest()
def load_plan():
 plan=json.loads(BANK.read_text('utf-8')); ids=set()
 assert plan['schema']==1 and plan['language']=='Russian'
 assert set(plan['voices'])==set(HOSTS)
 for host in HOSTS:
  group=[x for x in plan['lines'] if x['host']==host]
  assert len(group)>8,(host,len(group))
 for line in plan['lines']:
  assert line['host'] in HOSTS and line['id']=='classic-'+line['host']+'-'+line['cue']
  assert re.fullmatch(r'[a-z0-9-]+',line['id']) and line['id'] not in ids
  assert line['cue'] not in CUES
  assert line['kind']==line['host']
  for text in [line['text'],line.get('spoken',line['text'])]:
   assert 3<=len(text)<=400 and re.search(r'[А-Яа-яЁё]',text),(line['id'],text)
  ids.add(line['id'])
 return plan
def file_seconds(path):
 return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',str(path)],text=True).strip())
def check_clip(path,text):
 assert path.is_file() and path.stat().st_size>500 and path.read_bytes()[:4]==b'OggS',path
 sec=file_seconds(path)
 assert math.isfinite(sec) and .35<sec<max(12,len(text)*.21+4),(path,sec)
 return round(sec,3)
def filter_for(voice):
 # Clear, consistent loudness; individual subtle equalizer curves. The robot
 # has only a restrained band trim, retaining the natural synthetic delivery.
 common='acompressor=threshold=-19dB:ratio=1.6:attack=14:release=100,loudnorm=I=-17:TP=-1.5:LRA=9'
 pre={
 'board':'highpass=f=65,equalizer=f=160:t=q:w=1:g=1,equalizer=f=300:t=q:w=1:g=-1',
 'word':'highpass=f=95,equalizer=f=2800:t=q:w=1:g=0.8',
 'popular':'highpass=f=75,equalizer=f=300:t=q:w=1:g=-1,equalizer=f=1900:t=q:w=1:g=0.7',
 'closest':'highpass=f=110,lowpass=f=7600,equalizer=f=2100:t=q:w=1:g=1',
 'quiz':'highpass=f=95,equalizer=f=3100:t=q:w=1:g=0.6',
 }
 return pre[voice]+','+common
def run(a,plan):
 import numpy as np
 import torch
 import soundfile as sf
 from huggingface_hub import snapshot_download
 from qwen_tts import Qwen3TTSModel
 out=Path(a.out).resolve();out.mkdir(parents=True,exist_ok=True)
 voice=plan['voices'][a.voice];lines=[x for x in plan['lines'] if x['host']==a.voice]
 if a.shards>1:lines=[x for i,x in enumerate(lines) if i%a.shards==a.shard]
 assert lines,'Empty generation shard'
 seed=5917+list(plan['voices']).index(a.voice)*101
 torch.set_num_threads(a.threads)
 use_gpu=a.device=='cuda'
 if use_gpu and not torch.cuda.is_available():raise RuntimeError('CUDA недоступна.')
 options={'device_map':'cuda:0' if use_gpu else 'cpu','dtype':torch.bfloat16 if use_gpu else torch.float32,'attn_implementation':'sdpa' if use_gpu else 'eager'}
 def load(which):
  m=MODELS[which]
  folder=snapshot_download(repo_id=m['id'],revision=m['revision'])
  return Qwen3TTSModel.from_pretrained(folder,**options)
 def save_wav(wavs,sr,path,text):
  y=np.asarray(wavs[0]).reshape(-1);sr=int(sr)
  assert sr>0 and np.isfinite(y).all() and len(y)>sr*.35 and np.max(np.abs(y))>.01,(path,text)
  assert len(y)/sr<max(20,len(text)*.21+5),(path,len(y)/sr)
  sf.write(path,y,sr,subtype='PCM_16')
 refs=out/'references';refs.mkdir(exist_ok=True)
 ref=refs/(a.voice+'.wav')
 # If explicitly supplied, resume from an artifact produced by the same synthetic design job only.
 # The manifest and sha reference verification protect provenance; do not accept arbitrary WAV.
 if a.reference_manifest:
  src=Path(a.reference_manifest).resolve();record=json.loads(src.read_text('utf-8'))
  known=record['references'][0]
  original=(src.parent/known['file']).resolve()
  assert record['models']==MODELS and known['speaker']==a.voice
  assert known['text_sha256']==digest(voice['reference'].encode()) and known['design_sha256']==digest(voice['description'].encode()) and known['sha256']==digest(original.read_bytes())
  if original!=ref:shutil.copyfile(original,ref)
 else:
  raise RuntimeError('The verified original synthetic reference manifest is required for extension cues.')
 refinfo={'speaker':a.voice,'file':str(ref.relative_to(out)),'sha256':digest(ref.read_bytes()),'text':voice['reference'],'text_sha256':digest(voice['reference'].encode()),'design_sha256':digest(voice['description'].encode()),'source':'Synthetic VoiceDesign; no real person recording.'}
 model=load('clone')
 prompt=model.create_voice_clone_prompt(ref_audio=str(ref),ref_text=voice['reference'],x_vector_only_mode=False)
 results=[]
 manifest={'schema':1,'language':plan['language'],'models':MODELS,'software':{'qwen-tts':'0.1.1','torch':torch.__version__},'model_license':'Apache-2.0','model_license_file':'licenses/Qwen-Apache-2.0.txt','license_sha256':digest(LICENSE.read_bytes()),'audio_provenance':'Original synthesized fictional voices and original Russian text; no human voice recordings.','references':[refinfo],'clips':results}
 destination=out/'manifest.json'
 for i,line in enumerate(lines):
  id=line['id'];text=line['text'];spoken=line.get('spoken',text);tmp=out/(id+'.tmp.wav');dest=out/(id+'.ogg');part_tmp=out/(id+'.partial.ogg')
  print('Synthesizing',id,flush=True)
  torch.manual_seed(seed+1+int(digest(id.encode())[:8],16))
  with torch.inference_mode():
   wavs,sr=model.generate_voice_clone(text=spoken,language=plan['language'],voice_clone_prompt=prompt,max_new_tokens=350)
  save_wav(wavs,sr,tmp,spoken)
  subprocess.run(['ffmpeg','-hide_banner','-v','error','-y','-i',str(tmp),'-ac','1','-af',filter_for(a.voice),'-ar','24000','-c:a','libvorbis','-q:a','5',str(part_tmp)],check=True)
  sec=check_clip(part_tmp,spoken)
  part_tmp.replace(dest);tmp.unlink()
  results.append({**line,'file':dest.name,'seconds':sec,'sha256':digest(dest.read_bytes()),'text_sha256':digest(text.encode()),'spoken_sha256':digest(spoken.encode())})
  payload=out/'manifest.tmp.json';payload.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n','utf-8');payload.replace(destination)
  print(id,sec,flush=True)
 (out/'licenses').mkdir(exist_ok=True);shutil.copyfile(LICENSE,out/'licenses/Qwen-Apache-2.0.txt')
def main():
 p=argparse.ArgumentParser()
 p.add_argument('--voice',choices=HOSTS)
 p.add_argument('--out')
 p.add_argument('--device',choices=['cpu','cuda'],default='cpu')
 p.add_argument('--threads',type=int,default=4)
 p.add_argument('--reference-manifest',help='Reuse a previous synthetic per-speaker reference, verified by manifest.')
 p.add_argument('--shards',type=int,default=1)
 p.add_argument('--shard',type=int,default=0)
 p.add_argument('--validate-only',action='store_true')
 a=p.parse_args();plan=load_plan()
 if a.validate_only:
  print('Valid:',len(plan['lines']),'clips;',len(plan['voices']),'original voices.')
  return
 if not a.voice or not a.out or not a.reference_manifest or not 1<=a.threads<=32 or not 0<=a.shard<a.shards<=8:p.error('Set --voice, --out, verified --reference-manifest; threads 1–32; shard 0 through shards-1')
 run(a,plan)
if __name__=='__main__':main()
