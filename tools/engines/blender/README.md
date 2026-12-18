# engines/blender — библиотека и шаблоны Blender

- `templates/scene_base.py` — переиспользуемая библиотека для сцен Blender 4.1 (headless): настройка сцены/рендера, материалы (металл, стекло, эмиссия, coat), свет, камера, 3D-текст, меши, фаски (`add_bevel`), keyframes/easing (`Track`, `ease`), сохранение `.blend`. Используется адаптером `engines/blender.mjs`.
- `kinetica preview <имя> --scene=<id> --frames=0,<середина>,<конец> --scale=50 --samples=8 [--engine=workbench]` — дешёвые look-dev кадры (start/mid/end) и сетка `previews/lookdev/<sceneId>_sheet.png` до полного рендера.
- `scripts/hello_cube.py` — минимальная демо/тестовая сцена (вращающийся куб + тор, камера, свет), применяется в `tests/fixtures/smoke`.
- Полный боевой пример: `projects/ionfold/source/blender/model.py` (процедурная геометрия в Blender → экспорт треугольников с нормалями). Исторические сцены `mixed_demo` удалены 17.12.

Быстрый запуск примера без пайплайна:
```powershell
$env:STUDIO_BLENDER_LIB = (Resolve-Path .\engines\blender\templates).Path
& 'W:\program files\blender\blender.exe' -b --factory-startup --python .\engines\blender\scripts\hello_cube.py -- `
  --prepare-only --blend-out "$PWD\temp\hello.blend" --width 640 --height 360 --fps 24 --duration-frames 24 `
  --scene-id hello --settings-json '{"engine":"BLENDER_EEVEE","samples":16}'
& 'W:\program files\blender\blender.exe' -b "$PWD\temp\hello.blend" -noaudio -o "$PWD\temp\hello_" -f 12
```

Подробное руководство и рецепты — `.opencode/skills/blender-motion/SKILL.md`, `docs/engines/blender.md`.
