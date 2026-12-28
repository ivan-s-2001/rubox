import ctypes as C, ctypes.util, numpy as np, wave, subprocess, pathlib, math
P=pathlib.Path('/tmp/rubox-board-cue-art')
sr=44100
# Original procedural instrument voices; no soundfonts, third-party samples or recordings.
def voice(ch,n,v,dur,seed):
 rng=np.random.default_rng(seed);tail=.18 if ch in [0,1,2,4] else .55 if ch==3 else .04
 t=np.arange(int((dur+tail)*sr))/sr;f=440*2**((n-69)/12);w=2*np.pi*f*t;attack=.024 if ch in [0,1] else .005
 env=np.minimum(1,t/attack)*np.exp(-np.maximum(t-dur,0)/(tail/4)); amp=v/127
 if ch in [0,1]:
  # rounded asymmetric brass with slight flutter; layer section only for ch1
  vibr=(.055 if ch==0 else .035)*np.sin(2*np.pi*5.2*t);x=sum(np.sin(k*(w+vibr)+.05*k)/(k**1.25) for k in range(1,7));x=np.tanh(.75*x);x*=.8+.2*np.exp(-t*5)
  if ch==1:x=.68*x+.32*sum(np.sin(k*w*1.003)/(k**1.3) for k in range(1,5))
 elif ch==2:
  x=np.sin(w)+.36*np.sin(2*w)+.16*np.sin(3*w);x*=np.exp(-t*2.7)
 elif ch==3:
  x=np.sin(w)*np.exp(-t*2.8)+.22*np.sin(4*w)*np.exp(-t*9)+.09*np.sin(9*w)*np.exp(-t*15)
 elif ch==4:
  x=sum(np.sin(k*w+.17*k)/k*np.exp(-t*(4+1.5*k)) for k in range(1,7))
 else:
  z=rng.normal(0,1,len(t));x=np.r_[0,np.diff(z)]*np.exp(-t*(55 if n==42 else 24))*.21
  if n==38:x+=.42*np.sin(2*np.pi*170*t)*np.exp(-t*28)
  if n==49:x+=.1*np.sin(2*np.pi*2700*t)*np.exp(-t*15)
 return (x*env*amp).astype(np.float32)
def render(name,dur,events):
 a=np.zeros((int(dur*sr),2),np.float32);level={0:.22,1:.11,2:.24,3:.22,4:.08,9:.13};pan={0:.14,1:-.12,2:0,3:.25,4:-.27,9:.03}
 for i,(start,ln,ch,n,v) in enumerate(events):
  x=voice(ch,n,v,ln,i+107);pos=int(start*sr);x=x[:max(0,len(a)-pos)];p=pan[ch];a[pos:pos+len(x),0]+=x*level[ch]*(1-p);a[pos:pos+len(x),1]+=x*level[ch]*(1+p)
 # short room reflections, wholly procedural
 dry=a.copy()
 for sec,g in [(.047,.11),(.071,.075),(.113,.045),(.153,.03)]:
  off=int(sec*sr);a[off:]+=dry[:-off,::-1]*g
 fade=int(.18*sr);a[-fade:]*=np.linspace(1,0,fade)[:,None];peak=max(.01,np.max(np.abs(a)));a*=.56/peak
 save(name,a)
def save(name,a):
 w=P/(name+'.wav');o=P/(name+'.ogg');a=np.clip(a,-1,1)
 with wave.open(str(w),'wb') as f:f.setnchannels(2);f.setsampwidth(2);f.setframerate(sr);f.writeframes((a*32767).astype('<i2').tobytes())
 subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(w),'-c:a','libvorbis','-q:a','5',str(o)],check=True);print(name,len(a)/sr,o.stat().st_size)
