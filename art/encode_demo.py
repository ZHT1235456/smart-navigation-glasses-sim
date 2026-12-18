"""Encode the application's captured frames in Blender 5.1. No scene re-rendering."""

import json
from pathlib import Path
import sys

import bpy


root = Path(__file__).resolve().parents[1]
preview = "--draft" in sys.argv
showcase = "--showcase" in sys.argv
games = "--play" in sys.argv
expressions = "--expressions" in sys.argv
hair = "--hair" in sys.argv
landmarks = "--landmarks" in sys.argv
aquarium = "--aquarium" in sys.argv
guide = "--guide" in sys.argv
if guide:
    folder = root / ".tmp" / ("guide-check" if preview else "guide-frames")
elif aquarium:
    folder = root / ".tmp" / ("aquarium-check" if preview else "aquarium-frames")
elif hair:
    folder = root / ".tmp" / ("hair-check" if preview else "hair-frames")
elif expressions:
    folder = root / ".tmp" / ("face-check" if preview else "face-frames")
elif landmarks:
    folder = root / ".tmp" / ("landmark-check" if preview else "landmark-frames")
elif games:
    folder = root / ".tmp" / ("play-check" if preview else "play-frames")
elif showcase:
    folder = root / ".tmp" / ("showcase-check" if preview else "showcase")
else:
    folder = root / ".tmp" / ("demo-check" if preview else "demo-frames")
manifest = json.loads((folder / "shots.json").read_text(encoding="utf-8"))
count = manifest["index"]
if preview:
    indices = [i for shot in manifest["meta"] for i in (shot["from"], shot["to"])]
    output = root / ".tmp" / "check.mp4"
else:
    indices = range(1, count + 1)
    output = root / "发布版" / ("行人与店面近景.mp4" if showcase else "第一人称导航演示.mp4")
    if guide:
        output = root / "发布版" / "导游铠甲与披风.mp4"
    elif aquarium:
        output = root / "发布版" / "水族馆导览与水下观测.mp4"
    elif hair:
        output = root / "发布版" / "发型动态近景.mp4"
    elif expressions:
        output = root / "发布版" / "人脸动态近景.mp4"
    elif landmarks:
        output = root / "发布版" / "景物问路与自动记忆.mp4"
    elif games:
        output = root / "发布版" / "游乐与对话演示.mp4"

files = [folder / f"{i:05d}.jpg" for i in indices]
for file in files:
    if not file.exists() or file.stat().st_size == 0:
        raise FileNotFoundError(file)
output.parent.mkdir(exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.frame_start = 1
scene.frame_end = len(files)
scene.view_settings.view_transform = "Standard"
render = scene.render
render.resolution_x = manifest["width"]
render.resolution_y = manifest["height"]
render.resolution_percentage = 100
render.fps = manifest["fps"]
render.fps_base = 1
render.use_sequencer = True
render.image_settings.media_type = "VIDEO"
render.image_settings.file_format = "FFMPEG"
render.ffmpeg.format = "MPEG4"
render.ffmpeg.codec = "H264"
render.ffmpeg.constant_rate_factor = "PERC_LOSSLESS"
render.ffmpeg.ffmpeg_preset = "GOOD"
render.ffmpeg.audio_codec = "NONE"
render.use_file_extension = False
render.filepath = str(output)
editor = scene.sequence_editor_create()
strip = editor.strips.new_image("Walk", filepath=str(files[0]), channel=1, frame_start=1)
for frame in files[1:]:
    strip.elements.append(frame.name)
strip.frame_final_duration = len(files)
bpy.ops.render.render(animation=True)
if not output.is_file() or not output.stat().st_size:
    raise RuntimeError(f"Missing movie at {output}")
print(f"Wrote {len(files)} frames to {output}")
