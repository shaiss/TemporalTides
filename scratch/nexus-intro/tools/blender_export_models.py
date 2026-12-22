#!/usr/bin/env python3
"""Headless Blender: export gate arch + nexus clock shell GLBs for scratch/nexus-intro."""
import bpy
import math
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "assets", "models")
os.makedirs(OUT, exist_ok=True)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)


def export_gltf(name):
    path = os.path.join(OUT, name)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_materials="NONE",
    )
    print("wrote", path, os.path.getsize(path))


# —— Gate focal prop: arch frame + plinth steps (visual shell; membrane stays in code) ——
reset()
outer_hw, straight, depth = 3.05, 2.55, 0.7

bpy.ops.mesh.primitive_cube_add(size=1, location=(-outer_hw - 0.2, straight * 0.5, depth * 0.5))
jamb_l = bpy.context.active_object
jamb_l.scale = (0.5, straight + 0.5, depth)
bpy.ops.object.transform_apply(scale=True)

bpy.ops.mesh.primitive_cube_add(size=1, location=(outer_hw + 0.2, straight * 0.5, depth * 0.5))
jamb_r = bpy.context.active_object
jamb_r.scale = (0.5, straight + 0.5, depth)
bpy.ops.object.transform_apply(scale=True)

bpy.ops.mesh.primitive_torus_add(
    major_radius=outer_hw - 0.05,
    minor_radius=0.38,
    major_segments=96,
    minor_segments=20,
    location=(0, straight + outer_hw - 0.05, depth * 0.5),
)
arch = bpy.context.active_object
arch.rotation_euler = (math.pi / 2, 0, 0)
bpy.ops.object.transform_apply(rotation=True)

for w, h, d, y in [(outer_hw * 2 + 1.2, 0.16, 2.0, 0.08), (outer_hw * 2 + 0.4, 0.14, 1.4, 0.23)]:
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, y, 0.25))
    step = bpy.context.active_object
    step.scale = (w, h, d)
    bpy.ops.object.transform_apply(scale=True)

bpy.ops.object.select_all(action="SELECT")
export_gltf("gate_arch.glb")

# —— Clock housing (back + bezel + cap) ——
reset()
bpy.ops.mesh.primitive_cylinder_add(radius=0.9, depth=0.14, vertices=64, location=(0, 0, 0))
back = bpy.context.active_object
back.rotation_euler = (math.pi / 2, 0, 0)
bpy.ops.object.transform_apply(rotation=True)

bpy.ops.mesh.primitive_torus_add(
    major_radius=0.84,
    minor_radius=0.08,
    major_segments=96,
    minor_segments=18,
    location=(0, 0, 0.075),
)
bezel = bpy.context.active_object
bezel.rotation_euler = (math.pi / 2, 0, 0)
bpy.ops.object.transform_apply(rotation=True)

bpy.ops.mesh.primitive_cylinder_add(radius=0.055, depth=0.05, vertices=20, location=(0, 0, 0.13))
cap = bpy.context.active_object
cap.rotation_euler = (math.pi / 2, 0, 0)
bpy.ops.object.transform_apply(rotation=True)

bpy.ops.object.select_all(action="SELECT")
export_gltf("nexus_clock_shell.glb")

# —— Central dais in front of gate ——
reset()
bpy.ops.mesh.primitive_cylinder_add(radius=2.85, depth=0.07, vertices=96, location=(0, 0, 0.035))
bpy.ops.mesh.primitive_torus_add(
    major_radius=2.78,
    minor_radius=0.055,
    major_segments=128,
    minor_segments=12,
    location=(0, 0, 0.085),
)
ring = bpy.context.active_object
ring.rotation_euler = (math.pi / 2, 0, 0)
bpy.ops.object.transform_apply(rotation=True)
bpy.ops.object.select_all(action="SELECT")
export_gltf("central_dais.glb")