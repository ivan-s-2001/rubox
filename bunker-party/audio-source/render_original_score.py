#!/usr/bin/env python3
"""Original, sample-free procedural score for «Шлюз», authored Dec 30, 2026.
No external music, MIDI, samples, or soundfonts are used. NumPy/SciPy generate
modal felt piano, chamber-like harmonic tones and short bass/metal accents.
Every voice and room tail is summed modulo the loop length for continuous loops.
"""
from pathlib import Path
import hashlib, json, math, re, subprocess, sys
import numpy as np
from scipy.signal import butter, sosfilt
from scipy.io.wavfile import write

SR=32000
OUT=Path(__file__).resolve().parent
AUDIO=OUT/'audio'; RAW=OUT/'raw'; AUDIO.mkdir(exist_ok=True); RAW.mkdir(exist_ok=True)
TWOPI=2*np.pi
RNG=np.random.default_rng(20261230)

def hz(m): return 440*2**((m-69)/12)
def db(v): return float(20*np.log10(max(abs(v),1e-12)))
def smooth_attack(t,a): return np.clip(t/max(a,0.001),0,1)**2*(3-2*np.clip(t/max(a,0.001),0,1))
def smooth_release(t,end,r):
    x=np.clip((end-t)/max(r,0.001),0,1)
    return x*x*(3-2*x)

def v_pan(s,pan):
    """Constant power, a single note is panned, never phase-widened by polarity."""
    theta=(pan+1)*np.pi/4
    return np.stack((s*np.cos(theta),s*np.sin(theta)),axis=1).astype(np.float32)

def felt(m,vel,dur):
    f=hz(m); end=dur+min(2.4,1.3+0.006*(74-m)); t=np.arange(int(SR*end),dtype=np.float64)/SR
    # Slightly inharmonic coupled piano-string modes, fast high-frequency decay.
    a=np.zeros(len(t)); bright=0.8+vel*0.2
    for n,w in enumerate([1.,.50,.27,.15,.082,.046,.026,.014],1):
        fn=f*n*np.sqrt(1+0.00006*n*n)
        if fn>4500: break
        tau=(1.9+0.012*(62-m))/(n**.68)
        decay=np.exp(-t/tau)
        phase=RNG.uniform(0,TWOPI)
        det=(1.5+0.19*n)/1200
        det2=2**(det)
        # Two strings, beating and a shorter hammer mode. 
        a+=bright*w*decay*(.62*np.sin(TWOPI*fn*t+phase)+.38*np.sin(TWOPI*fn*det2*t+phase*.91))
    hammer=RNG.standard_normal(len(t)); hammer=sosfilt(butter(2,[900,3300],fs=SR,btype='bandpass',output='sos'),hammer)
    a=a*smooth_attack(t,.008)+0.031*hammer*np.exp(-t/.017)*smooth_attack(t,.002)
    a*=np.exp(-np.maximum(t-dur,0)/.34)*smooth_release(t,end,.16)
    return (a*.155*vel**1.24).astype(np.float32)

def chamber(m,vel,dur):
    f=hz(m); rel=1.35; end=dur+rel; t=np.arange(int(SR*end),dtype=np.float64)/SR
    a=np.zeros(len(t)); ph0=RNG.uniform(0,TWOPI,2)
    for i,det in enumerate((-.0017,.0013)):
        v_rate=RNG.uniform(3.2,4.4); wobble=RNG.uniform(.0015,.0029)
        # phase = integrated slow pitch drift + vibrato; never artificial jitter
        p=TWOPI*f*(1+det)*t+f*wobble/v_rate*np.sin(TWOPI*v_rate*t+ph0[i])
        for n,w in enumerate([1.,.18,.12,.08,.037,.023],1):
            if f*n>2300: break
            a+=.5*w*np.sin(n*p+ph0[i]+n*.22)
    e=smooth_attack(t,.63+RNG.uniform(0,.35))*smooth_release(t,end,rel)
    expression=.86+.14*np.sin(TWOPI*(.16+RNG.uniform(-.03,.03))*t+RNG.uniform(0,TWOPI))
    return (a*e*expression*.075*vel).astype(np.float32)

