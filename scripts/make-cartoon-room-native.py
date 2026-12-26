from pathlib import Path
D=Path(__file__).parent
I='#211b1a'; teal='#6fa892'; tealDark='#3f7771'; wood='#e3a15a'; woodEdge='#b86d3e'; woodLight='#f2bd76'; floor='#c77c52'; cream='#ffe6b4'; red='#b64432'; green='#668847'; navy='#243b57'; gold='#f5cb6b'; shadow='#98604a'
def P(d,f='none',s=I,w=6):return f'<path d="{d}" fill="{f}" stroke="{s}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"/>'
def R(x,y,w,h,f,s=I,sw=6,r=0):return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{f}" stroke="{s}" stroke-width="{sw}"/>'
def E(x,y,rx,ry,f,s=I,w=5):return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{f}" stroke="{s}" stroke-width="{w}"/>'
def G(x,y,a,s=1):return f'<g transform="translate({x} {y}) scale({s})">{a}</g>'
def svg(w,h,inner):return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><g stroke-linecap="round" stroke-linejoin="round">{inner}</g></svg>\n'
def flower(x,y,s=1):return G(x,y,''.join([f'<ellipse cx="0" cy="-18" rx="8" ry="19" fill="{red}" stroke="{I}" stroke-width="2.5" transform="rotate({a})"/>' for a in range(0,360,60)])+E(0,0,9,9,gold,I,3),s)
def bird(x,y,s=1,flip=False):
 b=P('M-42 9 Q-52 -7 -28 -15 Q-10 -25 6 -4 Q13 -34 39 -31 Q59 -30 60 -10 L74 -5 L59 2 Q56 22 36 32 Q-9 49 -38 23Z',red,I,3)+P('M-25 8 Q-1 -2 23 10 Q4 27 -17 22Z','#d2673b',I,2)+E(49,-17,3.8,3.8,I,'none',0)
 return f'<g transform="translate({x} {y}) scale({-s if flip else s} {s})">{b}</g>'
def sprig(x,y,s=1,flip=False):
 p=P('M-56 12 Q-24 -6 0 0 T47 -4','none',green,5)+P('M-32 -3 Q-60 -25 -64 -10 Q-51 9 -32 -3Z',green,I,2)+P('M-5 0 Q-25 -25 -34 -13 Q-20 8 -5 0Z',green,I,2)+P('M18 0 Q28 -23 43 -13 Q40 3 18 0Z',green,I,2)+E(63,-8,6,6,red,I,2)
 return f'<g transform="translate({x} {y}) scale({-s if flip else s} {s})">{p}</g>'
def trim(x,y,w):
 a=R(x,y,w,84,cream,I,5,8)+flower(x+w/2,y+41,1.05)+sprig(x+w*.33,y+46,1.05)+sprig(x+w*.67,y+46,1.05,True)+bird(x+w*.16,y+43,.65)+bird(x+w*.83,y+43,.65,True)
 return a
# Front room: wide clean central field, front-on perspective, authored linework.
def wall():
 a=R(0,0,1600,900,woodLight,'none',0)+P('M90 105 L1510 105 L1510 602 L90 602Z',teal,I,6)+P('M0 40 L90 105 L90 602 L0 652Z','#659981',I,6)+P('M1510 105 L1600 40 L1600 652 L1510 602Z','#5d947f',I,6)
 for x in range(185,1510,88):a+=P(f'M{x} 106 V601','none',tealDark,2.5)
 a+=P('M0 652 L90 602 H1510 L1600 652 V775 L1510 730 H90 L0 775Z',wood,I,6)+P('M90 602 H1510 V730 H90Z',wood,I,6)
 for x in range(150,1510,76):a+=P(f'M{x} 608 V727','none',woodEdge,3)
 a+=P('M0 652 L90 602 H1510 L1600 652 L1600 676 L1510 626 H90 L0 676Z',woodLight,I,5)+P('M0 770 L90 726 H1510 L1600 770 L1600 900 H0Z',floor,I,6)
 for x in range(-250,1900,133):a+=P(f'M{800+(x-800)*.78:.0f} 748 L{x} 900','none','#955438',4)
 a+=P('M0 0 H1600 V38 L1510 105 H90 L0 38Z',woodEdge,I,5)+trim(392,14,816)+P('M0 0 L160 0 L313 89 L265 111 L75 26 L0 82Z',wood,I,7)+P('M1600 0 L1440 0 L1287 89 L1335 111 L1525 26 L1600 82Z',wood,I,7)
 return a
