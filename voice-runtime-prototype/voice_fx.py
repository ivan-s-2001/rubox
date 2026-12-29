"""Post-process approved speech PCM only; no pitch, tempo, text, voice, or TTS change."""
import numpy as np
from scipy.signal import butter,sosfilt,lfilter,fftconvolve,resample_poly
from scipy.ndimage import maximum_filter1d
SR=24000
PRESETS={
 'broadcast':dict(body=(175,2.4,.85),box=(430,-2.0,1.05),presence=(2400,1.25,1.1),des=2.2,comp=2.1,drive=1.08,wet=0.,pre=0.,rt=.0),
 'chamber':dict(body=(155,3.8,.85),box=(420,-2.7,1.05),presence=(2200,1.1,1.2),des=2.4,comp=2.25,drive=1.26,wet=.13,pre=.036,rt=.50),
 'emergency':dict(body=(190,1.3,1.),box=(510,-2.5,1.2),presence=(1700,2.2,.9),des=1.8,comp=2.5,drive=1.55,wet=.045,pre=.024,rt=.32),
}
def peq(x,f,g,q,sr):
 A=10**(g/40);w=2*np.pi*f/sr;alpha=np.sin(w)/(2*q);b=[1+alpha*A,-2*np.cos(w),1-alpha*A];a=[1+alpha/A,-2*np.cos(w),1-alpha/A];return lfilter(b,a,x)
def bp(x,lo,hi,sr):return sosfilt(butter(2,[lo,hi],btype='bandpass',fs=sr,output='sos'),x)
def lp(x,f,sr):return sosfilt(butter(2,f,btype='lowpass',fs=sr,output='sos'),x)
def hp(x,f,sr):return sosfilt(butter(2,f,btype='highpass',fs=sr,output='sos'),x)
def block_env(x,sr,attack=.014,release=.14,ms=5):
 size=max(1,int(sr*ms/1000));n=(len(x)+size-1)//size
 pad=np.pad(x,(0,n*size-len(x)));r=np.sqrt(np.mean(pad.reshape(n,size)**2,axis=1)+1e-12);delta=size/sr
 aa=np.exp(-delta/attack);rr=np.exp(-delta/release);out=np.empty(n);prev=r[0]
 for i,v in enumerate(r):
  k=aa if v>prev else rr;prev=k*prev+(1-k)*v;out[i]=prev
 return np.interp(np.arange(len(x)),np.arange(n)*size,out)
def deess(x,sr,maxdb):
 h=bp(x,5200,min(8500,sr*.43),sr); high=block_env(h,sr,attack=.005,release=.065);allv=block_env(x,sr,attack=.008,release=.08)
 ratio=high/np.maximum(allv,.004);gain_db=np.minimum(maxdb,np.maximum(0,(ratio-.24)*7))*np.clip((high-.008)/.022,0,1)
 return x-h*(1-10**(-gain_db/20))
def compress(x,sr,ratio):
 env=block_env(x,sr);d=20*np.log10(env+1e-10);gain=np.clip((np.maximum(d+22,0))*(1-1/ratio),0,4.5);return x*10**(-gain/20)
def chamber_ir(sr,pre,rt):
 n=int(sr*(pre+rt*.8));ir=np.zeros(n);rng=np.random.default_rng(5912)
 # Deterministic non-musical mathematical room response, not an external impulse recording.
 early=[(.0,.75),(.008,-.46),(.019,.37),(.031,-.28),(.047,.23),(.063,-.17)]
 for off,g in early:
  i=int((pre+off)*sr)
  if i<n:ir[i]=g
 k=int((pre+.065)*sr);t=np.arange(n-k)/sr
 ir[k:]+=rng.standard_normal(len(t))*np.exp(-6.91*t/rt)*.055
 return bp(ir,230,3400,sr)
def process(samples,sr=SR,preset='chamber',target_db=-18.2):
 if preset not in PRESETS:raise ValueError('bad preset')
 x=np.asarray(samples,dtype=np.float64).reshape(-1);c=PRESETS[preset];x=hp(x,72,sr)
 for q in [c['body'],c['box'],c['presence']]:x=peq(x,*q,sr)
 x=deess(x,sr,c['des']);x=compress(x,sr,c['comp'])
 # Gentle parallel saturation adds harmonics but does not shift formants or pitch.
 sat=np.tanh(x*c['drive']*1.6)/(c['drive']*1.6);x=.65*x+.35*sat
 if preset=='emergency':
  limited=bp(x,170,4900,sr);x=.22*x+.78*limited
  sat=np.tanh(limited*3.1)/3.1;x=.80*x+.20*sat
 if c['wet']:
  ir=chamber_ir(sr,c['pre'],c['rt']);wet=fftconvolve(x,ir,'full')[:len(x)];wet*=np.sqrt(np.mean(x*x)+1e-12)/np.sqrt(np.mean(wet*wet)+1e-12);x=x+wet*c['wet']
 # Active RMS only; no boosting silence. Lookahead ceiling with peak envelope and short release.
 active=np.abs(x)>.009;rms=float(np.sqrt(np.mean(x[active]**2))) if active.any() else 0
 if not active.any():return x.astype(np.float32)
 x*=min(2,10**(target_db/20)/max(.001,rms));pk=maximum_filter1d(np.abs(x),size=max(3,int(sr*.004)),mode='nearest');g=np.minimum(1,.79/np.maximum(pk,.79));g=lfilter([.018],[1,-.982],g,zi=[g[0]*.982])[0];x*=np.minimum(g,np.minimum(1,.79/np.maximum(np.abs(x),.79)))
 truepk=float(np.max(np.abs(resample_poly(x,4,1))))
 x*=min(1,.83/max(truepk,.001));return x.astype(np.float32)
