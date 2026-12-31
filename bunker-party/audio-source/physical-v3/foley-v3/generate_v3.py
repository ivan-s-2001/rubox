#!/usr/bin/env python3
"""Contrast pack: five original object-action cues for Shlyuz.
Sample-free procedural Foley; no external samples or melodies. No continuous noise bed.
V3 moves away from isolated clicks toward recognizable evolving material movements.
"""
from pathlib import Path
import hashlib, json, math, subprocess
import numpy as np
from scipy.signal import butter,sosfilt
from scipy.io.wavfile import write
ROOT=Path(__file__).parent; SR=48000; OUT=ROOT/'audio'; OUT.mkdir(exist_ok=True)

def tt(d): return np.arange(round(d*SR))/SR

def smooth(x):return np.clip(x,0,1)**2*(3-2*np.clip(x,0,1))
def envelope(d,a=.008,r=.024):
 t=tt(d); return smooth(t/a)*smooth((d-t)/r)
def bp(x,l,h,order=2):return sosfilt(butter(order,[l,h],fs=SR,btype='bandpass',output='sos'),x)
def noise(r,n,l,h):
 x=bp(r.normal(0,1,n),l,h);return x/(np.sqrt(np.mean(x*x))+1e-8)
def db(x):return 20*np.log10(max(float(x),1e-10))
def rms(x):return np.sqrt(max(np.mean(np.asarray(x)**2),1e-12))

def rub(r,d,material='paper',strength=.7,pattern='pull'):
 """Stick-slip friction texture: varying movement velocity, overlapping fibers,
 resonance-rich grain clusters; shaped spectrum + envelopes, no stationary hiss.
 """
 t=tt(d);n=len(t); progress=t/d
 # Hand accelerates, bends/stops, and changes traction while moving the item.
 knots=np.linspace(0,1,7); values=np.array([0.05,.42,.90,.48,.78,.26,0.06]);
 if pattern=='push':values=values[::-1]
 speed=np.interp(progress,knots,np.maximum(.01,values+r.uniform(-.07,.07,7)))
 speed*=envelope(d,.015,.025)
 bands={'paper':[(620,1500,.26),(1300,3900,.45),(2400,6500,.22)],'cardboard':[(180,680,.44),(650,1700,.32),(1400,3800,.14)],'canvas':[(200,920,.40),(950,2400,.30),(2200,4300,.10)],'steel':[(110,550,.36),(580,1750,.36),(1650,3600,.16)],'pencil':[(450,1400,.28),(1300,3300,.48),(2500,5200,.13)]}[material]
 y=np.zeros(n); grain_density={'paper':145,'cardboard':115,'canvas':110,'steel':95,'pencil':170}[material]
 # Micro-grain density proportional to local speed. Stick-slip irregular, not a rhythmic beep.
 for _ in range(round(grain_density*d)):
  loc=int(r.uniform(0,n-1)); sp=speed[loc]
  if r.random()>sp: continue
  ln=min(n-loc,max(48,round(r.uniform(.009,.051)*SR*(1.15-.42*sp))))
  if ln<16: continue
  q=np.arange(ln)/ln; env=np.sin(np.pi*q)**(1.3+r.uniform(0,.7));layer=np.zeros(ln)
  for lo,hi,g in bands:layer+=g*noise(r,ln,lo*(1+r.uniform(-.08,.08)),hi*(1+r.uniform(-.08,.08)))
  y[loc:loc+ln]+=layer*env*(.2+.65*sp)*r.uniform(.35,1)
 # Low-velocity textured body keeps movement recognizable, but collapses at ends.
 for lo,hi,g in bands:y+=noise(r,n,lo,hi)*g*.12*speed
 return y*strength*envelope(d,.009,.023)

def modal_contact(r,d,modes,decay=.08,soft=.015,clack=.13):
 t=tt(d);y=np.zeros_like(t)
 for i,(f,g) in enumerate(modes):
  f*=1+r.uniform(-.012,.012);y+=g*np.sin(2*np.pi*f*t+.4*r.uniform(-1,1))*np.exp(-t*(1+.18*i)/decay)
 y+=clack*noise(r,len(t),500,3000)*np.exp(-t/.016)
 return y*envelope(d,soft,.026)

