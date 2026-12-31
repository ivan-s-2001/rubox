#!/usr/bin/env python3
"""D: original edited sound scenes built around six exact CC0 Kenney object SFX.
No external music. Uses only verified predeclared source recordings + the project’s own V3 procedural support.
Three distinct action choreographies per logical cue, no pitch-only duplicates.
"""
from pathlib import Path
import hashlib, json, subprocess, numpy as np
from scipy.signal import butter,sosfilt
from scipy.io.wavfile import write
from itertools import combinations
from scipy.signal import correlate
ROOT=Path(__file__).parent; SR=48000;OUT=ROOT/'audio';OUT.mkdir(exist_ok=True)
SRC=json.load(open(ROOT/'source-manifest.json'));VIRTUAL=json.load(open(ROOT.parent/'foley-v3'/'object-v3-manifest.json'))['files']

def sha(x):return hashlib.sha256(x).hexdigest()
def db(x):return float(20*np.log10(max(float(x),1e-10)))
def rms(x):return float(np.sqrt(max(np.mean(np.asarray(x)**2),1e-14)))
def decode(path):return np.frombuffer(subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-i',str(path),'-f','f32le','-ac','2','-ar',str(SR),'-']),dtype='<f4').reshape(-1,2).astype(np.float64)
def smooth(x):x=np.clip(x,0,1);return x*x*(3-2*x)
def env(n,a=.004,r=.023):t=np.arange(n)/SR;return smooth(t/a)*smooth((t[-1]-t)/r)
def highlow(x,lo,hi):return np.stack([sosfilt(butter(2,[lo,hi],fs=SR,btype='bandpass',output='sos'),x[:,i]) for i in range(2)],axis=1)
PROCESSED={};RAWSTATS={}
for name,source in SRC.items():
 p=ROOT/'sources'/name;assert source['license']=='CC0-1.0' and sha(p.read_bytes())==source['source_sha256'];x=decode(p);assert np.isfinite(x).all()
 RAWSTATS[name]={'seconds':len(x)/SR,'decoded_peak_dBFS':round(db(np.abs(x).max()),3),'decoded_rms_dBFS':round(db(rms(x)),3),'sha256':source['source_sha256']};PROCESSED[name]=x

# A source layer is a recorded object action edited without any time- or pitch-shift.
# Subtle transient compressor, distinct crop and sequencing, then small spatial placement.
# Each individual source gets enough headroom before summing, including Vorbis overshoot.
def object_layer(src,crop,target,lo=80,hi=6500,pan=0):
 x=PROCESSED[src];start,end=crop; x=x[round(start*SR):min(len(x),round(end*SR))].copy();assert len(x)>SR*.04
 y=highlow(x,lo,hi);a=np.abs(y).max();assert a>1e-7
 # Smooth peak curve controls loud source transients, not a gate or invented hiss.
 drive=1.6 if src in ('bookOpen.ogg','bookFlip2.ogg') else .9
 y=np.tanh(y/a*drive)/np.tanh(drive)*a
 y*=env(len(y),.004,.022)[:,None]
 amp=min(10**(target/20)/rms(y),10**(-9/20)/np.abs(y).max());y*=amp
 # Pan retains source stereo texture and avoids wide fake movement.
 y[:,0]*=np.sqrt(1-pan);y[:,1]*=np.sqrt(1+pan)
 return y

# Each tuple: (source, offset, cropStart, cropEnd, target layer RMS dBFS, filter highpass, lowpass, pan).
# The order and chosen object differ by variant; no synthetic pitch shifting.
# Durations intentionally similar to current project, all <=2.3s decoded.
PLANS={
 'profession':[
  (.98,-24.5,-8.5,'Heavy dossier lands, cover opened, a single page turned.',[('bookPlace2.ogg',.02,0,.26,-23,95,4600,-.12),('bookOpen.ogg',.30,0,.15,-23,190,6500,.08),('bookFlip2.ogg',.47,.015,.42,-23,220,6500,.17)]),
  (1.05,-24.5,-8.5,'Open the dossier, turn the paper, then rest its weight on the desk.',[('bookOpen.ogg',.02,0,.15,-22,180,6500,.15),('bookFlip2.ogg',.20,.005,.42,-24,160,5900,-.08),('bookPlace2.ogg',.64,.025,.27,-23,80,4400,0)]),
  (1.06,-24.5,-8.5,'Paper ledger is fan-opened over the placed folder, two different parts of the page movement.',[('bookPlace2.ogg',.03,.02,.28,-24,80,3800,0),('bookFlip2.ogg',.29,0,.23,-24,200,6500,-.16),('bookOpen.ogg',.55,0,.15,-23,180,6500,.08),('bookFlip2.ogg',.72,.17,.42,-25,220,5400,.18)]),
 ],
 'ability-reveal':[
  (1.42,-23.5,-8.5,'Archive latch/door moves, the newly revealed document opens and unfolds.',[('doorOpen_2.ogg',.01,.04,.90,-23,140,4300,-.08),('bookOpen.ogg',.83,0,.15,-23,180,6300,.18),('bookFlip2.ogg',.99,.04,.38,-24,220,5900,.24)]),
  (1.43,-23.5,-8.5,'Document opens; a heavier internal drawer slides to reveal it, small metal landing.',[('bookOpen.ogg',.01,0,.15,-24,220,6500,-.14),('doorOpen_2.ogg',.15,.37,1.32,-22,110,3900,.10),('impactMetal_heavy_001.ogg',1.05,0,.27,-30,180,3100,.04)]),
  (1.70,-23.5,-8.5,'Long cabinet motion, hidden paper lifted as the mechanism comes to rest.',[('doorOpen_2.ogg',.02,.04,1.35,-22,95,4100,.08),('bookFlip2.ogg',1.13,.02,.42,-24,210,6300,-.13),('bookOpen.ogg',1.51,0,.145,-26,180,5400,.16)]),
 ],
 'ability-change':[
  (1.02,-25.5,-9,'Paper leaf moved aside, new sheet unsealed and rested with a muted cover tap.',[('bookFlip2.ogg',.02,0,.35,-23,230,6700,-.18),('bookOpen.ogg',.40,0,.15,-25,210,6100,.16),('bookPlace2.ogg',.63,.045,.24,-29,160,3200,.02)]),
  (1.0,-25.5,-9,'Replacement card uncovered, a second motion turns the file away from the table.',[('bookOpen.ogg',.025,0,.15,-24,180,6100,.14),('bookFlip2.ogg',.20,.01,.42,-24,220,6400,.16),('bookFlip2.ogg',.59,.18,.39,-27,220,5200,-.20)]),
  (1.06,-25.5,-9,'Card exchanged in two different page movements, then secured under the lighter cover.',[('bookFlip2.ogg',.01,.00,.24,-24,190,6200,-.21),('bookFlip2.ogg',.27,.13,.42,-23,250,6500,.20),('bookOpen.ogg',.61,0,.14,-26,200,5100,-.09),('bookPlace2.ogg',.78,.065,.22,-31,160,2900,0)]),
 ],
 'vote':[
  (.87,-26.5,-10,'Ballot creases, drops into a padded slot; lightly muffled closure.',[('bookFlip2.ogg',.015,.00,.31,-26,200,6300,-.14),('bookOpen.ogg',.31,0,.14,-26,220,5500,.16),('doorClose_3.ogg',.50,.39,.69,-32,170,2900,0)]),
  (.79,-26.5,-10,'Ballot lifted, turned, then meets a small low metal landing.',[('bookOpen.ogg',.01,0,.15,-25,180,6500,.16),('bookFlip2.ogg',.18,.05,.41,-25,210,6400,-.10),('impactMetal_heavy_001.ogg',.54,.02,.21,-34,180,2700,0)]),
  (.84,-26.5,-10,'Fold in two separate paper motions and document set down rather than a click.',[('bookFlip2.ogg',.01,0,.22,-25,220,6200,-.17),('bookFlip2.ogg',.26,.14,.41,-26,210,5100,.16),('bookPlace2.ogg',.58,.05,.24,-33,170,2800,0)]),
 ],
 'eliminated':[
  (2.24,-22.5,-7.5,'Heavy gate starts moving, swings shut, closure rings against steel.',[('doorOpen_2.ogg',.01,.03,1.29,-22,75,4400,-.10),('doorClose_3.ogg',1.32,.00,.69,-21.5,65,4200,.08),('impactMetal_heavy_001.ogg',1.84,.015,.34,-24,65,3500,0)]),
  (2.15,-22.5,-7.5,'Hatch mechanism rolls inward; longer resonant closed metal tail.',[('doorOpen_2.ogg',.01,.37,1.34,-21,80,3400,.14),('doorClose_3.ogg',1.02,0,.68,-22,75,4200,-.09),('impactMetal_heavy_001.ogg',1.56,0,.35,-23,70,3800,.02)]),
  (2.26,-22.5,-7.5,'Seal unlocks, steel opening moves; lock contacts before the final closed hatch.',[('doorOpen_2.ogg',.02,.04,1.29,-21,95,4200,-.12),('impactMetal_heavy_001.ogg',1.19,.01,.31,-26,110,3200,.18),('doorClose_3.ogg',1.50,.01,.68,-21.5,65,4400,0)]),
 ],
}

def add(dst,x,t):
 i=round(t*SR);n=min(len(x),len(dst)-i);assert n>=0;dst[i:i+n]+=x[:n]

def make(key,row):
 d,target,cap,description,events=row;n=round(d*SR);real=np.zeros((n,2));proc=np.zeros_like(real);seedproof=[]
 for name,offset,a,b,level,lo,hi,pan in events:
  x=object_layer(name,(a,b),level,lo,hi,pan);add(real,x,offset)
  seedproof.append({'source':name,'sourceSha256':SRC[name]['source_sha256'],'offset_s':offset,'crop_s':[a,b],'layerTargetRms_dBFS':level,'bandpass_hz':[lo,hi],'pan':pan,'layerActualRms_dBFS':round(db(rms(x)),2),'sourceDurationUsed_s':len(x)/SR})
 # Existing own original virtual Foley used ONLY as the supporting material/mass layer.
 candidate=ROOT.parent/'foley-v3'/'audio'/VIRTUAL[key]['file'];assert sha(candidate.read_bytes())==VIRTUAL[key]['sha256'];x=decode(candidate)
 # Keep virtual contact clicks subordinate; lowpassed support is a structural resonance,
 # not another duplicate high-frequency impact. Support no more than 22% stem energy.
 x=highlow(x,65,1100 if key in ['ability-reveal','eliminated'] else 1700);add(proc,x,.018)
 er=np.sum(real*real);ep=np.sum(proc*proc);assert er>1e-8
 wanted=(.16 if key in ['profession','ability-change','vote'] else .22)
 proc*=min(1.0,np.sqrt(wanted/(1-wanted)*er/max(ep,1e-12)))
 # Small room reflections only of physical source, never continuous ambience.
 def room(x):
  y=x.copy()
  for dt,a,c in [(.014,.055,.65),(.029,.032,.4),(.05,.022,.75),(.078,.012,.2)]:
   z=round(dt*SR);y[z:]+=a*((1-c)*x[:-z]+c*x[:-z,::-1])
  return y
 real=room(real);proc=room(proc)
 # A uniform stereo filter and fade avoids hard boundaries. No music, no noise bed.
 real=highlow(real,60,7800)*env(n,.002,.055)[:,None];proc=highlow(proc,60,5100)*env(n,.002,.055)[:,None]
 er=np.sum(real*real);ep=np.sum(proc*proc);fraction=er/(er+ep);assert fraction>=.75,(key,fraction)
 y=real+proc;a=np.abs(y).max();assert a>1e-5
 # Restrained one-stage soft saturation on non-voice Foley only before exact peak/RMS control.
 y=np.tanh(y/a*1.25)/np.tanh(1.25)*a
 gain=min(10**(target/20)/rms(y),10**(cap/20)/np.abs(y).max());y*=gain
 return y,seedproof,{'sourceStemEnergyFraction':round(float(fraction),4),'proceduralStemEnergyFraction':round(float(1-fraction),4),'support':{'file':VIRTUAL[key]['file'],'sha256':VIRTUAL[key]['sha256'],'sourceWeightLimit':wanted,'method':'existing project original V3 lowpass-only supportive material'},'description':description}

assets={};sfxVariants={};sfxDurationSec={};decoded={};quality={}
for key,plans in PLANS.items():
 sfxVariants[key]=[]
 for v,plan in enumerate(plans,4):
  y,proof,meta=make(key,plan); name=f'sfx-{key}-v{v}.ogg';w=ROOT/'work'/(name+'.wav');f=OUT/name
  write(w,SR,np.rint(y*32767).astype('<i2'));subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(w),'-c:a','libvorbis','-q:a','5',str(f)],check=True);w.unlink()
  x=decode(f);d=len(x)/SR;pk=db(np.abs(x).max());tail=db(rms(x[-480:]));seam=db(np.abs(x[0]-x[-1]).max());assert 0.04<d<=2.3 and pk<=-6 and tail<-45 and seam<-50 and np.isfinite(x).all(),(name,d,pk,tail,seam)
  m={'event':key,'variant':v,'duration_s':round(d,4),'decoded_peak_dBFS':round(pk,2),'decoded_rms_dBFS':round(db(rms(x)),2),'tail10ms_rms_dBFS':round(tail,2),'boundaryStep_dBFS':round(seam,2),'sha256':sha(f.read_bytes()),'bytes':f.stat().st_size,'sourceEdits':proof,**meta}
  assets[name]=m;sfxVariants[key].append(name);sfxDurationSec[name]=m['duration_s'];decoded[name]=x
  print(name,d,round(pk,1),round(db(rms(x)),1),'real stem%',round(100*meta['sourceStemEnergyFraction'],1))
