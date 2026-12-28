# Local geometry

These study models derive from geometry published by Poly Haven under [CC0 1.0](https://polyhaven.com/license). No online loader or texture dependencies.

- `decoration-stone-garden-mossy-rock.glb` from [Rock Moss Set 01](https://polyhaven.com/a/rock_moss_set_01) by Kless Gyzen. R23–24 used the fourth mesh (339 triangles). R25 pairs the third and second meshes, welded and simplified to 388 triangles with 166 shared vertices, to match the two stones in the catalog. Original colours replaced with procedural moss and warm mineral vertex colours.
- Trial only, moved to `scripts/rendering/trials/furniture-park-bench.glb` after R23. The editor keeps its open slats. Trial from [Painted Wooden Bench](https://polyhaven.com/a/painted_wooden_bench) by Kirill Sannikov. Welded, recalculated shading and a wood and iron vertex palette, 630 triangles.

Both files use Y up, a single mesh, a single material and the original catalog placement bounds. The source GLTF geometry and images are not distributed separately.

R27 closes holes in both sources with a voxel remesh before decimation. The two shells share 176 vertices and 344 triangles in one draw. To regenerate, obtain the 1K glTF and binary buffer for Rock Moss Set 01 from Poly Haven. No image downloads are needed. From the repository root, in a fresh Blender 4.3.2 process run

```sh
blender -b -t 1 --python-exit-code 1 -P scripts/rendering/trials/garden-stones.py -- /path/to/rock_moss_set_01_1k.gltf
```

The source glTF SHA-256 is `c36675aca9c6b2be7785c2534cf413b03ec82a5a2a5407a2b1c0cdb0346c9727`. The companion `rock_moss_set_01.bin` SHA-256 is `de8360e6175879aaf02c171911069cf5f1852547f9ca7f10e440085dbcc3315e`. The script overwrites the preview stone and uses no game assets.
