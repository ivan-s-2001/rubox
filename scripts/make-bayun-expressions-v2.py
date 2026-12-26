"""Original hand-inked cat head rig. Keeps the 512×512 neck/viseme coordinates.
Run from any folder; only rewrites the head layers and their manifest hashes.
"""
from pathlib import Path
import hashlib,json
D=Path(__file__).resolve().parents[1]/'public/assets/word-remix/cartoon'
INK='#272722'; FUR='#4a4b41'; SHADE='#30392f'; CREAM='#c8b99a'; RUST='#ad6245'; GOLD='#e5b24a'
def path(d,fill='none',color=INK,w=5):return f'<path d="{d}" fill="{fill}" stroke="{color}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"/>'
def ell(x,y,rx,ry,fill,color=INK,w=3):return f'<ellipse cx="{x}" cy="{y}" rx="{rx}" ry="{ry}" fill="{fill}" stroke="{color}" stroke-width="{w}"/>'
def svg(body):return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">{body}</svg>\n'
def write(name,body):(D/(name+'.svg')).write_text(svg(body))
HEAD=path('M92 177 Q69 116 70 39 Q72 19 94 37 L181 112 Q250 91 333 112 L421 35 Q441 20 448 47 Q445 123 423 176 Q461 231 431 291 L464 317 L430 330 L448 352 L411 363 Q389 410 312 434 L256 451 Q200 449 151 423 Q111 404 99 366 L54 349 L79 330 L49 316 L81 291 Q50 229 92 177Z',FUR,INK,12)
HEAD+=path('M89 61 L157 123 L105 157Z',RUST,INK,6)+path('M428 61 L354 125 L409 157Z',RUST,INK,6)
HEAD+=path('M83 171 Q111 172 130 153 M416 171 Q390 172 371 150 M87 83 Q91 113 105 136 M424 86 Q419 114 408 137','none','#713f31',4)
HEAD+=path('M89 296 Q125 310 148 350 Q180 404 256 425 Q331 404 366 350 Q389 309 424 297 L407 362 Q373 432 256 446 Q139 432 102 365Z',SHADE,INK,5)
HEAD+=path('M204 118 Q219 144 242 155 M253 115 L259 158 M301 119 Q283 145 277 151','none','#252922',7)
HEAD+=path('M101 268 l15 8 M106 281 l20 6 M113 295 l18 3 M411 268 l-15 8 M405 282 l-20 6 M398 296 l-18 3','none','#858271',4)
HEAD+=path('M109 354 l20 11 M117 366 l21 9 M129 380 l19 8 M402 354 l-20 11 M394 367 l-21 9 M383 380 l-19 8','none','#88816c',3)
# Calm, skeptical, annoyed and excited use exactly the same head silhouette.
def eyes(kind):
 if kind=='blink':return path('M119 205 Q167 225 217 204 M296 204 Q346 224 394 205','none',INK,9)+path('M117 176 Q167 155 219 181 M291 181 Q348 147 398 174','none',INK,8)
 if kind=='grumpy':
  L='M116 191 Q160 173 221 202 Q195 230 166 232 Q134 226 116 191Z';R='M291 202 Q350 172 397 191 Q378 226 346 232 Q317 230 291 202Z';b='M115 169 Q167 162 226 193 M286 192 Q344 159 400 169'; ly=207;ry=207; hr=12
 elif kind=='excited':
  L='M115 196 Q164 151 220 189 Q210 238 165 241 Q128 235 115 196Z';R='M292 189 Q347 151 398 196 Q384 235 346 241 Q302 238 292 189Z';b='M113 167 Q165 136 219 160 M292 160 Q347 135 400 168'; ly=208;ry=208;hr=20
 elif kind=='sly':
  L='M115 195 Q165 182 220 199 Q203 226 166 229 Q134 225 115 195Z';R='M291 198 Q345 170 398 191 Q382 226 347 231 Q317 229 291 198Z';b='M115 177 Q166 162 218 181 M289 168 Q343 137 400 166';ly=209;ry=207;hr=14
 else:
  L='M115 194 Q164 173 220 194 Q204 228 166 232 Q134 227 115 194Z';R='M292 194 Q349 173 398 194 Q379 227 346 232 Q309 228 292 194Z';b='M115 170 Q164 154 219 177 M291 177 Q349 153 398 170';ly=208;ry=208;hr=15
 o=path(L,'#eee0b4',INK,7)+path(R,'#eee0b4',INK,7)
 for x,y in [(171,ly),(341,ry)]:o+=ell(x,y,17,hr,GOLD,INK,2)+ell(x+1,y,4.5,max(8,hr-2),INK,INK,1)+ell(x-5,y-6,2.7,3.8,'#fff4d6','none',0)
 o+=path(b,'none',INK,8)+path('M118 245 Q159 250 187 239 M324 239 Q354 250 394 245','none','#30382f',4)
 return o
