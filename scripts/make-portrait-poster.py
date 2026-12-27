from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
import sys,re
root=Path(sys.argv[1]) if len(sys.argv)>1 else Path(__file__).resolve().parents[1]
art=root/'public/assets/word-remix/cartoon'
fonts=root/'public/fonts'
def inner(fname):
 s=(art/fname).read_text(); start=re.search(r'<svg\b[^>]*>',s).end();return s[start:s.rindex('</svg>')]
def embed(fname,transform):return f'<g transform="{transform}">{inner(fname)}</g>'
def outline(text,fontfile,weight,x,y,width,fill,spacing=0):
 font=TTFont(fonts/fontfile); gs=font.getGlyphSet(location={'wght':weight}); cmap=font.getBestCmap(); hmtx=font['hmtx'].metrics
 glyphs=[cmap.get(ord(c),'space') for c in text]
 total=sum(gs[n].width for n in glyphs)+spacing*(len(glyphs)-1); scale=width/total; cur=-total/2; out=[]
 for n in glyphs:
  pen=SVGPathPen(gs);gs[n].draw(pen);p=pen.getCommands()
  if p: out.append(f'<path d="{p}" transform="translate({cur:.3f} 0)"/>')
  cur+=gs[n].width+spacing
 return f'<g fill="{fill}" transform="translate({x} {y}) scale({scale:.6f} {-scale:.6f})">'+''.join(out)+'</g>'
# Type converted to vector outlines, so all Windows machines show the exact same art.
label=outline('СКАЗОЧНАЯ ПРИЁМНАЯ','golos-text-cyrillic-wght-normal.woff2',800,360,87,480,'#fce9be',22)
line1=outline('ЖАЛОБНАЯ','podkova-cyrillic-wght-normal.woff2',900,360,222,625,'#a83e30',-20)
line2=outline('КНИГА','podkova-cyrillic-wght-normal.woff2',900,360,365,590,'#263f36',-24)
footer=outline('ОТ БУМАГИ ДО ПЕЧАТИ','golos-text-cyrillic-wght-normal.woff2',850,360,1038,520,'#fff0ce',20)
# Use existing original artwork, no raster, no external links.
cat=embed('host-story-idle.svg','translate(57 431) scale(.86)')
letter1=embed('envelope.svg','translate(-31 765) rotate(-17 135 90) scale(.47)')
letter2=embed('letter-stack.svg','translate(472 786) rotate(13 140 100) scale(.43)')
seal=embed('wax-seal.svg','translate(504 397) rotate(10 90 90) scale(.42)')
svg=f'''<svg xmlns="http://www.w3.org/2000/svg" width="720" height="1080" viewBox="0 0 720 1080"><defs><clipPath id="poster"><rect width="720" height="1080"/></clipPath></defs><g clip-path="url(#poster)"><rect width="720" height="1080" fill="#355f51"/><path d="M26 112 Q190 102 350 112 T694 107 L690 434 Q530 442 373 429 T29 446Z" fill="#162c27" opacity=".55" transform="translate(7 9)"/><path d="M24 104 Q230 91 352 105 T694 99 L691 420 Q535 441 374 423 T22 437Z" fill="#fff0ce" stroke="#26332f" stroke-width="6"/><path d="M37 118 Q200 104 346 117 T680 114 M33 420 Q208 406 354 416 T681 408" fill="none" stroke="#c9a778" stroke-width="2"/><path d="M26 22 Q358 8 695 23 L699 1054 Q361 1070 18 1058Z" fill="none" stroke="#e9c88c" stroke-width="7"/><path d="M49 44 H150 M49 44 V85 M671 44 H570 M671 44 V86 M48 1030 H151 M48 1030 V985 M671 1030 H569 M671 1030 V986" fill="none" stroke="#dfb56f" stroke-width="3" stroke-linecap="round"/>{label}{line1}{line2}<path d="M77 384 Q356 397 641 380 M107 392 L177 393 M538 391 L604 389" stroke="#a83e30" stroke-width="4" stroke-linecap="round" fill="none"/><path d="M359 402 l12 8 -12 8 -12-8Z" fill="#a83e30"/><path d="M89 684 Q73 449 360 438 Q640 449 630 684 L629 943 Q363 993 91 942Z" fill="#e2c899" stroke="#26332f" stroke-width="7"/><path d="M104 698 Q99 469 360 455 Q624 468 615 694" fill="none" stroke="#b78851" stroke-width="3" stroke-dasharray="5 10"/>{cat}{letter1}{letter2}{seal}<path d="M75 991 Q360 977 645 991 L642 1060 H77Z" fill="#263f36" stroke="#17231f" stroke-width="5"/>{footer}</g></svg>\n'''
Path(sys.argv[2] if len(sys.argv)>2 else art/'poster.svg').write_text(svg)
