# Old 3D exercise figure (removed)

These Blender scripts (`build_glb.py`, `rig.py`, `ual_pose.py`, `bench_anim.py` and the helpers) built the animated 3D figure
that the app used to play. The app no longer uses it: the figure code (`src/figure3d/`, the drawn poses) and the `expo-gl` and
`three` packages were removed in Batch 5, and exercise pages now play bundled MP4 clips (`assets/clips`, `src/clipMap.ts`).
The models those scripts wrote (`assets/models/*.glb`) are not in the repo.

The scripts are kept only for reference. They are not part of the build.