def pluck(m,vel,dur):
    f=hz(m); end=dur+.65; t=np.arange(int(SR*end),dtype=np.float64)/SR
    a=np.zeros(len(t))
    for n,w in enumerate([1.,.30,.16,.08,.045,.02],1):
        tau=.58/(n**.48)
        a+=w*np.sin(TWOPI*f*(n+.00012*n*n)*t+(.13*n))*np.exp(-t/tau)
    # A muted body knock, not a gratuitous sharp click.
    a+=.08*np.sin(TWOPI*157*t)*np.exp(-t/.053)
    a*=smooth_attack(t,.011)*np.exp(-np.maximum(t-dur,0)/.18)*smooth_release(t,end,.10)
    return (a*.115*vel**1.2).astype(np.float32)

def glass(m,vel,dur):
    f=hz(m); end=dur+1.6; t=np.arange(int(SR*end),dtype=np.float64)/SR
    a=np.sin(TWOPI*f*t)*np.exp(-t/1.1)
    for ratio,w,tau in [(2.012,.21,.65),(3.23,.14,.29),(4.13,.043,.19),(5.4,.022,.13)]:
        a+=w*np.sin(TWOPI*f*ratio*t)*np.exp(-t/tau)
    return (.059*vel*a*smooth_attack(t,.025)*np.exp(-np.maximum(t-dur,0)/.60)*smooth_release(t,end,.20)).astype(np.float32)

INSTR={'felt':felt,'chamber':chamber,'pluck':pluck,'glass':glass}
class Score:
    def __init__(self,id,title,bpm,bars,seed):
        global RNG
        RNG=np.random.default_rng(seed)
        self.id,self.title,self.bpm,self.bars=id,title,bpm,bars
        self.beat=60/bpm; self.samples=round(bars*4*self.beat*SR)
        self.x=np.zeros((self.samples,2),np.float32); self.events=[]
    def note(self,inst,b,midi,vel,duration,pan=0,human=True):
        shift=RNG.uniform(-.012,.012) if human else 0
        start=round((b*self.beat+shift)*SR)%self.samples
        d=duration*self.beat
        v=max(.055,vel*RNG.uniform(.965,1.035)) if human else vel
        s=v_pan(INSTR[inst](midi,v,d),pan)
        # Render tails, and negative pickup notes, continuously around the loop.
        i=0
        while i<len(s):
            n=min(len(s)-i,self.samples-start)
            self.x[start:start+n]+=s[i:i+n]; i+=n; start=0
        self.events.append(dict(instr=inst,beat=b,midi=midi,velocity=round(v,5),beats=duration,pan=pan))
    def finalize(self):
        # Short dark room: early reflected energy only, stereo crossfeed, no long wash.
        x=self.x; wet=np.zeros_like(x)
        for ms,g,swapped in [(31,.16,False),(43,.13,True),(79,.115,False),(127,.10,True),(181,.080,False),(241,.058,True),(307,.042,False),(397,.03,True),(511,.020,False),(673,.012,True)]:
            delay=round(SR*ms/1000)
            wet+=g*np.roll(x[:,::-1] if swapped else x,delay,axis=0)
        # Self-contained circular room filtering: process 1 second guard on each side.
        guard=SR; ext=np.concatenate((wet[-guard:],wet,wet[:guard]),axis=0)
        wet=sosfilt(butter(2,3400,fs=SR,output='sos'),ext,axis=0)[guard:guard+self.samples].astype(np.float32)
        y=x*.89+wet*.28
        # Thin extreme LF energy and avoid speech masking; toroidal filter guard.
        ext=np.concatenate((y[-guard:],y,y[:guard]),axis=0)
        y=sosfilt(butter(2,36,fs=SR,btype='highpass',output='sos'),ext,axis=0)[guard:guard+self.samples]
        # A soft analogue-like peak rounding, small amount only, no pumping.
        peak=np.max(np.abs(y)); y=np.tanh(y/max(peak,1e-9)*.95)/np.tanh(.95)*.72
        return y.astype(np.float32)

