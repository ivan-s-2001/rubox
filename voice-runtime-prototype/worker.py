"""Optional CPU-only local adapter; no model downloads. Model must be trusted and licensed."""
import argparse, base64, io, json, os, sys, wave, re, hashlib, pathlib
# Reserve stdout solely for the protocol; model diagnostic chatter goes to stderr.
wire=sys.stdout
sys.stdout=sys.stderr
p=argparse.ArgumentParser()
p.add_argument('--model',required=True)
p.add_argument('--speaker',required=True)
a=p.parse_args()
assert hashlib.sha256(pathlib.Path(a.model).read_bytes()).hexdigest()=='ba41b18f6a707ad93605a162998865e7c087153d2e010a26dd02229dab0e672a', 'Unexpected model hash'
import torch
from underground import bank_dry
from stress import normalize
from scipy.signal import butter,sosfilt
torch.set_num_threads(max(1,min(8,int(os.environ.get('OMP_NUM_THREADS','2')))))
torch.set_num_interop_threads(1)
model=torch.package.PackageImporter(a.model).load_pickle('tts_models','model')
model.to('cpu')
if a.speaker not in model.speakers: raise ValueError('Неизвестный голос')
# Warm up JIT before advertising readiness; discard this local test phrase.
with torch.inference_mode():
    model.apply_tts(text='Пров+ерка зв+ука.',speaker=a.speaker,sample_rate=24000)
def send(v):
    wire.write(json.dumps(v,ensure_ascii=True)+'\n');wire.flush()
send({'type':'ready','protocol':1})
for line in sys.stdin:
    x={}
    try:
        x=json.loads(line)
        if x.get('type')!='speak' or not isinstance(x.get('id'),str) or not isinstance(x.get('text'),str) or not 1<=len(x['text'])<=1600: raise ValueError('Некорректный запрос')
        import numpy as np
        # Split long public readouts at sentence/word boundaries, never truncate.
        chunks=[];current=''
        for sentence in re.split(r'(?<=[.!?…])\s+',x['text']):
            for word in sentence.split():
                if current and len(current)+1+len(word)>280:
                    chunks.append(current);current=''
                current=(current+' '+word).strip()
            if current: chunks.append(current);current=''
        if not chunks or len(chunks)>64: raise ValueError('Некорректная длинная реплика')
        parts=[]
        with torch.inference_mode():
            for chunk in chunks:
                pcm=model.apply_tts(text=normalize(chunk),speaker=a.speaker,sample_rate=24000).detach().cpu().contiguous().view(-1).numpy()
                if parts: parts.append(np.zeros(3600,np.float32))
                parts.append(np.nan_to_num(pcm))
        audio=np.concatenate(parts)
        if len(audio)>120*24000: raise ValueError('Реплика слишком длинная')
        # Conservative peak limiter; never normalise whispering noise to full volume.
        audio=sosfilt(butter(2,70,btype='high',fs=24000,output='sos'),audio).astype(np.float32)
        # Gentle 2:1 soft knee, no pitch change. Low-frequency rumble only removed.
        peak=np.abs(audio);threshold=.28
        audio=np.sign(audio)*np.where(peak>threshold,threshold+(peak-threshold)*.52,peak)
        active=np.abs(audio)>.009
        rms=float(np.sqrt(np.mean(audio[active]**2))) if active.any() else 0
        audio*=min(2.0,.13/max(.001,rms),.80/max(.001,float(np.max(np.abs(audio)))))
        audio=bank_dry(audio,24000)
        buf=io.BytesIO()
        with wave.open(buf,'wb') as f:
            f.setnchannels(1);f.setsampwidth(2);f.setframerate(24000)
            f.writeframes((audio*32767).astype('<i2').tobytes())
        send({'type':'speech','id':x['id'],'ok':True,'wav':base64.b64encode(buf.getvalue()).decode('ascii')})
    except Exception:
        send({'type':'speech','id':x.get('id',''),'ok':False})
