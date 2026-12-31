// Game artwork is copied unchanged from the verified 0.8.1 renderer.
const host=document.getElementById('game-art');
host.innerHTML=vault(450,450,.98,true)+dj(450,458,1.38,-8,'',0,true);
const resize=()=>host.style.setProperty('--art-scale',host.parentElement.clientWidth/900);
resize();new ResizeObserver(resize).observe(host.parentElement);
if(matchMedia('(prefers-reduced-motion: reduce)').matches)host.querySelectorAll('*').forEach(el=>el.style.animation='none');