#!/usr/bin/env python3
"""Original virtual foley for Shlyuz. Deterministic synthesis; no samples or recordings.
Rebuilds all OGGs and manifest. Requires Python numpy/scipy and ffmpeg.
Every event is authored as a different object-side action, not randomly pitched UI beeps.
"""
from __future__ import annotations
import hashlib, json, math, os, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import butter,sosfilt
from scipy.io.wavfile import write

ROOT=Path(__file__).resolve().parent
SR=48000
OUT=ROOT/'audio'; OUT.mkdir(exist_ok=True)
WORK=ROOT/'work'; WORK.mkdir(exist_ok=True)


def tt(d): return np.arange(max(1,round(d*SR)),dtype=np.float64)/SR

def filt(x,lo=None,hi=None,order=2):
    if lo and hi: return sosfilt(butter(order,[lo,hi],fs=SR,btype='bandpass',output='sos'),x)
    if lo: return sosfilt(butter(order,lo,fs=SR,btype='highpass',output='sos'),x)
    return sosfilt(butter(order,hi,fs=SR,btype='lowpass',output='sos'),x)

def rms(x): return np.sqrt(np.mean(np.asarray(x)**2)+1e-14)

def unit(x): return x / max(rms(x),1e-9)

def noise(r,n,lo,hi): return unit(filt(r.normal(0,1,n),lo,hi))

def edge(t,attack=0.005,release=0.012):
    a=np.clip(t/max(attack,1/SR),0,1); d=np.clip((t[-1]-t)/max(release,1/SR),0,1)
    return (0.5-0.5*np.cos(np.pi*a))*(0.5-0.5*np.cos(np.pi*d))

def resonator(r,d,modes,decay=0.12, hardness=0.0):
    t=tt(d); y=np.zeros_like(t)
    # struck physically modal objects: mode frequencies irregular, higher modes die faster.
    for i,(f,g) in enumerate(modes):
        fd=f*(1+r.uniform(-.015,.015)); rate=(1+0.28*i)/decay
        phi=r.uniform(-.25,.25)
        y+=g*np.sin(2*np.pi*fd*t+phi)*np.exp(-rate*t)
    y+=hardness*noise(r,len(t),500,6000)*np.exp(-t/0.009)
    return y*edge(t,0.0015,0.015)

def wood(r,d=.24): return resonator(r,d,[(155,1),(228,.48),(391,.30),(713,.15),(1431,.05)],.075,.20)

def desk(r,d=.28): return resonator(r,d,[(105,1),(158,.7),(283,.37),(592,.18),(1078,.07)],.085,.25)

def steel(r,d=.40,pitch=1.0,decay=.125):
    return resonator(r,d,[(pitch*f,g) for f,g in [(237,1),(363,.55),(603,.27),(1033,.22),(1471,.1),(2620,.06)]],decay,.21)

def ring(r,d=.47,pitch=1.0):
    return resonator(r,d,[(pitch*f,g) for f,g in [(421,1),(638,.4),(1169,.25),(1597,.18),(2531,.10),(3796,.08)]],.16,.09)

def cloth(r,d=.29,rough=.8):
    t=tt(d); a=np.sin(np.pi*t/d)**1.35
    v=noise(r,len(t),220,1900)*.62+noise(r,len(t),1500,4400)*.18
    m=.55+.45*np.sin(2*np.pi*(17+3*r.random())*t+1.4*np.sin(2*np.pi*2.7*t))**2
    return v*a*m*rough*edge(t,.012,.02)

def paper(r,d=.26,thin=1.0):
    t=tt(d); n=len(t); y=np.zeros(n)
    # Irregular overlapping microfrictions simulate a bending paper sheet. No raw constant noise.
    for i in range(round(12+35*d)):
        start=int(r.uniform(0,d*.82)*SR); ln=max(2,int(r.uniform(.009,.051)*SR)); ln=min(ln,n-start)
        if ln<4:continue
        q=np.linspace(0,1,ln); env=(np.sin(np.pi*q)**1.4)*(r.uniform(.12,.65))
        y[start:start+ln]+=noise(r,ln,850*thin,4300*thin)*env
    broad=.5*noise(r,n,500*thin,2300*thin)*(np.sin(np.pi*t/d)**1.9)
    return (y*.50+broad)*edge(t,.009,.012)

