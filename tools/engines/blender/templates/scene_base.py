"""Kinetica Studio — reusable Blender scene helpers (Blender 4.1+, Python API, headless-safe).

Usage inside a scene script:

    import os, sys
    sys.path.insert(0, os.environ.get("STUDIO_BLENDER_LIB", "<repo>/engines/blender/templates"))
    from scene_base import *

    args, settings = parse_scene_args()
    scene = setup_scene(args)
    ... build geometry, materials, animation ...
    finish_scene(args)   # saves the .blend when --blend-out / --prepare-only is passed

The render adapter invokes scripts with `blender -b --factory-startup --python scene.py -- ...`.
It first generates a .blend, then renders frame chunks from it with `-s/-e/-a`.
"""
from __future__ import annotations

import argparse
import json
import math
import os
import sys

import bpy
from mathutils import Vector


# --------------------------------------------------------------------------- args / scene

def parse_scene_args(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    if "--" in argv:
        argv = argv[argv.index("--") + 1 :]
    parser = argparse.ArgumentParser(description="Kinetica Blender scene")
    parser.add_argument("--prepare-only", action="store_true")
    parser.add_argument("--blend-out", default="")
    parser.add_argument("--width", type=int, default=1920)
    parser.add_argument("--height", type=int, default=1080)
    parser.add_argument("--fps", type=int, default=30)
    parser.add_argument("--duration-frames", type=int, default=90)
    parser.add_argument("--scene-id", default="scene")
    parser.add_argument("--project-dir", default="")
    parser.add_argument("--settings-json", default="{}")
    args = parser.parse_args(argv)
    try:
        settings = json.loads(args.settings_json or "{}")
    except json.JSONDecodeError:
        settings = {}
    if not args.blend_out and args.prepare_only:
        args.blend_out = os.path.abspath(f"{args.scene_id}.blend")
    return args, settings


def clear_scene(keep_world=True):
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for item in list(block):
            if item.users == 0:
                block.remove(item)
    if not keep_world:
        bpy.context.scene.world = None


def setup_scene(args, engine=None, samples=None):
    """Configure resolution, fps, frame range and render engine. Returns the scene."""
    settings = {}
    try:
        settings = json.loads(args.settings_json or "{}")
    except Exception:
        pass
    scene = bpy.context.scene
    clear_scene()
    engine = engine or settings.get("engine", "BLENDER_EEVEE")
    if engine not in ("BLENDER_EEVEE", "CYCLES", "BLENDER_WORKBENCH"):
        engine = "BLENDER_EEVEE"
    scene.render.engine = engine
    samples = int(samples if samples is not None else settings.get("samples", 32))

    r = scene.render
    r.resolution_x = int(args.width)
    r.resolution_y = int(args.height)
    r.resolution_percentage = 100
    r.pixel_aspect_x = 1.0
    r.pixel_aspect_y = 1.0
    r.fps = int(args.fps)
    r.fps_base = 1.0
    scene.frame_start = 1
    scene.frame_end = int(args.duration_frames)
    scene.frame_set(1)
    r.image_settings.file_format = "PNG"
    r.image_settings.color_mode = "RGB"
    r.image_settings.compression = 15
    r.use_file_extension = True
    r.film_transparent = bool(settings.get("filmTransparent", False))
    r.use_motion_blur = bool(settings.get("motionBlur", False))

    if engine == "BLENDER_EEVEE":
        ee = scene.eevee
        for attr, value in (
            ("taa_render_samples", max(8, samples)),
            ("use_gtao", True),
            ("gtao_distance", 0.6),
            ("use_ssr", True),
            ("use_ssr_refraction", True),
            ("use_ssr_halfres", False),
            ("use_bloom", bool(settings.get("bloom", True))),
            ("bloom_intensity", float(settings.get("bloomIntensity", 0.08))),
            ("bloom_threshold", float(settings.get("bloomThreshold", 1.0))),
            ("bloom_knee", 0.5),
            ("bloom_radius", 5.5),
            ("use_motion_blur", False),
        ):
            if hasattr(ee, attr):
                try:
                    setattr(ee, attr, value)
                except Exception:
                    pass
    elif engine == "CYCLES":
        cy = scene.cycles
        cy.samples = max(1, samples)
        cy.use_denoising = bool(settings.get("denoise", True))
        cy.device = settings.get("device", "CPU")
        cy.max_bounces = int(settings.get("maxBounces", 6))
    elif engine == "BLENDER_WORKBENCH":
        try:
            scene.display.shading.light = "STUDIO"
            scene.display.shading.color_type = "MATERIAL"
            scene.display.shading.show_shadows = True
            scene.display.shading.show_cavity = True
        except Exception:
            pass

    try:
        scene.view_settings.view_transform = settings.get("viewTransform", "AgX")
        scene.view_settings.look = settings.get("look", "AgX - Medium High Contrast")
    except Exception:
        pass
    return scene


def finish_scene(args, settings=None):
    """Save the generated .blend project if requested. Prints a machine-readable marker."""
    if args.prepare_only or args.blend_out:
        out = args.blend_out or os.path.join(args.project_dir or ".", "source", "blender", "generated", f"{args.scene_id}.blend")
        out = os.path.abspath(out)
        os.makedirs(os.path.dirname(out), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=out)
        print(f"STUDIO_BLEND_SAVED {out}")
        return out
    return None


# --------------------------------------------------------------------------- color / materials

def srgb_to_linear(c):
    c = max(0.0, min(1.0, c))
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgba(value, alpha=1.0):
    """Accept '#RRGGBB' / 'RRGGBB' (sRGB hex) or an (r,g,b[,a]) tuple; return linear RGBA."""
    if isinstance(value, (tuple, list)):
        vals = list(value) + [alpha]
        return tuple(vals[:4])
    h = str(value).strip().lstrip("#")
    if len(h) == 3:
        h = "".join(ch * 2 for ch in h)
    if len(h) != 6:
        return (0.5, 0.5, 0.5, alpha)
    r, g, b = (int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), alpha)


