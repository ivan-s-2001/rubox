#!/usr/bin/env python3
"""Verify Bayun voice pack and derive actual audio-driven mouth animation.

Rhubarb phonetic recognizer is language-independent, not word-aligned Russian
phoneme recognition. The original, unmodified Rhubarb JSON is retained.
"""
import argparse,os, array, hashlib, json, math, shutil, subprocess, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
PLAN=ROOT/'narration/bayun-prompt-lines.json'
RHUBARB_SHA='a9a9074862cff47b2d59b8bf399a678a3b0b74f9452ad6ad94cb292913dd8667'
RHUBARB_URL='https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v1.14.0/Rhubarb-Lip-Sync-1.14.0-Linux.zip'
FRAME={'X':0,'A':0,'B':1,'C':4,'D':2,'E':3,'F':3,'G':1,'H':1}
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def secs(p):
 return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',str(p)],text=True).strip())
def read(p): return json.loads(Path(p).read_text('utf-8'))
def write(p,v):Path(p).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n','utf-8')
def append(rows,a,b,frame):
 if b-a<.0005:return
 a=round(a,4);b=round(b,4)
 if b<=a:return
 if rows and rows[-1]['frame']==frame and abs(rows[-1]['end']-a)<.001:rows[-1]['end']=b
 else:rows.append({'start':a,'end':b,'frame':frame})
def normalized(raw,duration):
 data=raw['mouthCues'];rows=[];cursor=0
 if not data:raise ValueError('No mouthCues')
 for cue in data:
  a=float(cue['start']);b=float(cue['end']);v=cue['value']
  if not (math.isfinite(a) and math.isfinite(b) and a>=-.001 and b>=a and v in FRAME and a>=cursor-.035):
   raise ValueError(f'Bad cue: {cue}')
  a=max(cursor,min(duration,max(0,a)));b=max(a,min(duration,b))
  if a>cursor:append(rows,cursor,a,0)
  append(rows,a,b,FRAME[v]);cursor=b
 if cursor<duration:append(rows,cursor,duration,0)
 # Explicit final closed mouth; UI also resets on pause/end/phase change.
 if not rows:append(rows,0,duration,0)
 return rows
def envelope(path,duration):
 # Honest fallback: audio energy only. Cannot identify vowels or visemes.
 data=subprocess.check_output(['ffmpeg','-hide_banner','-v','error','-i',str(path),'-ac','1','-ar','16000','-f','s16le','-'])
 a=array.array('h');a.frombytes(data)
 if sys.byteorder!='little':a.byteswap()
 step=640; energies=[math.sqrt(sum(v*v for v in a[i:i+step])/max(1,len(a[i:i+step]))) for i in range(0,len(a),step)]
 if not energies:raise ValueError('Empty decoded PCM')
 peak=max(energies); ordered=sorted(energies);q=ordered[max(0,int(len(ordered)*.18)-1)]
 silence=max(100,q*2.8,peak*.035);wide=max(silence*2.4,peak*.25)
 rows=[]
 for i,rms in enumerate(energies):append(rows,min(duration,i*.04),min(duration,(i+1)*.04),0 if rms<silence else 2 if rms>=wide else 1)
 if rows[-1]['end']<duration:append(rows,rows[-1]['end'],duration,0)
 return rows
def validate(rows,duration):
 assert rows and abs(rows[0]['start'])<.002 and abs(rows[-1]['end']-duration)<.04
 assert all(0<=r['frame']<=4 and r['end']>r['start'] for r in rows)
 assert all(abs(a['end']-b['start'])<.003 for a,b in zip(rows,rows[1:]))
