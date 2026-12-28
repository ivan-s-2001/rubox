"""Five new complementary articulated factory mascots; shared approved design-system helpers by scene artist.
Blender 4.3, authored from geometric primitives and custom extruded profiles.
No external models, textures or third-party assets. Run blender -b -P build_mascots.py.
GLTF axes Y-up/+Z front; Blender -Y is front. Nominal exported height .348 m.
"""
import bpy, math, json, os, bmesh
from mathutils import Vector
from math import sin, cos, pi
OUT=os.environ.get('RUBOX_MASCOT_OUT','/tmp/rubox-mascot-cohesive/out');os.makedirs(OUT,exist_ok=True)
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
 if style in ('spring','gauge'):cyl('upper telescopic leg',leg,(0,0,-upper*.49),.048,.053,upper*.72,steel,10);band(leg,-upper*.29,.067,accent)
 elif style=='spool':cyl('reel knee sleeve',leg,(0,0,-upper*.5),.087,.087,upper*.68,accent,12);band(leg,-upper*.15,.093,cream)
 else:cyl('thigh',leg,(0,0,-upper*.49),.070,.082,upper*.72,accent,12,b=.006)
 shin=empty('shin_'+side,leg,(0,0,-upper));sphere('knee joint',shin,(0,0,0),(.061,.061,.061),steel,8,5)
 if style in ('spring','gauge'): cyl('shin piston',shin,(0,0,-lower*.48),.051,.065,lower*.74,cream,10);band(shin,-lower*.26,.071,brass)
 elif style=='spool':cyl('reel lower sleeve',shin,(0,0,-lower*.45),.075,.075,lower*.70,cream,12);band(shin,-lower*.28,.085,accent)
 else:cyl('shin sleeve',shin,(0,0,-lower*.5),.068,.060,lower*.75,accent,12,b=.004)
 foot=empty('foot_'+side,shin,(0,0,-lower));
 if style=='wedge':
  profile('heavy trapezoid safety shoe',foot,(0,-.06,-.051),[(-.122,-.041),(.122,-.041),(.089,.044),(-.089,.06)],.30,steel,.016);cube('wide rubber sole',foot,(0,-.066,-.093),(.245,.31,.030),ink,.008);cube('brass toe cap',foot,(0,-.193,-.048),(.202,.063,.071),brass,.012)
 elif style=='spool':
  o=cyl('rounded spool shoe',foot,(0,-.066,-.044),.103,.103,.101,accent,14,b=.012);o.scale.y=1.36;sole=cyl('oval rubber sole',foot,(0,-.066,-.093),.107,.107,.030,ink,14);sole.scale.y=1.38;cyl('cream round toe plate',foot,(0,-.155,-.033),.057,.057,.032,cream,10,'z')
 elif style=='drop':
  profile('slender pointed safety shoe',foot,(0,-.07,-.053),[(-.081,-.039),(.081,-.039),(.053,.038),(-.064,.045)],.29,steel,.017);cube('narrow sole',foot,(0,-.072,-.093),(.171,.30,.030),ink,.008);profile('tapered pale toe',foot,(0,-.188,-.040),[(-.06,-.03),(.06,-.03),(.045,.037),(-.045,.037)],.071,cream,.008)
 elif style=='spring':
  cube('piston heel',foot,(0,-.032,-.050),(.19,.18,.094),steel,.018);cube('split shoe sole',foot,(0,-.072,-.093),(.218,.28,.030),ink,.007)
  for sign in (-1,1):cube('split toe block',foot,(sign*.053,-.160,-.055),(.091,.099,.075),brass,.013)
 else:
  cube('rounded safety boot',foot,(0,-.064,-.048),(.21,.26,.096),steel,.026);cube('flat rubber sole',foot,(0,-.066,-.093),(.215,.27,.030),ink,.008);cube('toe cap',foot,(0,-.175,-.048),(.177,.055,.054),cream,.010)
 return leg

