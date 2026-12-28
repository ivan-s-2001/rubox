from pathlib import Path
import json, hashlib, subprocess, shutil
base=Path('public/classic/voice')
def read(p): return json.loads(p.read_text())
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
m=read(base/'manifest.json')
old=m['clips'].copy()
expected={x['id']:x for x in read(Path('narration/classic-voice-board-stage-lines.json'))['lines']}
refs={x['speaker']:x for x in m['references']}
assert len(old)==192 and len(expected)==17
assert set(expected)&set(old)=={'classic-board-rules-0','classic-board-rules-1','classic-board-rules-2'}
changed=set()
for folder in Path('delivery').glob('classic-voice-board-stage-*'):
 d=read(folder/'manifest.json')
 assert d['models']==m['models']
 for ref in d['references']:
  assert ref['speaker']=='board' and ref['sha256']==refs[ref['speaker']]['sha256']==sha(folder/ref['file'])
 for c in d['clips']:
  id=c['id']; assert id not in changed and id in expected and c['text']==expected[id]['text']
  assert c['host']=='board' and c['segments']==expected[id]['segments']
  assert c['sha256']==sha(folder/c['file']) and (folder/c['file']).read_bytes()[:4]==b'OggS'
  assert abs(float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(folder/c['file'])],text=True))-c['seconds'])<.01
  if id in old:(base/old[id]['file']).unlink()
  shutil.copyfile(folder/c['file'],base/c['file'])
  m['clips'][id]={k:v for k,v in c.items() if k not in ('id','kind','runtime_id')}
  m['clips'][id]['take']='board-stage'
  changed.add(id)
assert changed==set(expected)
assert set(m['clips'])==set(old)|set(expected) and all(old[id]==m['clips'][id] for id in old if id not in changed)
assert len({x['file'] for x in m['clips'].values()})==206
assert {p.name for p in base.glob('*.ogg')}=={x['file'] for x in m['clips'].values()}
assert all(sha(base/c['file'])==c['sha256'] for c in m['clips'].values())
(base/'manifest.json').write_text(json.dumps(m,ensure_ascii=False,indent=2)+'\n')
print('206 clips validated; 14 added, 3 replaced; 189 byte-identical.')
