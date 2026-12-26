#!/usr/bin/env python3
"""Merge the verified 19+2 Bayun clips, preserving input reference and actual mouth tracks."""
import argparse,hashlib,json,shutil
from pathlib import Path
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def read(p):return json.loads(Path(p).read_text('utf-8'))
def write(p,v):Path(p).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n','utf-8')
def main():
 p=argparse.ArgumentParser();p.add_argument('--base',required=True);p.add_argument('--story',required=True);p.add_argument('--out',required=True);a=p.parse_args()
 base=Path(a.base).resolve();ext=Path(a.story).resolve();out=Path(a.out).resolve()
 m=read(base/'manifest.json');n=read(ext/'manifest.json')
 assert len(m['clips'])==19 and len(n['clips'])==2 and m['models']==n['models']
 assert m['references'][0]['sha256']==n['references'][0]['sha256']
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
 for item in n['clips']:m['clips'].append(item)
 assert len({c['id'] for c in m['clips']})==21
 for game,cues in n['cues'].items():
  destination=m['cues'].setdefault(game,{})
  for cue,parts in cues.items():assert cue not in destination;destination[cue]=parts
 for id,rows in n['mouthCues'].items():assert id not in m['mouthCues'];m['mouthCues'][id]=rows
 info=m['lip_sync'];info['methods'].update(n['lip_sync']['methods'])
 info['method']='rhubarb-phonetic' if set(info['methods'].values())=={'rhubarb-phonetic'} else 'mixed-or-amplitude-fallback'
 lip={k:v for k,v in info.items() if k not in ('sha256','file','raw_dir')}
 write(out/'lip-sync.json',{**lip,'mouthCues':m['mouthCues']});info['sha256']=sha(out/'lip-sync.json')
 write(out/'manifest.json',m)
 report={'clips':read(base/'validation-report.json')['clips']+read(ext/'validation-report.json')['clips'],'reference_sha256':m['references'][0]['sha256'],'manifest_sha256':sha(out/'manifest.json'),'rhubarb_clips':sum(x=='rhubarb-phonetic' for x in info['methods'].values()),'fallback_clips':sum(x!='rhubarb-phonetic' for x in info['methods'].values())}
 write(out/'validation-report.json',report);print('Validated combined 21 original voice clips and one unchanged reference')
if __name__=='__main__':main()
