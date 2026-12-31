#!/usr/bin/env python3
import hashlib,json,subprocess,numpy as np
from pathlib import Path
from scipy.signal import welch, correlate
from itertools import combinations
ROOT=Path(__file__).parent
p=json.load(open(ROOT/'foley-variants.json'))
seen=set(); allx={}; report=[]; keys=list(p['sfxVariants'])
for k,vs in p['sfxVariants'].items():
 assert len(vs)==3 and len(set(vs))==3
 for v in vs:
  x=ROOT/'audio'/v;m=p['assets'][v]; h=hashlib.sha256(x.read_bytes()).hexdigest()
  assert h==m['sha256'] and h not in seen; seen.add(h)
  y=np.frombuffer(subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-i',str(x),'-f','f32le','-ac','2','-ar','24000','-']),dtype='<f4').reshape(-1,2)
  assert np.max(np.abs(y))<.5 and np.isfinite(y).all()
  assert abs(len(y)/24000-m['duration_s'])<.005
  assert np.sqrt(np.mean(y[-240:]**2))<.006
  a=y.mean(axis=1); f,P=welch(a,fs=24000,nperseg=1024)
  centroid=float(np.sum(f*P)/max(np.sum(P),1e-12)); low=float(np.sum(P[(f>=60)&(f<250)])/sum(P)); high=float(np.sum(P[f>=3500])/sum(P))
  allx[v]=a
  report.append({'file':v,'spectral_centroid_hz':round(centroid),'bass_energy_percent':round(100*low,1),'treble_above_3500Hz_percent':round(100*high,1),'tail_10ms_rms_dBFS':round(float(20*np.log10(max(np.sqrt(np.mean(y[-240:]**2)),1e-10))),2)})
correlations=[]
for k,vs in p['sfxVariants'].items():
 corr=[]
 for a,b in combinations(vs,2):
  x,y=allx[a],allx[b]; cc=np.max(np.abs(correlate(x,y,mode='full',method='fft')))/max(np.linalg.norm(x)*np.linalg.norm(y),1e-9)
  corr.append(float(cc)); assert cc<.92,(a,b,cc)
 correlations.append({'event':k,'highest_variant_correlation':round(max(corr),3),'average_variant_spectral_centroid_hz':round(np.mean([m['spectral_centroid_hz'] for m in report if m['file'] in vs])),'bass_energy_percent':round(np.mean([m['bass_energy_percent'] for m in report if m['file'] in vs]),1)})
print('decoded',len(report),'variants distinct',len(seen),'peak/tail/hash validated; max variant correlation',max(x['highest_variant_correlation'] for x in correlations))
for x in correlations: print(x)
(ROOT/'foley-validation.json').write_text(json.dumps({'assertions':'all file hashes distinct and equal manifest; valid finite decoded PCM; peak below -6 dBFS; quiet tail; max normalized xcorr variant <0.92','events':correlations,'files':report},ensure_ascii=False,indent=2)+'\n')