def tear(r,d=.30):
    t=tt(d); n=len(t); y=np.zeros(n)
    for f in np.linspace(.035,.96,27):
        st=int((f*d+r.normal(0,.004))*SR); st=max(0,min(st,n-5)); l=min(int(r.uniform(.004,.023)*SR),n-st)
        if l<3:continue
        q=np.linspace(0,1,l); y[st:st+l]+=(np.sin(np.pi*q)**1.5)*noise(r,l,1200,5200)*r.uniform(.2,.7)
    return y*edge(t,.006,.014)*.48

def scrape(r,d=.31,metal=False):
    t=tt(d); n=len(t)
    lo,hi=(430,3500) if metal else (230,2100)
    y=noise(r,n,lo,hi)*(.42+.24*np.sin(2*np.pi*(22+r.uniform(-5,5))*t)**2)
    for f in (235,443,733) if metal else (104,173,271):
        y+=.12*np.sin(2*np.pi*(f*t+19*t*t)+r.random()*2*np.pi)
    env=np.sin(np.pi*t/d)**1.25
    return y*env*edge(t,.008,.016)

def ratchet(r,d=.26,teeth=9,metal=True):
    t=tt(d); y=np.zeros_like(t)
    pos=np.cumsum(r.uniform(.70,1.3,teeth));pos=(pos-pos[0])/max(pos[-1]-pos[0],1e-6)*(d-.065)
    for i,p in enumerate(pos):
        hit=(steel(r,.06,1+r.uniform(-.18,.18),.022) if metal else wood(r,.05))
        idx=int(p*SR); ln=min(len(hit),len(y)-idx); y[idx:idx+ln]+=hit[:ln]*r.uniform(.09,.31)
    return y*edge(t,.001,.012)

def latch(r,d=.16):
    t=tt(d); x=steel(r,d,1.12,.033)*.55; y=desk(r,d)*.38
    k=int(r.uniform(.022,.038)*SR); x[k:]+=y[:len(x)-k]
    return x*edge(t,.001,.010)

def brush(r,d=.35,up=True,lo=280,hi=2600):
    t=tt(d); n=len(t); env=(np.sin(np.pi*t/d)**(1.6 if up else 2.4))
    low=noise(r,n,lo,(lo+hi)*.55); high=noise(r,n,hi*.52,hi)
    m=np.linspace(0,1,n) if up else np.linspace(1,0,n)
    return (low*(1-.65*m)+high*m*.67)*env*edge(t,.01,.025)

def pressure(r,d=.72,fall=True):
    t=tt(d); freq=(170 if fall else 103); sweep=(-65 if fall else 60)
    f=freq+sweep*(t/d)**.85; phase=2*np.pi*np.cumsum(f)/SR
    # low mechanical motor hum plus transient filtered pressure release, completely fades.
    y=.72*np.sin(phase)+.28*np.sin(2*phase+.3)+.10*np.sin(3.13*phase)
    y+=.16*noise(r,len(t),170,1500)*(.8+.2*np.sin(t*90))
    return y*(np.sin(np.pi*t/d)**(.75 if fall else 1.4))*edge(t,.018,.05)

def body(r,d=.16): return resonator(r,d,[(94,1),(152,.45),(288,.19),(510,.07)],.057,.06)

class Scene:
    def __init__(self,r,d): self.r=r;self.y=np.zeros((round(d*SR),2)); self.d=d
    def add(self,x,t,g,pan=0):
        st=max(0,int(t*SR)); ln=min(len(x),len(self.y)-st)
        if ln<=0:return
        pan=np.clip(pan,-.65,.65)
        self.y[st:st+ln,0]+=x[:ln]*g*math.sqrt((1-pan)/2)
        self.y[st:st+ln,1]+=x[:ln]*g*math.sqrt((1+pan)/2)
    def result(self,target_rms,peak_limit):
        x=self.y.copy(); wet=x.copy()*0
        # Short room reflections, modelled without recorded impulse response.
        for dt,amp,cross in [(.012,.065,.30),(.026,.052,.77),(.041,.032,.8),(.064,.015,.4),(.089,.008,.2)]:
            k=round(dt*SR); wet[k:]+=amp*(x[:-k]*(1-cross)+x[:-k,::-1]*cross)
        x+=wet
        x=np.stack([filt(x[:,i],62,7800,2) for i in range(2)],axis=1)
        # softly saturate to bind modal and friction layers, then one gain adjustment.
        maxamp=max(np.max(np.abs(x)),1e-8); x=np.tanh(x/maxamp*.96)/np.tanh(.96)*maxamp
        # Apply common fade to existing file boundary, avoid exact nonzero endpoints.
        t=tt(self.d); x*=edge(t[:len(x)],.0025,.045)[:,None]
        gain=min(10**(target_rms/20)/rms(x),10**(peak_limit/20)/max(np.max(np.abs(x)),1e-9))
        return x*gain

