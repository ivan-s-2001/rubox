"""Five original articulated mechanical factory mascots for RuBox.
Blender 4.3, authored from geometric primitives and custom extruded profiles.
No external models, textures or third-party assets. Run blender -b -P build_mascots.py.
GLTF axes Y-up/+Z front; Blender -Y is front. Nominal exported height .348 m.
"""
import bpy, math, json, os, bmesh
from mathutils import Vector
from math import sin, cos, pi
OUT=os.environ.get('RUBOX_MASCOT_OUT','/tmp/rubox-mascot-approved/out');os.makedirs(OUT,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
M={}; P={}; MODELS=[]
def srgb(c): return [v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in c]
def material(name,h,metal=.0,rough=.52,em=0):
 c=[int(h[i:i+2],16)/255 for i in (0,2,4)];l=srgb(c);m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*l,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 if em:p.inputs['Emission Color'].default_value=(*l,1);p.inputs['Emission Strength'].default_value=em
 M[name]=m;return m
cream=material('Porcelain ivory','F0E3CA',.12,.40);ink=material('Dark instrument glass','22303E',.05,.34);steel=material('Graphite steel','52606A',.50,.36);brass=material('Satin brass','C9A35D',.68,.37);white=material('Warm indicator','FFF6D8',.05,.38,.12);eye=material('Eye black','111A24',.04,.45);coral=material('Signal vermilion','DA705D',.14,.42);teal=material('Enamel marine teal','548C98',.19,.40);plum=material('Enamel aubergine','8A718E',.14,.41);olive=material('Enamel sage','8B9F72',.14,.42);blue=material('Enamel cobalt','4D6BA2',.16,.41);mustard=material('Enamel ochre','C8A04F',.14,.43);soft=material('Gasket silver','BCC2BA',.35,.48)
def empty(name,parent=None,loc=(0,0,0)):
 o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.parent=parent;o.location=loc;o.empty_display_type='PLAIN_AXES';o.empty_display_size=.06;return o

def apply_bevel(o,w=.012,segments=1):
 if w<=0:return
 bpy.context.view_layer.objects.active=o;o.select_set(True);mod=o.modifiers.new('Machined softened edges','BEVEL');mod.width=w;mod.segments=segments;mod.limit_method='ANGLE';mod.angle_limit=.25
 try:bpy.ops.object.modifier_apply(modifier=mod.name)
 except:pass
 o.select_set(False)
def parent_mesh(o,name,parent,loc,mat):
 o.name=name;o.parent=parent;o.location=loc;o.data.materials.append(mat);o.select_set(False);return o
def cube(name,parent,loc,dims,mat,b=.012):
 bpy.ops.mesh.primitive_cube_add(size=1);o=bpy.context.object;o.scale=dims;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);parent_mesh(o,name,parent,loc,mat);apply_bevel(o,b,1);return o
def cyl(name,parent,loc,r1,r2,depth,mat,verts=12,axis='z',b=0):
 bpy.ops.mesh.primitive_cone_add(vertices=min(verts,16),radius1=r1,radius2=r2,depth=depth);o=bpy.context.object;parent_mesh(o,name,parent,loc,mat)
 if axis=='y':o.rotation_euler.x=pi/2
 elif axis=='x':o.rotation_euler.y=pi/2
 if b:apply_bevel(o,b,1)
 for p in o.data.polygons:
  if len(p.vertices)==4:p.use_smooth=True
 return o
def sphere(name,parent,loc,scale,mat,seg=8,rings=5):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=seg,ring_count=rings,radius=1);o=bpy.context.object;parent_mesh(o,name,parent,loc,mat);o.scale=scale
 for p in o.data.polygons:p.use_smooth=True
 return o
def profile(name,parent,loc,pts,depth,mat,b=.012):
 n=len(pts);v=[(x,-depth/2,z) for x,z in pts]+[(x,depth/2,z) for x,z in pts];faces=[tuple(reversed(range(n))),tuple(range(n,n*2))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)];mesh=bpy.data.meshes.new(name);mesh.from_pydata(v,[],faces);mesh.update();bm=bmesh.new();bm.from_mesh(mesh);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(mesh);bm.free();o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);parent_mesh(o,name,parent,loc,mat);apply_bevel(o,b,1);return o
