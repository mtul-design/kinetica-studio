# INTEGRATIONS — реестр интеграций и результаты инспекции окружения

Дата инспекции: 2026-12-16 (состав проектов и ссылки актуализированы 2026-12-18). Машина: Windows, рабочая папка `W:\ВАЖНОЕ\AI projects\Монтаж видео` (корень Kinetica Studio). Все проверки выполнены реальным запуском инструментов; ничего не устанавливалось заново и не дублировалось.

## 1. Сводная таблица интеграций

| Компонент | Расположение / версия | Статус | Чем подтверждено |
|---|---|---|---|
| Node.js (bundled) | `tools\node\node.exe`, v26.15.0 (в PATH нет) | **Verified** | `doctor`, все CLI-команды и тесты |
| Remotion (existing) | `node_modules`, `remotion@4.0.548`, `@remotion/cli@4.0.548`, `@remotion/bundler`, `@remotion/renderer` | **Verified** | `doctor`, интеграционные тесты, рендеры `ionfold` и Quest-проектов, существующие `out/*.mp4` |
| React / TypeScript | React 18.3.1, TypeScript 5.7.2 | **Verified** | `tsc --noEmit` (0 ошибок) |
| Blender (existing) | `W:\program files\blender\blender.exe`, 4.1.1 (build e1743a0317bc, 2024-04-15), Python 3.11.7 | **Verified** | `doctor`, фоновый Python-пробник, генерация `.blend`, рендер сцен `ionfold` и фикстуры `tests/fixtures/smoke` |
| FFmpeg | `W:\FFmpeg\ffmpeg-7.1-full_build\bin\ffmpeg.exe` (в PATH), 7.1-full_build-www.gyan.dev | **Verified** | probe/encode/concat/mux/extract в тестах и рендерах |
| FFprobe | `W:\FFmpeg\ffmpeg-7.1-full_build\bin\ffprobe.exe` (в PATH) | **Verified** | `probe()` в QA и валидации клипов |
| Python (QA/ассеты) | `C:\Users\yatsi\AppData\Local\Programs\Python\Python312\python.exe`, 3.12.10, Pillow + NumPy | **Verified** | `doctor`, `quality/analyze_frames.py`, `integrations/procedural_asset.py`, тесты |
| OpenCV / Optical Flow | не установлен (`cv2` отсутствует) | **Unavailable** | проверка импорта; motion QA использует freezedetect + анализ кадров |
| Chromium для Remotion | системный Chrome по пути `C:\Program Files\Google\Chrome\Application\chrome.exe` отсутствует; используется управляемый браузер Remotion | **Verified (managed)** | `openBrowser('chrome')`/`renderMedia` успешно рендерят (qa-stills, адаптер) |
| Generative assets: local-procedural | `integrations/asset_providers.mjs` + `procedural_asset.py` (Pillow/NumPy) | **Verified** | интеграционный тест: детерминизм по seed, кэш, метаданные; CLI `kinetica asset` |
| Generative assets: openai-compatible image | `integrations/asset_providers.mjs` (HTTP `/images/generations`) | **Implemented, live-untested** | без `OPENAI_API_KEY` провайдер честно возвращает `not-configured`; живой вызов не выполнялся |
| Внешние video/3D/audio/TTS модели | — | **Not configured** | ключей/сервисов в окружении нет; не имитируются |
| After Effects | не установлен | **Unavailable** | поиск в Program Files/реестре; `doctor` показывает `not installed`; адаптер не создавался |
| DaVinci Resolve / Fusion | не установлен | **Unavailable** | то же; адаптер не создавался |
| Rive | не установлен | **Unavailable** | то же; для Test 5 сделаны HTML/CSS/JS-аналоги (`projects/quest_trip/out/Quest-Trip.html`, `projects/quest_bookmark/out/Quest-Bookmark.html`) |
| GitHub | приватный репозиторий `https://github.com/mtul-design/kinetica-studio` (аккаунт `mtul-design`, `gh` авторизован) | **Verified** | baseline и изменения запушены в `main` |

