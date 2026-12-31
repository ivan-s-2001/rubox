#!/usr/bin/env python3
"""Choose three real stressed source-plan rows (short, medium, long), no text logs."""
import argparse,json,statistics
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('plan',type=Path);p.add_argument('out',type=Path);a=p.parse_args();plan=json.loads(a.plan.read_text());rows=sorted((r for r in plan['renders'] if '\u0301' in r.get('stressInput','')),key=lambda r:(len(r['text']),r['id']));assert len(rows)>=3,'stress marks missing';selected=[min(rows,key=lambda r:abs(len(r['text'])-size)) for size in (38,100,180)];ids={r['id'] for r in selected};assert len(ids)==3;a.out.write_text(json.dumps({'version':1,'renders':[r for r in plan['renders'] if r['id'] in ids],'segments':[s for s in plan['segments'] if s['audioId'] in ids]},ensure_ascii=False));print('Smoke plan:',len(ids),'distinct marked clips')
