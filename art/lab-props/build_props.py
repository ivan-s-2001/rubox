"""Original authored low-poly laboratory props for RuBox. Blender 4.3+. Run with blender -b -t 4 --python build_props.py -- OUTPUT_DIRECTORY [PlexMono.ttf]."""
import bpy, math, sys, json, os
from mathutils import Vector, Matrix
from math import sin,cos,pi
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
out=args[0] if args else '/tmp/rubox-lab-props/out'
font_path=args[1] if len(args)>1 else ''
os.makedirs(out,exist_ok=True)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
for c in list(bpy.data.collections):
 if c.name!='Collection' and c.users==0:bpy.data.collections.remove(c)
scene=bpy.context.scene
def srgb(hex):
 vals=[int(hex[i:i+2],16)/255 for i in (0,2,4)]
 return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in vals)+(1,)
def material(n,hex,metal=0,rough=.52):
 m=bpy.data.materials.new(n);m.diffuse_color=srgb(hex);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=m.diffuse_color;p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough;return m
cream=material('cream_enamel','CBB98E',.08,.56)
paper=material('ivory_face','F0E9D7',0,.66)
steel=material('satin_steel','83979C',.65,.36)
brass=material('brushed_brass','B99B65',.56,.42)
dark=material('deep_teal','263E43',.25,.49)
blue=material('muted_blue','527789',.18,.5)
black=material('recess_rubber','162C30',.05,.7)
coral=material('oxide_coral','C05A3D',.05,.49)
green=material('pilot_green','5E9676',.08,.35)
amber=material('pilot_amber','CD9345',.08,.35)
wood=material('pencil_wood','D6B77D',0,.66)
ink=material('printed_graphite','66766E',0,.72)
font=bpy.data.fonts.load(font_path) if font_path and os.path.exists(font_path) else None
current=None
def collection(name):
 global current
 current=bpy.data.collections.new(name);scene.collection.children.link(current);return current
def attach(o,n,m):
 o.name=n
 if m:o.data.materials.append(m)
 for c in list(o.users_collection):c.objects.unlink(o)
 current.objects.link(o);return o
def smooth(o):
 if o.type=='MESH':
  for p in o.data.polygons:p.use_smooth=True
def bevel(o,b=.004,segments=2):
 if b and min(o.dimensions)>.003:
  mod=o.modifiers.new('machined_edge','BEVEL');mod.width=b;mod.segments=segments
  mod=o.modifiers.new('weighted_normals','WEIGHTED_NORMAL');mod.keep_sharp=True
 return o
