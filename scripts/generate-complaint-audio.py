#!/usr/bin/env python3
"""Original procedural music and foley for RuBox / Жалобная книга.
No samples, external melodies, libraries of audio or third-party musical material.
Numerical work: NumPy/SciPy; Ogg Vorbis encoding and measurement: ffmpeg.
"""
from pathlib import Path
import math, json, hashlib, subprocess, re, tempfile
import numpy as np
from scipy import signal
from scipy.io import wavfile

OUT=Path(__file__).resolve().parent
SR=48000
TAU=math.tau
rng=lambda seed:np.random.default_rng(seed)
db=lambda a:20*math.log10(max(float(a),1e-12))
midi=lambda n:440*2**((n-69)/12)

def time(n):
    return np.arange(n)/SR

def nseconds(sec):
    return max(1,round(sec*SR))

def filt(x,lo,hi):
    return signal.sosfilt(signal.butter(2,[lo,hi],btype='bandpass',fs=SR,output='sos'),x)

def noise(r,n,lo,hi):
    y=filt(r.normal(0,1,n),lo,hi)
    return y/(max(np.std(y),.001))

def fade_tail(x,ms=15):
    y=x.copy()
    n=min(len(y),max(1,round(ms*SR/1000)))
    y[-n:]*=.5+.5*np.cos(np.linspace(0,np.pi,n))
    return y

def attack(t,s=.005):
    return 1-np.exp(-t/s)

def decay(t,s=.15):
    return np.exp(-t/s)

def hit_env(t,a=.002,d=.08):
    return attack(t,a)*decay(t,d)

def pan(x,p):
    p=max(-.9,min(.9,p))
    return x[:,None]*np.array([np.cos((p+1)*np.pi/4),np.sin((p+1)*np.pi/4)])

def put(y,x,start,amp=1,p=0,loop=True):
    k=round(start*SR)
    snd=pan(x*amp,p)
    if loop:
        for i in range(0,len(snd),len(y)):
            chunk=snd[i:i+len(y)]
            k0=(k+i)%len(y); first=min(len(chunk),len(y)-k0)
            y[k0:k0+first]+=chunk[:first]
            if first<len(chunk): y[:len(chunk)-first]+=chunk[first:]
    else:
        if k<0: snd=snd[-k:];k=0
        if k<len(y):y[k:min(len(y),k+len(snd))]+=snd[:max(0,len(y)-k)]

def pluck(note,dur,r,tone='gut'):
    """Damped, slightly inharmonic plucked strings, no borrowed sample."""
    n=nseconds(dur);t=time(n);f=midi(note)
    p=np.zeros(n)
    # Detuning and decays vary by strike; lower partials remain woody and warm.
    warm=1.28 if tone=='gut' else .96
    phase=r.uniform(-np.pi,np.pi)
    drift=1+0.0007*np.sin(TAU*(2.1+r.random()*1.8)*t)
    for k in range(1,9):
        hz=f*k*(1+0.00015*k*k)
        if hz>SR*.42: break
        a=(1/k**warm)*r.uniform(.82,1.15)
        damping=(.39 if tone=='gut' else .27)*r.uniform(.84,1.23)/(1+.29*(k-1))
        s=np.sin(TAU*hz*t*drift+phase*k+r.uniform(-.45,.45))
        # Two courses; almost imperceptible beating, characteristic struck string.
        s=.78*s+.22*np.sin(TAU*hz*1.0016*t+phase*k+.33)
        p+=a*s*decay(t,damping)
    p*=attack(t,.006)
    p+=.045*noise(r,n,430,4800)*hit_env(t,.0012,.017)
    p=.83*p+.10*np.sin(TAU*190*t)*hit_env(t,.002,.035)
    p=fade_tail(p,25)
    return p/max(np.max(np.abs(p)),.6)

def bass(note,dur,r):
    n=nseconds(dur);t=time(n);f=midi(note);ph=r.uniform(0,TAU)
    x=(np.sin(TAU*f*t+ph)+.23*np.sin(TAU*2.002*f*t+ph*.6)+.06*np.sin(TAU*3.01*f*t))
    x*=attack(t,.014)*decay(t,.37)
    return fade_tail(x,35)

