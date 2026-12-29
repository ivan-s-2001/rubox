import numpy as np, pathlib,json,subprocess, hashlib
SR=32000;rng=np.random.default_rng(20261230);manifest={'sfx':{}};pathlib.Path('audio').mkdir(exist_ok=True)
def make(kind,d):
 t=np.arange(int(SR*d))/SR;y=np.zeros_like(t)
 def modal(start,decay,modes,amp):
  x=np.clip(t-start,0,None);env=(1-np.exp(-x*300))*np.exp(-decay*x)*(t>=start);return amp*env*sum(g*np.sin(2*np.pi*(f*x+.5*s*x*x)+i*.8) for i,(f,g,s) in enumerate(modes))
 def paper(start,width):
  # brief, finite rustle; no continuous noise at all.
  x=t-start;e=np.exp(-.5*(x/width)**2);n=rng.normal(size=len(t));n=np.convolve(n,[.12,.28,.2,-.25,-.2,-.15],mode='same');return e*n*.12
 if kind=='card':y=paper(.07,.025)+paper(.14,.02)*.45+modal(.16,30,[(190,1,0),(280,.25,0)],.12)
 if kind=='dossier':y=paper(.13,.04)+paper(.29,.035)*.6+modal(.35,20,[(83,1,-2),(164,.32,0),(240,.15,0)],.32)
 if kind=='door':
  # Wooden/metal hinge stick-slip: falling pitch and modulated friction harmonics, then latch thud.
  phase=2*np.pi*(210*t-50*t*t+4*np.sin(2*np.pi*1.6*t));env=np.sin(np.pi*np.clip(t/.72,0,1))**2;stick=.38+.62*np.sin(2*np.pi*19*t)**2;y=env*stick*(.11*np.sin(phase)+.055*np.sin(phase*2.7)+.018*np.sin(phase*5.2));y+=modal(.7,12,[(71,1,-9),(129,.42,-4),(296,.18,0),(570,.09,0)],.45);y+=modal(.86,31,[(325,1,0),(574,.35,0),(911,.2,0)],.16)
 if kind=='vote':y=modal(.04,30,[(220,1,0),(330,.22,0)],.22)+modal(.14,28,[(293,1,0),(440,.28,0)],.16)
 if kind=='reveal':y=paper(.08,.035)*.7+modal(.17,12,[(130,1,0),(196,.35,0),(261,.18,0)],.25)
 if kind=='tally':y=modal(.04,44,[(260,1,0),(390,.18,0)],.24)+modal(.15,36,[(320,1,0),(480,.17,0)],.18)
 if kind=='eliminated':y=modal(.08,7,[(93,1,-12),(146,.4,-6),(280,.13,0)],.42)+modal(.30,20,[(62,1,0),(113,.36,0)],.18)
 if kind=='finale':y=modal(.04,4,[(130,1,0),(196,.4,0),(261,.2,0)],.33)+modal(.2,4,[(174,1,0),(261,.35,0),(348,.2,0)],.17)
 if kind=='ready':y=modal(.03,25,[(180,1,0),(270,.22,0)],.21)
 if kind=='tick':y=modal(0,70,[(400,1,0),(580,.22,0)],.13)
 y*=np.clip((d-t)/.03,0,1);y-=y.mean();y*=min(.50/max(np.max(np.abs(y)),1e-8),.07/np.sqrt(np.mean(y*y)+1e-10));return np.column_stack([y,y])
for k,d in {'card':.32,'dossier':.56,'door':1.16,'vote':.35,'reveal':.56,'tally':.37,'eliminated':.7,'finale':1.1,'ready':.32}.items():
 p=pathlib.Path('audio/sfx-'+k+'.ogg');a=make(k,d);subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','pipe:','-c:a','libvorbis','-q:a','5',str(p)],input=a.astype('float32').tobytes(),check=True);v=np.frombuffer(subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-i',str(p),'-f','f32le','-']),dtype='float32');rms=20*np.log10(np.sqrt(np.mean(v*v))+1e-12);pk=20*np.log10(np.max(np.abs(v))+1e-12);manifest['sfx'][k]={'file':str(p),'loop':False,'duration':len(v)/(SR*2),'rmsDbfs':round(float(rms),2),'peakDbfs':round(float(pk),2),'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bytes':p.stat().st_size};print(k,rms,pk)
pathlib.Path('effects-manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
