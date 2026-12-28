#!/usr/bin/env python3
"""Materialize only the full checked bank plus explicitly selected verified prosody takes."""
from pathlib import Path
import argparse,hashlib,json,math,shutil,subprocess
ROOT=Path(__file__).resolve().parents[1]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def strsha(s):return hashlib.sha256(s.encode()).hexdigest()
def probe(p):return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(p)],text=True))
def read(p):return json.loads(p.read_text('utf-8'))
def main():
 a=argparse.ArgumentParser()
 a.add_argument('--base',required=True,type=Path);a.add_argument('--prosody',required=True,type=Path);a.add_argument('--prosody-extra',required=True,type=Path);a.add_argument('--prosody-board',required=True,type=Path);a.add_argument('--content-fixes',required=True,type=Path)
 a.add_argument('--selection',required=True,type=Path);a.add_argument('--out',required=True,type=Path)
 a=a.parse_args()
 bank=read(a.base/'manifest.json')
 choice=read(a.selection)
 assert bank['version']==1 and len(bank['clips'])==192 and bank['language']=='Russian'
 assert bank['model_license']=='Apache-2.0' and bank['license_sha256']==sha(a.base/'Qwen-Apache-2.0.txt')
 refs={r['speaker']:r for r in bank['references']};assert len(refs)==5
 assert len({r['sha256'] for r in refs.values()})==5
 plan0=read(ROOT/'narration/classic-voice-lines.json');plan1=read(ROOT/'narration/classic-voice-extension-lines.json')
 expected={**{'classic-'+c['id']:c for c in plan0['lines']},**{c['id']:c for c in plan1['lines']}}
 assert set(bank['clips'])==set(expected)
 planp={c['id']:c for c in read(ROOT/'narration/classic-voice-prosody-lines.json')['lines']}
 planp_extra={c['id']:c for c in read(ROOT/'narration/classic-voice-prosody-extra-lines.json')['lines']}
 planp_board={c['id']:c for c in read(ROOT/'narration/classic-voice-prosody-board-lines.json')['lines']}
 assert not set(planp)&set(planp_extra) and not set(planp)&set(planp_board)
 planp.update(planp_extra);planp.update(planp_board)
 selected={}
 for row in choice['selected']:
  runtime=row['runtime_id'];id=row['id'];assert runtime not in selected and runtime in expected and id in planp
  host=expected[runtime]['host']
  folder=(a.prosody_board/'classic-voice-prosody-board-v2') if id in planp_board else (a.prosody_extra/('classic-voice-prosody-extra-'+host)) if id in planp_extra else (a.prosody/('classic-voice-prosody-'+host))
  doc=read(folder/'manifest.json')
  assert doc['models']==bank['models'] and doc['model_license']==bank['model_license']
  ref=doc['references'][0];known=refs[host]
  assert ref['speaker']==host and ref['sha256']==known['sha256']==row['reference_sha256']
  assert sha(folder/ref['file'])==known['sha256']
  assert ref['design_sha256']==known['design_sha256'] and ref['text_sha256']==known['text_sha256']
  clip=next(c for c in doc['clips'] if c['id']==id)
  assert clip['sha256']==row['sha256'] and clip['runtime_id']==runtime and clip['host']==host
  assert clip['text']==expected[runtime]['text'] and clip['text_sha256']==strsha(clip['text'])
  assert clip['spoken_sha256']==strsha(clip['spoken']) and clip['segments']==planp[id]['segments']
  assert all(0<=s['pause_ms']<=450 for s in clip['render_segments'])
  selected[runtime]=(clip,folder)
 assert set(selected)<=set(bank['clips'])
 fixes={};fix_plan={c['id']:c for c in read(ROOT/'narration/classic-voice-content-fixes-lines.json')['lines']}
 assert len(choice['content_fixes'])==len(fix_plan)==2
 for row in choice['content_fixes']:
  old=row['old_runtime_id'];newid=row['new_runtime_id']
  assert old in expected and old not in fixes and old not in selected and newid not in expected and newid in fix_plan
  pl=fix_plan[newid];assert pl['replaces']==old and pl['old_text']==expected[old]['text']
  host=expected[old]['host'];folder=a.content_fixes/('classic-voice-content-fixes-'+host)
  doc=read(folder/'manifest.json')
  assert doc['models']==bank['models'] and doc['model_license']==bank['model_license']
  ref=doc['references'][0];known=refs[host]
  assert ref['speaker']==host and ref['sha256']==known['sha256']==row['reference_sha256']
  assert sha(folder/ref['file'])==known['sha256']
  assert ref['design_sha256']==known['design_sha256'] and ref['text_sha256']==known['text_sha256']
  clip=next(c for c in doc['clips'] if c['id']==newid)
  assert clip['sha256']==row['sha256'] and clip['runtime_id']==newid and clip['host']==host
  assert clip['replaces']==old and clip['old_text']==expected[old]['text'] and clip['text']==pl['text']
  assert clip['text_sha256']==strsha(clip['text']) and clip['spoken_sha256']==strsha(clip['spoken'])
  assert clip['segments']==pl['segments'] and clip['cue']==pl['cue']
  fixes[old]=(clip,folder,newid)
 a.out.mkdir(parents=True,exist_ok=True)
 new={}
 for runtime,base in bank['clips'].items():
  assert base['host']==expected[runtime]['host'] and base['text']==expected[runtime]['text']
  clip,folder=selected.get(runtime,(base,a.base));key=runtime
  if runtime in fixes:clip,folder,key=fixes[runtime]
  p=folder/clip['file']
  assert p.name==clip['file'] and p.read_bytes()[:4]==b'OggS'
  assert sha(p)==clip['sha256'] and abs(probe(p)-clip['seconds'])<.010
  dest=a.out/p.name;assert not dest.exists();shutil.copyfile(p,dest)
  new[key]={k:v for k,v in clip.items() if k not in ('id','kind','runtime_id','replaces','old_text')}
  if runtime in selected:new[key]['take']='phrase-boundaries-v2'
  if runtime in fixes:new[key]['take']='content-correction'
 assert len(new)==192 and len({c['sha256'] for c in new.values()})==192
 assert set(new)==(set(expected)-set(fixes))|{x[2] for x in fixes.values()}
 shutil.copyfile(a.base/'Qwen-Apache-2.0.txt',a.out/'Qwen-Apache-2.0.txt')
 bank['clips']=new
 bank['prosody_review']={'method':'Same original Qwen reference, speech broken into meaningful clauses, controlled silent gaps, normalized Russian numeric pronunciation; selected measured audio takes preserve exact displayed text.','selected':choice['selected'],'full_source_run':choice['full_source_run'],'prosody_source_run':choice['prosody_source_run'],'prosody_extra_source_run':choice['prosody_extra_source_run'],'prosody_board_source_run':choice['prosody_board_source_run'],'content_fixes_source_run':choice['content_fixes_source_run'],'content_fixes':choice['content_fixes']}
 (a.out/'manifest.json').write_text(json.dumps(bank,ensure_ascii=False,indent=2)+'\n','utf-8')
 print('Installed exactly',len(new),'verified original clips;',len(selected),'selected prosody takes and',len(fixes),'grammatical replacements.')
if __name__=='__main__':main()
