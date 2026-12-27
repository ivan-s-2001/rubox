"""Original RuBox menu bed and joined-player cue. No existing music sampled.
Requires Python/numpy and FFmpeg. 8-bar loop, swung marimba and electric bass.
"""
from pathlib import Path
import math, wave, subprocess
import numpy as np
ROOT=Path(__file__).resolve().parents[1]; out=ROOT/'public/assets/menu';out.mkdir(parents=True,exist_ok=True)
SR=44100; beat=60/112; loop_s=32*beat; N=round(loop_s*SR)
rng=np.random.default_rng(20261227); stereo=np.zeros((N,2),np.float64)
def add(x,at,pan=0,gain=1):
 i=(np.arange(len(x))+round(at*SR))%N
 stereo[i,0]+=x*gain*math.sqrt((1-pan)*.5);stereo[i,1]+=x*gain*math.sqrt((1+pan)*.5)
def f(note):return 440*2**((note-69)/12)
def tone(note,dur,kind='mallet'):
 t=np.arange(round(SR*dur))/SR;hz=f(note)
 if kind=='bass':
  x=(np.sin(2*np.pi*hz*t)+.18*np.sin(4*np.pi*hz*t)+.07*np.sin(6*np.pi*hz*t))*np.exp(-t*4.2);env=np.minimum(1,t/.011)*np.minimum(1,(dur-t)/.032)
 elif kind=='chord':
  x=(np.sin(2*np.pi*hz*t)+.26*np.sin(2*np.pi*hz*2.002*t)+.075*np.sin(2*np.pi*hz*3.001*t))*np.exp(-t*6.3);env=np.minimum(1,t/.009)*np.minimum(1,(dur-t)/.032)
 else:
  x=np.sin(2*np.pi*hz*t)*np.exp(-t*7)+.21*np.sin(2*np.pi*hz*3.99*t)*np.exp(-t*17)+.055*np.sin(2*np.pi*hz*9.1*t)*np.exp(-t*27);env=np.minimum(1,t/.004)*np.minimum(1,(dur-t)/.025)
 return x*env
# Common isolated harmonic materials, not a reconstruction of any piece.
chords=[(48,[64,67,69,72]),(51,[63,67,70,72]),(50,[65,69,72,76]),(43,[65,67,72,74]),(45,[64,67,72,76]),(41,[65,69,72,74]),(50,[66,69,72,77]),(43,[65,69,71,74])]
# A distinct six-part phrase with rests and a small closing pickup.
melodies=[[(0,76),(0.67,79),(1.5,81),(2.67,76),(3.5,74)],[(0,75),(1.0,79),(1.67,82),(2.5,79),(3.67,72)],[(0.67,77),(1.5,76),(2.67,74),(3.5,69)],[(0,71),(0.67,74),(1.67,79),(3,77)],[(0,76),(1.0,72),(1.67,74),(2.67,76),(3.5,81)],[(0,77),(0.67,74),(1.5,72),(2.67,69),(3.67,72)],[(0,78),(1.0,81),(1.67,77),(2.67,74),(3.5,71)],[(0,74),(0.67,77),(1.5,79),(2.5,71),(3.67,72)]]
for j,(root,notes) in enumerate(chords):
 start=j*4*beat
 for off,n in [(0,root),(1.5,root+12),(2,root+7),(3.5,root+2)]:add(tone(n,.36,'bass'),start+off*beat,-.05,.18)
 for off in [.66,2.66]:
  for k,n in enumerate(notes):add(tone(n,.32,'chord'),start+off*beat+k*.006,-.28+k*.18,.050)
 for off,n in melodies[j]:add(tone(n,.43),start+off*beat,.22,.11)
 # Soft rim, brush shakers, and a round kick.
 for b in range(4):
  t=np.arange(round(SR*.13))/SR;fr=56+35*np.exp(-t*35);phase=np.cumsum(fr)*2*np.pi/SR
  if b in [0,2]:add(np.sin(phase)*np.exp(-t*26)*np.minimum(1,t/.004),start+b*beat,0,.12)
  if b in [1,3]:add((rng.standard_normal(len(t))*.42+np.sin(2*np.pi*181*t)*.28)*np.exp(-t*42)*np.minimum(1,t/.005),start+b*beat,.13,.055)
  for off in [0,.66]:
   sh=rng.standard_normal(len(t));sh=np.diff(sh,prepend=0);sh*=np.exp(-t*65)*np.minimum(1,t/.004);add(sh,start+(b+off)*beat,-.30,.009 if off==0 else .015)
# Short diffuse room tap, using circular shifts to preserve exact loop tails.
for delay,g in [(0.063,.055),(.107,.036),(.173,.025)]:stereo+=np.roll(stereo[:,::-1],round(SR*delay),axis=0)*g
stereo=np.tanh(stereo*1.35);stereo*=.68/max(abs(stereo).max(),.68)
def save(name,arr):
 tmp=out/(name+'.wav');dest=out/(name+'.ogg');ar=np.clip(arr,-1,1); 
 if ar.ndim==1: ar=ar[:,None]
 with wave.open(str(tmp),'wb') as w:w.setparams((ar.shape[1],2,SR,0,'NONE','not compressed'));w.writeframes((ar*32767).astype('<i2').tobytes())
 subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(tmp),'-c:a','libvorbis','-q:a','5',str(dest)],check=True);tmp.unlink()
save('bed-menu',stereo)
t=np.arange(round(SR*.23))/SR;x=(np.sin(2*np.pi*(510*t+980*t*t/2))*.54+np.sin(2*np.pi*783*t)*.18)*np.exp(-t*21)*np.minimum(1,t/.006);save('fx-join',x*.50)
print('Original loop',len(stereo)/SR,'seconds, peak',20*np.log10(abs(stereo).max()))