def wood(r,dur=.21,heavy=False):
    n=nseconds(dur);t=time(n)
    freqs=[125,260,510,990] if heavy else [390,820,1450,2150]
    x=np.zeros(n)
    for i,f in enumerate(freqs):
        x+=(.42/(i+1))*np.sin(TAU*f*t+r.uniform(-.7,.7))*hit_env(t,.001,.058/(1+.38*i))
    x+=.19*noise(r,n,350,4200)*hit_env(t,.001,.025)
    return fade_tail(x,12)

def brush(r,dur=.24):
    n=nseconds(dur);t=time(n)
    e=attack(t,.017)*decay(t,.075)
    return fade_tail(.38*noise(r,n,900,5700)*e,20)

def periodic_air(n,r,level=.005,lo=270,hi=950):
    # Circular FFT synthesis is periodic exactly; no loop discontinuity.
    spec=np.fft.rfft(r.normal(size=n))
    freqs=np.fft.rfftfreq(n,1/SR)
    shape=np.exp(-.5*((freqs-(lo+hi)/2)/((hi-lo)/2.3))**2)
    shape*=np.clip((freqs-lo*.6)/max(lo*.4,1),0,1)
    x=np.fft.irfft(spec*shape,n)
    x/=max(np.std(x),1e-9)
    t=time(n);period=n/SR
    return level*x*(.76+.24*np.cos(TAU*3*t/period+1.6))

def drone(n,notes,r,amp=.012):
    # Integer-period oscillator bins for a truly periodic ambience.
    t=time(n);T=n/SR;x=np.zeros(n)
    for i,note in enumerate(notes):
        f=round(midi(note)*T)/T
        x+=np.sin(TAU*f*t+r.uniform(0,TAU))*(.60**i)*(0.72+0.28*np.cos(TAU*(i+1)*t/T+1.4*i))
        x+=.06*np.sin(TAU*(2*f)*t+.8*i)
    return amp*x

def circular_room(y,mix=.13):
    # No long reverb to blur narration: a modest, small wooden room.
    z=y.copy()
    for ms,g,cross in [(29,.36,.33),(47,.27,.68),(71,.19,.55),(109,.11,.73),(157,.07,.45)]:
        k=round(ms*SR/1000);delay=np.roll(y,k,axis=0)
        z+=mix*g*((1-cross)*delay+cross*delay[:,::-1])
    return z

def create_bed(name,seed,bpm,bars,blocks,patterns,style):
    r=rng(seed);beat=60/bpm;n=nseconds(4*bars*beat);T=n/SR
    y=np.zeros((n,2))
    # Restrained plucks and open fifths. There is deliberately no sustained lead or quoted melody.
    for bar in range(bars):
        block=blocks[bar%len(blocks)]
        base=bar*4*beat
        # The lowest note acts as soft rhythm rather than a chord progression.
        put(y,bass(block[0],1.3,r),base+.015,amp=.22 if style!='vote' else .17,p=-.10)
        if style in ('compose','final') and bar%2==0:
            put(y,bass(block[1]-12,1.15,r),base+2.55*beat,amp=.11,p=.09)
        pat=patterns[bar%len(patterns)]
        for j,(delta,idx,velocity) in enumerate(pat):
            note=block[1+idx%(len(block)-1)]
            micro=r.uniform(-.018,.018)
            pos=[-.29,.25,-.13,.37][(bar+j)%4]
            dur=.72 if style=='compose' else 1.10
            put(y,pluck(note,dur,r,'gut' if style!='compose' else 'light'),base+delta*beat+micro,
                amp=velocity*r.uniform(.88,1.04)*(.72 if style=='vote' else 1),p=pos)
        # Wooden reception-desk rhythms, varied in each bar.
        accents=[.20,2.50] if style=='office' else [0.08,1.66,2.83] if style=='compose' else [0.0,2.0] if style=='vote' else [.36,2.84]
        for j,u in enumerate(accents):
            put(y,wood(r,.20,style=='vote' and j==0),base+(u+r.uniform(-.02,.02))*beat,
                amp=(.065 if style=='vote' else .074)*r.uniform(.75,1.20),p=(-.28 if j%2 else .28))
        if style!='vote' and bar%2==1:
            put(y,brush(r,.19),base+3.45*beat,amp=.038,p=.42)
    air=periodic_air(n,r,level=.004 if style!='vote' else .006,lo=240,hi=800)
    y+=pan(air,-.25)+pan(np.roll(air,round(.017*SR)),.43)*.45
    y+=pan(drone(n,[blocks[0][0]-12,blocks[0][1]-12],r,amp=.007 if style!='vote' else .013),-.06)
    y=circular_room(y,.21 if style=='final' else .15)
    return y,T

