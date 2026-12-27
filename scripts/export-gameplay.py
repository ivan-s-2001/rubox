"""Assemble actual server-clock screenshots plus captured game audio.
No generated replacement frames or speed changes. Requires ffmpeg/ffprobe.
"""
import argparse,json,subprocess,tempfile
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('evidence',type=Path);p.add_argument('output',type=Path);p.add_argument('--mobile',action='store_true');p.add_argument('--phone',action='store_true');a=p.parse_args();d=a.evidence.resolve();out=a.output.resolve();out.parent.mkdir(parents=True,exist_ok=True)
events=json.loads((d/'full-events.json').read_text());seconds=float(events['seconds']);assert seconds>0 and not events['errors'] and not events['missing'];source='phone' if a.phone else 'tv';base=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',str(d/(source+'-concat.txt')),'-i',str(d/'tv-mix.webm'),'-map','0:v:0','-map','1:a:0','-t',f'{seconds:.3f}']
filters='fps=25,format=yuv420p' if not a.mobile else 'fps=20,scale=854:480:force_original_aspect_ratio=decrease,pad=854:480:(ow-iw)/2:(oh-ih)/2,format=yuv420p'
if a.mobile and a.phone:filters='fps=20,scale=-2:640,format=yuv420p'
base+=['-vf',filters,'-c:v','libx264','-preset','fast','-threads','4']
if a.mobile:
 # Fit in 20 MiB private-chat cap. Leave room for mux overhead.
 audio_k=56;target_bytes=18_600_000;video_k=max(100,int(target_bytes*8/seconds/1000)-audio_k-8)
 with tempfile.TemporaryDirectory() as td:
  passlog=str(Path(td)/'encode');subprocess.run(base+['-b:v',f'{video_k}k','-pass','1','-passlogfile',passlog,'-an','-f','null','/dev/null'],check=True)
  subprocess.run(base+['-b:v',f'{video_k}k','-pass','2','-passlogfile',passlog,'-c:a','aac','-b:a',f'{audio_k}k','-ar','48000','-movflags','+faststart',str(out)],check=True)
else:subprocess.run(base+['-crf','20','-c:a','aac','-b:a','112k','-ar','48000','-movflags','+faststart',str(out)],check=True)
info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(out)]));actual=float(info['format']['duration']);assert abs(actual-seconds)<.3,(actual,seconds);assert {s['codec_type'] for s in info['streams']}=={'audio','video'};print(json.dumps({'file':str(out),'bytes':out.stat().st_size,'recorded_seconds':seconds,'rendered_seconds':actual,'streams':[(s['codec_type'],s['codec_name']) for s in info['streams']]},ensure_ascii=False))
