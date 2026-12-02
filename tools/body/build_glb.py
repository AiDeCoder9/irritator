import sys, os, math
sys.path.insert(0,'/home/claude/av')
sex=os.environ.get('SEX','male')
os.environ['CHAR']='Superhero_Male' if sex=='male' else 'Superhero_Female'
os.environ['HAIR']='Hair_Buzzed' if sex=='male' else 'Hair_Long'
import ualpose as P, bpy, numpy as np
from mathutils import Vector, Matrix, Quaternion
arm=P.setup(100,100,2)
for o in list(bpy.data.objects):
    if o.type=='CAMERA': bpy.data.objects.remove(o)

# ---------- flat materials (no textures: the phone cannot decode them cheaply)
def mat(name,rgb,rough=0.65):
    m=bpy.data.materials.new(name); m.use_nodes=True
    b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*rgb,1); b.inputs['Roughness'].default_value=rough
    try: b.inputs['Metallic'].default_value=0.0
    except: pass
    return m
def srgb(h): 
    c=[int(h[i:i+2],16)/255 for i in (1,3,5)]; return [(x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4) for x in c]
body=[o for o in bpy.data.objects if o.type=='MESH' and o.name.lower().startswith('super')][0]
img=None
for n in body.data.materials[0].node_tree.nodes:
    if n.type=='TEX_IMAGE' and n.image: 
        if 'Male' in n.image.name or 'Female' in n.image.name or 'Superhero' in n.image.name: img=n.image
if img is None:
    for n in body.data.materials[0].node_tree.nodes:
        if n.type=='TEX_IMAGE' and n.image: img=n.image
W,H=img.size; px=np.array(img.pixels[:],dtype=np.float32).reshape(H,W,4)
uv=body.data.uv_layers.active.data
cols=[]; 
for poly in body.data.polygons:
    u=np.mean([uv[l].uv[0] for l in poly.loop_indices]); v=np.mean([uv[l].uv[1] for l in poly.loop_indices])
    c=px[min(H-1,max(0,int(v*H))),min(W-1,max(0,int(u*W))),:3]; cols.append(c)
cols=np.array(cols); mx=cols.max(1); mn=cols.min(1); sat=(mx-mn)/np.maximum(mx,1e-4)
cloth=(sat<0.22)
skin_lin=np.mean(cols[~cloth],axis=0)
print('cloth faces',int(cloth.sum()),'of',len(cols),'skin linear',skin_lin)
skin=mat('skin',list(skin_lin),0.6); shorts=mat('shorts',srgb('#26262B'),0.8)
body.data.materials.clear(); body.data.materials.append(skin); body.data.materials.append(shorts)
for i,p in enumerate(body.data.polygons): p.material_index=1 if cloth[i] else 0
hairc=mat('hair',srgb('#2B1B12'),0.8); eyec=mat('eyes',srgb('#1A100A'),0.4)
for o in bpy.data.objects:
    if o.type!='MESH' or o==body: continue
    o.data.materials.clear()
    o.data.materials.append(eyec if o.name=='Eyes' else hairc)
for im in list(bpy.data.images): bpy.data.images.remove(im)

# ---------- props
steel=mat('steel',srgb('#9AA0AA'),0.35); plate=mat('plate',srgb('#F2C21B'),0.5); ink=mat('ink',srgb('#202024'),0.7); pad=mat('pad',srgb('#33343A'),0.8)
def cyl(name,r,d,loc,axis='X',m=steel):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=d,vertices=24,location=loc,rotation=(0,math.pi/2,0) if axis=='X' else (0,0,0))
    o=bpy.context.object; o.name=name; o.data.materials.append(m); return o
def box(name,size,loc,m=pad):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.name=name; o.scale=size; bpy.ops.object.transform_apply(scale=True); o.data.materials.append(m); return o
def join(name,objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]; bpy.ops.object.join(); o=bpy.context.object; o.name=name; return o
def bone_parent(o,bone):
    bpy.context.view_layer.update()
    W=o.matrix_world.copy()
    pb=arm.pose.bones[bone]
    pm=arm.matrix_world@pb.matrix@Matrix.Translation((0,pb.bone.length,0))
    o.parent=arm; o.parent_type='BONE'; o.parent_bone=bone
    o.matrix_parent_inverse=pm.inverted(); o.matrix_basis=W
def barbell(name,center,half=0.42):
    parts=[cyl(name+'_bar',0.014,2*half+0.2,center,'X',steel)]
    for s in (-1,1):
        parts.append(cyl(name+f'_p{s}',0.115,0.05,(center[0]+s*half,center[1],center[2]),'X',plate))
        parts.append(cyl(name+f'_h{s}',0.03,0.06,(center[0]+s*(half+0.06),center[1],center[2]),'X',ink))
    return join(name,parts)
def dumbbell(name,center):
    parts=[cyl(name+'_g',0.016,0.13,center,'X',steel)]
    for s in (-1,1): parts.append(cyl(name+f'_p{s}',0.055,0.04,(center[0]+s*0.075,center[1],center[2]),'X',plate))
    return join(name,parts)

# ---------- poses -> baked actions
NF=17
def key(f):
    for pb in arm.pose.bones:
        pb.keyframe_insert('rotation_quaternion',frame=f); pb.keyframe_insert('location',frame=f)
def shift_root(d=None,rotx=0):
    rb=arm.pose.bones['root']
    M=rb.matrix.copy()
    if rotx: M=Matrix.Rotation(math.radians(rotx),4,'X')@M
    if d is not None: M=Matrix.Translation(d)@M
    rb.matrix=M; bpy.context.view_layer.update()
