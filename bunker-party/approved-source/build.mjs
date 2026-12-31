import {writeFileSync} from "node:fs";
import {sourceRoot,readApprovedSources,readPrototypeStyles,readCatastropheStyles} from "./source-manifest.mjs";
const output=new URL("../public/",sourceRoot);
let code=readApprovedSources();
for(const f of ["head","bold","body","hand"])code=code.replace(new RegExp("font-family:\\s*"+f+"(?=[;,\\x27\\x22])","g"),"font-family:approved-"+f);
writeFileSync(new URL("approved-prototype.js",output),"/* Approved original CSS art; real public game view only. */\n(()=>{\n"+code+"\n})();\n");
writeFileSync(new URL("approved-prototype.css",output),readPrototypeStyles());
writeFileSync(new URL("approved-catastrophe-intro.css",output),readCatastropheStyles());
