import {cp} from 'node:fs/promises';
// Historic artwork remains in the source checkout but is not part of this CSS-only package.
export const keepApprovedWeb=path=>!(/\.(?:png|webp|jpe?g|gif|avif|bmp|svg)$/i.test(path));
export async function copyApprovedWeb(source,destination){
  await cp(source,destination,{recursive:true,filter:keepApprovedWeb});
}