def oval(w,h,n=12):return [(cos(i*2*pi/n)*w/2,sin(i*2*pi/n)*h/2) for i in range(n)]
def octo(w,h,cut=.23):
 x=w/2;z=h/2;c=min(x,z)*cut;return [(-x+c,-z),(x-c,-z),(x,-z+c),(x,z-c),(x-c,z),(-x+c,z),(-x,z-c),(-x,-z+c)]
def lens(parent,x,z,r,front=-.18,pupil_x=0,pupil_z=0,frame=brass):
 cyl('optic bezel',parent,(x,front,z),r,r,.045,frame,12,'y');sphere('optic ivory',parent,(x,front-.029,z),(r*.76,.026,r*.76),white,8,5);sphere('pupil',parent,(x+pupil_x,front-.053,z+pupil_z),(r*.30,.015,r*.30),eye,8,5);sphere('eye reflection',parent,(x+pupil_x-r*.08,front-.064,z+pupil_z+r*.09),(r*.095,.007,r*.095),white,6,4)
def slit(parent,x,z,w,h,front,mat=ink): return cube('speaker slit',parent,(x,front,z),(w,.026,h),mat,.008)
def screw(parent,x,z,front=-.20):cyl('flush rivet',parent,(x,front,z),.018,.018,.018,brass,8,'y')
def band(parent,z,r,mat):cyl('metal band',parent,(0,0,z),r,r,.046,mat,12)
def arm_base(root,side,shoulder_z,x,upper,lower,accent,style):
 s=-1 if side=='l' else 1;u=empty('upper_'+side,root,(s*x,0,shoulder_z));sphere('shoulder joint',u,(0,0,0),(.066,.065,.066),steel,8,5)
 if style=='clamp': profile('angular upper arm',u,(0,0,-upper*.43),[(-.052,-upper*.40),(.052,-upper*.40),(.077,upper*.35),(-.077,upper*.35)],.12,accent,.014)
 elif style=='coil': cyl('telescoping upper strut',u,(0,0,-upper*.5),.041,.051,upper*.72,steel,10);cyl('strut collar',u,(0,0,-upper*.30),.068,.068,.052,accent,10)
 else:cyl('enamel upper sleeve',u,(0,0,-upper*.49),.051,.065,upper*.78,accent,12,b=.005)
 e=empty('elbow_'+side,u,(0,0,-upper));sphere('elbow ball',e,(0,0,0),(.054,.055,.054),steel,8,5);f=empty('fore_'+side,e)
 if style=='clamp':profile('sculpted clamp sleeve',f,(0,0,-lower*.43),[(-.055,-lower*.42),(.055,-lower*.42),(.073,lower*.37),(-.073,lower*.37)],.15,accent,.010)
 elif style=='spool':cyl('forearm spool',f,(0,0,-lower*.48),.072,.072,lower*.62,cream,12);band(f,-lower*.18,.083,accent);band(f,-lower*.78,.083,accent)
 else:cyl('forearm sleeve',f,(0,0,-lower*.5),.062,.056,lower*.7,accent,12)
 h=empty('hand_'+side,f,(0,0,-lower));sphere('wrist socket',h,(0,0,.005),(.045,.044,.040),steel,8,5)
 if style=='clamp':
  # two genuine separate gripper jaws and round palm, identifiable in silhouette
  cube('gripper palm',h,(0,-.015,-.035),(.11,.12,.064),steel,.014)
  for sign in (-1,1):profile('clamp jaw',h,(sign*.035,-.028,-.085),[(-.022,-.051),(.022,-.051),(.038,.041),(-.03,.024)],.065,brass,.009)
 else:sphere('rubber mitten',h,(0,-.024,-.055),(.066,.060,.083),cream,8,5);cube('thumb',h,(s*-.045,-.065,-.035),(.054,.045,.073),accent,.012)
 return u