def core(root,accent,typ):
 torso=empty('torso',root,(0,0,.72));head=empty('head',torso,(0,0,.62));cyl('neck bearing',torso,(0,0,.565),.08,.08,.105,steel,14);band(torso,.603,.095,brass);cyl('upper neck receiver',head,(0,0,.03),.078,.078,.18,steel,12)
 if typ=='capsule':
  # Wider horizontal capsule and dual optical ports. Tall narrow instrument torso.
  profile('slender instrument torso',torso,(0,0,.255),octo(.39,.50,.40),.31,accent,.022);profile('ivory scale panel',torso,(0,-.17,.25),octo(.24,.35,.32),.036,cream,.012)
  for z in (.12,.19,.26,.33):slit(torso,-.04,z,.10,.018,-.195,steel)
  cube('scale pointer',torso,(.045,-.202,.27),(.024,.022,.13),coral,.005);screw(torso,.08,.40,-.191)
  profile('horizontal capsule head',head,(0,0,.255),oval(.70,.40,14),.36,accent,.026);profile('capsule cream rim',head,(0,-.191,.255),oval(.61,.33,14),.032,cream,.012);profile('dual optic dark face',head,(0,-.211,.255),oval(.53,.26,14),.022,ink,.008)
  lens(head,-.13,.27,.078,-.229,.008,.004,brass);lens(head,.13,.27,.075,-.229,-.004,.008,brass);slit(head,0,.146,.11,.022,-.230,cream)
  cyl('side latch',head,(.34,0,.25),.061,.061,.071,brass,12,'x');cube('small upright cap',head,(-.17,0,.48),(.10,.12,.050),cream,.010)
  arms='coil';legs='gauge';shoulder=1.145;shoulderx=.285
 elif typ=='triangle':
  # Blunt triangular meter face, slate inset, paired vertical lamps. Inverted A body.
  profile('tapered triangle torso',torso,(0,0,.25),[(-.13,-.23),(.13,-.23),(.25,.145),(.15,.24),(-.15,.24),(-.25,.145)],.36,accent,.025)
  profile('ivory triangular access panel',torso,(0,-.194,.24),[(-.085,-.15),(.085,-.15),(.15,.12),(-.15,.12)],.040,cream,.012);slit(torso,0,.25,.10,.035,-.224,ink);cyl('status dot',torso,(0,-.231,.16),.035,.035,.021,coral,10,'y')
  pts=[(-.30,-.18),(.30,-.18),(.255,-.07),(.085,.29),(-.085,.29),(-.255,-.07)]
  profile('blunt triangular meter head',head,(0,0,.26),pts,.36,accent,.028)
  profile('triangular edge rim',head,(0,-.193,.26),[(-.232,-.12),(.232,-.12),(.18,-.025),(.06,.206),(-.06,.206),(-.18,-.025)],.034,cream,.012)
  profile('triangular glass panel',head,(0,-.213,.26),[(-.192,-.09),(.192,-.09),(.15,-.005),(.045,.16),(-.045,.16),(-.15,-.005)],.022,ink,.006)
  for x in (-.071,.071):cube('meter vertical eye',head,(x,-.232,.28),(.057,.025,.11),white,.012);cube('meter pupil',head,(x,-.247,.28),(.020,.014,.042),eye,.005)
  slit(head,0,.176,.10,.020,-.232,brass);cyl('point top lamp',head,(0,0,.575),.043,.034,.045,soft,10);cyl('triangle side clutch',head,(-.28,0,.195),.063,.063,.050,brass,12,'x')
  arms='clamp';legs='wedge';shoulder=1.128;shoulderx=.315
 elif typ=='tower':
  # Tall slender rectangle, square optics, paired stacked chest drawers.
  profile('vertical narrow chest shell',torso,(0,0,.25),octo(.34,.52,.33),.32,accent,.024)
  for z in (.16,.35):profile('stacked access hatch',torso,(0,-.177,z),octo(.235,.145,.22),.035,cream,.009);cube('dark drawer pull',torso,(0,-.204,z),(.11,.022,.022),ink,.004)
  cyl('side conduit',torso,(.181,0,.25),.024,.024,.31,brass,8)
  profile('tall rounded rectangular head',head,(0,0,.30),octo(.40,.66,.42),.34,accent,.027)
  profile('vertical ivory rim',head,(0,-.184,.30),octo(.34,.57,.31),.031,cream,.010);profile('tall dark glass',head,(0,-.205,.30),octo(.28,.48,.28),.020,ink,.008)
  for x,z in [(-.066,.40),(.066,.40)]:profile('square optic well',head,(x,-.220,z),octo(.105,.13,.25),.027,white,.009);cube('deep small pupil',head,(x+.006,-.238,z),(.033,.014,.052),eye,.006)
  for z in (.25,.205):slit(head,0,z,.13,.018,-.224,brass)
  cube('vertical crown stripe',head,(0,0,.66),(.14,.20,.045),cream,.012);cyl('thin aerial',head,(-.10,0,.72),.020,.016,.105,steel,10);sphere('aerial bulb',head,(-.10,0,.785),(.034,.034,.034),coral,8,5)
  arms='coil';legs='drop';shoulder=1.13;shoulderx=.253
 elif typ=='radio':
  # Flat-bottom arch, grille smile, round optics offset at unequal heights.
  profile('radiator torso',torso,(0,0,.255),[(-.22,-.23),(.22,-.23),(.20,.20),(.12,.25),(-.12,.25),(-.20,.20)],.34,accent,.023)
  profile('radiator inset plate',torso,(0,-.18,.255),octo(.33,.31,.3),.038,cream,.011)
  for z in (.16,.22,.28,.34):slit(torso,0,z,.23,.022,-.206,ink)
  for x in (-.18,.18):cyl('side coolant tube',torso,(x,0,.27),.027,.027,.29,brass,8)
  arch=[(-.27,-.19),(.27,-.19),(.285,0),(.235,.19),(.125,.285),(0,.31),(-.125,.285),(-.235,.19),(-.285,0)]
  profile('arched radio head',head,(0,0,.255),arch,.35,accent,.028)
  profile('arched radio ivory rim',head,(0,-.187,.255),[(-.22,-.145),(.22,-.145),(.235,0),(.18,.15),(.08,.22),(-.08,.22),(-.18,.15),(-.235,0)],.034,cream,.012)
  profile('arched radio glass',head,(0,-.211,.255),[(-.19,-.12),(.19,-.12),(.20,.015),(.14,.135),(.055,.175),(-.055,.175),(-.14,.135),(-.20,.015)],.021,ink,.008)
  lens(head,-.09,.30,.070,-.228,.008,.004,cream);lens(head,.083,.32,.060,-.228,-.004,.006,brass)
  for x in (-.073,0,.073):slit(head,x,.18,.042,.022,-.229,white)
  cyl('knurled radio knob',head,(.282,0,.23),.080,.080,.067,brass,12,'x');cube('small receiver bar',head,(0,0,.594),(.19,.16,.045),steel,.010)
  arms='spool';legs='spool';shoulder=1.13;shoulderx=.31
 else:
  # Broad flat-bottom hard helmet with projecting brow, chest twin compartments.
  profile('double compartment torso',torso,(0,0,.26),octo(.47,.49,.28),.34,accent,.023)
  for x in (-.092,.092):profile('twin inset compartment',torso,(x,-.185,.25),octo(.15,.32,.24),.036,cream,.008);cyl('twin latch',torso,(x,-.210,.23),.029,.029,.021,brass,10,'y')
  helmet=[(-.31,-.15),(.31,-.15),(.31,.04),(.24,.21),(.13,.28),(-.13,.28),(-.24,.21),(-.31,.04)]
  profile('flat bottom work helmet',head,(0,0,.26),helmet,.40,accent,.026)
  profile('projecting helmet brow',head,(0,-.211,.365),[(-.30,-.028),(.30,-.028),(.26,.044),(-.26,.044)],.075,cream,.012)
  profile('wide cream face panel',head,(0,-.214,.255),octo(.49,.26,.22),.031,cream,.010)
  profile('helmet dark face',head,(0,-.235,.255),octo(.42,.21,.23),.020,ink,.007)
  for x in (-.104,.104):cube('horizontal optic',head,(x,-.253,.28),(.10,.021,.057),white,.013);cube('optic pupil',head,(x+.012,-.266,.28),(.034,.014,.031),eye,.006)
  slit(head,0,.199,.14,.018,-.253,steel)
  for x in (-.33,.33):cyl('helmet ear fastening',head,(x,0,.25),.068,.068,.07,brass,12,'x')
  cube('crest strap',head,(0,0,.565),(.078,.26,.045),brass,.012);cube('small lamp',head,(0,-.13,.562),(.071,.077,.050),coral,.008)
  arms='coil';legs='spring';shoulder=1.15;shoulderx=.315
 return torso,head,arms,legs,shoulder,shoulderx


