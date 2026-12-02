import sys; sys.path.insert(0,'/home/claude/av')
import ualpose as P, bpy, math, os
from mathutils import Vector
arm=P.setup(480,640,2.2)
sc=bpy.context.scene
cam=sc.camera
def prop(kind,loc,rot=(0,0,0),size=(1,1,1)):
    if kind=='cyl': bpy.ops.mesh.primitive_cylinder_add(radius=1,depth=1,location=loc,rotation=rot,scale=size)
    else: bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot,scale=size)
    o=bpy.context.object
    m=bpy.data.materials.new('m'); m.diffuse_color=(0.12,0.12,0.12,1); o.data.materials.append(m); return o
def mats(o,c):
    o.data.materials[0].diffuse_color=c
def lie(t):
    P.reset(arm); arm.location=(0,0,0); arm.rotation_mode='XYZ'; arm.rotation_euler=(math.pi/2,0,0); bpy.context.view_layer.update()
    HP=float(os.environ.get('HP','0'))
    if HP:
        from mathutils import Matrix
        pb=arm.pose.bones['Head']; h0=pb.head.copy(); R=Matrix.Rotation(math.radians(HP),4,'X'); T=Matrix.Translation(h0)
        pb.matrix=T@R@T.inverted()@pb.matrix; bpy.context.view_layer.update()
    for s in 'lr':
        P.aim(arm,'thigh_'+s,(0,0.9,0.45)); P.aim(arm,'calf_'+s,(0,0.25,-1)); P.aim(arm,'foot_'+s,P.FOOT if P.FOOT else (0,1,-0.3))
        up=(0,0.3*(1-t),-0.7*(1-t)+1.0*t) # upperarm
        P.aim(arm,'upperarm_'+s,up); P.aim(arm,'lowerarm_'+s,(0,0.0,1))
def bench_frame(t,path):
    lie(t)
    # place: back of torso at bench top z=0.45 ; shift so pelvis head at (0,0.0,0.62)
    arm.location=(0,0,0); bpy.context.view_layer.update()
    arm.location=(0,-0.1-P.head(arm,'pelvis').y,0.07-P.head(arm,'foot_l').z); bpy.context.view_layer.update()
    pz=P.head(arm,'pelvis').z
    bench.scale=(0.34,1.2,pz-0.17); bench.location=(0,-0.35,(pz-0.17)/2)
    ph=P.head(arm,'lowerarm_l'); hh=P.head(arm,'hand_l')
    bar.location=(0,hh.y,hh.z)
    plates[0].location=(0.38,hh.y,hh.z); plates[1].location=(-0.38,hh.y,hh.z)
    cam.location=(6,-0.2,0.7); P.render(path)
def curl_frame(t,path):
    P.reset(arm); arm.location=(0,0,0); bpy.context.view_layer.update()
    for s in 'lr':
        P.aim(arm,'upperarm_'+s,((1 if s=='l' else -1)*0.12,0.15*t,-1))
        P.aim(arm,'lowerarm_'+s,((1 if s=='l' else -1)*0.05,math.sin(math.radians(150*t)) if t>0 else 0.05, -math.cos(math.radians(150*t))))
    for s in 'lr':
        h=P.head(arm,'hand_'+s); db=db_l if s=='l' else db_r
        db.location=h
    cam.location=(6,0,0.9); P.render(path)
FR=int(sys.argv[1]) if len(sys.argv)>1 else 8
def ease(i,n): x=i/(n-1); return 0.5-0.5*math.cos(math.pi*x)
os.makedirs('/tmp/fr',exist_ok=True)
P.FOOT=None
# init FOOT
P.squat(arm,0)
# props
bench=prop('cube',(0,0,0.2),size=(1,1,1))
bar=prop('cyl',(0,0,1),rot=(0,math.pi/2,0),size=(0.015,0.015,0.9)); bar.rotation_euler=(0,math.pi/2,0)
plates=[prop('cyl',(0,0,0),rot=(0,math.pi/2,0),size=(0.11,0.11,0.05)) for _ in range(2)]
for p,x in zip(plates,(0.38,-0.38)): p.location=(x,0,0)
db_l=prop('cyl',(0,0,0),rot=(0,math.pi/2,0),size=(0.03,0.03,0.12)); db_r=prop('cyl',(0,0,0),rot=(0,math.pi/2,0),size=(0.03,0.03,0.12))
which=sys.argv[2]
for o in (bench,bar,db_l,db_r,*plates): o.hide_render=True
if which=='bench': bench.hide_render=False; bar.hide_render=False; [setattr(p,'hide_render',False) for p in plates]
if which=='curl': db_l.hide_render=False; db_r.hide_render=False
for i in range(FR):
    t=ease(i,FR); p=f'/tmp/fr/{os.environ.get('TAG','x')}_{which}_{i:02d}.png'
    if which=='bench': bench_frame(t,p)
    elif which=='curl': curl_frame(t,p)
    else: P.squat(arm,t); P.plant(arm); P.render(p)