def main():
 p=argparse.ArgumentParser();p.add_argument('--input',required=True);p.add_argument('--out',required=True);p.add_argument('--rhubarb');p.add_argument('--rhubarb-archive');p.add_argument('--allow-fallback',action='store_true');a=p.parse_args()
 src=Path(a.input).resolve();out=Path(a.out).resolve();out.mkdir(parents=True,exist_ok=True)
 m=read(src/'manifest.json');plan=read(PLAN);lines={x['id']:x for x in plan['lines'][int(os.environ.get('BAYUN_PROMPT_SHARD','0'))::4]}
 assert m['schema']==1 and len(m['clips'])==len(lines) and set(c['id'] for c in m['clips'])==set(lines)
 assert len(m['references'])==1 and m['references'][0]['speaker']=='bayun'
 ref=m['references'][0];assert sha(src/ref['file'])==ref['sha256']
 license_name=m['model_license_file'];assert sha(src/license_name)==m['license_sha256']
 for name in (ref['file'],license_name):
  target=out/name;target.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(src/name,target)
 artifact_sha=None;license_sha=None;version=None;tool=None
 if a.rhubarb and a.rhubarb_archive:
  tool=Path(a.rhubarb).resolve();archive=Path(a.rhubarb_archive).resolve()
  assert sha(archive)==RHUBARB_SHA,'Official archive SHA-256 mismatch'
  artifact_sha=sha(archive);version=subprocess.check_output([str(tool),'--version'],text=True,stderr=subprocess.STDOUT).strip()
  assert '1.14.0' in version,version
  lic=tool.parent/'LICENSE.md';assert lic.is_file() and 'MIT' in lic.read_text('utf-8')
  license_sha=sha(lic);dst=out/'licenses/Rhubarb-LICENSE.md';shutil.copyfile(lic,dst)
 elif not a.allow_fallback:raise SystemExit('Rhubarb CLI/archive required; explicit --allow-fallback for envelope only.')
 rawdir=out/'lip-sync/raw';rawdir.mkdir(parents=True,exist_ok=True)
 mouth={};methods={};cues={};report=[]
 for item in m['clips']:
  id=item['id'];line=lines[id];assert item['file']==id+'.ogg' and item['text']==line['text'] and item['game']=='word-remix' and item['speaker']=='bayun'
  wav=src/item['file'];assert wav.read_bytes()[:4]==b'OggS' and sha(wav)==item['sha256']
  duration=secs(wav);assert abs(duration-item['seconds'])<=.003 and .35<duration<max(12,len(line['text'])*.21+4)
  shutil.copyfile(wav,out/item['file'])
  raw_path=rawdir/(id+'.json');reason=None
  try:
   if not tool:raise RuntimeError('Rhubarb unavailable')
   # This uses actual Ogg audio, language-independent phonetic recognition, with
   # the idle X frame enabled to retain pauses.
   subprocess.run([str(tool),'-r','phonetic','-f','json','--extendedShapes','GHX','--threads','4','-o',str(raw_path),str(wav)],check=True,timeout=120,capture_output=True,text=True)
   raw=read(raw_path);rows=normalized(raw,duration);validate(rows,duration);method='rhubarb-phonetic'
  except Exception as e:
   if not a.allow_fallback:raise
   reason=str(e)[:300];rows=envelope(wav,duration);validate(rows,duration);method='amplitude-envelope-fallback'
  mouth[id]=rows;methods[id]=method
  cue=cues.setdefault(item['game'],{}).setdefault(item['cue'],[])
  cue.append({'file':item['file'],'seconds':item['seconds'],'part':item.get('part',1),'id':id})
  report.append({'id':id,'seconds':round(duration,3),'sha256':item['sha256'],'method':method,'frames':len(rows),'closed':sum(1 for x in rows if x['frame']==0),'reason':reason})
  print(id,round(duration,3),method,len(rows),flush=True)
 for g in cues.values():
  for parts in g.values():parts.sort(key=lambda c:c['part'])
 info={'schema':1,'method':'rhubarb-phonetic' if set(methods.values())=={'rhubarb-phonetic'} else 'mixed-or-amplitude-fallback','rhubarb_version':version,'release_url':RHUBARB_URL,'archive_sha256':artifact_sha,'license_file':'licenses/Rhubarb-LICENSE.md' if license_sha else None,'license_sha256':license_sha,'frame_map':FRAME,'mapping_note':'0 closed/idle, 1 small consonant opening, 2 wide A, 3 O, 4 open E; blink frame 5 is independent of audio. Language-independent phonetic approximation, not exact Russian word alignment.','methods':methods}
 write(out/'lip-sync.json',{**info,'mouthCues':mouth})
 m['cues']=cues;m['mouthCues']=mouth;m['lip_sync']={**info,'file':'lip-sync.json','raw_dir':'lip-sync/raw','sha256':sha(out/'lip-sync.json')}
 write(out/'manifest.json',m)
 write(out/'validation-report.json',{'schema':1,'clips':report,'references':[ref],'voices':len(m['references']),'total_seconds':round(sum(r['seconds'] for r in report),3),'rhubarb_clips':sum(r['method']=='rhubarb-phonetic' for r in report),'fallback_clips':sum(r['method']!='rhubarb-phonetic' for r in report),'manifest_sha256':sha(out/'manifest.json')})
 print('Validated prompt shard clips, reference, licenses and mouth tracks.',flush=True)
if __name__=='__main__':main()
