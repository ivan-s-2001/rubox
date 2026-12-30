#!/usr/bin/env python3
"""Render exact static plan to resumable, checked PCM WAVs. No text in logs.
Each shard owns content IDs deterministically. Cache validity includes worker,
voice/profile, dependency/model identity and WAV digest. Structural and signal
checks cannot prove pronunciation or word completeness; review samples separately.
"""
import argparse, array, base64, hashlib, io, json, math, os, re, subprocess, sys, time, wave
from pathlib import Path
HEX=re.compile(r'^[a-f0-9]{64}$')
def sha(x):return hashlib.sha256(x).hexdigest()
def validate_plan(path):
 p=json.loads(path.read_text(encoding='utf-8'));renders=p['renders'];segments=p['segments'];ids=set();sids=set()
 if not 1<=len(renders)<=10000 or not 1<=len(segments)<=10000:raise ValueError('plan count')
 for r in renders:
  if not HEX.fullmatch(r['id']) or sha(r['text'].encode())!=r['id'] or r['id'] in ids or not 1<=len(r['text'])<=1600:raise ValueError('render identity')
  if 'stressInput' in r and sha(r['stressInput'].encode())!=r.get('stressInputSha256'):raise ValueError('stress identity')
  ids.add(r['id'])
 for s in segments:
  if not HEX.fullmatch(s['id']) or sha(s['text'].encode())!=s['id'] or s['id'] in sids or s['audioId'] not in ids or sha(s['renderText'].encode())!=s['audioId'] or not 0<=s['pauseMs']<=500:raise ValueError('segment identity')
  sids.add(s['id'])
 if {s['audioId'] for s in segments}!=ids:raise ValueError('unused renders')
 return p

def inspect_pcm(data,text):
 if not 44<=len(data)<=8*1024*1024 or data[:4]!=b'RIFF' or int.from_bytes(data[4:8],'little')!=len(data)-8:raise ValueError('invalid RIFF')
 with wave.open(io.BytesIO(data),'rb') as w:
  rate=w.getframerate();n=w.getnframes();raw=w.readframes(n)
  if w.getnchannels()!=1 or w.getsampwidth()!=2 or rate!=24000 or len(raw)!=2*n or w.getcomptype()!='NONE':raise ValueError('invalid PCM')
 vals=array.array('h');vals.frombytes(raw)
 if sys.byteorder!='little':vals.byteswap()
 duration=n/rate;words=len(text.split());letters=sum(c.isalpha() for c in text)
 # Broad duration guard detects wildly short/truncated buffers, not semantic ASR.
 if not max(.14,words*.12,letters*.018)<=duration<=min(120,max(8,words*1.6+4,letters*.36+3)):raise ValueError('duration outlier')
 peak=max(map(abs,vals));rms=math.sqrt(sum(x*x for x in vals)/len(vals))
 if peak>=32760 or peak<600 or rms<90:raise ValueError('clipped or silent')
 threshold=max(200,peak*.03);first=next((i for i,x in enumerate(vals) if abs(x)>threshold),None);last=next((n-1-i for i,x in enumerate(reversed(vals)) if abs(x)>threshold),None)
 if first is None or last is None or last-first<rate*.06 or first>rate*2 or n-last>rate*2:raise ValueError('missing or excessive edge speech')
 return {'rate':rate,'frames':n,'seconds':round(duration,4),'peak':peak,'rms':round(rms,2),'sha256':sha(data)}

def atomic(path,data):
 tmp=path.with_suffix(path.suffix+'.tmp');tmp.write_bytes(data);os.replace(tmp,path)

def read_line(proc,timeout):
 # worker stdout lines are base64 WAV, potentially several MiB; use reader thread
 # to enforce a whole-message timeout without pipe buffer deadlock.
 import concurrent.futures
 with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
  future=pool.submit(proc.stdout.readline)
  try: line=future.result(timeout=timeout)
  except concurrent.futures.TimeoutError:proc.kill();raise ValueError('worker timeout')
 if not line or len(line)>12*1024*1024:raise ValueError('worker response')
 return json.loads(line)

