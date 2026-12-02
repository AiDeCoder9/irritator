# Exercise frame sequences

`assets/anim/*.webp` are rendered with Blender (`pip install bpy`) from the Quaternius
Universal Base Characters (CC0): `Superhero_Male.gltf` and `Superhero_Female.gltf`
plus `Hair_Buzzed` / `Hair_Long`. The mannequin-only variant uses UAL1_Standard.fbx.

    CHAR=Superhero_Male HAIR=Hair_Buzzed TAG=m HP=-115 python -I ual_exercises.py 10 bench
    (also: curl, squat; female: CHAR=Superhero_Female HAIR=Hair_Long TAG=f)

The scripts expect the glTF files at the path set in `ual_pose.py` (edit `D`). They then get
cropped to 480x420 WebP and listed in `src/figure/animAssets.ts`.
