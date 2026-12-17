"""Kinetica Studio — demo/test Blender scene: animated glossy cube + torus + camera push.

Used by integration tests and docs as a minimal working example of the Blender adapter.
Run through the pipeline (`kinetica render ...`) or directly:

    blender -b --factory-startup --python engines/blender/scripts/hello_cube.py -- \
      --prepare-only --blend-out temp/hello_cube.blend --width 640 --height 360 --fps 24 --duration-frames 24
"""
import math
import os
import sys

_lib = os.environ.get("STUDIO_BLENDER_LIB")
if not _lib:
    _lib = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "templates"))
if _lib not in sys.path:
    sys.path.insert(0, _lib)

from scene_base import *  # noqa: E402,F403

args, settings = parse_scene_args()
scene = setup_scene(args, engine=settings.get("engine", "BLENDER_EEVEE"), samples=settings.get("samples", 16))
set_world_color(settings.get("background", "#0B0F17"), 0.4)

mat_blue = make_material("BlueMetal", base_color="#3B82F6", metallic=0.85, roughness=0.22)
mat_orange = make_material("OrangeGloss", base_color="#FF9F0A", metallic=0.2, roughness=0.2, coat=0.6)

cube = add_cube("Cube", size=1.4, material=mat_blue, location=(0, 0, 0), rotation=(0, 0, 0))
cube.rotation_euler = (math.radians(18), 0, 0)
torus = add_torus("Ring", major_radius=1.7, minor_radius=0.14, material=mat_orange, location=(0, 0, 0), rotation=(math.radians(72), 0, 0))

add_area_light("Key", location=(4, -5, 5), target=(0, 0, 0), energy=900, color="#EAF2FF", size=4)
add_area_light("Rim", location=(-5, 3, 3), target=(0, 0, 0), energy=700, color="#FF8A5B", size=3)
add_area_light("Fill", location=(0, -2, -4), target=(0, 0, 0), energy=250, color="#38D9C3", size=4)

cam = add_camera("Camera", location=(0, -7.5, 2.2), target=(0, 0, 0), lens=50)
frame_end = args.duration_frames
# Camera dolly + object rotation (smooth, no bounce).
Track(cam, "location").key(1, (0, -7.5, 2.2)).key(frame_end, (1.2, -6.4, 1.6))
look_at(cam, (0, 0, 0))
Track(cube, "rotation_euler").key(1, (math.radians(18), 0, math.radians(-25))).key(frame_end, (math.radians(18), math.radians(24), math.radians(135)))
Track(torus, "rotation_euler").key(1, (math.radians(72), 0, math.radians(20))).key(frame_end, (math.radians(72), math.radians(55), math.radians(-110)))
# Gentle bob for the whole group (torus moves separately).
Track(torus, "location").key(1, (0, 0, -0.25)).key(frame_end // 2, (0, 0, 0.25)).key(frame_end, (0, 0, -0.25))

finish_scene(args, settings)