def leg_base(root,side,x,hip_z,upper,lower,accent,style):
 s=-1 if side=='l' else 1;leg=empty('thigh_'+side,root,(s*x,0,hip_z));sphere('hip bearing',leg,(0,0,0),(.07,.063,.065),steel,8,5)
 if style=='spring':cyl('upper telescopic leg',leg,(0,0,-upper*.49),.048,.053,upper*.72,steel,10);band(leg,-upper*.29,.067,accent)
 else:cyl('thigh',leg,(0,0,-upper*.49),.070,.082,upper*.72,accent,12,b=.006)
 shin=empty('shin_'+side,leg,(0,0,-upper));sphere('knee joint',shin,(0,0,0),(.061,.061,.061),steel,8,5)
 if style=='spring': cyl('shin piston',shin,(0,0,-lower*.48),.051,.065,lower*.74,cream,10);band(shin,-lower*.26,.071,brass)
 else:cyl('shin sleeve',shin,(0,0,-lower*.5),.068,.060,lower*.75,accent,12,b=.004)
 foot=empty('foot_'+side,shin,(0,0,-lower));
 if style=='wedge':profile('angled safety shoe',foot,(0,-.05,-.051),[(-.104,-.041),(.104,-.041),(.085,.044),(-.085,.06)],.26,steel,.016)
 else:cube('rounded safety boot',foot,(0,-.064,-.048),(.21,.26,.096),steel,.026)
 cube('flat rubber sole',foot,(0,-.066,-.093),(.215,.27,.030),ink,.008);cube('toe cap',foot,(0,-.175,-.048),(.177,.055,.054),cream,.010)
 return leg

