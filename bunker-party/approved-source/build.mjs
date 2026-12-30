import {readFileSync,writeFileSync} from "node:fs";
const source=new URL("./",import.meta.url), output=new URL("../public/approved-prototype.js",source);
let code=["art.js","world.js","approved-custom-art.js","approved-category-props.js","approved-icons.js","approved-card-art.js","approved-opening-part.js","approved-play-part.js","approved-story-part.js","approved-catastrophe-intro.js","transition.js","bridge.js"].map(x=>readFileSync(new URL(x,source),"utf8")).join("\n");
for(const f of ["head","bold","body","hand"])code=code.replace(new RegExp("font-family:\\s*"+f+"(?=[;,\\x27\\x22])","g"),"font-family:approved-"+f);
writeFileSync(output,"/* Approved original CSS art; real public game view only. */\n(()=>{\n"+code+"\n})();\n");

writeFileSync(new URL("../public/approved-catastrophe-intro.css",source),readFileSync(new URL("approved-catastrophe-intro.css",source)));
