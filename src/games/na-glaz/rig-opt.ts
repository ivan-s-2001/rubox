import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface RigidSkinSpan { name:string; mesh:THREE.SkinnedMesh; start:number; count:number; bone:number }
export interface RigidSkinResult { skeleton:THREE.Skeleton; originalMeshes:number; batches:number; spans:RigidSkinSpan[] }
interface Part { source:THREE.Mesh; geom:THREE.BufferGeometry; bone:number }
interface Bucket { material:THREE.Material; parts:Part[] }

/** Compile original rigid articulated GLB pieces into GPU skinned batches.
 * Every vertex has exactly one weight of one on its existing animated joint.
 * No mesh decimation, normal recomputation, bone hierarchy replacement, or
 * hardware material approximation. Unsupported pieces remain original meshes.
 * Source parts keep their geometry alive for shared-instance disposal safety.
 */
export function batchRigidSkin(model:THREE.Object3D,joints:THREE.Object3D[],opts:{softwareMaterials?:readonly THREE.MeshLambertMaterial[];trackGeometry:(g:THREE.BufferGeometry)=>void;trackMaterial:(m:THREE.Material)=>void}):RigidSkinResult|undefined{
 const animated=[model,...new Set(joints)],indices=new Map(animated.map((v,i)=>[v,i]));
 const inputs:THREE.Mesh[]=[];model.traverse(o=>{if(o instanceof THREE.Mesh&&!(o instanceof THREE.SkinnedMesh)&&!Array.isArray(o.material)&&o.material instanceof THREE.MeshStandardMaterial&&!o.material.transparent&&o.material.opacity===1&&!Object.values(o.geometry.morphAttributes).some(x=>Array.isArray(x)&&x.length>0)&&o.geometry.getAttribute('position')&&o.geometry.getAttribute('normal'))inputs.push(o)});if(inputs.length<2)return;
 model.updateMatrixWorld(true);const invModel=model.matrixWorld.clone().invert();const buckets=new Map<THREE.Material,Map<string,Bucket>>();
 for(const source of inputs){const ma=source.material as THREE.MeshStandardMaterial;let parent:THREE.Object3D|null=source.parent;while(parent&&!indices.has(parent))parent=parent.parent;const bone=indices.get(parent??model)??0;
  const geom=source.geometry.index?source.geometry.toNonIndexed():source.geometry.clone();geom.applyMatrix4(new THREE.Matrix4().multiplyMatrices(invModel,source.matrixWorld));let material:THREE.Material=ma;
  // Software-only cheap untextured diffuse batching; preserve exact base colors
  // in linear vertex color. PBR/emissive/texture hardware path stays untouched.
  if(opts.softwareMaterials&&!ma.map&&!ma.transparent&&ma.emissive.getHex()===0&&ma.side!==THREE.BackSide){for(const name of Object.keys(geom.attributes))if(name!=='position'&&name!=='normal')geom.deleteAttribute(name);const col=ma.color.clone().multiplyScalar(1-.24*ma.metalness),cnt=geom.getAttribute('position').count,colors=new Float32Array(cnt*3);for(let i=0;i<cnt;i++){colors[i*3]=col.r;colors[i*3+1]=col.g;colors[i*3+2]=col.b}geom.setAttribute('color',new THREE.BufferAttribute(colors,3));material=opts.softwareMaterials[ma.side===THREE.DoubleSide?1:0];}
  const cnt=geom.getAttribute('position').count,skinIndex=new Uint16Array(cnt*4),skinWeight=new Float32Array(cnt*4);for(let i=0;i<cnt;i++){skinIndex[i*4]=bone;skinWeight[i*4]=1}geom.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinIndex,4));geom.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeight,4));
  const signature=Object.keys(geom.attributes).sort().map(k=>{const a=geom.getAttribute(k);return `${k}:${a.itemSize}:${a.normalized}:${a.array.constructor.name}`}).join('|');let bySig=buckets.get(material);if(!bySig){bySig=new Map();buckets.set(material,bySig)}let bucket=bySig.get(signature);if(!bucket){bucket={material,parts:[]};bySig.set(signature,bucket)}bucket.parts.push({source,geom,bone});
 }
 const compiled:{geometry:THREE.BufferGeometry;material:THREE.Material;parts:Part[]}[]=[];for(const bySig of buckets.values())for(const bucket of bySig.values()){const merged=mergeGeometries(bucket.parts.map(x=>x.geom),false);if(merged)compiled.push({geometry:merged,material:bucket.material,parts:bucket.parts});else bucket.parts.forEach(x=>x.geom.dispose())}if(!compiled.length)return;
 const bones=animated.map((joint,i)=>{const b=new THREE.Bone();b.name=`rubox-rigid-${i}`;joint.add(b);return b});model.updateMatrixWorld(true);const skeleton=new THREE.Skeleton(bones),bindMatrix=model.matrixWorld.clone(),spans:RigidSkinSpan[]=[];let originalMeshes=0;
 for(const bucket of compiled){const mesh=new THREE.SkinnedMesh(bucket.geometry,bucket.material);mesh.name='rubox-rigid-batch';model.add(mesh);mesh.updateMatrixWorld(true);mesh.bind(skeleton,bindMatrix);mesh.computeBoundingSphere();if(mesh.boundingSphere)mesh.boundingSphere.radius*=1.35;mesh.castShadow=mesh.receiveShadow=true;opts.trackGeometry(bucket.geometry);opts.trackMaterial(bucket.material);let start=0;
  for(const part of bucket.parts){const count=part.geom.getAttribute('position').count;spans.push({name:part.source.name,mesh,start,count,bone:part.bone});start+=count;opts.trackGeometry(part.source.geometry);opts.trackMaterial(part.source.material as THREE.Material);part.source.removeFromParent();part.geom.dispose();originalMeshes++;}}
 return {skeleton,originalMeshes,batches:compiled.length,spans};
}
