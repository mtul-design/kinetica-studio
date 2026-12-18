---
name: blender-motion
description: "Blender 4.1 Python API for headless 3D motion design in Kinetica Studio: procedural scenes, materials (metal/glass/emission), studio lighting, tracked cameras, 3D typography, bevels, keyframes/easing, look-dev previews, .blend generation and chunked PNG rendering via engines/blender.mjs."
---

# Blender Motion — 3D-сцены через Python API (headless)

## Быстрый старт

Установленный Blender: `W:\program files\blender\blender.exe` (4.1.1, Python 3.11.7), **не в PATH**. Запускай через адаптер (`kinetica render`) или напрямую `-b --factory-startup --python`. В 4.1 доступны движки `BLENDER_EEVEE`, `BLENDER_WORKBENCH`, `CYCLES` (`BLENDER_EEVEE_NEXT` появится в 4.2 — не использовать).

Скрипт сцены (`projects/<имя>/source/blender/scene_XX.py`):

```python
import math, os, sys
for _p in (
    os.environ.get("STUDIO_BLENDER_LIB"),
    os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "..", "engines", "blender", "templates")),
):
    if _p and os.path.isdir(_p) and _p not in sys.path:
        sys.path.insert(0, _p)

from scene_base import *  # noqa: E402,F403

args, settings = parse_scene_args()
F = args.duration_frames
scene = setup_scene(args, engine=settings.get("engine", "BLENDER_EEVEE"), samples=settings.get("samples", 24))
set_world_color("#05070D", 0.35)

mat = make_material("BlueMetal", base_color="#F2F7FF", metallic=0.82, roughness=0.2, emission="#9CC8FF", emission_strength=0.55)
title = add_text("KINETICA", size=1.36, extrude=0.18, bevel_depth=0.025, material=mat, location=(0, 0, 0.18))
Track(title, "scale").keys([(1, (0.62, 0.62, 0.62)), (30, (1.04, 1.04, 1.04)), (F, (1.03, 1.03, 1.03))])

add_area_light("Key", location=(-5.5, -7, 5), target=(0, 0, 0.2), energy=1700, color="#EAF2FF", size=5)
cam = add_camera("Camera", location=(-1.9, -13.6, 1.55), target=(0, 0, 0.15), lens=42)
for frame, loc in ((1, (-1.9, -13.6, 1.55)), (F // 2, (-0.3, -11.0, 1.02)), (F, (0.9, -9.75, 0.74))):
    cam.location = loc; look_at(cam, (0, 0, 0.15))
    cam.keyframe_insert(data_path="location", frame=frame)
    cam.keyframe_insert(data_path="rotation_euler", frame=frame)
ease(cam, "BEZIER")
finish_scene(args, settings)
```

Адаптер сам вызывает скрипт с `--prepare-only --blend-out ... --width W --height H --fps F --duration-frames N --settings-json '{...}'`: скрипт строит сцену и сохраняет `.blend` в `projects/<имя>/source/blender/generated/<sceneId>.blend`, затем адаптер рендерит кадры из `.blend` чанками и кодирует в MP4 через FFmpeg.

## Библиотека `engines/blender/templates/scene_base.py`

| Группа | Функции |
|---|---|
| Сцена | `parse_scene_args()`, `setup_scene(args, engine, samples)` (разрешение, fps, frame 1..N, PNG, движок, bloom/SSR/AgX), `finish_scene(args)` (сохранение `.blend`), `clear_scene()` |
| Цвет/мир | `hex_rgba()`, `set_world_color(color, strength)` |
| Материалы | `make_material(name, base_color, metallic, roughness, emission, emission_strength, alpha, transmission, ior, coat, screen_refraction)`, `make_glass_material(name, color, roughness, transmission, ior)`, `make_metal_material`, `make_emissive_material`, `assign_material` |
| Меши | `add_mesh(kind, ...)` (`uv_sphere`, `ico_sphere`, `torus`, `cube`, `cylinder`, `cone`, `plane`, `monkey`), `add_cube`, `add_sphere`, `add_torus`, `add_cylinder`, `add_bevel(obj, width, segments, angle_limit)` (фаска на кромках), `add_text(body, size, extrude, bevel_depth, material, location, rotation, font_path, letter_spacing)` |
| Свет/камера | `add_area_light(...)`, `add_point_light(...)`, `add_spot_light(...)`, `add_camera(location, target, lens, dof_object, fstop)`, `look_at(obj, target)` |
| Анимация | `keyframe(obj, data_path, frame, value, index=-1)`, `ease(obj, interpolation, paths)`, `add_keyframes(...)`, `Track(obj, 'location').key(frame, value).keys([(f,v),...])` (BEZIER AUTO_CLAMPED по умолчанию) |
| Утилиты | `ease_value(t)` (smoothstep) |

