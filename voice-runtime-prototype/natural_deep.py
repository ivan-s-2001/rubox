import sys,pathlib,json,re,time,subprocess,numpy as np
sys.path.insert(0,str(pathlib.Path(__file__).parent/'deps'))
import parselmouth
from parselmouth.praat import call
from voice_fx import process,PRESETS
# All variants share one transparent chain. No echo swamping, no added noise.
PRESETS['deep']=dict(body=(153,4.0,.95),box=(415,-3.0,1.05),presence=(2300,1.3,1.1),des=2.2,comp=3.0,drive=1.18,wet=.065,pre=.034,rt=.42)

def deep_process(samples,sr=24000,semitones=0.,formant=1.):
 x=np.asarray(samples,dtype=np.float64).reshape(-1)
 if semitones!=0 or formant!=1:
  old=parselmouth.Sound(x,sampling_frequency=sr);pitch=old.to_pitch_ac(time_step=.01,pitch_floor=60,pitch_ceiling=400);f=pitch.selected_array['frequency'];f=f[f>0]
  if len(f)>=3:
   m=float(np.median(f));sound=call(old,'Change gender',60.,400.,float(formant),float(m*2**(semitones/12)),1.,1.);y=np.asarray(sound.values[0],dtype=np.float64)
   x=np.pad(y,(0,max(0,len(x)-len(y))))[:len(x)]
 return process(x,sr,'deep',-18.2)

def measure(p):
 ss=subprocess.check_output(['ffmpeg','-hide_banner','-nostats','-i',str(p),'-af','ebur128=peak=true','-f','null','-'],stderr=subprocess.STDOUT).decode();return float(re.findall(r'I:\s+(-?[0-9.]+) LUFS',ss)[-1]),float(re.findall(r'Peak:\s+(-?[0-9.]+) dBFS',ss)[-1])
def stats(x,sr):
 snd=parselmouth.Sound(x,sampling_frequency=sr);p=snd.to_pitch_ac(time_step=.01,pitch_floor=60,pitch_ceiling=400).selected_array['frequency'];d=np.abs(np.diff(x));return {'f0_med':round(float(np.median(p[p>0])),2),'voiced_pct':round(100*float(np.mean(p>0)),1),'diff_q999':round(float(np.quantile(d,.999)),5),'diff_max':round(float(d.max()),5),'clipped':int((np.abs(x)>=.999).sum())}
if __name__=='__main__':
 import soundfile as sf
 a,sr=sf.read('00-base.wav',dtype='float32');print('original',stats(a,sr),flush=True);data={}
 for k,st,fm in [('07-natural-eq',0,1),('08-natural-deep',-1.6,.96),('09-natural-dark',-2.1,.94)]:
  t=time.perf_counter();b=deep_process(a,sr,st,fm);elapsed=time.perf_counter()-t;p=k+'.wav';sf.write(p,b,sr);i,pk=measure(p);data[k]=dict(file=p,st=st,formant=fm,I=i,peak=pk,elapsed=round(elapsed,4),duration=len(b)/sr,**stats(b,sr));print(k,data[k],flush=True)
 target=min(x['I'] for x in data.values());print('target',target)
 for k,v in data.items():
  a,s=sf.read(v['file'],dtype='float32');a*=10**((target-v['I'])/20);sf.write(v['file'],a,s);v['I'],v['peak']=measure(v['file']);print('final',k,v['I'],v['peak'],flush=True)
 pathlib.Path('natural-deep.json').write_text(json.dumps(data,indent=2))