# Per-event choreography. Variant 0/1/2 alter motion/timing/material; not mere random pitch.
# Durations include short natural tails; "ready" and "vote" stay short for frequent events.
PROFILES={
 'profession':(.91, -24,-9,'Heavy dossier lands, cover opens, archivist stamps it.'),
 'biology':(.68,-27,-12,'Soft double body resonance under thin chart paper.'),
 'health':(.72,-26,-11,'Medical chart, small instrument sliding and resting.'),
 'hobby':(.71,-27,-11,'Wooden workbench bits and note folding.'),
 'inventory':(.75,-26,-11,'Canvas rustle, zipper/buckle and bag settling.'),
 'fact':(.73,-27,-11,'Memo unsealed, paper opened and note laid flat.'),
 'dossier':(.87,-25,-10,'Thick cardboard folder slides, page flips and desk thump.'),
 'ability-reveal':(1.20,-23,-8,'Special-file drawer, lock and expressive resonant reveal.'),
 'ability-private':(.54,-31,-14,'Private quiet paper/equipment movement, no prominent room cue.'),
 'ability-change':(.97,-24,-9,'Record exchanged with sliding document and mechanical selector.'),
 'ability-vote':(.87,-24,-9,'Override stamp seated into its mechanism.'),
 'ready':(.44,-29,-12,'Small identification badge settles into latch.'),
 'vote':(.57,-27,-11,'Pencil marks ballot; folded paper enters slot.'),
 'tally':(1.03,-25,-10,'Ballot-counting roller advances and stops.'),
 'ballot-close':(.91,-24,-9,'Ballot box shutter slides and locks.'),
 'door':(1.60,-22,-8,'Bunker gate starts, heavy steel moves, then lock seats.'),
 'eliminated':(1.84,-23,-8,'Gate pressure falls, massive closed latch, mournful metal tail.'),
 'finale':(2.14,-23,-8,'Suspense resolves into warm metallic enclosure, with object textures.'),
 'rules':(.78,-27,-11,'Training dossier unfolds and settles.'),
 'round':(.89,-25,-10,'Turn counter mechanism advances one notch.'),
 'discussion':(.74,-28,-12,'Discussion/focus scene: folder moves aside gently.'),
 'shelter':(1.32,-24,-9,'Observation hatch opens with weight and machinery.'),
}

