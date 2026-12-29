"""Optional CPU-only local adapter; no model downloads. Model must be trusted and licensed."""
import argparse, base64, io, json, os, sys, wave
# Reserve stdout solely for the protocol; model diagnostic chatter goes to stderr.
wire=sys.stdout
sys.stdout=sys.stderr
p=argparse.ArgumentParser()
p.add_argument('--model',required=True)
p.add_argument('--speaker',required=True)
a=p.parse_args()
import torch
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
        if x.get('type')!='speak' or not isinstance(x.get('id'),str) or not isinstance(x.get('text'),str) or not 1<=len(x['text'])<=360: raise ValueError('Некорректный запрос')
        with torch.inference_mode():
            audio=model.apply_tts(text=x['text'],speaker=a.speaker,sample_rate=24000)
        audio=audio.detach().cpu().contiguous().view(-1).numpy()
        import numpy as np
        audio=np.nan_to_num(audio)
        # Conservative peak limiter; never normalise whispering noise to full volume.
        audio=audio*(.8/max(.8,float(np.max(np.abs(audio)))))
        buf=io.BytesIO()
        with wave.open(buf,'wb') as f:
            f.setnchannels(1);f.setsampwidth(2);f.setframerate(24000)
            f.writeframes((audio*32767).astype('<i2').tobytes())
        send({'type':'speech','id':x['id'],'ok':True,'wav':base64.b64encode(buf.getvalue()).decode('ascii')})
    except Exception:
        send({'type':'speech','id':x.get('id',''),'ok':False})
