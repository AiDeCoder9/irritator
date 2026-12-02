import bpy, math, os
from mathutils import Vector, Quaternion
CH={'pelvis':'spine_01','spine_01':'spine_02','spine_02':'spine_03','spine_03':'neck_01','neck_01':'Head',
 'thigh_l':'calf_l','calf_l':'foot_l','foot_l':'ball_l','thigh_r':'calf_r','calf_r':'foot_r','foot_r':'ball_r',
 'clavicle_l':'upperarm_l','upperarm_l':'lowerarm_l','lowerarm_l':'hand_l',
 'clavicle_r':'upperarm_r','upperarm_r':'lowerarm_r','lowerarm_r':'hand_r'}
def setup(w=600,h=800,scale=2.4):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    import os
    ch=os.environ.get('CHAR')
    if ch:
        D='/home/claude/deepak-negi11/clario/apps/web/public/assets/3d/quaternius/'
        bpy.ops.import_scene.gltf(filepath=D+ch+'.gltf')
        hr=os.environ.get('HAIR')
        if hr: bpy.ops.import_scene.gltf(filepath=D+hr+'.gltf')
        for o in list(bpy.data.objects):
            if o.name.startswith('Icosphere'): bpy.data.objects.remove(o)
        try:
            import numpy as np
            for im in bpy.data.images:
                if im.name.startswith('T_Hair'):
                    a=np.empty(len(im.pixels),dtype=np.float32); im.pixels.foreach_get(a)
                    a=a.reshape(-1,4); a[:,0]*=0.32; a[:,1]*=0.2; a[:,2]*=0.12
                    im.pixels.foreach_set(a.ravel()); im.update()
        except Exception as e: print('hair tint fail',e)
        A=[o for o in bpy.data.objects if o.type=='ARMATURE']
        if hr:
            hair=[o for o in bpy.data.objects if o.name.startswith('Hair')]
            main=[a for a in A if len(a.data.bones)>10][0]
            hair=[q for q in hair if q.type=='MESH']
            for hh_ in hair:
                m=hh_.matrix_world.copy(); hh_.parent=main; hh_.parent_type='BONE'; hh_.parent_bone='Head'
                hh_.matrix_world=m
    else:
        bpy.ops.import_scene.fbx(filepath='/home/claude/iafahim/ual/UAL1_Standard.fbx')
    arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
    bpy.context.view_layer.objects.active=arm
    if arm.animation_data: arm.animation_data.action=None
    sc=bpy.context.scene; sc.frame_set(1)
    sc.render.engine='BLENDER_WORKBENCH'
    sc.display.shading.light='STUDIO'; sc.display.shading.color_type='TEXTURE' if os.environ.get('CHAR') else 'MATERIAL'
    sc.render.resolution_x=w; sc.render.resolution_y=h; sc.render.film_transparent=True
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera=cam
    cam.data.type='ORTHO'; cam.data.ortho_scale=scale
    cam.location=(6,0,0.9); cam.rotation_euler=(math.pi/2,0,math.pi/2)
    return arm
def head(arm,n): return arm.matrix_world@arm.pose.bones[n].head
def aim(arm,n,target):
    pb=arm.pose.bones[n]; cur=(head(arm,CH[n])-head(arm,n)).normalized()
    q=cur.rotation_difference(Vector(target).normalized())
    M=arm.matrix_world; Mi=M.inverted()
    h=pb.head.copy()
    from mathutils import Matrix
    R=(Mi.to_3x3()@q.to_matrix()@M.to_3x3()).to_4x4()
    T=Matrix.Translation(h)
    pb.matrix=T@R@T.inverted()@pb.matrix
    bpy.context.view_layer.update()
def reset(arm):
    for pb in arm.pose.bones: pb.rotation_mode='QUATERNION'; pb.rotation_quaternion=(1,0,0,0); pb.location=(0,0,0)
    bpy.context.view_layer.update()
FOOT=None
def squat(arm,t):
    global FOOT
    reset(arm)
    arm.location=(0,0,0); bpy.context.view_layer.update()
    if FOOT is None:
        FOOT=(head(arm,'ball_l')-head(arm,'foot_l')).normalized()
        FOOT0=head(arm,'foot_l').copy(); globals()['FOOT0']=FOOT0
    lean=0.35*t
    a=math.radians
    sp=(0,math.sin(lean),math.cos(lean))
    # pelvis move: hips back & down
    for n in ['spine_01','spine_02','spine_03','neck_01']: pass
    th=(0,math.cos(a(90-75*t)) if False else 0,0)
    # thigh dir: from straight down to forward-down
    ang=a(75*t)          # thigh angle from vertical, forward
    thigh=(0,math.sin(ang),-math.cos(ang))
    sh=a(40*t)           # shin angle from vertical, knee forward -> shin goes back-down
    shin=(0,-math.sin(sh),-math.cos(sh))
    for s in 'lr':
        aim(arm,'thigh_'+s,thigh); aim(arm,'calf_'+s,shin)
        aim(arm,'foot_'+s,FOOT)
    # lower pelvis so heel stays planted
    root=arm.pose.bones['pelvis']
    L1=0.0
    for n in ['spine_01','spine_02','spine_03']: aim(arm,n,sp)
    for s in 'lr':
        aim(arm,'upperarm_'+s,((1 if s=='l' else -1)*0.12,0.3+0.7*t,-0.95+0.95*t))
        aim(arm,'lowerarm_'+s,((1 if s=='l' else -1)*0.1,0.3+0.7*t,-0.95+0.95*t))
def plant(arm):
    d=FOOT0-head(arm,'foot_l'); arm.location=(0,d.y,d.z); bpy.context.view_layer.update()
def render(path):
    bpy.context.scene.render.filepath=path; bpy.ops.render.render(write_still=True)