def core(root,accent,typ):
 torso=empty('torso',root,(0,0,.72));head=empty('head',torso,(0,0,.62));cyl('neck bearing',torso,(0,0,.565),.08,.08,.105,steel,14);band(torso,.603,.095,brass);cyl('upper neck receiver',head,(0,0,.03),.078,.078,.18,steel,12)
 if typ=='gauge':
  cyl('barrel torso',torso,(0,0,.245),.20,.255,.48,accent,16,b=.016);band(torso,.03,.214,brass);band(torso,.465,.26,cream);profile('instrument door',torso,(0,-.205,.23),octo(.25,.29),.052,cream,.014);cyl('status dial',torso,(0,-.247,.24),.076,.076,.028,ink,12,'y');cyl('indicator dial ring',torso,(0,-.267,.24),.061,.061,.012,brass,12,'y');slit(torso,0,.24,.013,.082,-.279,coral);screw(torso,-.16,.10,-.202);screw(torso,.16,.10,-.202)
  # circular pressure-gauge head, one cycloptic lens and one tiny status dot
  cyl('round gauge case',head,(0,0,.259),.295,.295,.29,accent,18,'y',.02);cyl('gauge rim',head,(0,-.163,.259),.272,.272,.047,brass,18,'y');cyl('gauge glass',head,(0,-.19,.259),.238,.238,.024,ink,18,'y');lens(head,-.029,.273,.151,-.213,.013,.006,cream);cyl('pilot lamp',head,(.173,-.219,.125),.041,.041,.027,coral,10,'y');slit(head,0,.075,.16,.025,-.219,cream);slit(head,0,.445,.11,.020,-.214,brass);cyl('head crown cap',head,(0,0,.565),.096,.076,.065,steel,10)
  arms='coil';legs='spring';shoulder=1.145;shoulderx=.318
 elif typ=='clamp':
  profile('trapezoid press torso',torso,(0,0,.245),[(-.18,-.22),(.18,-.22),(.23,.20),(.13,.25),(-.13,.25),(-.23,.20)],.37,accent,.027);profile('offset press plate',torso,(0,-.198,.25),[(-.134,-.16),(.134,-.16),(.17,.13),(-.10,.13)],.042,cream,.012);cube('industrial seam',torso,(0,-.232,.13),(.23,.029,.035),brass,.005);screw(torso,-.11,.34,-.24);screw(torso,.11,.34,-.24)
  profile('tapered trapezoid scanner head',head,(0,0,.25),[(-.29,-.16),(.29,-.16),(.24,.23),(-.20,.23),(-.29,.10)],.39,accent,.026);profile('single wide visor',head,(0,-.213,.31),[(-.245,-.105),(.245,-.105),(.195,.08),(-.19,.08)],.035,ink,.012);cube('visor luminous strip',head,(-.045,-.240,.31),(.247,.018,.037),white,.008);cube('visor corner indicator',head,(.145,-.240,.31),(.042,.018,.037),coral,.008);slit(head,0,.13,.19,.035,-.212,steel);cyl('side adjustment',head,(.282,0,.2),.086,.086,.07,brass,12,'x');profile('asymmetric pressed badge',head,(-.12,-.11,.54),[(-.055,-.02),(.055,-.02),(.03,.055),(-.04,.055)],.06,cream,.006)
  arms='clamp';legs='wedge';shoulder=1.13;shoulderx=.31
 elif typ=='spool':
  cyl('central reel barrel',torso,(0,0,.248),.148,.148,.43,steel,14);cyl('bottom spool flange',torso,(0,0,.04),.245,.245,.09,accent,16,b=.013);cyl('top spool flange',torso,(0,0,.454),.244,.244,.09,accent,16,b=.013);cyl('wire cylinder',torso,(0,0,.245),.18,.18,.27,brass,16)
  for i in range(3):band(torso,.14+i*.091,.194,cream)
  profile('spool serial panel',torso,(0,-.198,.25),octo(.22,.22,.35),.046,ink,.012);cyl('amber indicator',torso,(0,-.230,.25),.049,.049,.022,coral,10,'y')
  profile('octagonal relay head',head,(0,0,.26),octo(.57,.48,.54),.35,accent,.025);profile('relay face panel',head,(0,-.187,.27),octo(.44,.33,.32),.036,cream,.012);profile('two vertical glass wells',head,(0,-.211,.29),octo(.35,.25,.3),.020,ink,.008)
  for x in (-.09,.09):cube('vertical luminous optic',head,(x,-.229,.30),(.091,.018,.145),white,.022);cube('small vertical pupil',head,(x+.011,-.245,.303),(.030,.012,.055),eye,.009)
  slit(head,0,.12,.15,.025,-.210,steel);cyl('round spool ear',head,(-.31,0,.26),.086,.086,.079,brass,12,'x');cyl('round spool ear',head,(.31,0,.26),.086,.086,.079,brass,12,'x');cube('small top cap',head,(0,0,.535),(.26,.26,.07),cream,.018)
  arms='spool';legs='spring';shoulder=1.128;shoulderx=.31
 elif typ=='drop':
  # tapered waist and ribbed panels, graceful pear head distinctly unlike triangular cone
  profile('waisted yoke shell',torso,(0,0,.26),[(-.14,-.24),(.14,-.24),(.22,.12),(.18,.22),(.09,.26),(-.09,.26),(-.18,.22),(-.22,.12)],.32,accent,.026);sphere('waist joint',torso,(0,0,.015),(.15,.16,.10),steel,10,6);profile('cream drop chest',torso,(0,-.174,.25),[(-.10,-.16),(.10,-.16),(.13,.08),(.07,.16),(-.07,.16),(-.13,.08)],.045,cream,.018);cyl('chest indicator',torso,(0,-.208,.29),.056,.056,.028,coral,10,'y')
  pts=[(-.18,-.19),(.18,-.19),(.25,-.10),(.275,.06),(.23,.24),(.12,.38),(0,.43),(-.12,.38),(-.23,.24),(-.275,.06),(-.25,-.10)];profile('pear shaped enamel head',head,(0,0,.22),pts,.36,accent,.03);profile('pear dark inset',head,(0,-.194,.25),[(-.19,-.102),(.19,-.102),(.22,.035),(.16,.18),(0,.22),(-.16,.18),(-.22,.035)],.030,ink,.016)
  lens(head,-.085,.30,.080,-.215,.005,.012,cream);lens(head,.095,.32,.067,-.215,-.004,.012,cream);slit(head,-.045,.16,.11,.022,-.214,brass);cube('raised curious eyebrow',head,(-.09,-.235,.41),(.10,.024,.021),brass,.006).rotation_euler.y=.15;cyl('slender crown button',head,(0,0,.665),.047,.042,.037,coral,10)
  arms='coil';legs='wedge';shoulder=1.10;shoulderx=.285
 else:
  # exposed spring on a narrow spine, contrasted against two solid end caps
  profile('lower spring collar',torso,(0,0,.04),octo(.44,.13,.34),.35,accent,.025);profile('upper spring collar',torso,(0,0,.455),octo(.51,.13,.30),.37,accent,.025);cyl('spring spine',torso,(0,0,.25),.102,.102,.41,steel,12)
  # real helical tube with 3.25 turns, toroid-like low-poly cross-section
  cv=bpy.data.curves.new('original helical spring','CURVE');cv.dimensions='3D';cv.resolution_u=1;cv.bevel_depth=.030;cv.bevel_resolution=0;sp=cv.splines.new('POLY');sp.points.add(44);for_count=45
  for i,pt in enumerate(sp.points):t=i/(for_count-1);ang=t*6.5*pi;pt.co=(.165*cos(ang),.165*sin(ang),.08+t*.33,1)
  he=bpy.data.objects.new('brass spring',cv);bpy.context.collection.objects.link(he);he.parent=torso;cv.materials.append(brass);bpy.context.view_layer.objects.active=he;he.select_set(True);bpy.ops.object.convert(target='MESH');he.select_set(False)
  for x in (-.18,.18):cyl('side piston',torso,(x,0,.24),.038,.038,.34,steel,10);cyl('piston sleeve',torso,(x,0,.18),.052,.052,.19,cream,10)
  profile('hexagonal clockwork head',head,(0,0,.26),[(-.18,-.22),(.18,-.22),(.31,-.02),(.20,.24),(-.20,.24),(-.31,-.02)],.39,accent,.027);profile('cream inset face',head,(0,-.211,.26),[(-.14,-.17),(.14,-.17),(.245,-.02),(.16,.17),(-.16,.17),(-.245,-.02)],.024,cream,.010);lens(head,-.095,.29,.087,-.229,.006,0,brass);profile('square right optical well',head,(.102,-.231,.30),octo(.14,.14,.23),.022,ink,.006);cube('square optic glow',head,(.102,-.247,.30),(.097,.024,.097),white,.007);cube('square pupil',head,(.115,-.263,.29),(.035,.013,.044),eye,.005);slit(head,0,.12,.155,.026,-.231,steel);cyl('side winding knob',head,(.313,0,.25),.088,.088,.085,brass,12,'x');cube('knob grip',head,(.36,0,.25),(.07,.18,.056),cream,.012);cube('two-tone top status',head,(0,0,.53),(.22,.21,.069),coral,.013)
  arms='coil';legs='spring';shoulder=1.15;shoulderx=.305
 return torso,head,arms,legs,shoulder,shoulderx

