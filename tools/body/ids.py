import bpy,sys,os,re
sys.path.insert(0,'/home/claude/mq')
from groups import *
OUT='/home/claude/mq/out'
MODE=sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath="/home/claude/lluisv/z-anatomy-sample/Assets/Models/1.0 Models/MuscularSystem100.fbx")
SKIP=re.compile(r'bursa|fascia|septum|sheath|retinaculum|ligament|membrane|synovial|cross section',re.I)
for o in bpy.data.objects:
    if o.type!='MESH': continue
    if SKIP.search(o.name): o.hide_render=True; continue
    g=group_of(o.name)
    zc=sum((o.matrix_world@__import__('mathutils').Vector(c)).z for c in o.bound_box)/8
    if g=='forearm' and zc<0.8: g=None
    if MODE=='B' and any(k in o.name.lower() for k in ('external abdominal oblique','latissimus','trapezius')): o.hide_render=True
    i=GROUPS.index(g)+1 if g else 0
    # unique colors on a coarse grid
    o.color=((i%4)/3.0,((i//4)%4)/3.0,(i//16)/3.0,1) if i else (0.05,0.05,0.05,1)
sc=bpy.context.scene
sc.render.engine='BLENDER_WORKBENCH'
sh=sc.display.shading; sh.light='FLAT'; sh.color_type='OBJECT'; sh.show_cavity=False; sh.show_shadows=False
sc.view_settings.view_transform='Standard'; sc.display_settings.display_device='sRGB'
sc.render.film_transparent=True; sc.display.render_aa='OFF'
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
sc.render.resolution_x=560; sc.render.resolution_y=1400
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=1.95
co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
for name,front in (('front',True),('back',False)):
    co.location=(0,-4 if front else 4,0.85); co.rotation_euler=(1.5708,0,0 if front else 3.14159)
    sc.render.filepath=f"{OUT}/id{MODE}_{name}.png"; bpy.ops.render.render(write_still=True)