def make_model(id,accent,typ,offset):
 root=empty(id);root['author']='RuBox original geometry';root['license']='CC0-1.0';root['variant']=typ
 torso,head,arm_style,leg_style,shoulder,shoulderx=core(root,accent,typ)
 # Independent lower-body proportions and yokes, not mere color swaps.
 hip,upper_leg,lower_leg,hipx,upper_arm,lower_arm={'capsule':(.49,.190,.190,.135,.216,.186),'triangle':(.48,.185,.185,.139,.212,.184),'tower':(.52,.205,.205,.117,.235,.204),'radio':(.49,.19,.19,.135,.210,.184),'helmet':(.49,.190,.190,.14,.216,.186)}[typ]
 shift=hip-.49;torso.location.z+=shift;shoulder+=shift
 pelvis=empty('pelvis',root,(0,0,.555+shift))
 pelvis_style={'capsule':'gauge','triangle':'clamp','tower':'drop','radio':'spool','helmet':'spring'}[typ]
 if pelvis_style=='gauge':
  cyl('round axle yoke',pelvis,(0,0,0),.087,.087,.355,accent,12,'x');cyl('waist joining piston',pelvis,(0,0,.108),.092,.106,.20,steel,12);band(pelvis,.175,.113,brass);sphere('side axle button',pelvis,(0,-.077,0),(.082,.036,.055),cream,8,5)
 elif pelvis_style=='clamp':
  profile('trapezoid press hip bridge',pelvis,(0,0,0),[(-.185,-.067),(.185,-.067),(.15,.077),(-.15,.077)],.235,accent,.014);cube('press waist connection',pelvis,(0,0,.109),(.185,.17,.19),steel,.013);cube('hip brass latch',pelvis,(0,-.124,.016),(.20,.022,.042),brass,.006)
  for sign in (-1,1):cyl('shoulder connector',root,(sign*.267,0,shoulder),.047,.047,.09,steel,10,'x')
 elif pelvis_style=='spool':
  sphere('oval spool pelvis',pelvis,(0,0,0),(.193,.125,.095),accent,10,6);cyl('round spool waist',pelvis,(0,0,.108),.090,.090,.20,steel,12);band(pelvis,.14,.115,cream);band(pelvis,.19,.115,brass)
 elif pelvis_style=='drop':
  profile('tapered yoke pelvis',pelvis,(0,0,0),[(-.13,-.061),(.13,-.061),(.175,.025),(.10,.076),(-.10,.076),(-.175,.025)],.195,accent,.015);cyl('slender waist',pelvis,(0,0,.105),.078,.092,.20,steel,12);sphere('pearl hip badge',pelvis,(0,-.100,.01),(.052,.026,.046),cream,8,5)
 else:
  cube('spring hip crossbar',pelvis,(0,0,0),(.37,.19,.12),accent,.018);cyl('spring hip piston',pelvis,(0,0,.109),.103,.103,.20,steel,12);for_p=[-.125,.125]
  for x in for_p:cyl('secondary hip piston',pelvis,(x,0,.081),.031,.031,.13,brass,8)
 for side in ('l','r'):
  arm_base(root,side,shoulder,shoulderx,upper_arm,lower_arm,accent,arm_style)
  leg_base(root,side,hipx,hip,upper_leg,lower_leg,accent,leg_style)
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
 # Cap game geometry near 3k by reducing tiny round components, not the defining silhouettes.
 def triangle_count(o):
  o.data.calc_loop_triangles();return len(o.data.loop_triangles)
 total=sum(triangle_count(o) for o in nodes if o.type=='MESH')
 if total>3000:
  candidates=[o for o in nodes if o.type=='MESH' and triangle_count(o)>=48 and not any(k in o.name for k in ('head','torso','shell','case','flange','gauge glass','visor','profile'))]
  reducible=sum(triangle_count(o) for o in candidates);ratio=max(.55,min(.94,1-(total-2980)/max(1,reducible)))
  for o in candidates:
   bpy.context.view_layer.objects.active=o;o.select_set(True);mod=o.modifiers.new('Local game LOD','DECIMATE');mod.ratio=ratio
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

