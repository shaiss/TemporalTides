# Nexus intro chamber assets (CC0 / authored)

All runtime assets are self-hosted under `public/assets/`. Poly Haven assets are [CC0](https://polyhaven.com/license).

| Asset | Source | License | Local path |
| --- | --- | --- | --- |
| Studio Small 09 HDRI (1k) | https://polyhaven.com/a/studio_small_09 | CC0 | `public/assets/hdri/studio_small_09_1k.hdr` |
| Concrete Floor Worn 001 (1k JPG maps) | https://polyhaven.com/a/concrete_floor_worn_001 | CC0 | `public/assets/pbr/floor/` |
| Concrete Wall 007 (1k JPG maps) | https://polyhaven.com/a/concrete_wall_007 | CC0 | `public/assets/pbr/wall/` |
| Marble 01 (1k JPG maps) | https://polyhaven.com/a/marble_01 | CC0 | `public/assets/pbr/dais/` |
| Gate arch + plinth GLB | Blender 4.0 script `tools/blender_export_models.py` | Same as repo (scratch foil) | `public/assets/models/gate_arch.glb` |
| Nexus clock shell GLB | `tools/blender_export_models.py` | Same as repo (scratch foil) | `public/assets/models/nexus_clock_shell.glb` |
| Central dais GLB | `tools/blender_export_models.py` | Same as repo (scratch foil) | `public/assets/models/central_dais.glb` |

Re-download Poly Haven files: `node tools/fetch-polyhaven.mjs`  
Re-export Blender GLBs: `blender --background --python tools/blender_export_models.py`