def card_press(r,d=.24): return modal_contact(r,d,[(118,1),(182,.55),(325,.28),(710,.15),(1657,.06)],.075,.008,.20)
def metal_settle(r,d=.44):return modal_contact(r,d,[(178,1),(272,.52),(432,.22),(802,.26),(1421,.12),(2337,.065)],.136,.008,.14)
def paper_flex(r,d=.31):
 t=tt(d); n=len(t); x=rub(r,d,'paper',.75)
 # Three close but irregular bends create a recognizably folded sheet.
 for at,g in [(d*.13,.47),(d*.38,.36),(d*.67,.21)]:
  start=round(at*SR);ln=min(n-start,round(.040*SR));q=np.arange(ln)/SR
  x[start:start+ln]+=g*(noise(r,ln,780,4600)*np.exp(-q/.015))*envelope(ln/SR,.003,.008)
 return x*envelope(d,.009,.03)

def drawer_roll(r,d=.75,fall=False):
 t=tt(d);n=len(t); q=t/d; motion=(np.sin(np.pi*q)**1.2)
 # Rolling mass / track vibration with slightly modulated resonant body, not a tonal UI sound.
 x=rub(r,d,'steel',.72,'push' if fall else 'pull')
 center=108+(64 if not fall else -37)*smooth(q)
 phase=2*np.pi*np.cumsum(center)/SR
 x+=motion*(.12*np.sin(phase)+.055*np.sin(2.07*phase)+.023*np.sin(3.54*phase))
 vibration=np.sin(2*np.pi*(9*t+2.7*t*t))**2
 x+=.07*noise(r,n,190,1150)*motion*(.36+.64*vibration)
 # Two damped contact resonances in rolling path, no repeated regular ticks.
 for f in [0.23,0.72]:
  hit=metal_settle(r,.22)*r.uniform(.085,.14);i=round(f*d*SR);l=min(len(hit),n-i);x[i:i+l]+=hit[:l]
 return x*envelope(d,.015,.04)

def hydraulic(r,d=1.36):
 t=tt(d);q=t/d;n=len(t)
 vel=np.sin(np.pi*q)**.85
 hz=105-39*smooth(q);p=2*np.pi*np.cumsum(hz)/SR
 body=.34*np.sin(p)+.11*np.sin(2.04*p+.3)+.042*np.sin(3.16*p+.1)
 texture=rub(r,d,'steel',.38, 'push')
 # Filtered compression and release, bounded to actual door movement.
 pressure=noise(r,n,150,850)*(.18+.05*np.sin(2*np.pi*7.2*t))
 x=(body*vel+texture+pressure*vel*.46)*envelope(d,.04,.055)
 return x

class Scene:
 def __init__(self,r,d): self.r=r;self.x=np.zeros((round(d*SR),2)); self.d=d
 def add(self,x,t,g,pan=0):
  st=round(t*SR);n=min(len(x),len(self.x)-st)
  if n<=0:return
  self.x[st:st+n,0]+=x[:n]*g*np.sqrt((1-pan)/2);self.x[st:st+n,1]+=x[:n]*g*np.sqrt((1+pan)/2)
 def end(self,goal,cap):
  x=self.x; wet=x.copy()*0
  # Nearfield, very short asymmetric reflections; makes the material belong to the bunker.
  for dt,a,c in [(.011,.09,.75),(.023,.055,.35),(.044,.045,.58),(.071,.025,.75),(.095,.012,.2)]:
   n=round(dt*SR);wet[n:]+=a*((1-c)*x[:-n]+c*x[:-n,::-1])
  x+=wet;x=np.stack([bp(x[:,i],62,7000) for i in range(2)],axis=1)
  # broad soft saturation prevents sharp glassy impulses, no clipping/unnatural distortion.
  a=np.abs(x).max();x=np.tanh(.78*x/max(a,1e-8))/np.tanh(.78)*a
  x*=envelope(self.d,.002,.07)[:,None]
  return x*min(10**(goal/20)/rms(x),10**(cap/20)/np.abs(x).max())

