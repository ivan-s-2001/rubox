import numpy as np
import voice_fx
from natural_deep import deep_process
from scipy.signal import fftconvolve,resample_poly
# Dry base for bank. Runtime can send this to configurable ambience, do not bake effects into each chunk.
voice_fx.PRESETS['deep'].update(wet=0.,pre=0.,rt=0.)

def bank_dry(a,sr=24000): return deep_process(a,sr,-1.6,.96)
def room_ir(sr,pre,rt,variant):
 n=int(sr*(pre+rt));h=np.zeros(n);rng=np.random.default_rng(5912+variant)
 # Propagating early reflections produce audible large-space character; tail is densely decaying response rather than one slap.
 for off,g in [(.0,.77),(.016,-.38),(.034,.49),(.053,-.32),(.081,.24),(.108,-.18),(.139,.15)]:
  i=int((pre+off)*sr)
  if i<n:h[i]=g
 k=int((pre+.035)*sr);t=np.arange(n-k)/sr
 h[k:]+=rng.standard_normal(len(t))*np.exp(-6.91*t/rt)*.067
 return voice_fx.bp(h,150,min(4900,sr*.43),sr)
def apply_room(dry,sr=24000,variant='vault'):
 cfg={'vault':(.060,1.02,.225,1),'control':(.072,1.18,.255,2)}[variant];pre,rt,wet,mode=cfg
 x=np.asarray(dry,dtype=np.float64)
 if mode:
  # Parallel emergency announcement coloration (not harsh bandpass, no radio noise).
  b=voice_fx.lp(voice_fx.hp(x,185 if mode==1 else 250,sr),4100 if mode==1 else 3500,sr);b=voice_fx.peq(b,1600,1.8 if mode==1 else 2.4,1.0,sr);b=np.tanh(b*(1.55 if mode==1 else 1.9))/(1.55 if mode==1 else 1.9);b*=np.sqrt(np.mean(x*x)+1e-12)/np.sqrt(np.mean(b*b)+1e-12);mix=.32 if mode==1 else .46;x=x*(1-mix)+b*mix
 h=room_ir(sr,pre,rt,mode);ref=fftconvolve(x,h,'full')[:len(x)];ref*=np.sqrt(np.mean(x*x)+1e-12)/np.sqrt(np.mean(ref*ref)+1e-12)
 if mode:
  ref+=np.pad(voice_fx.bp(x,250,3100,sr),(int(sr*(.102 if mode==1 else .116)),0))[:len(x)]*(.22 if mode==1 else .28)
 y=x+ref*wet;truepk=float(np.max(np.abs(resample_poly(y,4,1))))
 y*=min(1,.83/max(truepk,.001));return y.astype(np.float32)
if __name__=='__main__':
 import soundfile as sf,subprocess,re,time,json,pathlib
 x,sr=sf.read('00-base.wav',dtype='float32');base=bank_dry(x,sr);sf.write('11-bank-dry.wav',base,sr)
 def measure(p):
  s=subprocess.check_output(['ffmpeg','-hide_banner','-nostats','-i',p,'-af','ebur128=peak=true','-f','null','-'],stderr=subprocess.STDOUT).decode();return float(re.findall(r'I:\s+(-?[0-9.]+) LUFS',s)[-1]),float(re.findall(r'Peak:\s+(-?[0-9.]+) dBFS',s)[-1])
 out={}
 for k in ['vault','control']:
  y=apply_room(base,sr,k);p='12-vault.wav' if k=='vault' else '13-control.wav';sf.write(p,y,sr);i,pk=measure(p);out[k]=[p,i,pk]
 target=min(x[1] for x in out.values())
 for k,(p,i,pk) in out.items():
  y,sr=sf.read(p,dtype='float32'); y*=10**((target-i)/20);sf.write(p,y,sr);print(k,measure(p),len(y)/sr,flush=True)