def notes(start,beats,ch,vel=75):return [(start+t,l,ch,n,vel) for t,l,n in beats]
def chord(t,d,ch,ns,vel):return [(t,d,ch,n,vel) for n in ns]
# Entirely original short game-show cue; irregular swing-like syncopation, not adapted from existing music.
E=[]
# 4 bars, 176 BPM, muted compact brass/clean guitar/bass/vibes. No commercial recording or melody used.
T=.342
for i,(bass,voicing) in enumerate([(46,[58,62,65,69]),(43,[55,58,62,65]),(48,[60,63,67,70]),(41,[53,57,60,63]),(46,[58,62,65,69])]):
 t=i*4*T
 if i==4:
  E+=chord(t,.62,1,[58,62,65,70],86)+chord(t,.5,3,[70,74,77],69)+[(t,.65,2,bass,83)]
 else:
  for off,n in [(0,bass),(1,bass+7),(2,bass+3),(3,bass+7)]:E.append((t+off*T,.26,2,n,72))
  for off in [0,.68,2,2.7]:E+=chord(t+off*T,.12,4,voicing,55)
  for off in [1,3]:E.append((t+off*T,.09,9,38,53))
  for off in [0,.7,1,1.7,2,2.7,3,3.7]:E.append((t+off*T,.05,9,42,37))
# Original punctuated sequence
for t,d,n in [(0.01,.22,65),(.25,.12,68),(.44,.25,70),(.83,.17,69),(1.15,.22,65),(1.42,.3,63),(1.86,.13,65),(2.07,.42,67),(2.76,.22,70),(3.10,.14,73),(3.32,.23,74),(3.85,.22,72),(4.13,.14,69),(4.35,.25,67),(4.75,.18,60),(5.15,.18,65),(5.48,.65,70)]:E.append((t,d,0,n,87))
render('opening-sting',6.5,E)
render('cat-sting',2.2,notes(0,[(0,.16,62),(.22,.15,65),(.5,.2,61),(.89,.18,68),(1.22,.47,66)],3,72)+notes(0,[(0,.36,43),(.51,.28,46),(1.2,.43,42)],2,70))
render('auction-sting',1.8,notes(0,[(.03,.22,57),(.27,.12,62),(.46,.22,65),(.78,.45,69)],0,83)+chord(.78,.5,1,[57,62,65,69],73)+[(.8,.15,9,38,61)])
render('final-sting',3.3,notes(0,[(0,.25,58),(.4,.25,63),(.8,.3,65),(1.34,.3,68),(1.83,.24,69),(2.15,.62,70)],0,82)+chord(0,.63,1,[46,53,58,62],62)+chord(.8,.8,1,[48,55,60,63],66)+chord(2.15,.7,1,[46,58,62,65,70],84)+[(0,.15,9,49,45),(2.15,.14,9,49,64)])
# Original deterministic designed foley (no samples). Short cues deliberately leave speech clear.
rng=np.random.default_rng(3112)
def foley(name,dur,kind):
 t=np.arange(int(dur*sr))/sr;noise=rng.normal(0,1,len(t));en=lambda a,d:np.exp(-t*d)*np.minimum(1,t/a)
 if kind=='buzz':x=(np.sin(2*np.pi*480*t)+.35*np.sin(2*np.pi*960*t))*en(.007,16)+.09*noise*en(.001,45)
 elif kind=='gavel':x=.45*np.sin(2*np.pi*(135*t+80*t*t))*en(.001,38)+.4*noise*en(.0007,58)+.09*np.sin(2*np.pi*1800*t)*en(.001,90)
 elif kind=='flip':x=.2*noise*en(.002,30)+.5*np.sin(2*np.pi*(280*t-120*t*t))*en(.002,32)
 elif kind=='correct':x=.6*np.sin(2*np.pi*659*t)*en(.01,5)+.4*np.sin(2*np.pi*880*t)*en(.012,6)+.28*np.sin(2*np.pi*1318*t)*en(.008,9)
 else:x=.45*np.sin(2*np.pi*(245*t-80*t*t))*en(.015,8)+.22*np.sin(2*np.pi*184*t)*en(.015,10)
 x*=.46/max(.01,np.max(np.abs(x)));st=np.stack([x,x],axis=1);st[-int(.02*sr):]*=np.linspace(1,0,int(.02*sr))[:,None];save(name,st)
for n,d,k in [('buzzer-hit',.32,'buzz'),('gavel-hit',.32,'gavel'),('plate-flip',.27,'flip'),('correct-mark',.6,'correct'),('miss-mark',.55,'miss')]:foley(n,d,k)
