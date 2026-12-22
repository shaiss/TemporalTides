#!/usr/bin/env python3
"""
Headless Blender: export gate arch + nexus clock shell GLBs (Z-up authoring).

glTF export maps Blender (X, Y, Z) → Three.js (X, Z, −Y). Helpers below place
geometry using the same local space as gate.js / clocks.js (Y-up, gate group origin).
"""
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


def tloc(tx, ty, tz):
    """Three.js (x, y, z) → Blender location (Z-up, glTF exporter)."""
    return (tx, -tz, ty)


def tscale(sx, sy, sz):
    """Axis-aligned scale in Three space → Blender scale."""
    return (sx, sz, sy)


def add_box_three(tx, ty, tz, sx, sy, sz):
    bpy.ops.mesh.primitive_cube_add(size=1, location=tloc(tx, ty, tz))
    obj = bpy.context.active_object
    obj.scale = tscale(sx, sy, sz)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return obj


# —— Gate (matches LAYOUT.gate + procedural boxes in gate.js) ——
reset()
outer_hw, straight, depth = 3.05, 2.55, 0.7

add_box_three(-(outer_hw + 0.2), straight * 0.5, depth * 0.5, 0.5, straight + 0.5, depth)
add_box_three(outer_hw + 0.2, straight * 0.5, depth * 0.5, 0.5, straight + 0.5, depth)
# Lintel block (curved extruded arch stays procedural in gate.js for exact membrane fit).
add_box_three(0, straight + outer_hw * 0.42, depth * 0.5, outer_hw * 2 + 0.6, outer_hw * 0.75, depth)

for w, h, d, y in [(outer_hw * 2 + 1.2, 0.16, 2.0, 0.08), (outer_hw * 2 + 0.4, 0.14, 1.4, 0.23)]:
    add_box_three(0, y, 0.25, w, h, d)

bpy.ops.object.select_all(action="SELECT")
export_gltf("gate_arch.glb")

# —— Clock shell (face in Three XY, thickness along +Z) ——
reset()

# Cylinder axis along Blender +Y → exported disk normal ≈ +Three Z.
bpy.ops.mesh.primitive_cylinder_add(radius=0.9, depth=0.14, vertices=64, location=(0, 0, 0))
back = bpy.context.active_object
back.rotation_euler = (math.pi / 2, 0, 0)
bpy.ops.object.transform_apply(rotation=True)

bpy.ops.mesh.primitive_torus_add(
    major_radius=0.84,
    minor_radius=0.08,
    major_segments=96,
    minor_segments=18,
    location=tloc(0, 0, 0.075),
)

bpy.ops.mesh.primitive_cylinder_add(radius=0.055, depth=0.05, vertices=20, location=tloc(0, 0, 0.13))
cap = bpy.context.active_object
cap.rotation_euler = (math.pi / 2, 0, 0)
bpy.ops.object.transform_apply(rotation=True)

bpy.ops.object.select_all(action="SELECT")
export_gltf("nexus_clock_shell.glb")

# —— Central dais: disk + rim flat on Three XZ floor ——
reset()

bpy.ops.mesh.primitive_cylinder_add(
    radius=2.85,
    depth=0.07,
    vertices=96,
    location=tloc(0, 0.035, 0),
)
disk = bpy.context.active_object
disk.name = "DaisDisk"

# Default torus in Blender XY = horizontal ring on floor after export (no extra rotation).
bpy.ops.mesh.primitive_torus_add(
    major_radius=2.78,
    minor_radius=0.055,
    major_segments=128,
    minor_segments=12,
    location=tloc(0, 0.085, 0),
)
bpy.context.active_object.name = "DaisRing"

bpy.ops.object.select_all(action="SELECT")
export_gltf("central_dais.glb")