## Рецепты

- **3D-текст**: `add_text` использует шрифт `C:\Windows\Fonts\segoeuib.ttf`/`arialbd.ttf` (fallback — встроенный). Кириллица поддерживается этими шрифтами. `rotation=(math.radians(90), 0, 0)` ставит текст вертикально лицом к камере на −Y. Для читаемости добавляй лёгкую эмиссию (`emission_strength 0.4–0.8`) к металлу.
- **Орбиты/сателлиты**: создай Empty-pivot, заанимируй `rotation_euler` pivot-а по оси Y, ребёнка (`obj.parent = pivot`) поставь на `(radius, 0, 0)`. Масштаб pivot-а по Z даёт эллиптическую орбиту.
- **Стекло (Liquid Glass)**: `make_glass_material` (Principled: Transmission 1, Roughness 0.02–0.04, IOR 1.45, Coat 0.6, `use_screen_refraction`), в EEVEE включены SSR/refraction (`setup_scene`). Внутрь стеклянной сферы положи эмиссивный «core» (умеренная сила 2–4, иначе bloom выжигает кадр), добавь тёмный подиум/пол с металлом. Для честного path tracing — `engine: "CYCLES"`, `samples: 32–64` (медленно на CPU).
- **Студийный свет**: 3–4 Area lights (key холодный, rim цветной, fill, top strip) + мир тёмного цвета; EEVEE bloom (`bloom: true`, `bloomIntensity` 0.03–0.09) для неона.
- **Камера**: для движения с сохранением взгляда на цели анимируй `location` и `rotation_euler` вместе: на каждом ключевом кадре задай `location`, вызови `look_at(cam, target)`, затем `keyframe_insert` для обоих путей; `ease(cam, "BEZIER")`.
- **Появление**: не начинай с пустоты — лёгкий вход масштабом/светом; в кадре всегда должно что-то двигаться (камера, орбиты, дыхание масштаба).

## Вкус и look-dev: как получить красивый 3D-кадр

Процесс и рубрика — в `art-direction` и `visual-critic`; ремесло — в `3d-artist`, `cinematographer`, `motion-designer`. Коротко:

1. **Силуэт и композиция.** Сначала блокинг: силуэт героя узнаётся на миниатюре? Один главный объект + 1–2 поддерживающих + среда. Оставь воздух под титры (верхняя/нижняя треть), важное не ближе 80 px к краю.
2. **Три плана глубины.** Передний (акцент/край подиума/частица), средний (герой), задний (фон-градиент/задник/кольца/световая полоса). Пустая однотонная темнота без среды — главный признак посредственного 3D.
3. **Опора и контакт.** Пол/подиум с контактной тенью или осознанное парение с тенью/отражением внизу. Матовый пол + мягкая тень часто выглядят дороже, чем глянец с шумными SSR-отражениями.
4. **Свет как рисунок.** Большой мягкий key сбоку-спереди (100%), слабый fill (25–40%), контровой rim цветом акцента (60–120%) для отделения от фона, при необходимости 1–2 узкие полосы/практических источника. Мир тёмный, но не абсолютно чёрный (`#05070D`–`#0B0F17`), strength 0.2–0.5. Проверь, что свет на объекте показывает форму, а не просто «всё видно».
5. **Материалы:** 2–3 контрастных, а не «всё металл/стекло/пластик»: матовый корпус (roughness 0.4–0.65), металл/глянец-акцент (0.15–0.3), эмиссия умеренно (2–4, bloom 0.03–0.09). Фаски на всех жёстких кромках: `add_bevel(obj, width=0.02, segments=3)` — без них примитивы выглядят дёшево. Стекло — туда, где за ним есть что преломлять.
6. **Камера:** линза 40–70 мм для продукта/типографики, 35–50 для сцены; движение по дуге с мягким входом → удержание на детали → мягкая остановка, а не равномерный пролёт. На каждом ключе `look_at` и `keyframe_insert` для location+rotation, `ease(cam, "BEZIER")`. Первый и последний кадр сцены — осмысленная композиция.
7. **Детали и сдержанность.** Крупные формы собирай из нескольких слоёв/фасок/панелей, а не один куб. Мелкие орбы/искры/кольца — 3–7 штук с ролью, не 50 случайных. Проверь кадр с выключенным bloom/частицами: если стало лучше — оставь выключенным.
8. **Титры.** Русский текст и мелкие подписи надёжнее рисовать слоем Remotion поверх 3D-сцены (чёткая типографика, правка без перерендера 3D). Если текст в 3D — экструзия + фаска + свет, проверить читаемость на миниатюре.
9. **Порядок look-dev:** блокинг Workbench/50% → свет и материалы EEVEE 16–24 сэмпла/50% → 1–2 кадра в финальном качестве → полный рендер. Правь ракурс, свет, композицию до полного рендера, а не после долгих минут на кадр.