ocher=material('Pastel gold enamel','BDA677',.14,.42);peach=material('Apricot enamel','BC9279',.14,.43);stone=material('Slate blue grey enamel','8396A1',.14,.42);mint=material('Pale eucalyptus enamel','8CB1A7',.14,.43);lilac=material('Dusty violet navy enamel','788AA4',.16,.41)
spec=[('01-binokl',ocher,'capsule',-2.40),('02-metronom',peach,'triangle',-1.20),('03-stoyka',stone,'tower',0),('04-radio',mint,'radio',1.20),('05-kaska',lilac,'helmet',2.40)]
for row in spec:make_model(*row)
# Proof stage. Workbench render avoids GPU-heavy Cycles; geometry, contours, materials are actual models.
scene=bpy.context.scene;scene.world=bpy.data.worlds.new('Proof world')
bpy.ops.object.camera_add(location=(3.0,-14.5,4.0));cam=bpy.context.object;cam.rotation_euler=(Vector((0,0,.93))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=7.15;scene.camera=cam
floorMat=material('Proof floor','E4E2D9',0,.82);bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.025));floor=bpy.context.object;floor.name='proof floor';floor.data.materials.append(floorMat)
scene.render.engine='BLENDER_WORKBENCH';scene.render.resolution_x=1700;scene.render.resolution_y=640;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='PNG';scene.render.film_transparent=False;scene.display.shading.light='STUDIO';scene.display.shading.studio_light='paint.sl';scene.display.shading.color_type='MATERIAL';scene.display.shading.show_shadows=True;scene.display.shading.show_cavity=True;scene.display.shading.cavity_type='BOTH';scene.display.shading.curvature_ridge_factor=1.3;scene.display.shading.curvature_valley_factor=1.05;scene.display.shading.show_specular_highlight=True;scene.display.shading.background_type='WORLD';scene.world.color=(.20,.20,.20)
scene.render.filepath=os.path.join(OUT,'factory-mascots-01-05.png');bpy.ops.render.render(write_still=True)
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
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT,'factory-mascots-01-05.blend'))
