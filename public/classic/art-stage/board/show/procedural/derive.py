from pathlib import Path
from PIL import Image,ImageOps,ImageDraw,ImageFont
import json, math
root=Path(__file__).resolve().parents[3]
out=Path(__file__).resolve().parent
out.mkdir(parents=True,exist_ok=True)
show=root/'board/show';hud=root/'board-v2/hud'
def read(p):return Image.open(p).convert('RGBA')
def save(im,p):im.save(out/p,lossless=True,method=4)
def tilemirror(im):
 c=Image.new('RGBA',(im.width*2,im.height));c.alpha_composite(im,(0,0));c.alpha_composite(ImageOps.mirror(im),(im.width,0));return c
def tileflip(im):
 c=Image.new('RGBA',(im.width,im.height*2));c.alpha_composite(im,(0,0));c.alpha_composite(ImageOps.flip(im),(0,im.height));return c
def make3(src,n,cap,center_width=128,head_height=None):
 im=read(src);w,h=im.size
 if head_height:im=im.crop((0,0,w,head_height));h=head_height
 c=im.crop((w//2-center_width//2,0,w//2+center_width//2,h)); t=tilemirror(c)
 save(im.crop((0,0,cap,h)),n+'-left.webp');save(t,n+'-repeat.webp');save(im.crop((w-cap,0,w,h)),n+'-right.webp')
 return {'type':'three-slice-x','source':str(src.relative_to(root)),'sourceSize':[w,h],'capPx':cap,'repeatPx':t.width,'heightPx':h,'capCssWidth':'renderHeight * capPx/heightPx','material':'left/right full height, middle mirrored repeat at uniform scale; not full PNG stretch','pieces':{x:n+'-'+x+'.webp' for x in ['left','repeat','right']}}
def make9(src,n,s,tw=128,th=96):
 im=read(src);w,h=im.size;atlas=Image.new('RGBA',(s*2+tw*2,s*2+th*2))
 # corners unscaled
 for fx,fy,sx,sy in [(0,0,0,0),(1,0,w-s,0),(0,1,0,h-s),(1,1,w-s,h-s)]:atlas.alpha_composite(im.crop((sx,sy,sx+s,sy+s)),(0 if not fx else s+tw*2,0 if not fy else s+th*2))
 # independent periodic edge strips, no full-frame stretch
 for y,dy in [(0,0),(h-s,s+th*2)]: atlas.alpha_composite(tilemirror(im.crop((w//2-tw//2,y,w//2+tw//2,y+s))),(s,dy))
 for x,dx in [(0,0),(w-s,s+tw*2)]:atlas.alpha_composite(tileflip(im.crop((x,h//2-th//2,x+s,h//2+th//2))),(dx,s))
 center=tileflip(tilemirror(im.crop((w//2-tw//2,h//2-th//2,w//2+tw//2,h//2+th//2))))
 save(atlas,n+'-border-atlas.webp');save(center,n+'-center-repeat.webp')
 return {'type':'nine-slice-border+repeat-center','source':str(src.relative_to(root)),'sourceSize':[w,h],'atlasSize':list(atlas.size),'slicePx':[s,s,s,s],'edgeRepeatPx':[tw*2,th*2],'borderImage':{'source':n+'-border-atlas.webp','slice':s,'repeat':'round','widthCss':'fixed by scale, not by component width/height'},'centerRepeat':n+'-center-repeat.webp','notes':'Atlas center transparent; center material tiled separately throughout box. Border-image-repeat:round; use CSS background-clip:padding-box; for shape corners, background clip by rounded rectangle.'}
recipes={}
for n in ['price-ready','price-selected','price-spent','category-plate']:recipes[n]=make3(show/(n+'.webp'),n,92)
for n in ['primary','primary-active','secondary']:recipes[n]=make3(hud/(n+'.webp'),n,195,118)
for n in ['score-stand','score-stand-active']:
 src=hud/(n+'.webp');recipes[n]=make3(src,n,104,144,246);im=read(src);foot=im.crop((165,238,487,309));save(foot,n+'-foot.webp');recipes[n]['sourceSizeFull']=list(im.size);recipes[n]['foot']={'file':n+'-foot.webp','size':list(foot.size),'anchor':'center under head, y=headHeight−8*scale; uniform scale relative to head height'}
recipes['board-cabinet']=make9(show/'board-cabinet.webp','cabinet',96,128,96)
recipes['cue-paper']=make9(show/'cue-paper.webp','paper',128,128,96)
# procedural assembly proof (same repeat/cap behavior as CSS contract)
def rep(im,w,h):
 c=Image.new('RGBA',(w,h))
 for x in range(0,w,im.width):
  for y in range(0,h,im.height):c.alpha_composite(im,(x,y))
 return c
def scale(im,w,h):return im.resize((max(1,int(round(w))),max(1,int(round(h)))),Image.Resampling.LANCZOS)
def compose3(n,W,H):
 r=recipes[n];rh=r['heightPx'];f=H/rh;cap=round(r['capPx']*f); c=Image.new('RGBA',(W,H));
 assert W>cap*2,(n,W,H,cap)
 l=scale(read(out/(n+'-left.webp')),cap,H);ri=scale(read(out/(n+'-right.webp')),cap,H);t=scale(read(out/(n+'-repeat.webp')),r['repeatPx']*f,H)
 c.alpha_composite(rep(t,W-2*cap,H),(cap,0));c.alpha_composite(l,(0,0));c.alpha_composite(ri,(W-cap,0));return c
def compose9(n,W,H,b):
 r=recipes['board-cabinet' if n=='cabinet' else 'cue-paper'];s=r['slicePx'][0];a=read(out/(n+'-border-atlas.webp'));aw,ah=a.size;tw=aw-2*s;th=ah-2*s;f=b/s;c=Image.new('RGBA',(W,H))
 # tiled interior, under edges to eliminate antialias gaps but clip to inside rectangular area
 tile=scale(read(out/(n+'-center-repeat.webp')),tw*f,th*f);c.alpha_composite(rep(tile,W-2*b,H-2*b),(b,b))
 for ax,ay,dx,dy in [(0,0,0,0),(aw-s,0,W-b,0),(0,ah-s,0,H-b),(aw-s,ah-s,W-b,H-b)]:c.alpha_composite(scale(a.crop((ax,ay,ax+s,ay+s)),b,b),(dx,dy))
 for ay,dy in [(0,0),(ah-s,H-b)]:c.alpha_composite(rep(scale(a.crop((s,ay,aw-s,ay+s)),tw*f,b),W-2*b,b),(b,dy))
 for ax,dx in [(0,0),(aw-s,W-b)]:c.alpha_composite(rep(scale(a.crop((ax,s,ax+s,ah-s)),b,th*f),b,H-2*b),(dx,b))
 return c
def compScore(n,w,h):
 # h total incl foot; scale head and foot by full image height
 f=h/309;hh=round(246*f);head=compose3(n,w,hh);foot=scale(read(out/(n+'-foot.webp')),322*f,71*f);c=Image.new('RGBA',(w,h));c.alpha_composite(foot,((w-foot.width)//2,round(238*f)));c.alpha_composite(head,(0,0));return c
font='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def add(c,im,x,y):c.alpha_composite(im,(int(x),int(y)))
def text(c,t,x,y,size,fill='#FFE4A0',anc='mm'):
 ImageDraw.Draw(c).text((x,y),t,font=ImageFont.truetype(font,size),fill=fill,anchor=anc)
def grid(nr,nc,W,H,label):
 c=Image.new('RGBA',(W,H),'#073637');frame=compose9('cabinet',W-50,H-95,24);add(c,frame,25,62);text(c,label,W/2,27,24)
 x1=59;y=98;catw=(W-120)*.29;gap=10;cellw=round((W-120-catw-gap*nc)/nc);rowh=round((H-156)/nr)-8;catw=round(catw)
 for r in range(nr):
  x=x1;add(c,compose3('category-plate',catw,rowh),x,y);text(c,['НОВЫЙ ГОД','КИНО И СКАЗКИ','РОССИЯ','РАЗМИНКА','ВОПРОСЫ','ИСТОРИЯ'][r],x+catw/2,y+rowh/2,max(12,min(18,rowh//3)), '#073637');x+=catw+gap
  for k in range(nc):
   n='price-selected' if r==1 and k==2 else ('price-spent' if r==2 and k==0 else 'price-ready');add(c,compose3(n,cellw,rowh),x,y);text(c,'—' if n=='price-spent' else str((k+1)*100),x+cellw/2,y+rowh/2,max(15,rowh//2),'#073637' if n=='price-selected' else '#FFE4A0');x+=cellw+gap
  y+=rowh+8
 return c
proof=Image.new('RGBA',(1600,1300),'#073637')
add(proof,grid(5,4,1560,540,'Assembly: 5×4 (same tile pieces)'),20,0)
add(proof,grid(6,5,1560,520,'Assembly: 6×5 (same tile pieces)'),20,550)
# two different widths preserve left and right cap shapes at same height
for i,(n,w,h,x) in enumerate([('price-ready',220,60,30),('price-ready',360,60,280),('price-ready',510,60,680)]):add(proof,compose3(n,w,h),x,1090);text(proof,str(w)+'×'+str(h),x+w/2,1162,15)
for n,w,h,x in [('primary',180,60,30),('primary-active',260,60,240),('secondary',380,60,530)]:add(proof,compose3(n,w,h),x,1185)
for n,w,h,x in [('score-stand',185,88,1000),('score-stand-active',290,88,1230)]:add(proof,compScore(n,w,h),x,1180)
proof.convert('RGB').save(out.parent/'proof-procedural.jpg',quality=92)
# second proof paper/cabinet sizes visual
p=Image.new('RGBA',(1500,800),'#073637');add(p,compose9('paper',700,260,32),15,30);text(p,'ВОПРОС',365,150,45,'#073637');add(p,compose9('paper',710,440,32),760,25);text(p,'ДЛИННЫЙ ВОПРОС',1115,205,32,'#073637');add(p,compose9('cabinet',700,300,26),15,350);text(p,'КОРПУС',365,500,40);add(p,compose9('cabinet',710,240,26),760,500);text(p,'ШИРОКИЙ КОРПУС',1115,620,30);p.convert('RGB').save(out.parent/'proof-panels.jpg',quality=92)
manifest={'schemaVersion':1,'license':'CC0-1.0','source':'Procedural slices derived solely from original approved RuBox board raster assets. No whole-image rescaling; no copied third party assets. Dynamic text remains DOM.','recipes':recipes,'placement':'Use one aspect-fit stage transform for auction slots, fixed authored unique cels/title; set slot x/y from count and deterministic index; seal only on accepted bid. Do not tile distinctive characters or lettering.','proof':'Diagnostic programmatically assembled from the same structural pieces, not gameplay screenshot.','css':'See README recipe notes.'};(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2));print('recipes',len(recipes),'files',len(list(out.glob('*.webp'))))