CUES={
 'profession':(1.12,-24,-8.5,'Heavy dossier: cardboard pulled across table, folded sheets fan open, soft palm press; continuous motion before a single muted closure.'),
 'ability-reveal':(1.38,-23.5,-8.5,'Mechanical archive drawer: catch disengages, weight rolls across metal rails, sealed paper rubs, metal rests.'),
 'ability-change':(1.20,-24,-9,'Paper exchanged: two textured card slides cross, fold bends, replacement dossier settles; no recurring latch clacks.'),
 'vote':(.86,-25,-10,'Pencil stroke on folded ballot, paper drops into cloth-lined metal slot, soft settle.'),
 'eliminated':(2.30,-21.5,-7.5,'Heavy hatch: track release, hydraulic motion of metal mass, pressure release, closed steel resonates then decays.'),
}

def event(k,r):
 d,goal,cap,description=CUES[k];s=Scene(r,d);A=s.add
 if k=='profession':
  A(rub(r,.45,'cardboard',.95),.005,.84,-.25)
  A(paper_flex(r,.32),.25,.78,.22);A(rub(r,.34,'paper',.75,'push'),.43,.57,.10)
  A(card_press(r,.28),.75,.56,-.05);A(rub(r,.14,'cardboard',.35),.83,.30,.08)
 elif k=='ability-reveal':
  A(metal_settle(r,.18),.028,.24,-.22)
  A(drawer_roll(r,.83),.105,.74,.18)
  A(rub(r,.37,'paper',.65),.61,.61,-.28)
  A(metal_settle(r,.36),.94,.37,.09);A(card_press(r,.25),.97,.29,-.10)
 elif k=='ability-change':
  A(rub(r,.44,'cardboard',.8),.04,.71,-.25)
  A(paper_flex(r,.32),.22,.58,.21)
  A(rub(r,.48,'paper',.78,'push'),.51,.79,.25)
  A(card_press(r,.22),.88,.19,-.03)
 elif k=='vote':
  A(rub(r,.28,'pencil',.85),.015,.63,-.21)
  A(paper_flex(r,.30),.22,.77,.17)
  A(rub(r,.22,'cardboard',.40,'push'),.48,.46,.02);A(card_press(r,.18),.62,.24,.0)
 elif k=='eliminated':
  A(metal_settle(r,.28),.025,.22,-.28)
  A(drawer_roll(r,1.21,True),.11,.78,.25)
  A(hydraulic(r,1.34),.22,.78,.03)
  A(metal_settle(r,.66),1.52,.48,.14);A(modal_contact(r,.62,[(89,1),(127,.55),(213,.31),(454,.16),(913,.06)],.165,.018,.08),1.53,.45,-.08)
  A(rub(r,.22,'steel',.30),1.77,.22,-.14)
 return s.end(goal,cap)

def main():
 assets={}
 for k in CUES:
  seed=int.from_bytes(hashlib.sha256(('shlyuz-v3-physical:'+k).encode()).digest()[:8],'big');x=event(k,np.random.default_rng(seed));
  name=f'sfx-{k}-object-v3.ogg';w=ROOT/'work'/f'{k}.wav';dest=OUT/name
  write(w,SR,np.asarray(x*32767,dtype=np.int16));subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(w),'-c:a','libvorbis','-q:a','5',str(dest)],check=True);w.unlink()
  y=np.frombuffer(subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-i',str(dest),'-f','f32le','-ac','2','-ar',str(SR),'-']),dtype='<f4').reshape(-1,2)
  peak=db(np.max(np.abs(y)));level=db(rms(y));tail=db(rms(y[-480:]));assert peak<-6 and tail<-45 and np.isfinite(y).all(),(k,peak,tail)
  assets[k]={'file':name,'duration_s':len(y)/SR,'peak_dBFS':round(peak,2),'rms_dBFS':round(level,2),'tail10ms_rms_dBFS':round(tail,2),'sha256':hashlib.sha256(dest.read_bytes()).hexdigest(),'bytes':dest.stat().st_size,'description':CUES[k][3],'seed':seed}
  print(k,assets[k]['duration_s'],round(peak,2),round(level,2),round(tail,2))
 (ROOT/'object-v3-manifest.json').write_text(json.dumps({'method':'Original procedural virtual foley; no third-party recordings; follows repository license. Candidate audition only, not integrated.','files':assets},indent=2,ensure_ascii=False)+'\n')
if __name__=='__main__':main()
