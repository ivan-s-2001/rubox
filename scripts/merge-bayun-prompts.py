#!/usr/bin/env python3
"""Merge four independently validated shards, without modifying original office assets."""
import argparse,hashlib,json,shutil
from pathlib import Path
def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def read(p):return json.loads(Path(p).read_text('utf-8'))
def write(p,v):Path(p).write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n','utf-8')
p=argparse.ArgumentParser();p.add_argument('--root',required=True);p.add_argument('--out',required=True);a=p.parse_args()
out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
plan=read(Path(__file__).resolve().parents[1]/'narration/bayun-prompt-lines.json')
lookup={x['sender']+'\n'+x['prompt_text']:x['cue'] for x in plan['lines']}
expected={x['id']:x for x in plan['lines']}
ref='c00e78d263d2f7753cb39039e6fa695659413847195dec7754b72d129a23d964'
merged=None;report=[];roots=sorted(Path(a.root).glob('bayun-prompt-shard-*'))
assert len(roots)==4
for d in roots:
 m=read(d/'manifest.json')
 assert m['references'][0]['sha256']==sha(d/'references/bayun.wav')==ref
 assert m['lip_sync']['method']=='rhubarb-phonetic'
 assert sha(d/'lip-sync.json')==m['lip_sync']['sha256']
 assert sha(d/'licenses/Qwen-Apache-2.0.txt')==m['license_sha256']
 assert sha(d/'licenses/Rhubarb-LICENSE.md')==m['lip_sync']['license_sha256']
 if merged is None:
  merged={**m,'clips':[],'mouthCues':{},'cues':{'word-remix':{}},'promptLookup':lookup}
  merged['lip_sync']={**m['lip_sync'],'methods':{}}
 for item in m['clips']:
  ident=item['id'];assert ident in expected and item['text']==expected[ident]['text'] and item['sender']==expected[ident]['sender'] and item['prompt_text']==expected[ident]['prompt_text']
  assert sha(d/item['file'])==item['sha256'];dest=out/item['file'];assert not dest.exists();shutil.copyfile(d/item['file'],dest)
  raw=d/'lip-sync/raw'/f'{ident}.json';dest=out/'lip-sync/raw'/raw.name;dest.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(raw,dest)
  merged['clips'].append(item);merged['mouthCues'][ident]=m['mouthCues'][ident];merged['cues']['word-remix'][item['cue']]=m['cues']['word-remix'][item['cue']];merged['lip_sync']['methods'][ident]=m['lip_sync']['methods'][ident]
 for folder in ('references','licenses'):
  for f in (d/folder).glob('*'):
   dest=out/folder/f.name;dest.parent.mkdir(exist_ok=True)
   if dest.exists():assert sha(f)==sha(dest)
   else:shutil.copyfile(f,dest)
 report+=read(d/'validation-report.json')['clips']
assert len(merged['clips'])==26 and len(merged['mouthCues'])==26 and set(x['id'] for x in merged['clips'])==set(expected) and set(merged['lip_sync']['methods'].values())=={'rhubarb-phonetic'}
merged['clips'].sort(key=lambda x:x['id'])
lip={k:v for k,v in merged['lip_sync'].items() if k not in ('sha256','file','raw_dir')}
write(out/'lip-sync.json',{**lip,'mouthCues':merged['mouthCues']});merged['lip_sync']['sha256']=sha(out/'lip-sync.json')
write(out/'manifest.json',merged)
write(out/'validation-report.json',{'clips':report,'manifest_sha256':sha(out/'manifest.json'),'rhubarb_clips':26,'fallback_clips':0,'reference_sha256':ref,'total_seconds':sum(x['seconds'] for x in merged['clips'])})
print('Verified all 26 original sender + prompt texts, exact reference and phonetic mouth tracks.')
