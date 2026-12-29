"""Prepare documented CC0 music loops for local playback. No downloads.
Usage: python prepare_cc0.py /path/to/verified-source-dir /path/to/public/audio
The source directory contains the curator's manifest.json and exact source OGG files.
"""
import argparse,hashlib,json,pathlib,subprocess
import numpy as np
p=argparse.ArgumentParser();p.add_argument('source');p.add_argument('output');a=p.parse_args()
source=pathlib.Path(a.source);out=pathlib.Path(a.output);out.mkdir(parents=True,exist_ok=True)
manifest=json.loads((source/'manifest.json').read_text());sr=32000
names={
 'dani-maccari-asset-pack---shadow-lurking':'tension','sketchbook-2024-03-30_02':'mystery','sketchbook-2024-10-13':'conflict','week-2---ruined-lands-hope':'technology','sketchbook-2024-11-13':'cosmic','sketchbook-2024-12-18':'climate','vgma-challenge-30':'anomaly'}
def decode(path):return np.frombuffer(subprocess.check_output(['ffmpeg','-hide_banner','-loglevel','error','-i',str(path),'-ar',str(sr),'-ac','2','-f','f32le','-']),dtype=np.float32).reshape(-1,2).copy()
def hashfile(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def db(x):return round(float(20*np.log10(x+1e-12)),3)
asset=[]
for t in manifest['tracks']:
 src=source/t['source_file'];assert hashfile(src)==t['sha256']==t['source_sha256_expected'] and t['license']=='CC0-1.0'
 data=decode(src);key=names[t['id']];dest=out/('music-'+key+'.ogg');edited=False
 if key=='tension':
  # Circular 20ms bridge, only on the documented CC0 loop boundary.
  z=int(sr*.01);x=np.arange(2*z)/(2*z-1);w=.5-.5*np.cos(np.pi*x);bridge=data[-z-1]*(1-w[:,None])+data[z]*w[:,None];data[-z:]=bridge[:z];data[:z]=bridge[z:];edited=True
 assert np.isfinite(data).all()
 subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i','pipe:','-c:a','libvorbis','-q:a','5',str(dest)],input=data.astype(np.float32).tobytes(),check=True)
 b=decode(dest);assert np.isfinite(b).all() and np.max(np.abs(b))<1
 asset.append({k:v for k,v in t.items() if not k.startswith('preview_')}|{'runtime_file':'audio/'+dest.name,'runtime_sha256':hashfile(dest),'runtime_bytes':dest.stat().st_size,'runtime_sample_rate':sr,'runtime_seconds':round(len(b)/sr,3),'runtime_peak_dBFS':db(np.max(np.abs(b))),'runtime_rms_dBFS':db(np.sqrt(np.mean(b*b))),'runtime_boundary_step_dBFS':db(np.max(np.abs(b[0]-b[-1]))),'runtime_edit':'32kHz stereo Vorbis q5; 20ms circular bridge at loop seam' if edited else '32kHz stereo Vorbis q5; no composition edit'})
print('TOTAL',sum(t['runtime_bytes'] for t in asset),'tracks',len(asset));print([(t['runtime_file'],t['runtime_peak_dBFS'],t['runtime_boundary_step_dBFS']) for t in asset])
result={k:v for k,v in manifest.items() if k!='tracks'};result['tracks']=asset;result['runtime_notes']='Only verified CC0 music. No continuous ambience. Source IDs preserved for attribution; local OGG copies converted for playback; no external streaming. Audition approval not inferred.'
pathlib.Path(__file__).with_name('manifest.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
