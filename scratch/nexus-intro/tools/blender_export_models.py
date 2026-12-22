#!/usr/bin/env python3
"""
Headless Blender: export gate arch + nexus clock shell GLBs (Z-up authoring).

glTF export maps Blender (X, Y, Z) → Three.js (X, Z, −Y). Helpers place geometry
in the same local space as gate.js / clocks.js (Y-up, gate group origin).
"""
import bpy
import bmesh
import math
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "public", "assets", "models")
os.makedirs(OUT, exist_ok=True)

# gate.js / LAYOUT.gate
OUTER_HW, INNER_HW, STRAIGHT, DEPTH = 3.05, 2.2, 2.55, 0.7
BEVEL_SIZE = 0.07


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
    """Three.js (x, y, z) → Blender location."""
    return (tx, -tz, ty)


def tscale(sx, sy, sz):
    """Axis-aligned scale in Three space → Blender scale."""
    return (sx, sz, sy)


def arch_outline_xy(half_w, straight, arc_segments=64):
    """gate.js archShape points in Three XY (x horizontal, y vertical)."""
    pts = [(-half_w, 0.0)]
    pts.append((-half_w, straight))
    for i in range(arc_segments + 1):
        t = i / arc_segments
        ang = math.pi * (1.0 - t)
        pts.append((math.cos(ang) * half_w, straight + math.sin(ang) * half_w))
    pts.append((half_w, 0.0))
    return pts


def add_box_three(tx, ty, tz, sx, sy, sz):
    bpy.ops.mesh.primitive_cube_add(size=1, location=tloc(tx, ty, tz))
    obj = bpy.context.active_object
    obj.scale = tscale(sx, sy, sz)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return obj


def add_hollow_arch_extrude():
    """Hollow arch ring + jambs profile extruded along Three +Z (Blender −Y)."""
    bm = bmesh.new()
    outer = arch_outline_xy(OUTER_HW, STRAIGHT)
    inner = list(reversed(arch_outline_xy(INNER_HW, STRAIGHT)))
    # Profile in Blender XZ (Three XY). Start at y=+DEPTH/2 so extrusion to y=−DEPTH/2
    # matches gate.js archGeo.translate(0, 0, -depth/2) → Three Z ∈ [−DEPTH/2, +DEPTH/2].
    y0 = DEPTH / 2
    vo = [bm.verts.new((x, y0, z)) for x, z in outer]
    vi = [bm.verts.new((x, y0, z)) for x, z in inner]
    bm.faces.new(vo + vi)

    ret = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
    extruded = [e for e in ret["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=extruded, vec=(0.0, -DEPTH, 0.0))

    # Light bevel on exposed edges (matches ExtrudeGeometry bevel ~0.07).
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=BEVEL_SIZE, segments=2, affect="EDGES")

    mesh = bpy.data.meshes.new("GateArchFrame")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("GateArchFrame", mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    return obj


def clock_face_torus(location_three, major_r, minor_r, segments_major=96, segments_minor=18):
    """Torus ring in Three XY (bezel facing +Z); Blender needs 90° X vs floor ring."""
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r,
        minor_radius=minor_r,
        major_segments=segments_major,
        minor_segments=segments_minor,
        location=tloc(*location_three),
    )
    obj = bpy.context.active_object
    obj.rotation_euler = (math.pi / 2, 0, 0)
    bpy.ops.object.transform_apply(rotation=True)
    return obj


# —— Gate: hollow arch frame + plinth steps ——
reset()
add_hollow_arch_extrude()
for w, h, d, y in [
    (OUTER_HW * 2 + 1.2, 0.16, 2.0, 0.08),
    (OUTER_HW * 2 + 0.4, 0.14, 1.4, 0.23),
]:
    add_box_three(0, y, 0.25, w, h, d)
bpy.ops.object.select_all(action="SELECT")
export_gltf("gate_arch.glb")

# —— Clock shell (face normal +Three Z) ——
reset()
bpy.ops.mesh.primitive_cylinder_add(radius=0.9, depth=0.14, vertices=64, location=(0, 0, 0))
back = bpy.context.active_object
back.name = "ClockBack"
back.rotation_euler = (math.pi / 2, 0, 0)
bpy.ops.object.transform_apply(rotation=True)

clock_face_torus((0, 0, 0.075), 0.84, 0.08)
bpy.context.active_object.name = "ClockBezel"

bpy.ops.mesh.primitive_cylinder_add(radius=0.055, depth=0.05, vertices=20, location=tloc(0, 0, 0.13))
cap = bpy.context.active_object
cap.name = "ClockCap"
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
bpy.context.active_object.name = "DaisDisk"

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