def paper_flutter(r,dur=.62,direction=1):
    n=nseconds(dur);t=time(n);x=np.zeros(n)
    # Individual irregular short folds and broad sheet friction, no recorded audio.
    for delay,d,amp in [(0,.18,.16),(.055,.20,.26),(.14,.28,.31),(.26,.26,.23),(.39,.17,.12)]:
        start=round(delay*SR);length=min(n-start,nseconds(d))
        if length<=0:continue
        tt=time(length);f=1050+direction*400+550*r.random()
        hiss=noise(r,length,max(300,f-750),min(8300,f+4200))
        env=attack(tt,.013)*decay(tt,d*.38)*(0.60+.40*np.sin(TAU*(29+r.random()*13)*tt)**2)
        x[start:start+length]+=amp*hiss*env
    return fade_tail(x,30)

def metallic_click(r,dur=.20,body=620):
    n=nseconds(dur);t=time(n)
    x=(.4*np.sin(TAU*body*t)+.18*np.sin(TAU*body*2.87*t)+.08*np.sin(TAU*body*5.2*t))*hit_env(t,.001,.034)
    x+=.16*noise(r,n,750,6500)*hit_env(t,.0009,.015)
    return fade_tail(x,15)

def soft_stamp(r,dur=.32):
    n=nseconds(dur);t=time(n)
    x=.66*np.sin(TAU*(96*t-33*t*t))*hit_env(t,.003,.055)
    x+=.27*noise(r,n,220,2600)*hit_env(t,.001,.036)
    x+=.09*np.sin(TAU*430*t)*hit_env(t,.001,.019)
    return fade_tail(x,18)