def set_world_color(color="#0B0F17", strength=1.0):
    world = bpy.context.scene.world
    if world is None:
        world = bpy.data.worlds.new("World")
        bpy.context.scene.world = world
    world.use_nodes = True
    bg = next((n for n in world.node_tree.nodes if n.type == "BACKGROUND"), None)
    if bg is None:
        bg = world.node_tree.nodes.new("ShaderNodeBackground")
        out = world.node_tree.nodes.get("World Output") or world.node_tree.nodes.new("ShaderNodeOutputWorld")
        world.node_tree.links.new(bg.outputs[0], out.inputs[0])
    bg.inputs[0].default_value = hex_rgba(color)
    bg.inputs[1].default_value = float(strength)
    return world


def _set_input(bsdf, name, value):
    sock = bsdf.inputs.get(name)
    if sock is not None:
        try:
            sock.default_value = value
        except Exception:
            pass


def make_material(
    name,
    base_color="#FFFFFF",
    metallic=0.0,
    roughness=0.4,
    emission=None,
    emission_strength=0.0,
    alpha=1.0,
    transmission=0.0,
    ior=1.45,
    coat=0.0,
    screen_refraction=False,
    coat_roughness=0.03,
):
    """Create a Principled BSDF material. Colors are sRGB hex strings."""
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = next((n for n in nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        bsdf = nodes.new("ShaderNodeBsdfPrincipled")
        out = nodes.get("Material Output") or nodes.new("ShaderNodeOutputMaterial")
        mat.node_tree.links.new(bsdf.outputs[0], out.inputs[0])
    _set_input(bsdf, "Base Color", hex_rgba(base_color, alpha))
    _set_input(bsdf, "Metallic", float(metallic))
    _set_input(bsdf, "Roughness", float(roughness))
    _set_input(bsdf, "IOR", float(ior))
    _set_input(bsdf, "Alpha", float(alpha))
    _set_input(bsdf, "Transmission Weight", float(transmission))
    _set_input(bsdf, "Transmission", float(transmission))  # Blender < 4.0 name
    _set_input(bsdf, "Coat Weight", float(coat))
    _set_input(bsdf, "Coat Roughness", float(coat_roughness))
    if emission is not None:
        _set_input(bsdf, "Emission Color", hex_rgba(emission))
        _set_input(bsdf, "Emission", hex_rgba(emission))
        _set_input(bsdf, "Emission Strength", float(emission_strength))
    for attr, value in (
        ("use_screen_refraction", bool(screen_refraction)),
        ("use_raytrace_refraction", bool(screen_refraction)),
        ("show_transparent_back", alpha >= 1.0),
    ):
        if hasattr(mat, attr):
            try:
                setattr(mat, attr, value)
            except Exception:
                pass
    try:
        mat.diffuse_color = hex_rgba(base_color, alpha)
    except Exception:
        pass
    if transmission > 0.0 or alpha < 1.0:
        try:
            mat.blend_method = "BLEND" if alpha < 1.0 else "OPAQUE"
            mat.use_backface_culling = False
        except Exception:
            pass
    return mat


def make_glass_material(name, color="#BFE3FF", roughness=0.03, transmission=1.0, ior=1.45, tint_alpha=0.35):
    """Glass-style dielectric. In EEVEE uses screen-space refraction; appears crisp with strong lighting."""
    return make_material(
        name,
        base_color=color,
        metallic=0.0,
        roughness=roughness,
        transmission=transmission,
        ior=ior,
        coat=0.6,
        screen_refraction=True,
        alpha=1.0,
    )


def make_metal_material(name, color="#C9D4E6", roughness=0.18):
    return make_material(name, base_color=color, metallic=1.0, roughness=roughness)


def make_emissive_material(name, color="#4D8DFF", strength=6.0):
    return make_material(name, base_color=color, metallic=0.0, roughness=0.4, emission=color, emission_strength=strength)


def assign_material(obj, material):
    if obj.data is not None and hasattr(obj.data, "materials"):
        obj.data.materials.clear()
        obj.data.materials.append(material)
    return obj


# --------------------------------------------------------------------------- geometry helpers

def add_mesh(kind, name, material=None, location=(0, 0, 0), rotation=(0, 0, 0), scale=(1, 1, 1), **kwargs):
    """Add a primitive mesh. kind: uv_sphere | ico_sphere | torus | cube | cylinder | cone | plane | monkey."""
    fn = {
        "uv_sphere": bpy.ops.mesh.primitive_uv_sphere_add,
        "ico_sphere": bpy.ops.mesh.primitive_ico_sphere_add,
        "torus": bpy.ops.mesh.primitive_torus_add,
        "cube": bpy.ops.mesh.primitive_cube_add,
        "cylinder": bpy.ops.mesh.primitive_cylinder_add,
        "cone": bpy.ops.mesh.primitive_cone_add,
        "plane": bpy.ops.mesh.primitive_plane_add,
        "monkey": bpy.ops.mesh.primitive_monkey_add,
    }[kind]
    fn(location=location, rotation=rotation, **kwargs)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    if material is not None:
        assign_material(obj, material)
    if kind in ("uv_sphere", "ico_sphere", "monkey", "torus"):
        for poly in obj.data.polygons:
            poly.use_smooth = True
    return obj


def add_cube(name, size=1.0, material=None, location=(0, 0, 0), rotation=(0, 0, 0), scale=(1, 1, 1)):
    return add_mesh("cube", name, material=material, location=location, rotation=rotation, scale=scale, size=size)


def add_sphere(name, radius=1.0, material=None, location=(0, 0, 0), scale=(1, 1, 1), segments=48, rings=24):
    return add_mesh("uv_sphere", name, material=material, location=location, scale=scale, radius=radius, segments=segments, ring_count=rings)


def add_torus(name, major_radius=1.0, minor_radius=0.25, material=None, location=(0, 0, 0), rotation=(0, 0, 0), major_segments=64, minor_segments=16, scale=(1, 1, 1)):
    return add_mesh(
        "torus",
        name,
        material=material,
        location=location,
        rotation=rotation,
        scale=scale,
        major_radius=major_radius,
        minor_radius=minor_radius,
        major_segments=major_segments,
        minor_segments=minor_segments,
    )


def add_cylinder(name, radius=1.0, depth=1.0, material=None, location=(0, 0, 0), rotation=(0, 0, 0), vertices=48, scale=(1, 1, 1)):
    return add_mesh("cylinder", name, material=material, location=location, rotation=rotation, scale=scale, radius=radius, depth=depth, vertices=vertices)


def add_bevel(obj, width=0.02, segments=3, angle_limit=30.0, harden_normals=True):
    """Add a Bevel modifier so hard edges catch light (avoids the bare CG-primitive look)."""
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = float(width)
    mod.segments = int(segments)
    mod.limit_method = "ANGLE"
    mod.angle_limit = math.radians(float(angle_limit))
    for attr, value in (("harden_normals", bool(harden_normals)), ("miter_outer", "MITER_ARC")):
        if hasattr(mod, attr):
            try:
                setattr(mod, attr, value)
            except Exception:
                pass
    return obj


def add_text(
    body,
    name="Text",
    size=1.0,
    extrude=0.08,
    bevel_depth=0.012,
    bevel_resolution=3,
    material=None,
    location=(0, 0, 0),
    rotation=(math.radians(90), 0, 0),
    font_path=None,
    align_x="CENTER",
    align_y="CENTER",
    letter_spacing=1.0,
    line_spacing=1.0,
):
    curve = bpy.data.curves.new(name=name, type="FONT")
    curve.body = body
    curve.size = float(size)
    curve.extrude = float(extrude)
    curve.bevel_depth = float(bevel_depth)
    curve.bevel_resolution = int(bevel_resolution)
    curve.align_x = align_x
    curve.align_y = align_y
    curve.space_character = float(letter_spacing)
    curve.space_line = float(line_spacing)
    font_candidates = [font_path] if font_path else []
    font_candidates += [
        r"C:\Windows\Fonts\segoeuib.ttf",
        r"C:\Windows\Fonts\arialbd.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    for candidate in font_candidates:
        if candidate and os.path.exists(candidate):
            try:
                curve.font = bpy.data.fonts.load(candidate, check_existing=True)
                break
            except Exception:
                pass
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = rotation
    if material is not None:
        assign_material(obj, material)
    return obj


# --------------------------------------------------------------------------- lights / camera

def look_at(obj, target=(0, 0, 0)):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return obj


def add_area_light(name, location, target=(0, 0, 0), energy=800.0, color="#FFFFFF", size=4.0, shape="DISK"):
    light = bpy.data.lights.new(name=name, type="AREA")
    light.energy = float(energy)
    light.color = hex_rgba(color)[:3]
    light.shape = shape
    try:
        light.size = float(size)
    except Exception:
        pass
    obj = bpy.data.objects.new(name, light)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    look_at(obj, target)
    return obj


def add_point_light(name, location, energy=300.0, color="#FFFFFF", radius=0.5):
    light = bpy.data.lights.new(name=name, type="POINT")
    light.energy = float(energy)
    light.color = hex_rgba(color)[:3]
    light.shadow_soft_size = float(radius)
    obj = bpy.data.objects.new(name, light)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    return obj


def add_spot_light(name, location, target=(0, 0, 0), energy=1200.0, color="#FFFFFF", angle=math.radians(45), blend=0.4):
    light = bpy.data.lights.new(name=name, type="SPOT")
    light.energy = float(energy)
    light.color = hex_rgba(color)[:3]
    light.spot_size = float(angle)
    light.spot_blend = float(blend)
    obj = bpy.data.objects.new(name, light)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    look_at(obj, target)
    return obj


def add_camera(name="Camera", location=(0, -8, 2), target=(0, 0, 0), lens=50.0, sensor_width=36.0, dof_object=None, fstop=2.8):
    cam = bpy.data.cameras.new(name)
    cam.lens = float(lens)
    cam.sensor_width = float(sensor_width)
    if dof_object is not None:
        cam.dof.use_dof = True
        cam.dof.focus_object = dof_object
        cam.dof.aperture_fstop = float(fstop)
    obj = bpy.data.objects.new(name, cam)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    look_at(obj, target)
    bpy.context.scene.camera = obj
    return obj


# --------------------------------------------------------------------------- animation helpers

def keyframe(obj, data_path, frame, value, index=-1):
    """Set a property value at a frame and insert a keyframe (location / rotation_euler / scale / custom)."""
    if index >= 0:
        current = getattr(obj, data_path)
        current[index] = value
    else:
        if "." in data_path:
            # e.g. data.lens
            head, tail = data_path.split(".", 1)
            setattr(getattr(obj, head), tail, value)
        else:
            setattr(obj, data_path, value)
    obj.keyframe_insert(data_path=data_path, frame=frame, index=index)


def ease(obj, interpolation="BEZIER", paths=None):
    """Set interpolation/handles on all fcurves of an object (call after inserting keyframes)."""
    ad = obj.animation_data
    if not ad or not ad.action:
        return obj
    for fc in ad.action.fcurves:
        if paths and not any(p in fc.data_path for p in paths):
            continue
        for kp in fc.keyframe_points:
            kp.interpolation = interpolation
            if interpolation == "BEZIER":
                kp.handle_left_type = "AUTO_CLAMPED"
                kp.handle_right_type = "AUTO_CLAMPED"
        fc.update()
    return obj


def add_keyframes(obj, data_path, frames_values, interpolation="BEZIER", index=-1):
    for frame, value in frames_values:
        keyframe(obj, data_path, frame, value, index=index)
    ease(obj, interpolation, paths=[data_path.split(".")[0]])
    return obj


class Track:
    """Small keyframe builder: Track(obj, 'location').key(1, (0,0,0)).key(60, (0,0,1), 'BEZIER')."""

    def __init__(self, obj, data_path, index=-1):
        self.obj = obj
        self.data_path = data_path
        self.index = index

    def key(self, frame, value, interpolation="BEZIER"):
        keyframe(self.obj, self.data_path, frame, value, index=self.index)
        ease(self.obj, interpolation, paths=[self.data_path.split(".")[0]])
        return self

    def keys(self, pairs, interpolation="BEZIER"):
        for frame, value in pairs:
            keyframe(self.obj, self.data_path, frame, value, index=self.index)
        ease(self.obj, interpolation, paths=[self.data_path.split(".")[0]])
        return self


def ease_value(t):
    """Smooth cubic ease-in-out, frame normalized 0..1."""
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def add_smooth_driver_animation(obj, frames=(1, 90), phi=(0.0, 2.0 * math.pi)):
    """Placeholder hook for procedural animation; scenes may add fcurve modifiers instead."""
    return obj