def new_action(name):
    arm.animation_data_create(); a=bpy.data.actions.new(name); a.use_fake_user=True; arm.animation_data.action=a; return a
FOOT0=None
def squat_pose(t,barbell_on):
    global FOOT0
    P.reset(arm)
    a=math.radians
    lean=0.35*t; sp=(0,math.sin(lean),math.cos(lean))
    ang=a(75*t); thigh=(0,math.sin(ang),-math.cos(ang)); sh=a(40*t); shin=(0,-math.sin(sh),-math.cos(sh))
    for s in 'lr':
        P.aim(arm,'thigh_'+s,thigh); P.aim(arm,'calf_'+s,shin); P.aim(arm,'foot_'+s,P.FOOT)
    for n in ['spine_01','spine_02','spine_03']: P.aim(arm,n,sp)
    P.aim(arm,'neck_01',(0,0.15,1)); 
    if barbell_on:
        bar=P.head(arm,'neck_01')+Vector((0,-0.1,-0.07))
        for s in 'lr':
            sg=1 if s=='l' else -1
            P.aim(arm,'upperarm_'+s,(sg*0.15,-0.45,-0.85))
            el=P.head(arm,'lowerarm_'+s); tgt=bar+Vector((sg*0.28,0,0))-el
            P.aim(arm,'lowerarm_'+s,tuple(tgt.normalized()))
    else:
        for s in 'lr':
            sg=1 if s=='l' else -1
            P.aim(arm,'upperarm_'+s,(sg*0.12,0.3+0.7*t,-0.95+0.95*t)); P.aim(arm,'lowerarm_'+s,(sg*0.1,0.3+0.7*t,-0.95+0.95*t))
    d=FOOT0-P.head(arm,'foot_l'); shift_root(Vector((0,d.y,d.z)))
P.squat(arm,0); FOOT0=P.head(arm,'foot_l').copy()   # also initialises P.FOOT
P.reset(arm)

def curl_pose(t):
    P.reset(arm)
    for s in 'lr':
        sg=1 if s=='l' else -1
        P.aim(arm,'upperarm_'+s,(sg*0.12,0.15*t,-1))
        P.aim(arm,'lowerarm_'+s,(sg*0.05,math.sin(math.radians(150*t)) if t>0 else 0.05,-math.cos(math.radians(150*t))))
def bench_pose(t):
    P.reset(arm)
    rb=arm.pose.bones['root']; rb.rotation_quaternion=Quaternion((1,0,0),math.pi/2); bpy.context.view_layer.update()
    HP=-115
    pb=arm.pose.bones['Head']; h0=pb.head.copy(); R=Matrix.Rotation(math.radians(HP),4,'X'); T=Matrix.Translation(h0)
    pb.matrix=T@R@T.inverted()@pb.matrix; bpy.context.view_layer.update()
    for s in 'lr':
        P.aim(arm,'thigh_'+s,(0,0.9,0.45)); P.aim(arm,'calf_'+s,(0,0.25,-1)); P.aim(arm,'foot_'+s,(0,1,-0.2))
        P.aim(arm,'upperarm_'+s,(0,0.3*(1-t),-0.7*(1-t)+1.0*t)); P.aim(arm,'lowerarm_'+s,(0,0,1))
    ph=P.head(arm,'pelvis'); fz=P.head(arm,'foot_l').z
    shift_root(Vector((0,-0.1-ph.y,0.07-fz)))

CLIPS={}
def bake(name,fn):
    a=new_action(name)
    for i in range(NF):
        t=i/(NF-1); fn(t); key(1+i)
    CLIPS[name]=a

# static prop positions are taken from the first sample of each clip
bench_pose(0.0)  # place the bench under the lifter
pz=P.head(arm,'pelvis').z
pad_o=box('bench_pad',(0.34,1.2,0.07),(0,-0.35,pz-0.17+0.0))
pad_o.location.z=pz-0.17-0.035
legs=[box('bench_leg%d'%i,(0.04,0.04,pz-0.2),(x,y,(pz-0.2)/2),steel) for i,(x,y) in enumerate([(-0.12,-0.8),(0.12,-0.8),(-0.12,0.1),(0.12,0.1)])]
join('bench',[pad_o]+legs)
# bar on the hands (parented to the right hand bone so it follows the press)
hh=P.head(arm,'hand_r'); bench_bar=barbell('bar_bench',(0,hh.y,hh.z))
bone_parent(bench_bar,'hand_r')

squat_pose(0.0,True)
sq_bar=barbell('bar_squat',tuple(P.head(arm,'neck_01')+Vector((0,-0.1,-0.07)))); bone_parent(sq_bar,'neck_01')

curl_pose(0.0)
dbl=dumbbell('db_l',tuple(P.head(arm,'hand_l'))); bone_parent(dbl,'hand_l')
dbr=dumbbell('db_r',tuple(P.head(arm,'hand_r'))); bone_parent(dbr,'hand_r')

bake('bench-press',bench_pose)
bake('back-squat',lambda t: squat_pose(t,True))
bake('biceps-curl',curl_pose)

# rest pose back to neutral so the bind pose is sane
P.reset(arm)
out=os.environ.get('OUT',f'/home/claude/av/glb/figure_{sex}.glb')
bpy.ops.object.select_all(action='SELECT')
try:
    bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_animations=True,export_animation_mode='ACTIONS',export_image_format='NONE',export_apply=False,export_yup=True,export_cameras=False,export_lights=False)
except TypeError as e:
    print('export args',e); bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_animations=True,export_image_format='NONE')
print('WROTE',out,os.path.getsize(out))