def fx_make(name,seed):
    r=rng(seed)
    spec={
      'fx-letter':(.95,-27.5,-11), 'fx-page':(.73,-28,-12),
      'fx-arrival':(.64,-28,-12),'fx-stamp':(.48,-26,-10.5),
      'fx-ready':(.22,-31,-16),'fx-tick':(.11,-38,-23),
      'fx-reveal':(.95,-28,-11.5),'fx-pen':(.58,-31,-14),
      'fx-win':(1.0,-27,-11),'fx-loss':(.72,-30,-13)}
    dur,target,peak=spec[name];n=nseconds(dur);y=np.zeros((n,2))
    P=lambda x,at,a,p=0:put(y,x,at,a,p,False)
    if name=='fx-letter':
        P(paper_flutter(r,.65,1),.01,.75,-.38)
        P(brush(r,.18),.15,.42,.3)
        P(wood(r,.21),.55,.65,.15)
        P(paper_flutter(r,.32,-1),.57,.35,.2)
    elif name=='fx-page':
        P(paper_flutter(r,.64,-1),.0,.90,-.20)
        P(brush(r,.18),.38,.26,.27)
    elif name=='fx-arrival':
        P(wood(r,.19,True),0,.72,-.13);P(metallic_click(r,.12,520),.08,.40,.19)
        P(wood(r,.18),.20,.50,.23);P(paper_flutter(r,.31,1),.28,.22,-.1)
    elif name=='fx-stamp':
        P(soft_stamp(r,.33),.025,.95,.03);P(metallic_click(r,.12,360),.13,.36,-.13);P(wood(r,.16,True),.22,.28,.05)
    elif name=='fx-ready':
        P(metallic_click(r,.18,690),.025,.58,0);P(wood(r,.11),.04,.28,.09)
    elif name=='fx-tick':
        P(wood(r,.10),0,.60,0)
    elif name=='fx-reveal':
        P(paper_flutter(r,.62,1),0,.77,-.15);P(paper_flutter(r,.46,-1),.18,.54,.24)
        P(soft_stamp(r,.26),.64,.45,.02)
    elif name=='fx-pen':
        t=time(n);x=noise(r,n,1500,5900)
        env=attack(t,.015)*(.18+.82*np.abs(np.sin(TAU*5.3*t+0.4)))**2
        env*=np.sin(np.pi*t/dur)**1.5
        P(fade_tail(x*env,.02*1000),0,.23,.05)
        for k in [.06,.21,.37]:P(metallic_click(r,.07,1450+r.integers(-180,180)),k,.075,-.12)
    elif name=='fx-win':
        # Nonmelodic celebratory paper shower, a pair of firm desk taps.
        P(paper_flutter(r,.61,1),0,.64,-.42);P(paper_flutter(r,.69,-1),.08,.66,.42)
        P(soft_stamp(r,.26),.27,.62,.0);P(wood(r,.25),.56,.54,.13)
        P(brush(r,.25),.72,.38,-.16)
    elif name=='fx-loss':
        P(brush(r,.24),0,.30,-.24);P(paper_flutter(r,.58,-1),.055,.61,.16)
        P(wood(r,.25,True),.41,.45,.0)
    y=fade_tail(y,12) if y.ndim==1 else np.column_stack([fade_tail(y[:,i],18) for i in range(2)])
    rms=np.sqrt(np.mean(y*y));gain=min(10**(target/20)/max(rms,1e-9),10**(peak/20)/max(np.max(np.abs(y)),1e-9))
    return y*gain,dur,target,peak

def loudness(file):
    res=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',str(file),'-af','loudnorm=I=-29:LRA=7:TP=-8:print_format=json','-f','null','-'],capture_output=True,text=True,check=True)
    js=re.findall(r'\{[^{}]*"input_i"[^{}]*\}',res.stderr,re.S)
    if not js:return None
    d=json.loads(js[-1]);return d

def write_wav(path,y):
    wavfile.write(path,SR,(np.clip(y,-1,1)*32767).astype(np.int16))

def encode(name,y,target_lufs=None):
    out=OUT/(name+'.ogg')
    with tempfile.TemporaryDirectory() as td:
        tmp=Path(td)/'source.wav';write_wav(tmp,y)
        if target_lufs is not None:
            measured=loudness(tmp)
            if measured and measured.get('input_i') not in ('-inf','inf'):
                wanted=target_lufs-float(measured['input_i'])
                max_gain=-9.5-db(np.max(np.abs(y)))
                y=y*10**(min(wanted,max_gain)/20)
                write_wav(tmp,y)
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(tmp),'-c:a','libvorbis','-q:a','5','-metadata','artist=RuBox Original Audio','-metadata','comment=Original synthesized audio; no external samples or melodies',str(out)],check=True)
    return out,len(y)/SR

def decoded(file):
    res=subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-i',str(file),'-f','f32le','-acodec','pcm_f32le','-ac','2','-ar',str(SR),'-'],capture_output=True,check=True)
    return np.frombuffer(res.stdout,dtype='<f4').reshape(-1,2).astype(float)

