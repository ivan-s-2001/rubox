from pathlib import Path
D=Path(__file__).parent
import re
def inner(name):
 s=(D/(name+'.svg')).read_text();return s[s.index('>')+1:s.rindex('</svg>')]
def embed(name,transform):return f'<g transform="{transform}">{inner(name)}</g>'
# Entire cover is vector geometry; title remains editable Cyrillic text.
base=embed('room-native','scale(.8)')
left='<g transform="translate(40 104) rotate(-3 330 220)"><path d="M22 30 Q210 16 325 25 T644 14 L658 433 Q479 445 324 436 T10 448 Z" fill="#fff0ce" stroke="#211b1a" stroke-width="12" stroke-linejoin="round"/><path d="M45 51 H620" stroke="#c58c54" stroke-width="4" stroke-linecap="round"/><text x="330" y="186" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="83" font-weight="1000" fill="#a93830" letter-spacing="-4">ЖАЛОБНАЯ</text><text x="330" y="284" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="110" font-weight="1000" fill="#233f40" letter-spacing="-4">КНИГА</text><path d="M70 322 Q325 342 596 319" fill="none" stroke="#d5a26c" stroke-width="4" stroke-linecap="round"/><text x="330" y="378" text-anchor="middle" font-family="DejaVu Sans, Arial, sans-serif" font-size="25" font-weight="700" fill="#734732">ПРИЁМНАЯ КОТА БАЮНА</text></g>'
# compose same rig pieces; torso behind desk at right, two arms anchored near shoulders.
cat=embed('host-body','translate(782 343) scale(.71)')+embed('host-arm-left','translate(724 365) scale(.65) rotate(-15 177 22)')+embed('host-arm-right','translate(1020 358) scale(.67) rotate(12 83 22)')+embed('host-head-sly','translate(819 54) scale(.70)')+embed('host-mouth-0','translate(819 54) scale(.70)')
front=embed('desk-native','translate(662 510) scale(.70)')+embed('envelope','translate(435 552) rotate(13 140 100) scale(.36)')+embed('wax-seal','translate(586 466) rotate(-8) scale(.51)')
svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720" viewBox="0 0 1280 720"><defs><clipPath id="c"><rect width="1280" height="720"/></clipPath></defs><g clip-path="url(#c)">{base}{left}{cat}{front}</g></svg>\n'
(D/'cover.svg').write_text(svg)
