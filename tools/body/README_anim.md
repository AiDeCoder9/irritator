# Exercise frame sequences

`assets/anim/*.webp` are rendered with Blender (`pip install bpy`) from the Quaternius
Universal Animation Library wooden mannequin (CC0, `UAL1_Standard.fbx`).

    HP=0 TAG=w python -I ual_exercises.py 10 bench     (also: curl, squat)

Frames are cropped to 480x420 WebP and listed in `src/figure/animAssets.ts`.
Setting CHAR/HAIR env vars to a Quaternius Superhero glTF renders a realistic body instead (HP=-115 for the bench head tilt).