def event(key,v,r):
    d,tr,pk,_=PROFILES[key]; s=Scene(r,d)
    j=[0,.035,-.024][v]; p=[-.12,.10,0][v]
    A=s.add
    if key=='profession':
        A(scrape(r,.29+v*.025),.012,.35,-.3)
        A(desk(r),.17+j,.80,0); A(paper(r,.3+v*.014,.85),.20,.42,.18)
        A(wood(r,.30),.49+j,.50,-.05); A(steel(r,.34,.77),.50+j,.15,.13)
        if v==2: A(paper(r,.12,1.12),.06,.22,.38)
    elif key=='biology':
        A(paper(r,.27,1.12),.008,.29,-.12)
        A(body(r,.20),.19+j,.45,.0); A(body(r,.20),.32+j,.32,.0)
        A(paper(r,.14,.95),.39,.16,.22)
        if v==1:A(wood(r,.14),.13,.14,-.2)
    elif key=='health':
        A(scrape(r,.22+v*.02,True),.018,.28,-.20)
        A(paper(r,.27),.0,.22,.24); A(ring(r,.32,1.04+v*.07),.28+j,.27,.15)
        A(latch(r,.14),.42+j,.30,-.12); A(desk(r,.16),.43+j,.18,0)
    elif key=='hobby':
        A(wood(r,.14),.016,.36,-.22)
        A(wood(r,.16),.10+j,.35,.19);A(scrape(r,.21),.09,.25,-.1)
        A(paper(r,.31,1.08),.19+j,.42,.17)
        A(wood(r,.20),.43+j,.32,-.1)
        if v==2:A(ratchet(r,.20,5,False),.30,.20,.25)
    elif key=='inventory':
        A(cloth(r,.36+v*.036),.0,.55,-.2)
        A(ratchet(r,.25+v*.014,9+v*2,False),.16+j,.66,.23)
        A(latch(r),.42+j,.42,.04);A(desk(r,.20),.44+j,.20,0)
    elif key=='fact':
        A(paper(r,.15,1.10),.012,.34,-.24); A(tear(r,.21+v*.018),.115+j,.48,.12)
        A(paper(r,.28,.97),.25+j,.38,.15);A(wood(r,.19),.48+j,.35,0)
    elif key=='dossier':
        A(scrape(r,.28+v*.025),.01,.44,-.27);A(desk(r,.24),.21+j,.54,0)
        A(paper(r,.31,.92),.28+j,.60,.25);A(wood(r,.19),.62+j,.24,-.12)
    elif key=='ability-reveal':
        A(brush(r,.39,True,280,3000),.006,.39,-.16); A(scrape(r,.42,True),.09,.32,.2)
        A(latch(r),.31+j,.45,.0); A(desk(r,.35),.52+j,.73,0)
        A(ring(r,.59,.79+v*.08),.53+j,.33,-.1); A(steel(r,.58,.68),.54+j,.35,.24)
    elif key=='ability-private':
        A(cloth(r,.22),.008,.37,-.14);A(paper(r,.20,1.05),.13+j,.34,.15)
        A(wood(r,.16),.27+j,.21,0)
    elif key=='ability-change':
        A(paper(r,.23,1.05),.03,.36,-.3); A(scrape(r,.29,True),.22+j,.36,.25)
        A(ratchet(r,.22,6+v%2),.34+j,.47,.12)
        A(desk(r),.62+j,.46,0); A(steel(r,.27,1.02),.63+j,.25,-.09)
    elif key=='ability-vote':
        A(paper(r,.24,.93),.014,.29,.12);A(scrape(r,.22),.17+j,.27,-.11)
        A(desk(r,.27),.37+j,.64,0);A(latch(r),.40+j,.33,.2);A(ring(r,.33,.79),.39+j,.18,-.2)
    elif key=='ready':
        A(scrape(r,.12+.02*v),.0,.21,-.12);A(wood(r,.15),.085+j,.35,.17)
        A(latch(r,.17),.16+j,.43,0);A(ring(r,.20,1.25+v*.1),.18+j,.16,.12)
    elif key=='vote':
        A(scrape(r,.17+v*.015),.0,.24,-.18);A(paper(r,.19,.95),.10+j,.39,.2)
        A(desk(r,.18),.29+j,.32,0); A(latch(r,.14),.33+j,.28,.11)
    elif key=='tally':
        A(ratchet(r,.52,8+v*2),0.015,.58,-.12);A(scrape(r,.38,True),.10,.20,.19)
        A(latch(r),.55+j,.42,.0); A(desk(r,.31),.60+j,.62,0)
    elif key=='ballot-close':
        A(scrape(r,.37+v*.03,True),.02,.37,-.24);A(ratchet(r,.28,9+v),.22+j,.31,.2)
        A(desk(r,.23),.51+j,.76,0);A(steel(r,.29,.82),.54+j,.39,.12)
        A(latch(r),.62+j,.25,-.12)
    elif key=='door':
        A(latch(r),.013,.32,-.24);A(pressure(r,.91+v*.04,False),.11,.42,.0)
        A(scrape(r,.74,True),.15,.33,.22);A(ratchet(r,.4,9),.61+j,.38,-.16)
        A(desk(r,.46),1.04+j,.80,0); A(steel(r,.49,.59,.16),1.06+j,.58,-.2)
        A(latch(r,.18),1.25+j,.55,.13)
    elif key=='eliminated':
        A(pressure(r,1.07+v*.05,True),.035,.52,0);A(scrape(r,.72,True),.25,.23,-.27)
        A(brush(r,.65,False,160,2000),.22,.25,.19);A(desk(r,.49),1.06+j,.88,0)
        A(steel(r,.62,.48,.17),1.08+j,.43,.20);A(latch(r,.19),1.26+j,.26,-.1)
    elif key=='finale':
        A(brush(r,.52,True,250,2300),.02,.33,-.22);A(latch(r,.24),.39+j,.32,.22)
        A(desk(r,.55),.64+j,.70,0);A(steel(r,.95,.77,.24),.67+j,.41,-.13)
        A(ring(r,1.1,.85+v*.03),.73+j,.30,.18);A(steel(r,.95,.96,.20),.88+j,.21,.08)
        A(ring(r,.75,1.05+v*.025),1.10+j,.13,-.11)
    elif key=='rules':
        A(paper(r,.33+v*.027,.96),.01,.52,-.12);A(wood(r,.19),.23+j,.40,.19)
        A(paper(r,.25,1.15),.31+j,.28,.15);A(desk(r,.16),.50+j,.26,-.06)
    elif key=='round':
        A(ratchet(r,.3+v*.016,5+v),.015,.54,-.22);A(steel(r,.19,1.08),.24+j,.32,.18)
        A(desk(r,.24),.42+j,.57,0);A(ring(r,.36,.8+v*.07),.45+j,.22,.05)
    elif key=='discussion':
        A(scrape(r,.37+v*.021),.012,.35,-.22);A(paper(r,.24,1.04),.19+j,.29,.21)
        A(wood(r,.19),.45+j,.25,0)
    elif key=='shelter':
        A(latch(r),.015,.38,-.18);A(pressure(r,.83+v*.035,False),.13,.35,0)
        A(scrape(r,.59,True),.17+j,.35,.22);A(steel(r,.42,.67),.77+j,.39,-.1)
        A(desk(r,.35),.82+j,.53,0)
    else: raise ValueError(key)
    return s.result(tr,pk)


