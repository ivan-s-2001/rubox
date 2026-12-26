#!/usr/bin/env python3
"""Preserve original 21 clips; only activate compatible new dialogue, never alter originals."""
import argparse,hashlib,json,shutil
from pathlib import Path
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def read(p):return json.loads(Path(p).read_text('utf-8'))
def write(p,v):Path(p).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n','utf-8')
p=argparse.ArgumentParser();p.add_argument('--base',required=True);p.add_argument('--office',required=True);p.add_argument('--out',required=True);a=p.parse_args()
base=Path(a.base).resolve();ext=Path(a.office).resolve();out=Path(a.out).resolve()
m=read(base/'manifest.json');n=read(ext/'manifest.json')
assert len(m['clips'])==21 and len(n['clips'])==13 and m['models']==n['models']
ref='c00e78d263d2f7753cb39039e6fa695659413847195dec7754b72d129a23d964'
assert m['references'][0]['sha256']==n['references'][0]['sha256']==ref
assert m['references'][0]['design_sha256']==n['references'][0]['design_sha256']
assert m['references'][0]['text_sha256']==n['references'][0]['text_sha256']
assert m['license_sha256']==n['license_sha256']
assert m['lip_sync']['archive_sha256']==n['lip_sync']['archive_sha256'] and m['lip_sync']['license_sha256']==n['lip_sync']['license_sha256']
out.mkdir(parents=True,exist_ok=True)
for src,manifest in ((base,m),(ext,n)):
 for item in manifest['clips']:
  assert sha(src/item['file'])==item['sha256']
  target=out/item['file'];assert not target.exists(),target;shutil.copyfile(src/item['file'],target)
 for raw in (src/'lip-sync/raw').glob('*.json'):
  dest=out/'lip-sync/raw'/raw.name;dest.parent.mkdir(parents=True,exist_ok=True);assert not dest.exists();shutil.copyfile(raw,dest)
 for folder in ('references','licenses'):
  for path in (src/folder).glob('*'):
   if not path.is_file():continue
   dest=out/folder/path.name;dest.parent.mkdir(exist_ok=True)
   if dest.exists():assert sha(path)==sha(dest)
   else:shutil.copyfile(path,dest)
m['archived_cues']=m['cues'].copy()
m['clips']+=n['clips']
assert len({c['id'] for c in m['clips']})==34
old=m['cues']['word-remix']
active={k:v for k,v in old.items() if k in ('warmup','warmup-five','vote-five','duel-tie','reveal','return','no-votes','no-answer','bonus')}
active.update(n['cues']['word-remix'])
for alias,key in {'letter-arrived':'duel','decision':'duel-reveal','title-final':'final','report-duel':'duel','prologue':'story-intro'}.items():active[alias]=active[key]
m['cues']={'word-remix':active}
m['mouthCues'].update(n['mouthCues'])
info=m['lip_sync'];info['methods'].update(n['lip_sync']['methods'])
assert set(info['methods'].values())=={'rhubarb-phonetic'}
info['method']='rhubarb-phonetic'
lip={k:v for k,v in info.items() if k not in ('sha256','file','raw_dir')}
write(out/'lip-sync.json',{**lip,'mouthCues':m['mouthCues']});info['sha256']=sha(out/'lip-sync.json')
write(out/'manifest.json',m)
report={'clips':read(base/'validation-report.json')['clips']+read(ext/'validation-report.json')['clips'],'reference_sha256':ref,'manifest_sha256':sha(out/'manifest.json'),'rhubarb_clips':34,'fallback_clips':0}
write(out/'validation-report.json',report)
print('Validated 34 clips incl. 21 preserved and 13 new; all phonetic.')