## 2. Инспекция существующего Remotion-окружения

- **package.json** (исходный): `deepseek-motion-levels-1-2@1.0.0`; зависимости `remotion`, `@remotion/cli`, `@remotion/google-fonts`, `@remotion/layout-utils`, `@remotion/noise`, `@remotion/paths`, `@remotion/shapes` версии `4.0.548`; `react`/`react-dom` 18.3.1; devDeps `typescript` 5.7.2 и типы React. Скрипты: `studio`, `typecheck`, `render`, `still` (добавлены `kinetica`, `doctor`, `test`).
- **`remotion.config.ts`**: `setBrowserExecutable` только если существует `C:\Program Files\Google\Chrome\Application\chrome.exe` (здесь путь не существует — используется браузер, управляемый `@remotion/renderer`); `setVideoImageFormat('jpeg')`; `setOverwriteOutput(true)`; `setChromiumOpenGlRenderer('angle')`; `setCachingEnabled(false)`.
- **Точки входа**: `src/index.ts` → `src/Root.tsx` (общий Studio, `require.context` по `projects/*/Video.tsx`); у каждого проекта свой `projects/<имя>/index.tsx` (`registerRoot`) и `tsconfig.json`.
- **Скрипты**: `scripts/new-project.mjs` (копия `_template`), `studio.mjs` (запуск Remotion Studio), `qa-stills.mjs` (`@remotion/bundler` + `openBrowser` + `selectComposition` + `renderStill`, контактный лист через FFmpeg), `lint-project.mjs` (гигиена кода 2D-проектов), `fetch-sound.mjs`.
- **Инфраструктура рендера**: локальный Remotion CLI (`@remotion/cli`) и Node API (`bundle`, `openBrowser`, `selectComposition`, `renderMedia`). Никаких внешних сервисов, Lambda, облачных рендер-провайдеров или серверлесс-таймаутов не используется.
- **Проекты (на 2026-12-18)**: `ionfold`, `quest`, `quest_promo`, `quest_trip`, `quest_bookmark`, `_template`. Ранее перечисленные `echoes_promo`, `quest_chaos`, `quest_day`, `quest_three`, `quest_vertical` и старые версии удалены при реструктуризации 17.12; `quest_promo` и остальные Quest-проекты созданы заново 17–18.12.
- **Скиллы**: `.opencode/skills/` — `video-orchestrator`, `motion-levels-1-2`, `soundexpert`, `motion-design`, официальные `remotion-*` (16 шт.).

## 3. Причина ограничения «15 секунд» — найдена и устранена

**Это НЕ ограничение Remotion.** Проверены все варианты из задания:

| Возможный источник | Проверка | Вывод |
|---|---|---|
| API / внешний сервис | Рендер идёт локально через `@remotion/renderer` + headless-браузер; `renderMedia` принимает `durationInFrames` композиции и `frameRange: [start, end]` произвольной длины | Не источник |
| Хостинг / рендер-провайдер | не используется (нет Remotion Lambda/Cloud) | Не источник |
| Serverless-таймаут | нет серверлесс-функций | Не источник |
| Видео-генеративная модель | не используется | Не источник |
| **Конфигурация проекта / обёртка** | `src/Root.tsx`: все композиции регистрировались с `durationInFrames={900} fps={60}`; `projects/_template/index.tsx`: `<Composition ... durationInFrames={900} fps={60} .../>`; `scripts/new-project.mjs` копировал шаблон без параметра длительности | **Источник №1 (код)** |
| **Политика в навыках/шаблонах** | `video-orchestrator/SKILL.md`: «Ограничения: 15 с (900 кадров)…», «Вне формата (30 с…)»; `references/routing.md`; `templates/scenario_template.md`: «60 fps, 900 кадров (15 с)», «Лимиты сборки соблюдены: 15 с…»; `motion-levels-1-2/SKILL.md`: «Структура 15 с: 4 сцены, окна 0..210…», «index.tsx (композиция на 900 кадров)»; бланки договоров | **Источник №2 (искусственное правило)** |

