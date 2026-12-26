#!/usr/bin/env python3
"""Verify all four artifacts against source plan and pack a self-contained sound bundle."""
import argparse, importlib.util, json, shutil, tempfile
from pathlib import Path
HERE=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('rubox_generator',HERE/'generate-rubox-voice.py');gen=importlib.util.module_from_spec(spec);spec.loader.exec_module(gen)
def merge(root,out):
 plan=gen.load_plan();expected={x['id']:x for x in plan['lines']}
 all_refs={}; all_clips={}; root=root.resolve();out=out.resolve()
 paths=sorted(root.rglob('manifest.json'))
 if len(paths)!=4:raise ValueError(f'Expected 4 speaker manifests, found {len(paths)}')
 def checked(base,rel,sha):
  p=(base/rel).resolve()
  if not p.is_relative_to(base.resolve()) or gen.digest(p.read_bytes())!=sha:raise ValueError('Unsafe path or hash mismatch: '+str(p))
  return p
 for mp in paths:
  m=json.loads(mp.read_text('utf-8'));dir=mp.parent
  if m['models']!=gen.MODELS or m['license_sha256']!=gen.digest(gen.LICENSE.read_bytes()):raise ValueError('Model or license mismatch')
  if len(m['references'])!=1:raise ValueError('Expected exactly one designed source per speaker')
  ref=m['references'][0];speaker=ref['speaker'];q=plan['voices'][speaker]
  if speaker in all_refs:raise ValueError('Duplicate speaker')
  if ref['text_sha256']!=gen.digest(q['reference'].encode()) or ref['design_sha256']!=gen.digest(q['description'].encode()) or ref['text']!=q['reference']:raise ValueError('Voice prompt mismatch')
  src=checked(dir,ref['file'],ref['sha256']); all_refs[speaker]=(ref,src)
  for c in m['clips']:
   id=c['id'];original=expected[id]
   if id in all_clips or c['speaker']!=speaker:raise ValueError('Duplicate or mismatched speaker')
   if any(c.get(k,1 if k=='part' else None)!=original.get(k,1 if k=='part' else None) for k in ('game','cue','speaker','text','part')) or c['text_sha256']!=gen.digest(original['text'].encode()):raise ValueError('Line content mismatch '+id)
   if c['file']!=id+'.ogg':raise ValueError('Unexpected clip path')
   src=checked(dir,c['file'],c['sha256']);sec=gen.check_clip(src,c['text']);assert abs(sec-c['seconds'])<=.002,(id,sec,c['seconds'])
   all_clips[id]=(c,src)
 if set(all_refs)!=set(plan['voices']) or set(all_clips)!=set(expected):raise ValueError('Incomplete voicebank')
 out.mkdir(parents=True,exist_ok=True)
 (out/'references').mkdir(exist_ok=True);(out/'licenses').mkdir(exist_ok=True)
 manifest={'schema':1,'language':plan['language'],'models':gen.MODELS,'model_license':'Apache-2.0','model_license_file':'licenses/Qwen-Apache-2.0.txt','license_sha256':gen.digest(gen.LICENSE.read_bytes()),'audio_provenance':'Original synthesized fictional voices, Russian text and synthetic references; no human voice recordings.','references':[],'clips':[],'cues':{}}
 shutil.copyfile(gen.LICENSE,out/'licenses/Qwen-Apache-2.0.txt')
 for speaker,(record,src) in all_refs.items():
  file='references/'+speaker+'.wav';shutil.copyfile(src,out/file);manifest['references'].append({**record,'file':file})
 for line in plan['lines']:
  record,src=all_clips[line['id']];shutil.copyfile(src,out/record['file']);manifest['clips'].append(record)
  cue=manifest['cues'].setdefault(line['game'],{}).setdefault(line['cue'],[]);cue.append({'file':record['file'],'seconds':record['seconds'],'part':record['part'],'id':record['id']})
 for game in manifest['cues'].values():
  for items in game.values():items.sort(key=lambda i:i['part'])
 (out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n','utf-8')
 print('Verified combined bundle:',len(manifest['clips']),'clips;',len(manifest['references']),'voices.')
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--input',required=True,type=Path);p.add_argument('--out',required=True,type=Path);a=p.parse_args();merge(a.input,a.out)
