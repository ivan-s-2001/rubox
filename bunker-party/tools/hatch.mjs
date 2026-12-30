// Node 24, Inkscape and Agent Sprite Forge v1.2.1 (assemble_frames.py).
// Run from the repository root with a fresh output directory.
import {mkdirSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
const [forge,out]=process.argv.slice(2);
if(!forge||!out)throw Error("node bunker-party/tools/hatch.mjs /path/to/assemble_frames.py output-dir");
mkdirSync(out);
function hatchSeal() {
  const rim = Array.from({length:8},(_,i)=>
    '<g transform="rotate('+45*i+' 48 48)"><circle cx="48" cy="8" r="3" fill="#121d20"/><path d="M46 7h4" stroke="#e5cea0" stroke-width="2"/></g>').join("");
  return `<svg class="hatch-seal" viewBox="0 0 96 96" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="hatch-metal" x2="0" y2="1"><stop stop-color="#f0d7a2"/><stop offset=".28" stop-color="#968464"/><stop offset=".65" stop-color="#574939"/><stop offset="1" stop-color="#b59c70"/></linearGradient>
      <clipPath id="hatch-aperture"><circle cx="48" cy="48" r="33"/></clipPath>
    </defs>
    <circle cx="48" cy="48" r="46" fill="url(#hatch-metal)" stroke="#10171a" stroke-width="3"/>${rim}
    <circle cx="48" cy="48" r="35" fill="#10181b"/>
    <g clip-path="url(#hatch-aperture)">
      <path d="M6 67L36 39 48 52 65 29 92 62V88H6Z" fill="#9eb6b8"/>
      <path d="M8 62L34 50 54 68 76 43 90 61V88H8Z" fill="#40545b"/>
      <g fill="#475659" stroke="#151e21" stroke-width="3">
        <path class="hatch-left" d="M10 12H48V84H10Z"/>
        <path class="hatch-right" d="M86 12H48V84H86Z"/>
      </g>
    </g>
    <g class="hatch-wheel" fill="none" stroke="#141c1e" stroke-width="9">
      <circle cx="48" cy="48" r="20"/>
      <g stroke="currentColor" stroke-width="5">
        <path d="M28 48H68M48 28V68"/><circle cx="48" cy="48" r="20"/>
        <circle cx="48" cy="48" r="6" fill="#192426" stroke-width="3"/>
      </g>
    </g>
    <path class="hatch-light" d="M40 8H56" stroke="#91e0af" stroke-width="5" stroke-linecap="round"/>
  </svg>`;
}


const plates=[34,32,28,21,13,6,1,0,1.2,0,0,0,0,0,0,0];
const turns=[-90,-90,-90,-90,-90,-90,-90,-90,-90,-85,-68,-41,-13,4,1,0];
const frames=[];
for(const [i,x] of plates.entries()){
  const wheel=Math.min(1,Math.max(0,(i-6)/2));
  const svg=hatchSeal()
    .replace("<svg ",'<svg xmlns="http://www.w3.org/2000/svg" ')
    .replace('class="hatch-left"','transform="translate(-'+x+' 0)"')
    .replace('class="hatch-right"','transform="translate('+x+' 0)"')
    .replace('class="hatch-wheel"','opacity="'+wheel+'" transform="translate(48 48) rotate('+turns[i]+') scale('+(.74+wheel*.26)+') translate(-48 -48)"')
    .replace("currentColor","#ffbf36")
    .replace("#91e0af",i===15?"#91e0af":"#ffb641");
  const path=join(out,String(i).padStart(2,"0"));
  writeFileSync(path+".svg",svg);
  execFileSync("inkscape",[path+".svg","--export-width=192","--export-height=192","-o",path+".png"]);
  frames.push(path+".png");
}
execFileSync("python",[forge,"--input",...frames,"--duration","50","--output-dir",join(out,"sheet"),"--strict"],{stdio:"inherit"});
