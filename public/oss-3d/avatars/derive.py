"""Repack exact KayKit CC0 models; no weapons or unused animation buffers."""
import sys,struct,json,pathlib
src=pathlib.Path(sys.argv[1]); dest=pathlib.Path(__file__).parent
keep={'Idle','Cheer','Interact','Running_A','Walking_A','PickUp','Unarmed_Idle'}
for f in sorted(src.glob('*.glb')):
 raw=f.read_bytes();jl=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+jl]);binbuf=raw[28+jl:]
 name=f.stem.split('_')[0]
 j['animations']=[a for a in j['animations'] if a['name'] in keep]
 for n in j['nodes']:
  # Only model clothes and body parts; reject weapons, tools, shields and held gear.
  nn=n.get('name','')
  if 'mesh' in n and not (nn.startswith(name+'_') and not nn.endswith('_Shield')):
   n.pop('mesh'); n.pop('skin',None)
 usedmesh=sorted({n['mesh'] for n in j['nodes'] if 'mesh' in n})
 mm={x:i for i,x in enumerate(usedmesh)}
 j['meshes']=[j['meshes'][x] for x in usedmesh]
 for n in j['nodes']:
  if 'mesh' in n:n['mesh']=mm[n['mesh']]
 acc=set()
 def mark(d,k):
  if k in d:acc.add(d[k])
 for m in j['meshes']:
  for p in m['primitives']:
   acc.update(p['attributes'].values());mark(p,'indices')
   for t in p.get('targets',[]):acc.update(t.values())
 for s in j['skins']:mark(s,'inverseBindMatrices')
 for a in j['animations']:
  for s in a['samplers']:mark(s,'input');mark(s,'output')
 am={x:i for i,x in enumerate(sorted(acc))}
 j['accessors']=[j['accessors'][x] for x in sorted(acc)]
 for m in j['meshes']:
  for p in m['primitives']:
   p['attributes']={k:am[v] for k,v in p['attributes'].items()}
   if 'indices'in p:p['indices']=am[p['indices']]
   for t in p.get('targets',[]):
    for k in t:t[k]=am[t[k]]
 for s in j['skins']:
  if 'inverseBindMatrices'in s:s['inverseBindMatrices']=am[s['inverseBindMatrices']]
 for a in j['animations']:
  for s in a['samplers']:
   s['input']=am[s['input']];s['output']=am[s['output']]
 view=set()
 for x in j['accessors']:
  if 'bufferView'in x:view.add(x['bufferView'])
  assert 'sparse' not in x
 for im in j['images']:view.add(im['bufferView'])
 vm={x:i for i,x in enumerate(sorted(view))};newbin=bytearray();newviews=[]
 for vi in sorted(view):
  d=j['bufferViews'][vi].copy();off=d.get('byteOffset',0);size=d['byteLength'];newbin.extend(b'\0'*(-len(newbin)%4));d['byteOffset']=len(newbin);newbin.extend(binbuf[off:off+size]);newviews.append(d)
 j['bufferViews']=newviews
 for x in j['accessors']+j['images']:
  if 'bufferView'in x:x['bufferView']=vm[x['bufferView']]
 j['buffers']=[{'byteLength':len(newbin)}];newbin.extend(b'\0'*(-len(newbin)%4))
 js=json.dumps(j,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
 output=struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(newbin))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(newbin),b'BIN\0')+newbin
 out=dest/(f.stem.lower()+'.glb');out.write_bytes(output);print(f.name,len(raw),len(output),len(j['meshes']),[a['name'] for a in j['animations']])
