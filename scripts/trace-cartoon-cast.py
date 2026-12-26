from pathlib import Path
import sys, numpy as np
from PIL import Image,ImageFilter
import vtracer
D=Path(__file__).parent
NAMES=['fox','leshy','witch','bear','domovoy','raven','vasilisa','frog','mermaid','hare']
def valley(proj,center,rad):
 lo=max(1,int(center-rad));hi=min(len(proj)-1,int(center+rad));idx=np.arange(lo,hi);cost=proj[idx].astype(float)+np.abs(idx-center)*.003;return int(idx[np.argmin(cost)])
def cut_and_trace(source,suffix):
 image=Image.open(source).convert('RGBA');a=np.array(image.getchannel('A')); w,h=image.size
 mask=a>110; rowproj=mask.sum(1); ym=valley(rowproj,h/2,h*.11); print('sheet',source,image.size,'mid',ym,'row occupancy',rowproj[ym],flush=True)
 for row,(y0,y1) in enumerate([(0,ym),(ym,h)]):
  colproj=mask[y0:y1].sum(0); xs=[0]+[valley(colproj,w*i/5,w*.045) for i in range(1,5)]+[w]
  print('row',row,'boundaries',xs,'occupancy', [int(colproj[x]) for x in xs[1:-1]],flush=True)
  for i in range(5):
   name=NAMES[row*5+i]+suffix;part=image.crop((xs[i],y0,xs[i+1],y1));al=part.getchannel('A');bb=al.point(lambda x:255 if x>100 else 0).getbbox()
   if not bb:raise RuntimeError('Empty '+name)
   part=part.crop(bb);al=part.getchannel('A');
   # Opacity threshold protects exact clean contour; use stable 28-color cel palette, no dithering.
   pixels=np.array(part.convert('RGB')); pixels[np.array(al)<128]=[20,18,18]; rgb=Image.fromarray(pixels).quantize(colors=32,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE).convert('RGB'); rgb.putalpha(al.point(lambda x:255 if x>=128 else 0));
   tmp=Path('/tmp')/f'rubox-vector-{name}.png';rgb.save(tmp);out=D/f'avatar-{name}.svg'
   vtracer.convert_image_to_svg_py(str(tmp),str(out),colormode='color',hierarchical='stacked',mode='spline',filter_speckle=3,color_precision=6,layer_difference=12,corner_threshold=60,length_threshold=3,max_iterations=10,splice_threshold=45,path_precision=2)
   s=out.read_text();assert '<image' not in s and s.count('<path')>10,(name,'no vector');print(name,part.size,'paths',s.count('<path'),'bytes',len(s),flush=True)
if __name__=='__main__':cut_and_trace(sys.argv[1],sys.argv[2] if len(sys.argv)>2 else '')