def ffmpeg(args): subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y',*map(str,args)],check=True)
def db(a): return round(20*np.log10(max(float(a),1.e-10)),2)

def inspect_ogg(path):
    data=subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-i',str(path),'-f','f32le','-ac','2','-ar',str(SR),'-'])
    x=np.frombuffer(data,dtype='<f4').reshape(-1,2)
    n=len(x); assert n>0 and np.isfinite(x).all()
    return {'duration_s':round(n/SR,4),'decoded_peak_dBFS':db(np.max(np.abs(x))),'decoded_rms_dBFS':db(rms(x)),'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'bytes':path.stat().st_size},x

def main():
    variant_map={}; lengths={}; details={}; renderings={}
    for k in PROFILES:
        variant_map[k]=[]
        for v in range(3):
            seed=int.from_bytes(hashlib.sha256(f'shlyuz-original-virtual-foley:{k}:{v+1}'.encode()).digest()[:8],'big')
            r=np.random.default_rng(seed); x=event(k,v,r)
            n=f'sfx-{k}-v{v+1}.ogg'; src=WORK/(n+'.wav'); dst=OUT/n
            write(src,SR,np.asarray(x*32767,dtype=np.int16));ffmpeg(['-i',src,'-c:a','libvorbis','-q:a','5',dst])
            m,y=inspect_ogg(dst); assert m['decoded_peak_dBFS']<=-6.0 and m['decoded_rms_dBFS']>=-34
            assert abs(m['duration_s']-PROFILES[k][0])<0.035
            assert rms(y[-round(.012*SR):])<.006, (k,v,'tail',rms(y[-round(.012*SR):]))
            variant_map[k].append(n);lengths[n]=m['duration_s'];details[n]={'event':k,'variant':v+1,'seed':seed,'description':PROFILES[k][3],**m};renderings[n]=y
            src.unlink()
    # 22 events, 3 variants each, separated and grouped; optional shorter one-variant demo.
    def montage(vs,name):
        out=[]; cues=[]; elapsed=0
        for k in PROFILES:
            for i in vs:
                name2=variant_map[k][i]; y=renderings[name2]
                cues.append({'start_s':round(elapsed,3),'event':k,'file':name2,'end_s':round(elapsed+len(y)/SR,3)})
                out.append(y);out.append(np.zeros((int(.48*SR),2),dtype=np.float32));elapsed+=len(y)/SR+.48
            out.append(np.zeros((int(.28*SR),2),dtype=np.float32));elapsed+=.28
        x=np.concatenate(out); w=WORK/(name+'.wav');write(w,SR,np.asarray(np.clip(x,-1,1)*32767,dtype=np.int16));ffmpeg(['-i',w,'-c:a','libmp3lame','-b:a','160k',ROOT/(name+'.mp3')]);w.unlink()
        (ROOT/(name+'-timestamps.json')).write_text(json.dumps(cues,ensure_ascii=False,indent=2)+'\n')
    montage([0],'Shlyuz-SFX-audition');montage([0,1,2],'Shlyuz-SFX-all-variants')
    manifest={'version':1,'license':'Original project asset (no third-party recordings; follows repository license)','sampleRate':SR,'channels':2,'codec':'Vorbis','sfxVariants':variant_map,'sfxDurationSec':lengths,'assets':details}
    (ROOT/'foley-variants.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print(len(details),'assets',sum(x['bytes'] for x in details.values()),'bytes',sum(lengths.values()),'seconds')
    print('peak range',min(x['decoded_peak_dBFS'] for x in details.values()),max(x['decoded_peak_dBFS'] for x in details.values()),'rms range',min(x['decoded_rms_dBFS'] for x in details.values()),max(x['decoded_rms_dBFS'] for x in details.values()))
if __name__=='__main__':main()