def make_model(id,accent,typ,offset):
 root=empty(id);root['author']='RuBox original geometry';root['license']='CC0-1.0';root['variant']=typ
 torso,head,arm_style,leg_style,shoulder,shoulderx=core(root,accent,typ)
 # Exact owner-approved rest proportions, connected yoke and joints.
 pelvis=empty('pelvis',root,(0,0,.555));profile('hip bridge',pelvis,(0,0,0),octo(.36,.14,.30),.235,accent,.022);cyl('waist joining piston',pelvis,(0,0,.108),.092,.106,.20,steel,12);band(pelvis,.175,.113,brass);sphere('hip center axle',pelvis,(0,-.116,0),(.085,.033,.049),cream,8,5)
 if typ=='clamp':
  for sign in (-1,1):cyl('shoulder connector',root,(sign*.267,0,shoulder),.047,.047,.09,steel,10,'x')
 for side in ('l','r'):
  arm_base(root,side,shoulder,shoulderx,.216,.186,accent,arm_style)
  leg_base(root,side,.135,.49,.190,.190,accent,leg_style)
 bpy.context.view_layer.update();nodes=[]
 def walk(o):
  nodes.append(o)
  for c in o.children:walk(c)
 walk(root)
 for o in nodes:
  if o.type=='MESH' and len(o.data.polygons)>90 and not any(k in o.name for k in ('head','torso','shell','case','flange','gauge glass','visor')):
   bpy.context.view_layer.objects.active=o;o.select_set(True);mod=o.modifiers.new('Game mesh budget','DECIMATE');mod.ratio=.78
   try:bpy.ops.object.modifier_apply(modifier=mod.name)
   except:pass
   o.select_set(False)
 bounds=[o.matrix_world @ Vector(v) for o in nodes if o.type=='MESH' for v in o.bound_box];minx=min(v.x for v in bounds);maxx=max(v.x for v in bounds);minz=min(v.z for v in bounds);maxz=max(v.z for v in bounds);miny=min(v.y for v in bounds);maxy=max(v.y for v in bounds)
 height=maxz-minz;scale=.348/height;root.scale=(scale,scale,scale);root.location.z=-minz*scale;bpy.context.view_layer.update()
 # explicit world pivots in glTF axes; all joint groups are actual hierarchy nodes
 anchors={}
 for o in nodes:
  if o.type=='EMPTY' and o!=root:
   v=o.matrix_world.translation;anchors[o.name.split('.')[0]]=[round(v.x,6),round(v.z,6),round(-v.y,6)]
 tris=0;deps=bpy.context.evaluated_depsgraph_get()
 for o in nodes:
  if o.type=='MESH':
   ob=o.evaluated_get(deps);me=ob.to_mesh();me.calc_loop_triangles();tris+=len(me.loop_triangles);ob.to_mesh_clear()
 bpy.ops.object.select_all(action='DESELECT');[o.select_set(True) for o in nodes];bpy.context.view_layer.objects.active=root
 path=os.path.join(OUT,id+'.glb');bpy.ops.export_scene.gltf(filepath=path,export_format='GLB',use_selection=True,export_yup=True,export_materials='EXPORT',export_extras=True,export_apply=True,export_normals=True,export_texcoords=False,export_animations=False)
 meta={'id':id,'source':'build_mascots.py','height_m':.348,'width_m':round((maxx-minx)*scale,6),'depth_m':round((maxy-miny)*scale,6),'triangles':tris,'pivots_m_y_up_plus_z':anchors,'normalized_height':1.95,'normalized_width':round((maxx-minx)/height*1.95,4),'license':'CC0-1.0'};P[id]=meta
 # Namespace finished objects only after export so each next GLB keeps the exact same named nodes.
 for o in nodes:
  if o!=root:o.name=id+'_'+o.name
 # restore 1.95 height and arrange proof scene in a common stage with true equal scale
 rs=1.95/height;root.scale=(rs,rs,rs);root.location=(offset,0,-minz*rs);MODELS.append((root,nodes));bpy.context.view_layer.update();print('RUBOX',meta,flush=True)

