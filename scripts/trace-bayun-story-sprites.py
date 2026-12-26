"""Original hand-drawn Bayun: trace a three-pose transparent concept sheet to SVG.
One base per action; mouth patches align to the source face so props do not flicker.
Usage: PYTHONPATH=... python scripts/trace-bayun-story-sprites.py sheet.png
Requires Pillow, numpy, VTracer 0.6.11 (MIT). No runtime raster or dependency.
"""
from pathlib import Path
from PIL import Image,ImageDraw,ImageFilter
import numpy as np,sys,json,hashlib,vtracer
root=Path(__file__).resolve().parents[1]; out=root/'public/assets/word-remix/cartoon'; sheet=Image.open(sys.argv[1]).convert('RGBA'); w,h=sheet.size; assert w==3*h==2172
frames=[sheet.crop((i*h,0,(i+1)*h,h)) for i in range(3)]
idle,letter,react=frames
# The concept sheet has the same face in both idle and the letter pose. Align
# the 9px offset and copy only the cream muzzle/mouth region; everything else
# is unchanged so the envelope appears only in the letter scene.
def mouth_patch(base,other,delta):
 mask=Image.new('L',base.size,0);d=ImageDraw.Draw(mask)
 # Match the actual muzzle; stay clear of whiskers, nose, jaw and ears.
 pts=[(377,321),(487,318),(514,334),(513,382),(490,411),(388,409),(367,382)]
 pts=[(x+delta,y) for x,y in pts] if base is idle else pts
 d.polygon(pts,fill=255);mask=mask.filter(ImageFilter.GaussianBlur(2.0))
 aligned=Image.new('RGBA',base.size);aligned.paste(other,(delta,0));return Image.composite(aligned,base,mask)
# output maps: idle – neutral, speaking – same arms/coat, letter – closed and open, reaction.
# left face is 9 pixels to the right of center face.
variants={'host-story-idle':idle,'host-story-talk':mouth_patch(idle,letter,9),'host-story-letter':mouth_patch(letter,idle,-9),'host-story-letter-talk':letter,'host-story-react':react}
# Align bottom and keep fixed sheet-sized vector canvas to avoid visible jumps.
for name,im in variants.items():
 al=im.getchannel('A');pixels=np.array(im.convert('RGB'));pixels[np.array(al)<128]=[20,18,18];rgb=Image.fromarray(pixels).quantize(colors=32,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE).convert('RGB');rgb.putalpha(al.point(lambda x:255 if x>=128 else 0));p=Path('/tmp')/(name+'.png');rgb.save(p)
 target=out/(name+'.svg');vtracer.convert_image_to_svg_py(str(p),str(target),colormode='color',hierarchical='stacked',mode='spline',filter_speckle=3,color_precision=6,layer_difference=12,corner_threshold=60,length_threshold=3,max_iterations=10,splice_threshold=45,path_precision=2)
 s=target.read_text();assert '<image' not in s and s.count('<path')>10;print(name,target.stat().st_size,s.count('<path'),flush=True)
# Same character on the main menu cover and inspection preview.
def inner(name):
 s=(out/(name+'.svg')).read_text();i=s.index('<svg');return s[s.index('>',i)+1:s.rindex('</svg>')]
cover=f'''<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><rect width="1280" height="720" fill="#55796d"/><g transform="translate(55 117) rotate(-2 320 210)"><path d="M8 7 L652 0 640 410 0 419Z" fill="#fffaf0" stroke="#26332f" stroke-width="5"/><path d="M23 27 L632 21 M10 394 L630 392" stroke="#a59a7d" stroke-width="2"/><text x="322" y="159" fill="#a83e30" text-anchor="middle" font-family="Arial,sans-serif" font-size="76" font-weight="900">ЖАЛОБНАЯ</text><text x="322" y="268" fill="#26332f" text-anchor="middle" font-family="Arial,sans-serif" font-size="110" font-weight="900">КНИГА</text><text x="322" y="350" fill="#355f51" text-anchor="middle" font-family="Arial,sans-serif" font-size="26" font-weight="700">ПРИЁМНАЯ КОТА БАЮНА</text></g><g transform="translate(704 89) rotate(2 265 265)"><path d="M2 5 L530 0 L527 525 L0 530Z" fill="#e6cfa7" stroke="#26332f" stroke-width="5"/><g transform="translate(0 0) scale(.73)">{inner('host-story-react')}</g></g></svg>\n'''
(out/'cover.svg').write_text(cover)
(out/'host-preview.svg').write_text((out/'host-story-idle.svg').read_text())
manifest=root/'docs/word-remix-cartoon-assets.json';data=json.loads(manifest.read_text());data['note'] += ' Новые позы ведущего: оригинальный трёхкадровый эскиз, пять векторных состояний, кадрирование и стабильные предметы, трассировка VTracer.'
for name in [*variants,'cover','host-preview']:
 p=out/(name+'.svg');b=p.read_bytes();data['assets'][p.name]={'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest(),'source':'Оригинальный эскиз Баюна, trace-bayun-story-sprites.py'}
manifest.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
sw=root/'public/sw.js';s=sw.read_text().replace('rubox-shell-v10','rubox-shell-v11');needle='"/assets/word-remix/cartoon/host-upper-arm.svg"';s=s if 'host-story-idle.svg' in s else s.replace(needle,','.join('"/assets/word-remix/cartoon/'+name+'.svg"' for name in variants)+','+needle);sw.write_text(s)