def verify(file,expected,loop=False):
    x=decoded(file)
    probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration,size:stream=codec_name,sample_rate,channels','-of','json',str(file)],text=True))
    assert np.isfinite(x).all() and len(x)>0
    assert abs(len(x)/SR-expected)<.03,(file,len(x)/SR,expected)
    peak=db(np.max(np.abs(x)));rms=db(np.sqrt(np.mean(x*x)))
    assert peak<-7.5,(file,peak)
    d=loudness(file);L=d.get('input_i') if d else None
    lufs=float(L) if L not in (None,'-inf','inf') else None
    out={'file':file.name,'loop':loop,'duration_s':round(len(x)/SR,4),'duration_expected_s':round(expected,4),'peak_dbfs':round(peak,2),'rms_dbfs':round(rms,2),'lufs_i':lufs,'codec':probe['streams'][0]['codec_name'],'sample_rate_hz':int(probe['streams'][0]['sample_rate']),'channels':probe['streams'][0]['channels'],'bytes':file.stat().st_size,'sha256':hashlib.sha256(file.read_bytes()).hexdigest()}
    assert out['codec']=='vorbis' and out['channels']==2 and out['sample_rate_hz']==SR
    if loop:
        seam=float(np.max(np.abs(x[0]-x[-1])))
        diff=np.abs(np.diff(x,axis=0));ref=float(np.percentile(diff,99.9))
        # Decoder must not add a stronger boundary click than the loudest normal transients.
        assert seam<=max(ref*1.5,10**(-45/20)),(file,seam,ref)
        out['seam_jump_dbfs']=round(db(seam),2)
        out['normal_sample_jump_p999_dbfs']=round(db(ref),2)
        assert lufs is not None and lufs<=-25,(file,lufs)
    return out

def main():
    beds=[
      ('bed-office',812,83,8,[[45,57,64,59,67],[45,60,64,58,66],[50,57,62,69,64],[45,55,64,59,66]], [[(.52,0,.27),(1.83,1,.21),(3.18,2,.19)],[(.25,2,.17),(2.28,1,.23),(3.66,3,.13)],[(.86,1,.24),(2.45,3,.18)],[(.44,2,.19),(1.39,0,.21),(3.03,1,.17)]],'office',-29),
      ('bed-compose',919,105,8,[[50,62,69,65,57],[50,60,65,67,62],[45,60,64,67,59],[50,57,62,65,69]], [[(.31,0,.24),(1.14,1,.18),(2.60,2,.25),(3.47,3,.18)],[(.73,2,.25),(1.92,0,.24),(3.19,1,.20)],[(.26,1,.20),(1.53,2,.27),(2.77,3,.19)],[(.65,0,.24),(1.37,3,.17),(2.20,1,.21),(3.72,2,.19)]],'compose',-28),
      ('bed-vote',2026,76,8,[[40,52,59,53,55],[40,55,59,57,52],[43,55,58,62,52],[40,52,57,59,54]], [[(1.58,0,.22),(3.20,2,.17)],[(.65,1,.18),(2.76,3,.19)],[(1.18,2,.20),(3.40,0,.16)],[(.92,1,.15),(2.32,2,.21)]],'vote',-30),
      ('bed-final',1204,90,8,[[48,60,67,64,69],[48,64,67,62,71],[53,60,65,69,67],[48,55,62,67,64]], [[(.24,2,.25),(1.63,1,.20),(3.16,3,.16)],[(.66,0,.20),(2.08,3,.23),(3.44,2,.16)],[(.38,1,.21),(2.72,2,.17)],[(.72,3,.20),(1.55,0,.17),(3.21,1,.23)]],'final',-29)
    ]
    info=[]
    for name,seed,bpm,bars,blocks,pats,style,lufs in beds:
        y,dur=create_bed(name,seed,bpm,bars,blocks,pats,style)
        out,exact=encode(name,y,lufs);info.append(verify(out,exact,True));print(name,info[-1],flush=True)
    for i,name in enumerate(['fx-letter','fx-stamp','fx-page','fx-arrival','fx-ready','fx-pen','fx-reveal','fx-tick','fx-win','fx-loss']):
        y,dur,target,peak=fx_make(name,4051+i)
        out,exact=encode(name,y,None);info.append(verify(out,exact,False));print(name,info[-1],flush=True)
    manifest={'title':'Жалобная книга: оригинальный аудиопакет','sample_source':'Procedural synthesis only, no samples','generated_by':'RuBox original working assets','license_recommendation':'CC0-1.0 for original runtime audio and generation source, subject to project owner publication','beds_gain':1.0,'ducking':{'bed_multiplier':.32,'attack_ms':140,'release_ms':440},'files':info}
    (OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
    print('PASS:',len(info),'Vorbis files, decode/duration/peak/loop seam verified.',flush=True)

if __name__=='__main__':main()
