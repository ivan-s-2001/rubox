#!/usr/bin/env python3
"""VoiceDesign -> wholly synthetic reference -> stable clone voice -> mono Ogg Vorbis.

No microphone, human recording, scraped audio, external TTS service or music.
"""
from pathlib import Path
import argparse, gc, hashlib, json, math, re, shutil, subprocess
ROOT=Path(__file__).resolve().parents[1]
BANK=ROOT/'narration/rubox-lines.json'
MODELS={
 'design':{'id':'Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign','revision':'adb6d71dada2ab59e5f54add4140dd0605e8a5cf','license':'Apache-2.0'},
 'clone':{'id':'Qwen/Qwen3-TTS-12Hz-1.7B-Base','revision':'fd4b254389122332181a7c3db7f27e918eec64e3','license':'Apache-2.0'}
}
LICENSE=ROOT/'licenses/Qwen-Apache-2.0.txt'
GAME_VOICES={'spoil':{'nadya'},'year':{'semen'},'wave':{'radio-boy','radio-girl'}}
ALLOWED_CUES={'lobby','intro','prompt','answer-five','vote','vote-five','reveal','no-votes','tie','round-next','final','return','exact','close','no-answers','no-matches'}
def digest(data):return hashlib.sha256(data).hexdigest()
def load_plan():
 plan=json.loads(BANK.read_text('utf-8')); ids=set()
 assert plan['schema']==1 and plan['language']=='Russian'
 assert set(plan['voices'])==set().union(*GAME_VOICES.values())
 common={'lobby','intro','prompt','answer-five','reveal','tie','final'}
 for game,voices in GAME_VOICES.items():
  group=[x for x in plan['lines'] if x['game']==game]
  assert 8<=len(group)<=12 and common.issubset({x['cue'] for x in group}),(game,len(group))
  for cue in {x['cue'] for x in group}:
   parts=[x.get('part',1) for x in group if x['cue']==cue]
   assert sorted(parts)==list(range(1,len(parts)+1)),(game,cue)
 for line in plan['lines']:
  assert line['game'] in GAME_VOICES and line['speaker'] in GAME_VOICES[line['game']]
  assert line['cue'] in ALLOWED_CUES and re.fullmatch(r'[a-z0-9-]+',line['id']) and line['id'] not in ids
  assert 3<=len(line['text'])<=210 and re.search(r'[А-Яа-яЁё]',line['text'])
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
 # Subtle EQ, no pitch shifting or strong echo. Radio characters remain intelligible;
 # distinguish them with a very light, non-distorting bandwidth trim.
 if voice=='nadya':return 'highpass=f=82,equalizer=f=340:t=q:w=1:g=-1,equalizer=f=2600:t=q:w=1:g=1,acompressor=threshold=-19dB:ratio=1.6:attack=14:release=100,loudnorm=I=-17:TP=-1.5:LRA=9'
 if voice=='semen':return 'highpass=f=62,equalizer=f=150:t=q:w=1:g=1.1,equalizer=f=250:t=q:w=1:g=-1,acompressor=threshold=-20dB:ratio=1.6:attack=16:release=100,loudnorm=I=-17:TP=-1.5:LRA=9'
 return 'highpass=f=115,lowpass=f=7600,equalizer=f=2100:t=q:w=1:g=0.9,acompressor=threshold=-19dB:ratio=1.6:attack=14:release=100,loudnorm=I=-17:TP=-1.5:LRA=9'
def run(a,plan):
 import numpy as np
 import torch
 import soundfile as sf
 from huggingface_hub import snapshot_download
 from qwen_tts import Qwen3TTSModel
 out=Path(a.out).resolve();out.mkdir(parents=True,exist_ok=True)
 voice=plan['voices'][a.voice];lines=[x for x in plan['lines'] if x['speaker']==a.voice]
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
  torch.manual_seed(seed)
  print('Designing original voice',a.voice,flush=True)
  design=load('design')
  with torch.inference_mode():
   wavs,sr=design.generate_voice_design(text=voice['reference'],language='Russian',instruct=voice['description'],max_new_tokens=420)
  save_wav(wavs,sr,ref,voice['reference'])
  del design,wavs;gc.collect()
  if use_gpu:torch.cuda.empty_cache()
 refinfo={'speaker':a.voice,'file':str(ref.relative_to(out)),'sha256':digest(ref.read_bytes()),'text':voice['reference'],'text_sha256':digest(voice['reference'].encode()),'design_sha256':digest(voice['description'].encode()),'source':'Synthetic VoiceDesign; no real person recording.'}
 model=load('clone')
 prompt=model.create_voice_clone_prompt(ref_audio=str(ref),ref_text=voice['reference'],x_vector_only_mode=False)
 results=[]
 manifest={'schema':1,'language':plan['language'],'models':MODELS,'software':{'qwen-tts':'0.1.1','torch':torch.__version__},'model_license':'Apache-2.0','model_license_file':'licenses/Qwen-Apache-2.0.txt','license_sha256':digest(LICENSE.read_bytes()),'audio_provenance':'Original synthesized fictional voices and original Russian text; no human voice recordings.','references':[refinfo],'clips':results}
 destination=out/'manifest.json'
 for i,line in enumerate(lines):
  id=line['id'];text=line['text'];tmp=out/(id+'.tmp.wav');dest=out/(id+'.ogg');part_tmp=out/(id+'.partial.ogg')
  print('Synthesizing',id,flush=True)
  torch.manual_seed(seed+1+i)
  with torch.inference_mode():
   wavs,sr=model.generate_voice_clone(text=text,language=plan['language'],voice_clone_prompt=prompt,max_new_tokens=350)
  save_wav(wavs,sr,tmp,text)
  subprocess.run(['ffmpeg','-hide_banner','-v','error','-y','-i',str(tmp),'-ac','1','-af',filter_for(a.voice),'-ar','24000','-c:a','libvorbis','-q:a','5',str(part_tmp)],check=True)
  sec=check_clip(part_tmp,text)
  part_tmp.replace(dest);tmp.unlink()
  results.append({**line,'part':line.get('part',1),'file':dest.name,'seconds':sec,'sha256':digest(dest.read_bytes()),'text_sha256':digest(text.encode())})
  payload=out/'manifest.tmp.json';payload.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n','utf-8');payload.replace(destination)
  print(id,sec,flush=True)
 (out/'licenses').mkdir(exist_ok=True);shutil.copyfile(LICENSE,out/'licenses/Qwen-Apache-2.0.txt')
def main():
 p=argparse.ArgumentParser()
 p.add_argument('--voice',choices=['nadya','semen','radio-boy','radio-girl'])
 p.add_argument('--out')
 p.add_argument('--device',choices=['cpu','cuda'],default='cpu')
 p.add_argument('--threads',type=int,default=4)
 p.add_argument('--reference-manifest',help='Reuse a previous synthetic per-speaker reference, verified by manifest.')
 p.add_argument('--validate-only',action='store_true')
 a=p.parse_args();plan=load_plan()
 if a.validate_only:
  print('Valid:',len(plan['lines']),'clips;',len(plan['voices']),'original voices.')
  return
 if not a.voice or not a.out or not 1<=a.threads<=32:p.error('Set --voice and --out; threads 1–32')
 run(a,plan)
if __name__=='__main__':main()