# Voiced chords — explicitly authored, not transcribed. Lower tuple is bass root,
# middle notes are left-hand and chamber tones, high tuple piano color.
H={
 'D':(38,(50,57,65),(69,64,62)),
 'Bb':(34,(46,53,62),(65,69,64)),
 'G':(43,(50,58,65),(69,62,70)),
 'As':(45,(52,55,62),(64,70,69)),
 'F':(41,(48,57,64),(67,62,65)),
 'C':(36,(48,55,64),(67,62,71)),
 'Df':(41,(50,57,65),(64,69,62)),
 'Eb':(39,(51,58,67),(65,70,62)),
 'A':(45,(52,55,61),(64,70,69)),
}
# Four-note signature: D, F, C, E with unresolved returning Bb pickup. This is
# not a rendition of any existing musical work. Each scene varies the rhythm.
MOTIF=[(0,62,.43,1.35),(1.5,65,.37,.75),(3.25,60,.40,1.10),(5.75,64,.28,1.7)]

def theme(sc,b,weight=1,transpose=0,mode='felt',time_mult=1):
    for i,(off,m,v,dur) in enumerate(MOTIF):
        sc.note(mode,b+off*time_mult,m+transpose,v*weight,dur*time_mult,[-.14,.12,-.05,.17][i])

def lobby():
    s=Score('lobby-airlock','Дежурный свет · Лобби',78,24,101)
    progress=['D','Bb','G','As','D','F','C','Bb','G','Df','Eb','As']
    for i,k in enumerate(progress):
        b=i*8; low,mid,high=H[k]
        s.note('chamber',b-.4,mid[0],.30,7.9,-.26)
        if i%3!=1: s.note('chamber',b+.2,mid[1],.21,6.8,.29)
        s.note('felt',b+.04,mid[0],.35,2.4,-.17)
        s.note('felt',b+.21,mid[1],.23,1.55,-.07)
        if i%2==0: s.note('felt',b+4.9,high[1] if i!=0 else 69,.245,1.6,.18)
        else: s.note('felt',b+4.15,mid[2],.22,2.4,.07)
        if i%4==2: s.note('glass',b+6.6,high[0]+12,.14,.85,.38)
        if i%3==0: s.note('pluck',b+.00,low+12,.22,.85,-.03)
    theme(s,.6,.75); theme(s,32.45,.65); theme(s,64.3,.73); theme(s,88+.15,.48,time_mult=.75)
    s.note('felt',95.1,58,.21,.62,-.13)
    return s

def shelter():
    s=Score('shelter-roster','Карта убежища · Досье',70,24,202)
    progress=['D','Df','Bb','G','F','C','Bb','As','D','Eb','G','A']
    for i,k in enumerate(progress):
        b=i*8; low,mid,high=H[k]
        # Chord swells gently behind sparse dossier reveals, no metronomic pulse.
        s.note('chamber',b-.3,mid[0],.30,8.0,-.28)
        s.note('chamber',b+.25,mid[1],.215,7.4,.30)
        if i%4==1: s.note('chamber',b+2.35,mid[2],.17,4.5,.1)
        s.note('felt',b+.12,mid[0],.31,2.65,-.18)
        if i%2==0: s.note('felt',b+2.8,mid[2],.255,2.10,.08)
        else: s.note('felt',b+4.75,high[0]-12,.225,1.8,.17)
        if i in (0,4,8): s.note('pluck',b,low+12,.27,1.4,0)
        if i in (3,7,10): s.note('glass',b+6.5,high[1],.105,1.3,.38)
    theme(s,0,.72); theme(s,34,.5,transpose=-2,time_mult=1.1); theme(s,64,.63); theme(s,86.2,.43,transpose=-12,time_mult=1.1)
    # E as a common note in the dominant and opening tonic color. Let its
    # chamber tail sustain through the loop point rather than abrupt silence.
    s.note('chamber',94.15,52,.20,3.8,.11,human=False)
    return s