def get_cached(directory,r,identity):
 wav=directory/(r['id']+'.wav');meta=directory/(r['id']+'.json')
 try:
  m=json.loads(meta.read_text());data=wav.read_bytes();observed=inspect_pcm(data,r['text'])
  attempt=m.get('attempt')
  if type(attempt) is int and 0<=attempt<=2 and m=={'identity':identity,'attempt':attempt,**observed}:return {**observed,'attempt':attempt}
 except (OSError,ValueError,TypeError,KeyError,wave.Error):pass
 return None

def run(args):
 plan=validate_plan(args.plan);directory=args.out;directory.mkdir(parents=True,exist_ok=True)
 if not 0<=args.shard<args.shards<=64:raise ValueError('shard range')
 worker=args.worker.resolve();reference=args.reference_dir/'duty-a.wav';profile=json.loads((args.reference_dir/'profile.json').read_text());model=args.models/'model.safetensors';tokenizer=args.models/'speech_tokenizer/model.safetensors'
 if sha(reference.read_bytes())!=profile['referenceSha256'] or not model.is_file() or not tokenizer.is_file():raise ValueError('pinned model/reference missing')
 provenance={'renderer':sha(Path(__file__).read_bytes()),'worker':sha(worker.read_bytes()),'modelId':profile['modelId'],'modelRevision':profile['modelRevision'],'referenceSha256':profile['referenceSha256'],'normalization':sha(Path(__file__).with_name('prepare-duty-stress.py').read_bytes()+Path(__file__).with_name('voice-accent.py').read_bytes()),'dtype':args.dtype,'plan':sha(args.plan.read_bytes()),'profile':'A-dry-slower','protocol':1,'deps':args.deps}
 identity=sha(json.dumps(provenance,sort_keys=True).encode())
 rows=sorted((r for r in plan['renders'] if int(r['id'],16)%args.shards==args.shard),key=lambda r:r['id'])
 records=[];proc=None;cached=0;started=time.monotonic()
 try:
  for i,r in enumerate(rows):
   if not r.get('stressInput') or sha(r['stressInput'].encode())!=r.get('stressInputSha256'):raise ValueError('missing stress input')
   observed=get_cached(directory,r,identity)
   if observed:cached+=1
   else:
    for attempt in range(3):
     try:
      if proc is None:
       proc=subprocess.Popen([sys.executable,str(worker),'--model-dir',str(args.models.resolve()),'--reference',str(reference.resolve()),'--device','cpu','--dtype',args.dtype,'--threads','4'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
       if read_line(proc,600)!={'type':'ready','protocol':1}:raise ValueError('worker readiness')
      proc.stdin.write((json.dumps({'type':'speak','id':r['id'],'text':r['stressInput'],'settings':{'profile':'A-dry-slower','attempt':attempt}},ensure_ascii=False)+'\n').encode());proc.stdin.flush()
      result=read_line(proc,600)
      if result.get('type')!='speech' or result.get('id')!=r['id']:raise ValueError('worker response identity')
      if result.get('ok') is not True:raise ValueError('synthesis failure')
      data=base64.b64decode(result['wav'],validate=True)
      observed={**inspect_pcm(data,r['text']),'attempt':attempt}
     except (ValueError,TypeError,KeyError,OSError,wave.Error) as err:
      # Never substitute text/model. An alternate deterministic sample is the
      # only retry; a dead/broken transport is reopened on the next attempt.
      print(f'shard {args.shard}: audioId={r["id"]}, attempt={attempt} rejected ({type(err).__name__})',flush=True)
      if proc is not None and (proc.poll() is not None or not isinstance(err,ValueError) or str(err).startswith(('worker response','worker timeout','worker readiness'))):
       if proc.poll() is None:proc.kill()
       proc.wait();proc.stdin.close();proc.stdout.close();proc=None
      if attempt==2:raise ValueError('three attempts invalid') from err
      continue
     atomic(directory/(r['id']+'.wav'),data);atomic(directory/(r['id']+'.json'),json.dumps({'identity':identity,**observed},sort_keys=True).encode())
     break
   records.append({'id':r['id'],**observed})
   if (i+1)%25==0 or i+1==len(rows):print(f'shard {args.shard}: {i+1}/{len(rows)} checked, cached={cached}',flush=True)
 except Exception:
  print(f'shard {args.shard}: stopped at {len(records)+1}/{len(rows)}, audioId={r["id"] if rows else "none"}',file=sys.stderr,flush=True)
  raise
 finally:
  if proc is not None:
   proc.stdin.close()
   try:proc.wait(timeout=10)
   except subprocess.TimeoutExpired:proc.kill();proc.wait()
   proc.stdout.close()
 atomic(directory/'shard.json',json.dumps({'identity':identity,'provenance':provenance,'shard':args.shard,'shards':args.shards,'count':len(rows),'elapsedSeconds':round(time.monotonic()-started,2),'audioSeconds':round(sum(x['seconds'] for x in records),2),'clips':records},sort_keys=True).encode())

def merge(args):
 plan=validate_plan(args.plan);expected={r['id']:r for r in plan['renders']};seen={};identities=set();provenances={};rates=set();args.out.mkdir(parents=True,exist_ok=True)
 for i in range(args.shards):
  d=args.input/f'qwen-shard-{i}';index=json.loads((d/'shard.json').read_text());identities.add(index['identity']);provenance=index['provenance'];provenances[index['identity']]=provenance
  if sha(json.dumps(provenance,sort_keys=True).encode())!=index['identity']:raise ValueError('render identity')
  if index['shard']!=i or index['shards']!=args.shards or index['count']!=len(index['clips']):raise ValueError('shard manifest')
  for clip in index['clips']:
   id=clip['id']
   if id not in expected or id in seen or int(id,16)%args.shards!=i:raise ValueError('unexpected render')
   data=(d/(id+'.wav')).read_bytes();observed=inspect_pcm(data,expected[id]['text']);rates.add(observed['rate'])
   attempt=clip.get('attempt')
   if type(attempt) is not int or not 0<=attempt<=2 or clip!={'id':id,'attempt':attempt,**observed}:raise ValueError('clip changed')
   seen[id]={**observed,'attempt':attempt};atomic(args.out/(id+'.wav'),data)
 if seen.keys()!=expected.keys() or len(identities)!=1 or len(rates)!=1:raise ValueError('incomplete or inconsistent render bank')
 report={'count':len(seen),'segments':len(plan['segments']),'rate':rates.pop(),'identity':next(iter(identities)),'provenance':provenances[next(iter(identities))],'seconds':round(sum(x['seconds'] for x in seen.values()),3),'planSha256':sha(args.plan.read_bytes()),'clipSha256':{k:v['sha256'] for k,v in sorted(seen.items())},'clipAttempts':{k:v['attempt'] for k,v in sorted(seen.items())},'checks':'PCM mono signed 16-bit, consistent rate, exact IDs, clipping/silence/duration guards; not ASR'}
 atomic(args.out/'render-report.json',json.dumps(report,indent=2).encode());print('Merged',report['count'],'clips; seconds:',report['seconds'])

def main():
 p=argparse.ArgumentParser();sub=p.add_subparsers(dest='command',required=True)
 a=sub.add_parser('render');a.add_argument('--plan',type=Path,required=True);a.add_argument('--out',type=Path,required=True);a.add_argument('--models',type=Path,required=True);a.add_argument('--reference-dir',type=Path,default=Path(__file__).with_name('content')/'voice-reference');a.add_argument('--dtype',choices=['bf16','fp32'],required=True);a.add_argument('--worker',type=Path,default=Path(__file__).with_name('qwen-duty-worker.py'));a.add_argument('--deps',required=True);a.add_argument('--shard',type=int,required=True);a.add_argument('--shards',type=int,default=8)
 b=sub.add_parser('merge');b.add_argument('--plan',type=Path,required=True);b.add_argument('--input',type=Path,required=True);b.add_argument('--out',type=Path,required=True);b.add_argument('--shards',type=int,default=8)
 args=p.parse_args()
 try:(run if args.command=='render' else merge)(args)
 except Exception as e:print(f'ERROR: {type(e).__name__}; rendering/validation stopped (no phrase content logged).',file=sys.stderr);return 1
 return 0
if __name__=='__main__':raise SystemExit(main())