def box(n,loc,dimensions,m,b=.004,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=attach(bpy.context.object,n,m);o.dimensions=dimensions;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.rotation_euler=rot;return bevel(o,b)
def cyl(n,loc,r,depth,m,axis='z',verts=24,bevelsize=.002):
 rot=(pi/2,0,0) if axis=='y' else ((0,pi/2,0) if axis=='x' else (0,0,0))
 bpy.ops.mesh.primitive_cylinder_add(vertices=verts,radius=r,depth=depth,location=loc,rotation=rot);o=attach(bpy.context.object,n,m);smooth(o);return bevel(o,bevelsize)
def screw(n,x,y,z,axis='y',r=.008):
 cyl(n,(x,y,z),r,.003,steel,axis,12,.0005)
 if axis=='y':box(n+'_slot',(x,y-.002,z),(r*1.35,.0015,.0022),black,.0004,(0,.38,0))
 else:box(n+'_slot',(x,y,z+.002),(r*1.35,.0022,.0015),black,.0004,(0,0,.38))
def curve(n,points,r,m):
 c=bpy.data.curves.new(n,'CURVE');c.dimensions='3D';c.resolution_u=9;c.bevel_depth=r;c.bevel_resolution=2
 s=c.splines.new('BEZIER');s.bezier_points.add(len(points)-1)
 for p,co in zip(s.bezier_points,points):p.co=co;p.handle_left_type='AUTO';p.handle_right_type='AUTO'
 o=bpy.data.objects.new(n,c);current.objects.link(o);c.materials.append(m)
 bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.convert(target='MESH');o.select_set(False);return o
def text(n,txt,loc,size,m,rot=(0,0,0)):
 d=bpy.data.curves.new(n,'FONT');d.body=txt;d.size=size;d.align_x='CENTER';d.align_y='CENTER';d.extrude=0;d.resolution_u=2
 if font:d.font=font
 o=bpy.data.objects.new(n,d);current.objects.link(o);o.location=loc;o.rotation_euler=rot;d.materials.append(m)
 bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.convert(target='MESH');o.select_set(False);return o
def cone(n,loc,r1,r2,depth,m,rot=(0,0,0),verts=12):
 bpy.ops.mesh.primitive_cone_add(vertices=verts,radius1=r1,radius2=r2,depth=depth,location=loc,rotation=rot);o=attach(bpy.context.object,n,m);smooth(o);return o
assets=[]
# 1: non-character benchtop calibration instrument, physical needle.
c=collection('01_analog_calibrator')
box('blue_plinth',(0,0,.032),(.64,.36,.064),blue,.012)
for x in (-.24,.24):
 for y in (-.13,.13):cyl('rubber_foot',(x,y,.005),.033,.01,black,verts=16,bevelsize=.001)
box('enamel_cabinet',(0,.003,.268),(.55,.29,.444),cream,.025)
box('recessed_face',(0,-.153,.275),(.505,.018,.397),dark,.017)
# Full stepped dial stack, 33 physical ticks and needle.
z=.302
cyl('dial_outer_brass',(0,-.168,z),.181,.027,brass,'y',48,.003)
cyl('dial_shadow_rim',(0,-.184,z),.167,.013,black,'y',48,.002)
cyl('dial_ivory',(0,-.193,z),.158,.006,paper,'y',48,.001)
for i in range(33):
 a=math.radians(-135+i*270/32);r=.137
 length=.025 if i%4==0 else .013
 box('graduation_%02d'%i,(sin(a)*r,-.197,z+cos(a)*r),(.0045,.002,length),ink,.0007,(0,a,0))
for i,number in enumerate(('0','25','50','75','100')):
 a=math.radians(-135+i*67.5);r=.105
 text('numeral_'+number,number,(sin(a)*r,-.199,z+cos(a)*r),.019,dark,(pi/2,0,0))
angle=math.radians(38)
needle=box('needle',(sin(angle)*.057,-.205,z+cos(angle)*.057),(.007,.005,.117),coral,.001,(0,angle,0))
# Preserve mesh appearance but place origin exactly on pivot axle, for runtime animation.
hub_origin=Vector((0,-.205,z))
needle.data.transform(Matrix.Translation(needle.rotation_euler.to_matrix().inverted() @ (needle.location-hub_origin)))
needle.location=hub_origin
cyl('needle_hub',(0,-.209,z),.018,.012,dark,'y',24,.002)
cyl('hub_pin',(0,-.217,z),.006,.004,steel,'y',16,.001)
# front mechanical zero adjust and tiny pilot lamp, corner screws, top carry handle
cyl('zero_adjust',(0,-.170,.077),.024,.018,steel,'y',24,.002)
box('zero_adjust_slot',(0,-.181,.077),(.028,.004,.004),black,.001,(0,.3,0))
cyl('pilot_lamp_ring',(.176,-.165,.096),.015,.009,dark,'y',20,.001)
cyl('pilot_lamp',(.176,-.173,.096),.010,.007,green,'y',20,.002)
for x in (-.222,.222):
 for zz in (.10,.447):screw('cabinet_screw',x,-.166,zz)
for x in (-.276,.276):
 for i in range(5):box('side_vent',(x,.055,.17+i*.044),(.003,.084,.013),black,.001)
for x in (-.11,.11):box('handle_mount',(x,.015,.498),(.028,.055,.028),steel,.004)
box('handle_bar',(0,.015,.532),(.245,.035,.025),dark,.006)
# rear cable with strain relief and intentional bend
cyl('rear_grommet',(.18,.155,.13),.022,.023,black,'y',20,.003)
curve('insulated_power_lead',[(.18,.167,.13),(.23,.24,.10),(.36,.29,.045),(.42,.23,.012)],.009,black)
cyl('plug_end',(.43,.218,.019),.015,.035,dark,'x',16,.002)
assets.append((c,'analog-calibrator'))
# 2: real low desk calibration ruler, engraved graduations and fastener plate.
c=collection('02_calibration_rule')
box('blue_mount',(0,0,.020),(.86,.29,.040),blue,.006)
box('steel_plate',(0,0,.047),(.79,.235,.022),steel,.005)
box('brass_rule',(0,-.026,.061),(.736,.105,.007),brass,.002)
for i in range(37):
 x=-.348+i*.0193;l=.054 if i%6==0 else (.035 if i%3==0 else .019)
 box('scale_tick_%02d'%i,(x,-.068+l/2,.066),(.0028,l,.002),dark,.0005)
for i,n in enumerate(('0','10','20','30','40','50','60')):
 x=-.348+i*.1158;text('scale_number_'+n,n,(x,.031,.067),.019,dark)
for x in (-.366,.366):
 for y in (-.098,.097):screw('mount_screw',x,y,.062,'z',.008)
box('calibration_slider_track',(0,.093,.063),(.665,.022,.005),black,.002)
box('calibration_slider',(.093,.093,.080),(.06,.046,.026),coral,.004)
box('slider_index',(.093,.066,.094),(.004,.032,.003),paper,.0005)
assets.append((c,'calibration-rule'))
# 3: clipboard with nested actual paper layers, riveted spring steel clip, marked worksheet.
c=collection('03_clipboard')
box('teal_board',(0,0,.018),(.31,.43,.036),dark,.012)
box('paper_back',(.005,-.009,.040),(.266,.368,.007),cream,.002,rot=(0,0,.012))
box('paper_front',(0,-.005,.046),(.268,.368,.006),paper,.002)
box('document_header',(-.039,.137,.050),(.16,.008,.0018),dark,.0004)
for i in range(5):
 y=.096-i*.052
 box('document_line',(.018,y,.050),(.157,.004,.0015),ink,.0003)
 if i==0:box('document_subline',(.002,y-.012,.050),(.124,.002,.0015),ink,.0003)
 # check frame: four marks, no bitmap
 for xx in (-.102,-.085):box('check_v',(xx,y,.050),(.0025,.019,.0015),ink,.0002)
 for yy in (y-.009,y+.009):box('check_h',(-.0935,yy,.050),(.019,.0025,.0015),ink,.0002)
 if i in (0,2):
  box('check_short',(-.095,y-.002,.052),(.008,.003,.0015),green,.0002,(0,0,-.75))
  box('check_long',(-.089,y+.001,.052),(.013,.003,.0015),green,.0002,(0,0,.72))
# clip spring and scalloped feet
box('steel_clip', (0,.176,.059),(.142,.044,.020),steel,.006)
cyl('spring_rod',(0,.183,.076),.009,.122,brass,'x',24,.001)
box('clip_raised_lip',(0,.150,.064),(.113,.023,.013),steel,.004)
for x in (-.05,.05):screw('clip_rivet',x,.175,.072,'z',.006)
# pencil lies beside sheet, hex shaft and contrasting ferrule
cyl('pencil_shaft',(.109,-.049,.069),.008,.19,coral,'y',6,.0006)
cone('sharpened_wood',(.109,.062,.069),.008,.0018,.027,wood,(-pi/2,0,0),6)
cone('graphite_tip',(.109,.077,.069),.0018,0,.007,dark,(-pi/2,0,0),8)
cyl('metal_ferrule',(.109,-.153,.069),.009,.023,brass,'y',12,.001)
cyl('pencil_eraser',(.109,-.169,.069),.008,.012,cream,'y',12,.001)
assets.append((c,'calibration-clipboard'))
# 4: compact physical junction/indicator module, not a screen.
c=collection('04_indicator_junction')
box('mounting_base',(0,0,.021),(.53,.28,.042),blue,.008)
box('module_housing',(0,0,.12),(.45,.22,.174),dark,.015)
box('cream_face',(0,-.115,.118),(.412,.014,.142),cream,.008)
for x in (-.174,.174):
 for zz in (.064,.174):screw('panel_screw',x,-.125,zz,'y',.006)
for i,x in enumerate((-.112,0,.112)):
 cyl('lamp_ring',(x,-.131,.151),.021,.009,steel,'y',24,.002)
 cyl('pilot_cap',(x,-.138,.151),.014,.009,(green,amber,coral)[i],'y',24,.003)
 cyl('socket_ring',(x,-.13,.088),.021,.010,steel,'y',24,.002)
 cyl('socket_inner',(x,-.136,.088),.013,.008,black,'y',20,.001)
# cable ferrule for left port, grounded cable path into side
cyl('plug_shroud',(-.112,-.151,.088),.014,.035,dark,'y',20,.002)
cyl('plug_strain_relief',(-.112,-.172,.088),.010,.018,black,'y',16,.001)
curve('patch_cable',[(-.112,-.181,.088),(-.11,-.249,.055),(-.22,-.279,.014),(-.28,-.217,.014),(-.31,-.18,.014)],.008,black)
cyl('loose_connector',(-.32,-.17,.017),.013,.035,blue,'x',16,.002)
for i in range(4):box('upper_vent',(.125+i*.016,.03,.210),(.007,.071,.003),black,.001)
box('small_serial_badge',(-.115,.045,.211),(.11,.055,.004),steel,.002)
assets.append((c,'indicator-junction'))
# Export selected collection only; measured triangle counts after modifiers.
manifest=[]
def select_collection(c):
 bpy.ops.object.select_all(action='DESELECT')
 for o in c.objects:o.select_set(True)
 bpy.context.view_layer.objects.active=next(iter(c.objects))
def geometry_stats(c):
 deps=bpy.context.evaluated_depsgraph_get();tri=0;pts=[]
 for o in c.objects:
  eo=o.evaluated_get(deps)
  if eo.type!='MESH':continue
  me=eo.to_mesh();me.calc_loop_triangles();tri+=len(me.loop_triangles)
  pts.extend(eo.matrix_world@v.co for v in me.vertices);eo.to_mesh_clear()
 mins=[min(v[i] for v in pts) for i in range(3)];maxs=[max(v[i] for v in pts) for i in range(3)]
 return tri,mins,maxs
def batch_static(c):
 groups={}
 keep_prefix=('needle','calibration_slider','slider_index','pilot_cap','pilot_lamp')
 for o in list(c.objects):
  if o.type!='MESH' or o.name.startswith(keep_prefix):continue
  mat=o.data.materials[0] if o.data.materials else None
  if mat:groups.setdefault(mat.name,[]).append(o)
 for name,objects in groups.items():
  if len(objects)<2:continue
  bpy.ops.object.select_all(action='DESELECT')
  for o in objects:o.select_set(True)
  bpy.context.view_layer.objects.active=objects[0]
  bpy.ops.object.convert(target='MESH')
  bpy.ops.object.join();bpy.context.object.name='static_'+name
for c,name in assets:
 batch_static(c);select_collection(c);tri,mins,maxs=geometry_stats(c)
 path=os.path.join(out,name+'.glb')
 bpy.ops.export_scene.gltf(filepath=path,export_format='GLB',use_selection=True,export_apply=True,export_materials='EXPORT',export_yup=True)
 manifest.append({'file':name+'.glb','triangles':tri,'bytes':os.path.getsize(path),'bounds_blender_m':{'min':mins,'max':maxs},'size_m':[maxs[i]-mins[i] for i in range(3)],'axis':'glTF +Y up, +Z front; origin ground, meters'})
print('PROP_STATS',json.dumps(manifest),flush=True)
open(os.path.join(out,'manifest.json'),'w').write(json.dumps(manifest,indent=2))
if os.environ.get('RUBOX_SKIP_RENDER')=='1':sys.exit(0)
# Studio renders, separate camera for each exact GLB source object collection.
studio=collection('Studio')
floor=material('studio_floor','DDDCD1',0,.72)
box('ground',(0,0,-.035),(200,200,.07),floor,0)
world=bpy.data.worlds.new('Studio World');scene.world=world;world.use_nodes=True;world.node_tree.nodes['Background'].inputs[0].default_value=(.24,.29,.28,1);world.node_tree.nodes['Background'].inputs[1].default_value=.55
def area(n,loc,power,size,color):
 d=bpy.data.lights.new(n,'AREA');d.energy=power;d.shape='DISK';d.size=size;d.color=color
 o=bpy.data.objects.new(n,d);studio.objects.link(o);o.location=loc;o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
area('key',(-3,-4,5),430,4,(1,.91,.77));area('fill',(4,-1,3),260,4,(.77,.89,1));area('rim',(1,4,4),380,3,(1,.97,.88))
camd=bpy.data.cameras.new('StudioCamera');cam=bpy.data.objects.new('StudioCamera',camd);studio.objects.link(cam);scene.camera=cam;camd.type='ORTHO'
scene.render.engine='CYCLES';scene.cycles.samples=48;scene.cycles.use_denoising=False
scene.render.resolution_x=720;scene.render.resolution_y=720;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast'
for (c,name),m in zip(assets,manifest):
 for col,_ in assets:col.hide_render=col!=c
 mn=Vector(m['bounds_blender_m']['min']);mx=Vector(m['bounds_blender_m']['max']);target=(mn+mx)/2
 size=max(m['size_m']);cam.location=target+Vector((2.1,-3.3,2.1))*size;cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();camd.ortho_scale=size*1.55
 scene.render.filepath=os.path.join(out,name+'.png');bpy.ops.render.render(write_still=True)
print('COMPLETE',flush=True)