def discussion():
    s=Score('discussion-watch','Тихий караул · Обсуждение',74,32,303)
    progress=['D','Bb','G','As','F','C','Df','Bb','G','Eb','As','D','Bb','C','G','As']
    for i,k in enumerate(progress):
        b=i*8; low,mid,high=H[k]
        # Long breathing lines and gaps, designed for conversation among people.
        if i%4!=3:
            s.note('chamber',b-.25,mid[0],.29,7.6,-.26)
            if i%2==0: s.note('chamber',b+1.4,mid[1],.20,6.0,.29)
        else: s.note('chamber',b+1.45,mid[0],.19,5.1,-.17)
        if i%4 in (0,2):
            s.note('felt',b+.4,mid[0],.31,2.52,-.22)
            s.note('felt',b+.59,mid[1],.19,1.44,.05)
        elif i%4==1:
            s.note('felt',b+3.0,mid[2],.23,1.68,.22)
        if i%4==2: s.note('felt',b+6.3,high[1],.18,1.3,.2)
        if i%4==0: s.note('pluck',b,low+12,.18,.9,0)
        if i in (4,9,13): s.note('glass',b+5.25,high[0],.10,.75,.32)
    theme(s,0,.48,time_mult=1.2); theme(s,40.5,.54,transpose=-12,time_mult=1.2); theme(s,80,.51,time_mult=1.2); theme(s,112,.42,time_mult=1.25)
    # Long held common A, deliberately bridges the soft final dominant and Dm.
    s.note('chamber',126.1,57,.23,3.4,.15,human=False)
    return s

def vote():
    s=Score('vote-countdown','Красная линия · Голосование',89,16,404)
    progress=['D','Bb','Eb','As','D','G','Bb','A']
    for i,k in enumerate(progress):
        b=i*8; low,mid,high=H[k]
        s.note('chamber',b-.1,mid[0],.34,8.1,-.26)
        s.note('chamber',b+.25,mid[1],.23,6.8,.29)
        # Quiet syncopated pulse; not tick-tock. Silence between each accent.
        for j,(off,m) in enumerate([(0,low+12),(2.5,mid[0]),(4,low+12),(6.75,mid[1]-12)]):
            v=[.42,.27,.34,.23][j]
            s.note('pluck',b+off,m,v,.46,-.08 if j%2==0 else .10)
        if i%2==0:
            s.note('felt',b+.25,mid[1],.24,.70,-.16)
            s.note('felt',b+4.3,mid[2],.20,.95,.20)
        else:
            s.note('felt',b+2.0,mid[2],.22,.7,.12)
            s.note('glass',b+6.0,high[1],.105,.4,.32)
    theme(s,0,.58,time_mult=.85); theme(s,16.3,.43,transpose=-12,time_mult=.85); theme(s,32.4,.62,time_mult=.85); theme(s,48,.43,transpose=-12,time_mult=.85)
    return s

def run(cmd,input=None): return subprocess.run(cmd,input=input,capture_output=True,check=True)
def loud(path):
    p=run(['ffmpeg','-hide_banner','-nostats','-i',str(path),'-af','loudnorm=I=-20:TP=-3:LRA=12:print_format=json','-f','null','-'])
    s=p.stderr.decode(); data=json.loads(re.search(r'\{[^{}]+\}',s,re.S).group(0)); return float(data['input_i']),float(data['input_tp']),float(data['input_lra'])
def decode(path):
    return np.frombuffer(run(['ffmpeg','-v','error','-i',str(path),'-ar',str(SR),'-ac','2','-f','f32le','-']).stdout,dtype='<f4').reshape(-1,2)
def metrics(pcm):
    # Last-to-first discontinuity compared with ordinary sample movement. The
    # RMS window delta is independent of gain; it diagnoses envelope seams.
    diff=np.diff(pcm,axis=0)
    seam=float(np.max(np.abs(pcm[0]-pcm[-1])))
    w=round(.025*SR); prev=float(np.sqrt(np.mean(pcm[-w:]**2))); nxt=float(np.sqrt(np.mean(pcm[:w]**2)))
    rmsdelta=abs(db(prev)-db(nxt))
    return dict(seconds=len(pcm)/SR,peakDBFS=db(np.max(np.abs(pcm))),rmsDBFS=db(np.sqrt(np.mean(pcm**2))),seamSampleStepDBFS=db(seam),ordinarySampleStepP95DBFS=db(np.percentile(np.abs(diff),95)),seamEnvelope25msDeltaDB=rmsdelta)

