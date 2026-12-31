function spray(x,y,s=1){
const c=box(12,6,137,264,bk+'border-radius:38px;background:linear-gradient(90deg,#252437,#728390,#404a64);',many(2,j=>box(-14,26+149*j,153,42,bk+bg('#41465d'))))+box(64,105,152,93,bk+bg('#596077')+'border-radius:22px;')+disc(207,151,66,119,'#232338',bk)
const jet=many(6,j=>box(186+j*23,140+j*12,60,186-j*15,'background:#77f3dd;border:6px solid #10142a;border-radius:44%;'+rot(-48+j*1.5)+anim('bob .4s ease-in-out -'+j*.09+'s infinite')))+many(9,j=>disc(173+j*29,296+j*102%89,19+j,31,M,bk+rot(-28)+anim('bob .38s ease-in -'+j*.06+'s infinite')))
return place(art('leak',420,395,c)+box(0,0,420,395,'transform-origin:49% 38%;animation:fire .75s infinite;',fullArt('jet',jet)),x,y,420,395,s,-6)}
