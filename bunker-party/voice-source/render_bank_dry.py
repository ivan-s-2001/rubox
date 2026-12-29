import sys,os,time,pathlib,json, subprocess,base64,io,wave,hashlib, multiprocessing as mp, numpy as np
import soundfile as sf
from underground import bank_dry as approved_atmosphere
ROOT=pathlib.Path(os.environ.get('SHLYUZ_VOICE_ROOT',pathlib.Path(__file__).parent));MANIFEST=ROOT/'segments.json';OUT=ROOT/'wav';OUT.mkdir(exist_ok=True)
CONFIG=pathlib.Path(os.environ.get('SHLYUZ_TTS_CONFIG',ROOT/'config.json'))
def handle(rank,rows):
 c=json.load(open(CONFIG));env=os.environ.copy();env.update(OMP_NUM_THREADS='2',MKL_NUM_THREADS='2',OPENBLAS_NUM_THREADS='1');cmd=[c['executable'],*c['args']];p=subprocess.Popen(cmd, stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=open(ROOT/f'render-{rank}.stderr','w'),encoding='utf-8',env=env);t0=time.monotonic();ready=json.loads(p.stdout.readline());assert ready['type']=='ready';n=0;bad=[];payload=0
 try:
  for item in rows:
   ident=item['id'];text=item['text'];path=OUT/(ident+'.wav')
   assert hashlib.sha256(text.encode()).hexdigest()==ident,ident
   if path.exists():
    n+=1;continue
   try:
    p.stdin.write(json.dumps({'type':'speak','id':ident,'text':text,'settings':{}},ensure_ascii=False)+'\n');p.stdin.flush();line=p.stdout.readline();r=json.loads(line);assert r['id']==ident and r['ok'],r
    raw=base64.b64decode(r['wav']);a,sr=sf.read(io.BytesIO(raw),dtype='float32');assert sr==24000 and a.ndim==1 and len(a)>0
    b=approved_atmosphere(a,sr);assert len(a)==len(b) and np.isfinite(b).all() and np.max(np.abs(b))>.002 and np.max(np.abs(b))<.99
    temp=path.with_suffix('.tmp.wav');sf.write(temp,b,sr,subtype='PCM_16');os.replace(temp,path);n+=1;payload+=path.stat().st_size
   except Exception as e:
    bad.append({'id':ident,'text':text,'error':str(e)[:250]});print('RENDER ERROR',rank,ident,str(e)[:150],flush=True)
   if n%25==0:print('RENDER',rank,n,'/',len(rows),'elapsed',round(time.monotonic()-t0,1),'MB',round(payload/1e6,2),'errors',len(bad),flush=True)
 finally:
  p.terminate();(ROOT/f'render-{rank}.json').write_text(json.dumps({'rank':rank,'rows':len(rows),'done':n,'errors':bad,'elapsed':time.monotonic()-t0},ensure_ascii=False,indent=2));print('DONE',rank,n,len(rows),'errors',len(bad),flush=True)
 if bad:raise SystemExit(1)
if __name__=='__main__':
 rows=json.load(open(MANIFEST))['renders'];N=int(os.environ.get('VOICE_JOBS','2'));t=time.monotonic();procs=[]
 for rank in range(N):
  p=mp.Process(target=handle,args=(rank,rows[rank::N]));p.start();procs.append(p)
 for p in procs:p.join()
 missed=[x for x in rows if not (OUT/(x['id']+'.wav')).is_file()];print('FINAL',len(rows)-len(missed),'/',len(rows),'elapsed',time.monotonic()-t,'bytes',sum(p.stat().st_size for p in OUT.glob('*.wav')),flush=True)
 sys.exit(1 if missed or any(p.exitcode for p in procs) else 0)