for key,names in sfxVariants.items():
 vals=[]
 for a,b in combinations(names,2):
  x=decoded[a].mean(axis=1)[::2];y=decoded[b].mean(axis=1)[::2]
  c=float(np.max(np.abs(correlate(x,y,method='fft')))/max(np.linalg.norm(x)*np.linalg.norm(y),1e-9))
  vals.append({'a':a,'b':b,'maxNormalizedXcorr':round(c,4)});assert c<.94,(a,b,c)
 quality[key]={'variantComparisons':vals,'maxWithinEventXcorr':max(x['maxNormalizedXcorr'] for x in vals)}
assert len(set(x['sha256'] for x in assets.values()))==len(assets)==15
manifest={'version':1,'method':'Five object-focused cues, three distinct physical action choreographies each. Real CC0 Kenney SFX are primary, supported quietly by project-owned procedural material; no external music or pitch-only copies.','license':'CC0 source ingredients explicitly credited to Kenney / Kenney.nl; edited game assets follow repository license.','sources':SRC,'sourceDecodedStats':RAWSTATS,'sfxVariants':sfxVariants,'sfxDurationSec':sfxDurationSec,'assets':assets,'quality':quality}
(ROOT/'hybrid-D-manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
print('all 15 passes; max crosscorr',max(x['maxWithinEventXcorr'] for x in quality.values()),'size',sum(x['bytes'] for x in assets.values()))
