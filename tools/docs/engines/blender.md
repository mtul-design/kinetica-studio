# Blender в Kinetica Studio

## Установка в окружении
- `W:\program files\blender\blender.exe` — **Blender 4.1.1** (build e1743a0317bc, 2024-04-15, Windows x64), встроенный Python 3.11.7. В PATH не прописан; путь задан в `config/studio.config.json` (переопределяется `BLENDER_PATH`).
- Доступные движки рендера: `BLENDER_EEVEE`, `BLENDER_WORKBENCH`, `CYCLES` (`BLENDER_EEVEE_NEXT` в 4.1 отсутствует).
- Фоновый режим: `blender.exe -b --factory-startup --python script.py -- <args>`.

## Как работает адаптер (`engines/blender.mjs`)
1. `health()`: `--version` + фоновый Python-пробник (`BLENDER_PY_OK <ver> <py>`).
2. `validate()`: `.py`-источник, `durationFrames > 0`, движок из списка.
3. `generate()`: запускает скрипт сцены в `--factory-startup`:
   ```
   blender -b --factory-startup --python <source.py> -- \
     --prepare-only --blend-out <project>/source/blender/generated/<sceneId>.blend \
     --width W --height H --fps F --duration-frames N --scene-id <id> --project-dir <project> \
     --settings-json '<settings>'
   ```
   Скрипт строит сцену и вызывает `finish_scene(args, settings)` → сохраняет `.blend` (`STUDIO_BLEND_SAVED`).
4. `render()`: режет сцену на чанки по `settings.chunkFrames` (по умолчанию 300; для 3D ставьте 45–90):
   ```
   blender -b <blend> -noaudio -o <abs>/renders/chunks/<sceneId>/blender/frames/frame_##### -s A -e B -a
   ```
   - PNG-кадры `frame_0001.png`…`frame_NNNN.png` (число цифр = max(4, len(N)));
   - прогресс парсится из строк `Fra:N`;
   - после чанка проверяется наличие всех PNG и пишется маркер с `renderKey`;
   - по завершении FFmpeg кодирует последовательность в `renders/scenes/<sceneId>.mp4` (`libx264`, `yuv420p`, `-frames:v N`, `faststart`).
5. `preview()` — кадр из готового клипа; `cleanup()` — удаление чанков/клипа.

## Написание сцены
Используйте `engines/blender/templates/scene_base.py`: `parse_scene_args`, `setup_scene`, `finish_scene`, материалы (`make_material`, `make_glass_material`, `make_metal_material`, `make_emissive_material`), свет (`add_area_light`, `add_point_light`, `add_spot_light`), камера (`add_camera`, `look_at`), меши (`add_sphere`, `add_cube`, `add_torus`, `add_cylinder`, `add_mesh`), фаски (`add_bevel`), 3D-текст (`add_text`), анимация (`Track(obj, 'location').keys([...])`, `keyframe`, `ease`). Look-dev превью: `kinetica preview <имя> --scene=<id> --scale=50 --samples=8` (см. `docs/api/cli.md`).

Примеры:
- `engines/blender/scripts/hello_cube.py` — минимальная рабочая сцена для тестов/документации.
- `projects/ionfold/source/blender/model.py` — боевой пример процедурной модели (геометрия в Blender → экспорт треугольников с нормалями для дальнейшего рендера). Исторические сцены `mixed_demo` (удалён 17.12) — только в истории git.

## Производительность (замеры на машине: Ryzen 5 5625U, Radeon iGPU)
- 1920×1080 EEVEE: одиночный кадр из `.blend` ~5–9 с с учётом старта Blender; в потоке чанков — в среднем ~2–2.7 с/кадр.
- Актуальный проект `ionfold` использует Blender как генератор/рендерер процедурной модели (см. `projects/ionfold/README.md`).
- Исторические замеры (`mixed_demo` удалён 17.12): `intro-3d` 90 кадров — 3 мин 29 с; `glass-3d` 75 кадров — 3 мин 21 с; `hello_cube` 8 кадров 320×180 — секунды.
- Советы: `samples` 16–24 для EEVEE, `chunkFrames` 45–90, упрощать геометрию/число источников света, не использовать Cycles на CPU для длинных сцен без необходимости.

## Стекло и «Liquid Glass» в EEVEE 4.1
- `make_glass_material`: Principled BSDF с Transmission=1, Roughness 0.02–0.05, IOR 1.45, Coat, `use_screen_refraction=True`; в `setup_scene` включены `use_ssr`, `use_ssr_refraction`.
- Внутренний эмиссивный объект (core) с силой 2–4 (сильнее — выгорает bloom), тёмный глянцевый подиум, цветные area-света (key холодный, rim синий/янтарный), `bloomIntensity` 0.03–0.08.
- Это экранное приближение, не path tracing; для честного преломления — `CYCLES` (медленно на CPU, на GPU зависит от драйверов).

## Ограничения
- Симуляции (частицы/физика/Geometry Nodes) доступны через `bpy`, но готовых шаблонов нет; чанки рендерятся отдельными запусками Blender из `.blend` — симуляции нужно запекать/делать детерминированными при генерации `.blend`.
- PNG-кадры занимают диск до сборки; чистите `renders/chunks/<sceneId>` при необходимости (`cleanup`).
- GUI-операции не используются; всё через Python API.
