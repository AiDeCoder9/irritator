import sys; sys.path.insert(0,'/home/claude/mq')
from rig import *
OUT=sys.argv[sys.argv.index('--')+1]; os.makedirs(OUT,exist_ok=True)
b=Body()
def norm(v): v=np.array(v,float); return v/np.linalg.norm(v)
# lying: rotate about X by -90 around pelvis
P0=V(0,.03,.95)
G=T(P0)@rotx(-90)@T(-P0)
def aims(top):
    a={'torso':(0,1,0),'pelvis':(0,1,0)}
    # legs: knees up, shins down
    for s in 'LR':
        a['thigh'+s]=norm((0.10*(1 if s=='L' else -1),-1.0,0.0)); a['shin'+s]=norm((0.0,-0.12,-1.0)); a['foot'+s]=norm((0,-1,-0.05))
    return a
def arm(top):
    a={}
    for s,sg in (('L',1),('R',-1)):
        lo={'u':(0.80*sg,-0.30,-0.50),'f':(0,0,1),'h':(0,0.15,1)}; hi={'u':(0,0,1),'f':(0,0.02,1),'h':(0,0.15,1)}
        mix=lambda k: norm(np.array(lo[k])*(1-top)+np.array(hi[k])*top)
        a['uarm'+s]=mix('u'); a['farm'+s]=mix('f'); a['hand'+s]=mix('h')
    return a
def build(top):
    A=aims(top); A.update(arm(top)); return A
sc=bpy.context.scene
sc.render.engine='BLENDER_WORKBENCH'
sh=sc.display.shading; sh.light='STUDIO'; sh.color_type='OBJECT'; sh.show_cavity=True; sh.cavity_type='BOTH'
sc.render.film_transparent=True; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
sc.display.render_aa='8'; sc.render.resolution_x=720; sc.render.resolution_y=480
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=2.35
co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
yaw=math.radians(0); el=math.radians(8); d=6
cx=d*math.cos(el)*math.cos(yaw); cy=d*math.cos(el)*math.sin(yaw); cz=d*math.sin(el)
co.location=(cx,cy+0.35,cz+0.62)
co.rotation_euler=(math.radians(90)-el,0,math.radians(90)+yaw)
def prop(kind,loc,size,col,rot=(0,0,0)):
    if kind=='box': bpy.ops.mesh.primitive_cube_add(location=loc); o=bpy.context.active_object; o.scale=size
    else: bpy.ops.mesh.primitive_cylinder_add(location=loc,radius=size[0],depth=size[1],vertices=48); o=bpy.context.active_object
    o.rotation_euler=rot; o.color=col; return o
made=[]
N=8
for fi in range(N):
    tt=fi/(N-1); name=f'bench_{fi}'; top=tt
    for o in made: bpy.data.objects.remove(o)
    made=[]
    A=build(top)
    M=pose_matrices(G,A)
    heel=min((M['footL']@np.append(BONES['footL'][0],1))[2],(M['footL']@np.append(BONES['footL'][1],1))[2])
    lift=-(heel-0.03)
    G2=T(V(0,0,lift))@G
    M=b.apply(G2,A)
    # props: bench under back, bar at hands
    hL=(M['handL']@np.append(BONES['handL'][0],1))[:3]; hR=(M['handR']@np.append(BONES['handR'][0],1))[:3]
    c=(hL+hR)/2+np.array([0,0,0.055])
    made.append(prop('cyl',tuple(c),(0.014,2.2),(0.8,0.8,0.84,1),(0,math.pi/2,0)))
    for sx in (-1,):
        made.append(prop('cyl',(c[0]+sx*0.95,c[1],c[2]),(0.225,0.06),(0.95,0.78,0.05,1),(0,math.pi/2,0)))
    zt=0.95+lift-0.10
    made.append(prop('box',(0,0.55,zt-0.04),(0.16,0.6,0.04),(0.34,0.34,0.38,1)))
    for yy in (0.02,1.05): made.append(prop('box',(0,yy,(zt-0.08)/2),(0.14,0.02,(zt-0.08)/2),(0.34,0.34,0.38,1)))
    sc.render.filepath=f"{OUT}/{name}.png"; bpy.ops.render.render(write_still=True)
    print("LIFT",lift,"BAR",c)
for o,inv,names in b.objs:
    if names[0]=='torso' and len(names)>2:
        mw=np.array(o.matrix_world); co=np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get('co',co); P=co.reshape(-1,3)@mw[:3,:3].T+mw[:3,3]
        if P[:,2].max()>0.9 and abs(P[:,0].mean())>.1 and P[:,1].mean()<0.2: print("OBJ",o.name,P.mean(0).round(2),P[:,2].max().round(2))
