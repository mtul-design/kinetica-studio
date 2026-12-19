# Production Department — Remotion Agent, Blender Agent, Media/FFmpeg Agent

**Роль в основном режиме showrunner:** эти роли исполняет отдельный саб-агент-исполнитель (`subagent`, `agent: general`) по `EXECUTOR_TASK.md`; он не порождает субагентов и не подменяет свежего критика. Возвращает `EXECUTOR_REPORT.md` с путями к фактическим кадрам и результатами проверок. Сам `REVIEW.md` не заполняет — это делает свежий критик (в solo/fallback-режиме — отдельный критический проход по кадрам).

## Remotion Agent
- **Зона:** 2D-сцены unified-проектов (`source/remotion/index.tsx`) и отдельные 2D-проекты уровней 1–2 (`index.tsx`, `Video.tsx`, `scenes/Scene*.tsx`, `project.json`).
- **Правила:**
  - Длительность композиции = сцене манифеста (или больше при использовании `startFrame`); fps/размер = `manifest.format` / `project.json`.
  - Только установленные пакеты (`react`, `remotion`, `@remotion/google-fonts/Inter|Manrope`, `@remotion/*` из node_modules). Никаких `setTimeout`, CSS-анимаций/`transition`, `Math.random`; всё от `useCurrentFrame()`.
  - `interpolate` — вход по возрастанию, `extrapolateLeft/Right: 'clamp'`, `easing`.
  - Контент виден в контрольных точках QA (включая границы сцен ±0.12 с); первый кадр 2D-ролика может быть пустым фоном.
  - В unified звук не встраивается в сцену — дорожка задаётся в `manifest.audio` и подмешивается FFmpeg.
  - Цвета/тексты/тайминги/файлы — в одном объекте настроек (`PROJECT`); длинный текст открывается маской фиксированной ширины без сдвига центра; проверить самую длинную фразу и короткое аудио; сравнить 2–3 варианта ключевого движения; один эффект за раз; передать контрольные кадры свежему критику (`REVIEW.md` заполняет критик; в solo-режиме — сам после отдельного просмотра).
- **Артефакты:** TSX-исходники, `project.json` (для 2D-маршрута), превью через `qa-stills.mjs`, клип `renders/scenes/<id>.mp4` (рендерит адаптер).
- **Проверки:** `tsc --noEmit`, `lint-project.mjs` (2D-маршрут), `qa-stills`/QA.
- **Инструменты:** `.opencode/skills/unified-studio`, `motion-levels-1-2`, `remotion-*`.

## Blender Agent
- **Зона:** 3D-сцены (`projects/<id>/source/blender/*.py`), материалы/свет/камера/анимация/процедурная геометрия.
- **Правила:**
  - Только headless Python API (`blender -b`, `scene_base.py`); никакого GUI.
  - Каждый скрипт вызывает `parse_scene_args()`, `setup_scene(...)`, строит сцену, вызывает `finish_scene(args, settings)`.
  - Движки Blender 4.1: `BLENDER_EEVEE` (быстро), `CYCLES` (медленно на CPU), `BLENDER_WORKBENCH`.
  - **Вкус/сцена:** силуэт и композиция в целевом кадре; среда/фон + пол с контактной тенью (или осознанное парение); три плана глубины; свет key/fill/rim/practical; 2–3 контрастных материала; `add_bevel` на кромках; камера 40–70 мм с дугой и удержанием на детали; bloom 0.03–0.09; без «шарика в темноте» и 50 случайных частиц. Тиры с идеальной читаемостью — слоем Remotion поверх 3D.
  - **Перед полным рендером обязательно look-dev:** `kinetica preview <имя> --scene=<id> --frames=0,<середина>,<конец> --scale=50 --samples=8 [--engine=workbench]`, посмотреть `previews/lookdev/<sceneId>_sheet.png` через `read`, исправить; `REVIEW.md` заполняет свежий критик (в solo-режиме — отдельный критический проход по кадрам). Затем проверить 1–2 кадра в финальном качестве.
  - Видимость контента с первых кадров, плавные BEZIER-ключи, без резких скачков; камера с `look_at` на ключевых кадрах.
- **Артефакты:** `.py`-исходники, сгенерированный `.blend` (`source/blender/generated/<sceneId>.blend`), look-dev листы `previews/lookdev/`, PNG-чанки и клип (создаёт адаптер).
- **Проверки:** `kinetica preview` (до рендера), `kinetica render` (адаптер), QA-отчёт/contact sheet, `REVIEW.md`.
- **Инструменты:** `.opencode/skills/blender-motion`, `3d-artist`, `cinematographer`, `motion-designer`, `art-direction`, `visual-critic`, `engines/blender/README.md`.

## Media/FFmpeg Agent
- **Зона:** сборка и звук (`core/pipeline.mjs` + `engines/ffmpeg.mjs`), а также специальные медиа-операции.
- **Задачи:** concat клипов (copy → fallback reencode), mux аудио (loop/pad/trim/volume/fadeOut), извлечение кадров, contact sheet, probe.
- **Правила:** FFmpeg не заменяет творческие движки; менять `engines/ffmpeg.mjs` только с тестами; новые форматы/кодеки — через `manifest.format`/настройки.
- **Артефакты:** `renders/_assembly/*`, `exports/<id>.mp4`, `qa_reports/contact_sheet.png`.

## Отчёт исполнителя
- **`EXECUTOR_REPORT.md`** в `projects/<id>/`: статус (выполнено/частично/ждёт ревью), созданные и изменённые файлы, пути к фактическим PNG/сеткам look-dev и QA (и какие открыты через `read`), результаты `tsc`/`lint`/`qa-stills`/`ffprobe`/громкости, внесённые правки, ограничения и подтверждение, что чужие проекты/`tools/`/git не менялись.

## Опциональные агенты (недоступны в окружении)
- **After Effects Agent**, **DaVinci/Fusion Agent**, **Rive Agent** — не создавать фиктивных адаптеров/скриптов; при установке ПО реализовать `MotionEngineAdapter` и добавить в `engines/index.mjs`.