MUZZLE=path('M155 303 Q148 273 181 264 Q226 252 256 280 Q285 252 330 264 Q367 273 358 303 Q371 344 339 372 Q307 393 256 383 Q204 393 173 372 Q142 344 155 303Z',CREAM,INK,7)
MUZZLE+=path('M227 278 Q254 266 284 278 Q278 300 256 305 Q234 299 227 278Z','#2e3029',INK,5)+path('M256 305 L256 325','none',INK,5)
MUZZLE+=path('M151 298 L76 278 M150 312 L61 312 M155 328 L74 350 M361 298 L436 278 M362 312 L451 312 M357 328 L438 350','none',INK,5)
MUZZLE+=ell(182,302,2.6,2.6,INK,'none',0)+ell(195,315,2.6,2.6,INK,'none',0)+ell(330,302,2.6,2.6,INK,'none',0)+ell(317,315,2.6,2.6,INK,'none',0)
MUZZLE+=path('M183 356 l10 4 M194 366 l12 4 M329 356 l-10 4 M318 366 l-12 4','none','#a49273',3)
MOUTHS=[path('M209 337 Q234 347 257 344 Q288 340 307 329','none',INK,8),path('M219 337 Q254 326 296 337 Q308 357 256 363 Q205 358 219 337Z',INK,INK,4)+path('M235 351 Q255 345 278 351 Q270 359 256 359 Q242 359 235 351Z','#b96b5e','none',0),path('M211 328 Q256 314 302 328 Q317 364 257 378 Q195 365 211 328Z',INK,INK,5)+path('M222 331 Q255 323 291 331 L287 343 H228Z','#e7d8b8','none',0)+path('M233 363 Q257 351 280 363 Q270 373 257 373 Q244 373 233 363Z','#c27c6d','none',0),ell(256,351,25,30,INK,INK,5)+ell(256,366,13,8,'#b96b5e','none',0),path('M209 334 Q256 320 303 334 Q301 353 256 358 Q212 353 209 334Z',INK,INK,4)+path('M218 336 Q256 328 295 336 L291 346 Q256 353 222 346Z','#e7d8b8','none',0)]
write('host-head',HEAD+eyes('normal')+MUZZLE)
for kind in ['sly','grumpy','excited']:write('host-head-'+kind,HEAD+eyes(kind)+MUZZLE)
write('host-head-blink',HEAD+eyes('blink')+MUZZLE+MOUTHS[0]);write('host-eyes-blink',HEAD+eyes('blink')+MUZZLE)
for i,m in enumerate(MOUTHS):write('host-mouth-'+str(i),m);write('host-head-'+str(i),HEAD+eyes('normal')+MUZZLE+m)
# The lobby cover and preview use the same new expression, not a stale character.
def inner(name):
 s=(D/(name+'.svg')).read_text();return s[s.index('>')+1:s.rindex('</svg>')]
def embed(name,transform):return f'<g transform="{transform}">{inner(name)}</g>'
preview=embed('host-body','translate(95 326) scale(.9)')+embed('host-arm-left','translate(20 352) scale(.8)')+embed('host-arm-right','translate(790 352) scale(-.8 .8)')+embed('host-head-sly','translate(210 0) scale(.85)')+embed('host-mouth-0','translate(210 0) scale(.85)')
(D/'host-preview.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="850" height="715" viewBox="0 0 850 715">{preview}</svg>\n')
cover=f'''<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><rect width="1280" height="720" fill="#55796d"/><g transform="translate(60 130) rotate(-2 320 210)"><path d="M8 7 L652 0 640 410 0 419Z" fill="#fffaf0" stroke="#26332f" stroke-width="5"/><path d="M23 27 L632 21 M10 394 L630 392" stroke="#a59a7d" stroke-width="2"/><text x="322" y="159" fill="#a83e30" text-anchor="middle" font-family="Arial,sans-serif" font-size="76" font-weight="900">ЖАЛОБНАЯ</text><text x="322" y="268" fill="#26332f" text-anchor="middle" font-family="Arial,sans-serif" font-size="110" font-weight="900">КНИГА</text><text x="322" y="350" fill="#355f51" text-anchor="middle" font-family="Arial,sans-serif" font-size="26" font-weight="700">ПРИЁМНАЯ КОТА БАЮНА</text></g>{embed('host-body','translate(782 343) scale(.71)')}{embed('host-arm-left','translate(724 365) scale(.65) rotate(-15 177 22)')}{embed('host-arm-right','translate(1020 358) scale(.67) rotate(12 83 22)')}{embed('host-head-sly','translate(819 54) scale(.70)')}{embed('host-mouth-0','translate(819 54) scale(.70)')}{embed('desk','translate(662 510) scale(.70)')}</svg>\n'''
(D/'cover.svg').write_text(cover)
manifest=D.parents[3]/'docs/word-remix-cartoon-assets.json';data=json.loads(manifest.read_text())
for f in [*D.glob('host-*.svg'),D/'cover.svg']:
 b=f.read_bytes();data['assets'][f.name]['bytes']=len(b);data['assets'][f.name]['sha256']=hashlib.sha256(b).hexdigest()
manifest.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
