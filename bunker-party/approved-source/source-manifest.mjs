/** Ordered, explicit source manifest. Runtime consumes only the generated
 * browser bundles; no directory scans or catalogue-provided code paths. */
import {readFileSync} from "node:fs";
export const sourceRoot=new URL("./",import.meta.url);
export const sourceManifest=JSON.parse(readFileSync(new URL("assets-manifest.json",sourceRoot),"utf8"));
export const readSource=p=>readFileSync(new URL(p,sourceRoot),"utf8");
export const readScriptGroup=group=>group.map(readSource).join("");
export const readApprovedSources=()=>sourceManifest.scriptGroups.map(readScriptGroup).join("\n");
export const readPrototypeStyles=()=>sourceManifest.prototypeStyles.map(readSource).join("");
export const readCatastropheStyles=()=>sourceManifest.catastropheStyles.map(readSource).join("");
