# Live 3D exercise figure

`assets/models/figure_{male,female}.glb` are built in Blender (`pip install bpy`) by `build_glb.py`:
Quaternius Universal Base Characters (CC0; Superhero_Male/Female + Hair_Buzzed/Hair_Long glTF files, not stored here),
textures replaced by flat materials, props (bench, bars, dumbbells) parented to hand/neck bones, and one baked clip per exercise
(17 keyframes, start -> end). The app plays a clip by setting its time (`src/figure/Figure3D.tsx`) with the timing in `tempo.ts`.

    SEX=male python -I build_glb.py     # writes av/glb/figure_male.glb (edit OUT or the paths at the top of ual_pose.py)

To add an exercise: write a `*_pose(t)` function, `bake('<exercise-id>', fn)`, add its props and camera to `src/figure/figure3dAssets.ts`.
Needs a native build (expo-gl); the drawn figure is the fallback if the phone cannot start GL.