В самом Remotion 4.0.548 длительность произвольная: `getFramesToRender` считает `range[1] - range[0] + 1` для любого диапазона, а `durationInFrames` композиции — обычное положительное целое. Ограничение было искусственным: захардкоженные 900 кадров в шаблоне/Root + запрет в скиллах.

**Что исправлено:**
1. `projects/_template/index.tsx` читает `width/height/fps/durationInFrames` из `projects/_template/project.json`.
2. `src/Root.tsx` для каждого проекта читает `projects/<имя>/project.json`; для старых проектов без него — прежний fallback (900 кадров / 60 fps / `vertical`).
3. `scripts/new-project.mjs` принимает `--duration=<сек>` и `--fps=<n>` (валидация: положительные числа, fps 1–240; верхнего предела длительности нет), пишет `project.json`; в консоль печатает кадры/секунды.
4. `scripts/lint-project.mjs` определяет вертикальность по `project.json` (а не только по regex в `index.tsx`).
5. Скиллы и шаблоны (`video-orchestrator`, `routing.md`, `scenario_template.md`, `motion-levels-1-2/SKILL.md`, `level1_contract.md`, `level2_contract.md`, `vertical_addon.md`) переписаны: 15 с — значение по умолчанию, длительность любая, сцены масштабируются от `durationInFrames`.
6. Unified-пайплайн (`manifest.json`) вообще не имеет глобального ограничения длительности: сцены задаются `durationFrames`/`durationSeconds`, рендерятся чанками (Remotion `frameRange`, Blender диапазоны кадров), FFmpeg склеивает.

**Доказательства:**
- `scripts/new-project.mjs tmp_smoke --duration=20 --fps=30` → `remotion compositions src/index.ts`: `TmpSmoke 30 1920x1080 600 (20.00 sec)`.
- Актуальное подтверждение: `projects/ionfold` — 30 с (1800 кадров @60, звук, QA PASS); Quest-ролики — 32–45,33 с.
- Исторические доказательства (демо удалены 17.12): `longform_demo` — 600 кадров @30fps = 20 с, `exports/longform_demo.mp4`, QA PASS; `mixed_demo` — 585 кадров @30fps = 19.5 с, 5 сцен (2 Blender + 3 Remotion) + звук FFmpeg, QA PASS.
- Регрессионные unit-тесты: `MotionSpec accepts arbitrary project durations (no 15s/900-frame cap)` (5 с … 3600 с), `Director plans long-form...` (300 с = 9000 кадров).

## 4. Blender — инспекция и интеграция