```powershell
# Дешёвые 3 кадра (начало/середина/конец) + сетка previews/lookdev/<sceneId>_sheet.png:
tools\node\node.exe scripts\kinetica.mjs preview <имя> --scene=<id> --frames=0,<середина>,<конец> --scale=50 --samples=8 --engine=workbench
tools\node\node.exe scripts\kinetica.mjs preview <имя> --scene=<id> --frames=0,<середина>,<конец> --scale=50 --samples=16
# посмотреть previews/lookdev/<sceneId>_sheet.png через read и заполнить REVIEW.md
```

## Быстрый превью вручную (если нужен один кадр вне манифеста)

```powershell
$env:STUDIO_BLENDER_LIB = (Resolve-Path .\engines\blender\templates).Path
& 'W:\program files\blender\blender.exe' -b --factory-startup --python .\projects\<имя>\source\blender\scene_01.py -- `
  --prepare-only --blend-out "$PWD\temp\preview.blend" --width 1920 --height 1080 --fps 30 --duration-frames 90 `
  --scene-id preview --settings-json '{"engine":"BLENDER_EEVEE","samples":24,"bloom":true}'
& 'W:\program files\blender\blender.exe' -b "$PWD\temp\preview.blend" -noaudio -o "$PWD\temp\preview_" -f 45
```
**Важно:** `-o` всегда абсолютный путь (относительный Blender может записать в `C:\temp\...`). Затем посмотри `temp\preview_0045.png` через `read`.

## Ошибки и ограничения

- `enum "BLENDER_EEVEE_NEXT" not found` → в 4.1 используй `BLENDER_EEVEE`.
- `No module named 'scene_base'` → не сработал `STUDIO_BLENDER_LIB` и fallback-путь; проверь глубину `..` или запускай через `kinetica render` (адаптер выставляет env).
- Тёмный/пересвеченный кадр: слишком сильный bloom/эмиссия или слабый key-свет; проверь одиночный кадр, уменьши `emission_strength`/`bloomIntensity`, добавь fill/rim.
- Долгий рендер: EEVEE 1080p ~1–3 с/кадр на этой машине после старта; ставь `samples` 16–24, `chunkFrames` 45–90 для частого прогресса; избегай Cycles на CPU для длинных сцен.
- PNG-кадры всех чанков хранятся в `renders/chunks/<sceneId>/blender/frames` до сборки — следи за местом на диске.
- Симуляции частиц/физики (Rigid Body, Particle System, Geometry Nodes) доступны через `bpy`, но готовых шаблонов в библиотеке пока нет; при использовании проверяй одиночным кадром и помни, что симуляция должна быть запечена/детерминирована до рендера чанков (каждый чанк запускает Blender заново из `.blend` — для симуляций запекай кэш в `.blend` при генерации).

Документация: https://docs.blender.org/api/4.1/ · примеры: `engines/blender/scripts/hello_cube.py`, `projects/ionfold/source/blender/model.py`.
