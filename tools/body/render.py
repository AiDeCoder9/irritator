import bpy, sys, os, mathutils, re
FBX="/home/claude/lluisv/z-anatomy-sample/Assets/Models/1.0 Models/MuscularSystem100.fbx"
OUT=sys.argv[sys.argv.index('--')+1]
os.makedirs(OUT,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=FBX)
SKIP=re.compile(r'bursa|fascia|septum|sheath|retinaculum|ligament|membrane|tendon sheath|synovial',re.I)
ms=[o for o in bpy.data.objects if o.type=='MESH' and not SKIP.search(o.name)]
for o in bpy.data.objects:
    if o not in ms: o.hide_render=True
sc=bpy.context.scene
sc.render.engine='BLENDER_WORKBENCH'
sh=sc.display.shading
sh.light='STUDIO'; sh.color_type='SINGLE'; sh.single_color=(0.62,0.62,0.66); sh.show_cavity=True; sh.cavity_type='BOTH'
sh.studio_light='rim.sl' if False else sh.studio_light
sc.render.film_transparent=True
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
sc.display.render_aa='8'
W,H=560,1400
sc.render.resolution_x=W; sc.render.resolution_y=H
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; cam.ortho_scale=1.9*H/H*1.0
co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
def view(name,front):
    co.location=(0,-4 if front else 4,0.85)
    co.rotation_euler=(1.5708,0,0 if front else 3.14159)
    cam.ortho_scale=1.95
    sc.render.filepath=f"{OUT}/{name}.png"
    bpy.ops.render.render(write_still=True)
view('all_front',True); view('all_back',False)
