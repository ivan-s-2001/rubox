#!/usr/bin/env python3
"""Import reviewed winter illustrations without changing original art.

Overlay preserves public/new relative filenames. This tool validates bytes,
format, dimensions and alpha mode; it does not invent or recolor artwork.
A separate content map assigns replacement slots only after visual review.
"""
import argparse, hashlib, json, shutil
from pathlib import Path
from PIL import Image

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('overlay',type=Path,help='directory containing new/a/... and new/<root images>, or new/ itself')
parser.add_argument('--content-map',type=Path,help='JSON object mapping relative visual path to actual reviewed seasonal content ID')
parser.add_argument('--baked-titles',type=Path,help='JSON path→exact reviewed scenario wordmark title, only for matching logo slots')
parser.add_argument('--provenance',required=True,help='source of the reviewed artwork (e.g. Gemini, ImageGen)')
args=parser.parse_args()
root=Path(__file__).resolve().parents[1];public=root/'public';dest=public/'new';manifest_path=root/'winter-asset-manifest.json'
manifest=json.loads(manifest_path.read_text(encoding='utf-8'));content=json.loads((root/'winter-content.json').read_text(encoding='utf-8'))
source=args.overlay.resolve();source=source/'new' if (source/'new').is_dir() else source
assert source.is_dir(),source
assign=json.loads(args.content_map.read_text(encoding='utf-8')) if args.content_map else {}
assert isinstance(assign,dict)
baked=json.loads(args.baked_titles.read_text(encoding='utf-8')) if args.baked_titles else {}
assert isinstance(baked,dict)
expected={};expected_titles={}
for cards in content['categories'].values():
 for card in cards:
  expected['a/'+card.get('replacementArt',card['id'])+'.webp']=card['id']
for scenario in content['scenarios']:
 expected[scenario.get('artSlot',scenario['art'])]=scenario['id']
 logo_path='a/'+scenario.get('logoSlot',scenario['logo'])+'.webp'
 expected[logo_path]=scenario['id'];expected_titles[logo_path]=scenario['title']
for path,cid in assign.items():
 if expected.get(path)!=cid:raise ValueError(f'Wrong replacement assignment: {path} → {cid}')

for path,title in baked.items():
 if path not in expected_titles or assign.get(path)!=expected.get(path) or not isinstance(title,str) or title.casefold()!=expected_titles[path].casefold():raise ValueError(f'Wrong reviewed baked title: {path} → {title}')

def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def image_info(path):
 with Image.open(path) as im:
  im.load();return {'size':[im.width,im.height],'format':im.format,'alpha':'A' in im.getbands()}

pending=[]
for path in sorted(source.rglob('*')):
 if not path.is_file() or path.suffix.lower() not in ('.webp','.png'):continue
 if path.is_symlink():raise ValueError(f'Symlink not allowed: {path}')
 rel=path.relative_to(source).as_posix()
 if (not rel.startswith('a/') and '/' in rel) or (rel.startswith('a/') and rel.count('/')!=1):raise ValueError(f'Unexpected asset path: {rel}')
 old=manifest['visuals'].get(rel);info=image_info(path);newsha=sha(path)
 if old:
  if sha(public/rel)!=old['neutralSha256']:raise ValueError(f'Neutral source changed: {rel}')
  if any(info[k]!=old[k] for k in ('size','format','alpha')):raise ValueError(f'Asset shape differs: {rel}: {info} vs {old}')
  if newsha==old['neutralSha256']:
   # A neutral duplicate never replaces an already reviewed seasonal asset.
   continue
  if newsha==old['winterSha256'] and rel not in assign:continue
  if old.get('contentId') and assign.get(rel)!=old['contentId']:
   raise ValueError(f'Protect reviewed content replacement from generic redraw: {rel}')
  entry={**old,'winterSha256':newsha,'status':'winter-redrawn','provenance':args.provenance}
 else:
  if rel not in expected:raise ValueError(f'Unregistered additional visual: {rel}')
  if not assign.get(rel):raise ValueError(f'Additional visual needs reviewed content assignment: {rel}')
  if rel.startswith('a/') and not rel.startswith('a/logo') and info['size']!=[512,512]:raise ValueError(f'New card must be 512x512: {rel}')
  if info['format']!=('WEBP' if rel.endswith('.webp') else 'PNG'):raise ValueError(f'Wrong encoding: {rel}')
  entry={**info,'winterSha256':newsha,'status':'winter-redrawn','provenance':args.provenance}
 if rel in assign:entry['contentId']=assign[rel]
 else:entry.pop('contentId',None)
 if rel in baked:entry['bakedTitle']=expected_titles[rel]
 else:entry.pop('bakedTitle',None)
 pending.append((path,rel,entry,bool(old)))
# All files are validated before the first copy. Original folders are read-only by design.
for path,rel,entry,old in pending:
 target=dest/rel;target.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(path,target)
 assert sha(target)==entry['winterSha256']
 (manifest['visuals'] if old else manifest.setdefault('newVisuals',{}))[rel]=entry
manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
print(json.dumps({'imported':len(pending),'redrawnOriginalSlots':sum(x['status']=='winter-redrawn' for x in manifest['visuals'].values()),'duplicatesPending':sum(x['status']=='duplicate-pending-redraw' for x in manifest['visuals'].values()),'additionalVisuals':len(manifest.get('newVisuals',{}))},ensure_ascii=False))