- **Поиск**: `blender` не в PATH. Найден через реестр (Uninstall: `blender 4.1.1`, `W:\program files\blender\`) и рекурсивный поиск: `W:\program files\blender\blender.exe`, `blender-launcher.exe`.
- **Версия**: `Blender 4.1.1` (build e1743a0317bc, 2024-04-15, Windows x64), встроенный Python 3.11.7.
- **Фоновый запуск**: `blender.exe -b --factory-startup --python-expr "..."` → `BLENDER_PY_OK 4.1.1 3.11.7`, код 0.
- **Движки рендера Blender 4.1.1**: `['BLENDER_EEVEE', 'BLENDER_WORKBENCH', 'CYCLES']`; `BLENDER_EEVEE_NEXT` в 4.1 ещё отсутствует (появился в 4.2) — адаптер это учитывает. Проверены мини-рендеры EEVEE/Workbench/Cycles.
- **Интеграция**: `engines/blender.mjs` (адаптер) + `engines/blender/templates/scene_base.py` (библиотека) + `engines/blender/scripts/hello_cube.py` (пример/фикстура). Адаптер:
  - `health()` — путь, версия, фоновый Python;
  - `generate()` — запускает Python-скрипт сцены в `-b --factory-startup`, скрипт строит сцену и сохраняет `.blend` в `projects/<имя>/source/blender/generated/<sceneId>.blend`;
  - `render()` — рендерит чанки кадров из `.blend` (`-b file.blend -o <abs prefix> -s A -e B -a`) в PNG (чанки кэшируются маркером с renderKey), затем FFmpeg кодирует PNG-последовательность в H.264 yuv420p;
  - `preview()` — кадр из готового клипа; `cleanup()` — удаление чанков/клипа по запросу.
- **Скорость на этой машине** (AMD Ryzen 5 5625U, 6 ядер/12 потоков, Radeon iGPU): одиночный кадр 1920x1080 EEVEE из готового `.blend` — около 5–9 с с учётом старта Blender (~3–5 с) и компиляции шейдеров; исторические замеры `mixed_demo` (90 и 75 кадров, чанки 45/75; проект удалён 17.12) — в `PROJECT_STATUS.md`.
- **Ограничения**: EEVEE legacy использует screen-space refraction/SSR для стекла (приближение, не path tracing); Cycles доступен (`settings.engine: "CYCLES"`), но на CPU медленнее. GPU-ускорение зависит от драйверов. Сложные симуляции (частицы/физика) поддерживаются Python API Blender, готовых пресетов в библиотеке пока нет (базовые хелперы и примеры есть).

## 5. FFmpeg / FFprobe

- `ffmpeg 7.1-full_build-www.gyan.dev` и `ffprobe` в PATH (`W:\FFmpeg\ffmpeg-7.1-full_build\bin\`); конфигурация включает libx264, libx265, AAC, zscale (libzimg), lavfi и др.
- Использование в системе (`engines/ffmpeg.mjs`): `probe()` (JSON ffprobe: разрешение, r/avg/effective fps, кадры, длительность, кодеки, pixel format, аудио), `encodeImageSequence()` (PNG → H.264 yuv420p, `-frames:v` ограничивает длину), `concatClips()` (сначала stream-copy через concat demuxer с проверкой длительности; при несовпадении — нормализованный re-encode `fps/scale/setsar/format=yuv420p` + concat), `muxAudio()` (loop/pad/trim по длительности видео, `volume`, `afade` out, AAC 192k, видео stream-copy), `extractFrame()`, `makeContactSheet()`.
- Проверка: интеграционные тесты (сборка 2 движков + звук на фикстуре smoke), юнит-прогон probe на реальных файлах.

## 6. Python (QA и локальные ассеты)

- Системный Python 3.12.10: `C:\Users\yatsi\AppData\Local\Programs\Python\Python312\python.exe`. Установлены `PIL` (Pillow) и `numpy`; `cv2` отсутствует.
- `quality/analyze_frames.py`: считает luma mean/std/range и число квантованных цветов для контрольных кадров, помечает пустые кадры (`lumaStd < minStd` или `lumaRange < 8`).
- `integrations/procedural_asset.py`: детерминированная генерация PNG-постера/фона по prompt+seed (Pillow+NumPy), без сети.
- **Ограничение**: оптический поток (OpenCV) и vision-модели не подключены; Motion QA ограничен эвристикой `freezedetect` (advisory) и покадровым анализом; визуальная оценка композиции выполняется агентом по contact sheet.

## 7. Внешние провайдеры и MCP

- **Модели/генерация**: ключей `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GOOGLE_API_KEY` и др. в окружении нет (см. `.env.example`). Реализован только универсальный интерфейс asset-провайдеров: локальный процедурный (проверен) и OpenAI-совместимый image-провайдер (код есть, живой вызов не тестировался — статус `Implemented, live-untested`). Провайдеры видео/3D/аудио/TTS не реализовывались, чтобы не создавать фиктивные интеграции.
- **MCP**: в хост-окружении агента доступны MCP-серверы `penpot` и `qgis` (не относятся к производству видео и не использовались). Remotion MCP не требуется: официальные Remotion-скиллы уже установлены в `.opencode/skills/remotion-*`, Studio запускается локально через `scripts/studio.mjs`.

## 8. Быстрая перепроверка

```powershell
tools\node\node.exe scripts\kinetica.mjs doctor
tools\node\node.exe --test tests\
tools\node\node.exe scripts\kinetica.mjs engines
git log --oneline -5
gh repo view mtul-design/kinetica-studio --json name,visibility,url
```