def window():
 a=P('M0 325 V145 Q0 25 139 12 Q278 25 278 145 V325Z',woodLight,I,8)+P('M22 300 V151 Q22 48 139 40 Q256 48 256 151 V300Z',navy,I,8)
 for x,y,z in [(78,247,.7),(196,253,.85)]:a+=G(x,y,P('M0 -60 L-40 0 L-23 0 L-50 37 H50 L23 0 H40Z','#355e69','#162d40',5),z)
 a+=P('M210 78 Q177 85 180 119 Q204 140 226 119 Q208 118 201 104 Q195 93 210 78Z',gold,'none',0)+R(130,38,18,266,woodLight,I,5,1)+R(22,175,234,18,woodLight,I,5,2)+R(-18,306,314,27,woodLight,I,7,5)
 a+=P('M3 52 H275','none',I,11)+E(0,52,10,10,wood,I,5)+E(278,52,10,10,wood,I,5)
 a+=P('M18 59 Q53 50 80 61 Q64 123 31 182 Q50 253 75 293 L1 293 Q18 218 6 177 Q12 113 18 59Z',cream,I,7)+P('M31 70 Q23 128 15 163 M53 68 Q48 116 34 145 M12 191 Q26 251 27 283','none','#c99f72',3)+P('M6 169 Q48 150 56 184 Q31 203 4 185Z',red,I,6)+P('M22 171 L65 158 L59 190 L22 184Z',red,I,5)
 a+=flower(138,15,.55)
 return a
def envelope(x,y,s=1):return G(x,y,R(0,0,96,59,cream,I,4,5)+P('M2 4 L48 36 L94 4 M2 56 L34 30 M94 56 L62 30','none',I,3),s)
def shelf():
 a=P('M0 95 H359 L352 120 H8Z',wood,I,6)+P('M24 120 V153 H47 V120 M306 120 V153 H329 V120',woodEdge,I,6)
 a+=R(19,70,130,25,cream,I,5,12)+E(27,82,10,10,'#d9b786',I,4)+R(50,43,123,25,cream,I,5,12)+E(58,55,10,10,'#d9b786',I,3)+P('M132 45 L143 93 M148 47 L158 94','none',red,7)
 a+=P('M222 11 Q204 45 212 56 L205 78 H277 L269 55 Q282 32 263 11Z',cream,I,6)+P('M244 25 Q219 49 240 60 Q259 49 244 25Z',gold,'#c07633',3)+E(242,82,45,19,red,I,6)+P('M214 81 L236 88 L261 78','none',cream,4)
 return a
def cubby():
 a=R(0,35,265,300,woodEdge,I,8,7)+P('M0 42 H265 V15 Q239 7 211 11 Q180 -16 132 1 Q87 -16 54 11 Q23 7 0 15Z',woodLight,I,7)+flower(132,17,.6)+R(10,48,245,30,wood,I,6,3)
 for y in (80,161,242):
  for x in (11,135):a+=R(x,y,119,76,'#774732',I,4,2)+envelope(x+10,y+13,1.01)
 for x in (0,245):a+=R(x,68,17,278,wood,I,5,1)
 a+=R(11,321,242,22,wood,I,6,3)
 return a
def plant():
 a=P('M7 95 Q-5 82 0 70 Q30 43 48 77 Q26 18 51 9 Q83 13 76 77 Q101 6 127 26 Q142 51 97 82 Q139 38 159 56 Q166 75 105 93Z',green,I,7)+P('M64 85 L61 25 M84 87 L119 39 M91 93 L142 67 M57 90 L22 67','none','#436c38',4)+P('M19 93 Q87 78 149 93 L139 150 Q87 179 28 150Z',red,I,7)+P('M23 112 L47 124 L69 112 L93 124 L116 112 L141 124','none',cream,5)
 return a
room=wall()+G(68,111,window(),1.14)+G(1156,115,shelf(),1.11)+G(1305,381,cubby(),1.02)+G(48,595,plant(),1.08)
(D/'room-native.svg').write_text(svg(1600,900,room))
# use the same authored set, transformed to a close camera. The clean table is actual foreground.
close=f'<g transform="translate(-25 -125) scale(1.035)">{room}</g>'+P('M0 549 L1600 549 L1600 900 H0Z',wood,I,8)+P('M221 573 H1379 L1514 797 H85Z',TEAL if 'TEAL' in globals() else '#285f62',I,8)+P('M0 832 H1600 V900 H0Z',woodEdge,I,8)+G(75,548,P('M19 30 Q59 16 84 30 Q103 58 89 92 Q49 113 12 92 Q0 58 19 30Z',red,I,6)+P('M47 29 L109 -43 Q143 -46 120 -19 L63 31Z',cream,I,5)+P('M22 70 L39 81 L59 68 L78 79','none',cream,4),.9)+G(1378,547,P('M0 28 L127 1 L200 40 L200 116 H0Z',woodEdge,I,6)+envelope(38,28,1.4),.9)
(D/'table-close-native.svg').write_text(svg(1600,900,close))
# Foreground desk matching the room, no objects; centered with a wide flat top.
desk=P('M46 51 L232 22 H971 L1048 104 H16Z',woodLight,I,9)+P('M25 105 H1039 L1011 153 H45Z',wood,I,10)+P('M63 153 H995 L967 372 H89Z',wood,I,9)+R(104,174,850,142,'#d69350',I,5,4)+trim(274,191,510)+P('M62 152 H1010 M89 372 H967','none',I,8)+P('M89 371 L70 407 H117 L131 371 M967 371 L981 407 H934 L920 371',woodEdge,I,8)
(D/'desk-native.svg').write_text(svg(1060,425,desk))
print('authored room-native, table-close-native, desk-native SVGs')