spec=[('06-manometr',teal,'gauge',-2.40),('07-zazhim',coral,'clamp',-1.20),('08-shpulka',plum,'spool',0),('09-kaplya',olive,'drop',1.20),('10-pruzhina',blue,'spring',2.40)]
for row in spec:make_model(*row)
# Proof stage. Workbench render avoids GPU-heavy Cycles; geometry, contours, materials are actual models.
scene=bpy.context.scene;scene.world=bpy.data.worlds.new('Proof world')
bpy.ops.object.camera_add(location=(3.0,-14.5,4.0));cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,.93))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=7.15;scene.camera=cam
floorMat=material('Proof floor','E4E2D9',0,.82);bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.025));floor=bpy.context.object;floor.name='proof floor';floor.data.materials.append(floorMat)
scene.render.engine='BLENDER_WORKBENCH';scene.render.resolution_x=1700;scene.render.resolution_y=640;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False;scene.display.shading.light='STUDIO';scene.display.shading.studio_light='paint.sl';scene.display.shading.color_type='MATERIAL';scene.display.shading.show_shadows=True;scene.display.shading.show_cavity=True;scene.display.shading.cavity_type='BOTH';scene.display.shading.curvature_ridge_factor=1.3;scene.display.shading.curvature_valley_factor=1.05;scene.display.shading.show_specular_highlight=True;scene.display.shading.background_type='WORLD';scene.world.color=(.20,.20,.20)
scene.render.filepath=os.path.join(OUT,'factory-mascots-06-10.png');bpy.ops.render.render(write_still=True)
cam.location=(0,-13,3.8);cam.rotation_euler=(Vector((0,0,.93))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=7.15;scene.render.filepath=os.path.join(OUT,'factory-mascots-front.png');bpy.ops.render.render(write_still=True)
# True silhouette proof: same geometry all single flat charcoal, ground remains light.
for root,nodes in MODELS:
 for o in nodes:
  if o.type=='MESH':o.color=(.13,.16,.20,1)
scene.display.shading.color_type='OBJECT';floor.color=(.90,.90,.87,1);scene.display.shading.show_cavity=False;scene.display.shading.show_specular_highlight=False;scene.display.shading.show_shadows=False;scene.display.shading.light='FLAT';scene.render.filepath=os.path.join(OUT,'factory-mascots-silhouettes.png');bpy.ops.render.render(write_still=True)
scene.display.shading.color_type='MATERIAL';scene.display.shading.light='STUDIO';scene.display.shading.show_cavity=True;scene.display.shading.show_specular_highlight=True;scene.display.shading.show_shadows=True
# Demonstrate articulation, one original expression per mascot, without editing exported rest GLBs.
pose_specs=[{'head':(0,.14,0),'upper_r':(-.55,-.75,0),'elbow_r':(-.84,0,0)}, {'upper_l':(-.8,.12,0),'upper_r':(-.8,-.12,0),'elbow_l':(-.7,0,0),'elbow_r':(-.7,0,0),'head':(-.12,0,0)}, {'upper_l':(-.15,1.15,0),'elbow_l':(-.75,0,0),'head':(0,-.12,0)}, {'head':(0,.18,0),'upper_l':(-.40,.25,0),'elbow_l':(-1.12,0,0)}, {'upper_l':(0,1.65,0),'upper_r':(0,-1.65,0),'elbow_l':(-.32,0,0),'elbow_r':(-.32,0,0),'head':(-.08,0,0)}]
for (root,nodes),pose in zip(MODELS,pose_specs):
 for key,angles in pose.items():
  obj=next((x for x in nodes if x.name==root.name+'_'+key),None)
  if obj:obj.rotation_euler=angles
cam.location=(3,-14.5,4);cam.rotation_euler=(Vector((0,0,.96))-cam.location).to_track_quat('-Z','Y').to_euler();scene.render.filepath=os.path.join(OUT,'factory-mascots-poses.png');bpy.ops.render.render(write_still=True)
for root,nodes in MODELS:
 for o in nodes:
  if o.type=='EMPTY' and o!=root:o.rotation_euler=(0,0,0)
json.dump({'coordinate':'Blender XYZ radians, authored -Y front; glTF transform export Y-up +Z front','poses':dict(zip([r[0] for r in spec],pose_specs))},open(os.path.join(OUT,'poses.json'),'w'),ensure_ascii=False,indent=2)
json.dump({'models':P,'coordinates':'glTF Y up, +Z forward; pivots rest world metres; feet minY zero. Blender authored -Y front.'},open(os.path.join(OUT,'pivots.json'),'w'),ensure_ascii=False,indent=2)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'factory-mascots-06-10.blend'))