def main():
    results=[]
    for maker in [lobby,shelter,discussion,vote]:
        s=maker(); y=s.finalize(); raw=RAW/f'{s.id}.wav'; write(raw,SR,(np.clip(y,-1,1)*32767).astype('<i2'))
        i,tp,lra=loud(raw); gain=min(-20-i,-3.3-tp); # leave hard peak headroom
        path=AUDIO/f'music-{s.id}.ogg'
        run(['ffmpeg','-v','error','-y','-i',str(raw),'-af',f'volume={gain:.6f}dB','-ar',str(SR),'-ac','2','-c:a','libvorbis','-q:a','5',str(path)])
        li,lt,ll=loud(path); d=decode(path); measures=metrics(d)
        # Vorbis actual PCM may have an encoder-induced wrap discrepancy.
        # Validate sample seam is not a pathological click (absolute < -27 dBFS
        # or comparable to typical instantaneous movement). If it is, reject.
        assert len(d)==s.samples,(s.id,len(d),s.samples)
        assert np.isfinite(d).all() and lt<=-2.9 and abs(li+20)<1.6,(s.id,li,lt)
        assert measures['seamSampleStepDBFS']<-27 or measures['seamSampleStepDBFS']<measures['ordinarySampleStepP95DBFS']+3,(s.id,measures)
        score=dict(id=s.id,title=s.title,phase={'lobby-airlock':'lobby/rules','shelter-roster':'shelter/reveal/round','discussion-watch':'discussion/defense','vote-countdown':'vote/runoff'}[s.id],file=path.name,bpm=s.bpm,bars=s.bars,events=len(s.events),samples=s.samples,size=path.stat().st_size,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),lufs=li,truePeakDBTP=lt,lra=ll,normalizationDB=gain,**measures)
        results.append(score); (RAW/f'{s.id}.score.json').write_text(json.dumps(s.events,ensure_ascii=False,indent=2)); print(json.dumps(score,ensure_ascii=False),flush=True)
    # Audition: meaningful 15-second frames per phase and a few hundred ms of
    # quiet separation. Not part of runtime bank; no dialogue overlay here.
    chunks=[]
    for s in results:
        d=decode(AUDIO/s['file']); pos=round(11*60/s['bpm']*SR) if s['id']=='discussion-watch' else 0
        seg=d[pos:pos+int(14.5*SR)].copy(); fade=np.linspace(0,1,int(.35*SR))[:,None]; seg[:len(fade)]*=fade; seg[-len(fade):]*=fade[::-1]
        chunks.append(seg); chunks.append(np.zeros((int(.5*SR),2),np.float32))
    preview=np.concatenate(chunks[:-1]); wav=RAW/'audition.wav'; write(wav,SR,(np.clip(preview,-1,1)*32767).astype('<i2'))
    run(['ffmpeg','-v','error','-y','-i',str(wav),'-c:a','libmp3lame','-b:a','112k',str(OUT/'Shlyuz-Original-Score-Preview.mp3')])
    provenance=dict(version=1,method='Original procedural composition and sample-free modal/additive synthesis; no imported melodies, music, MIDI, samples, or soundfonts. Existing seven CC0 runtime music files remain untouched.',license='Original project assets; source generator accompanies score. No third-party recordings.',sampleRate=SR,channels=2,format='OGG Vorbis q5',targetLufs=-20,maxTruePeakDBTP=-2.9,tracks=results,preview='Shlyuz-Original-Score-Preview.mp3')
    (OUT/'score-manifest.json').write_text(json.dumps(provenance,ensure_ascii=False,indent=2)+'\n');print('PASS: all original phase beds, normalized and checked.',flush=True)
if __name__=='__main__': main()
