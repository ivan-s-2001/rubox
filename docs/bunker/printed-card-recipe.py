from PIL import Image,ImageDraw,ImageFilter,ImageEnhance
import random, pathlib
root=pathlib.Path('/tmp/rubox-bunker-next/public/bunker-art')
out=pathlib.Path('/tmp/rubox-bunker-printed-assets');out.mkdir(exist_ok=True)
random.seed(8)
# Physical printed surfaces using the original generated paper grain, recolored and calibrated for legible dark ink.
source=Image.open(root/'paper-row.webp').convert('RGB').crop((32,15,544,100)).resize((768,240))
gray=source.convert('L')
def base(col):
 im=Image.new('RGB',source.size); pix=im.load(); gp=gray.load()
 for y in range(im.height):
  for x in range(im.width):
   grain=(gp[x,y]-156)*.14+random.uniform(-1.6,1.6)
   pix[x,y]=tuple(max(0,min(255,round(c+grain))) for c in col)
 return im
for name,col,line in [('printed-front',(239,235,222),(210,208,197)),('printed-hidden',(58,75,77),(91,110,110))]:
 im=base(col); d=ImageDraw.Draw(im);d.rounded_rectangle((2,2,765,237),radius=15,outline=line,width=3)
 if name=='printed-hidden':
  for x in range(10,768,20): d.line((x,14,x+95,225),fill=(65,82,84),width=1)
 im.save(out/(name+'.webp'),quality=88)
# Neutral miniature back: original vault wheel crop from own generated artwork, no snow/conifer ornament.
back=Image.new('RGB',(126,178),(50,66,68));d=ImageDraw.Draw(back)
d.rounded_rectangle((3,3,122,174),radius=9,fill=(57,76,78),outline=(189,179,149),width=3)
d.rounded_rectangle((10,10,115,167),radius=6,outline=(125,145,143),width=1)
for x in range(20,115,10):
 d.line((x,20,x-8,157), fill=(65,85,87),width=1)
# Original image is generated for this project; isolate only vault centre on the neutral print.
a=Image.open(root/'card-back.webp').convert('RGB').crop((61,113,196,248)).resize((81,81)).convert('L')
a=ImageEnhance.Contrast(a).enhance(1.3);a=Image.merge('RGB',(a,a,a));m=Image.new('L',(81,81));ImageDraw.Draw(m).ellipse((2,2,78,78),fill=255);back.paste(a,(22,48),m)
d=ImageDraw.Draw(back);d.ellipse((23,49,102,128),outline=(199,182,143),width=2)
back.save(out/'printed-back.webp',quality=90)
