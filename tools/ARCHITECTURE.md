# ARCHITECTURE — Kinetica Studio

Kinetica Studio — локальная автономная система производства моушн-видео. Она переиспользует существующее Remotion-окружение, локальный Blender и FFmpeg и добавляет между ними общий контракт (MotionSpec), адаптеры движков, надёжный пайплайн рендера и автоматический QA.

## 1. Компоненты

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                        Агент / Director (core/director.mjs)                  │
│  brief → анализ требований → выбор движков по сценам → MotionSpec manifest   │
│  (+ SCENARIO.md / CONTRACT.md для Remotion 2D-стиля)                         │
└───────────────────────────────┬──────────────────────────────────────────────┘
                                │  projects/<id>/manifest.json (MotionSpec v1)
                                ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                    CLI scripts/kinetica.mjs  (plan/render/status/qa/…)        │
│   render --detach → scripts/kinetica-worker.mjs (отдельный фоновый процесс)  │
└───────────────────────────────┬──────────────────────────────────────────────┘
                                ▼
┌──────────────────────────────────────────────────────────────────────────────┐
│                    Pipeline core/pipeline.mjs + JobStore core/job.mjs        │
│  • jobs/<jobId>.json: статус, прогресс (кадры/%), сцены, события, решения     │
│  • кэш сцен: renders/scenes/<sceneId>.json (SHA-256 подпись)                 │
│  • независимый рендер/ретрай сцен, продолжение после сбоя                     │
└───────┬───────────────────────────┬───────────────────────────┬──────────────┘
        │                           │                           │
        ▼                           ▼                           ▼
┌──────────────────┐      ┌──────────────────┐      ┌──────────────────────────┐
│ RemotionAdapter  │      │  BlenderAdapter  │      │  FFmpeg media layer      │
│ engines/remotion │      │  engines/blender │      │  engines/ffmpeg.mjs      │
│ bundle →         │      │  generate .blend │      │  probe / encode / concat │
│ selectComposition│      │  render PNG      │      │  audio mux / extract /   │
│ renderMedia      │      │  chunks          │      │  contact sheet           │
│ frameRange chunks│      │  (headless -b)   │      └──────────────────────────┘
└────────┬─────────┘      └────────┬─────────┘
         ▼                         ▼
  React/TSX композиции      Python-сцены на scene_base.py
  (projects/<id>/source/remotion) (projects/<id>/source/blender)
                                │
                                ▼  все сцены валидны (ffprobe)
┌──────────────────────────────────────────────────────────────────────────────┐
│                Assembly + QA + Supervisor correction loop                    │
│  FFmpeg concat (copy → fallback re-encode) → audio mux → exports/<id>.mp4    │
│  quality/qa.mjs: ffprobe checks → sampled frames → analyze_frames.py         │
│  → contact_sheet.png → qa_report.json/.md → при ошибке перерендер сцены      │
└──────────────────────────────────────────────────────────────────────────────┘
```

Отдельно сохраняется «прямой» Remotion-маршрут для 2D-роликов уровней 1–2: `projects/<id>/index.tsx` + `project.json` → `remotion studio` (живой предпросмотр), `qa-stills.mjs` (контрольные кадры), `remotion-cli render` или `kinetica render`.

## 2. MotionSpec v1 — единый контракт

`projects/<id>/manifest.json` описывает проект: формат (`width`, `height`, `fps`), выход, опциональную звуковую дорожку, лимиты попыток, QA-настройки и массив сцен. Каждая сцена:

```json
{
  "id": "glass-3d",
  "engine": "blender",
  "durationFrames": 75,
  "source": "source/blender/scene_03_glass.py",
  "settings": { "engine": "BLENDER_EEVEE", "samples": 24, "chunkFrames": 75 }
}
```

или

```json
{
  "id": "type-2d",
  "engine": "remotion",
  "durationFrames": 150,
  "entry": "source/remotion/index.tsx",
  "composition": "MixedType",
  "settings": { "chunkFrames": 75, "crf": 18, "concurrency": 4 }
}
```

- Валидация и миграция: `core/motion_spec/index.mjs` (`validateManifest`, `migrateManifest`, `loadManifest`, `totalFrames`, `sceneTimeline`, `sceneAtTime`).
- JSON Schema: `core/motion_spec/schema/{project,scene,animation,asset,export}.schema.json`.
- Ограничения длительности нет: `durationFrames` — любое положительное целое (или `durationSeconds`, пересчитывается через fps). Верхний предел отсутствует; практически ограничен диском/временем.
- Engine-specific параметры остаются в `settings` (адаптеры знают свои ключи), общие поля типизированы.
- Дополнительно Remotion-проекты имеют `project.json` (`width,height,fps,durationInFrames,audio`) — его читают `src/Root.tsx`, шаблон `projects/_template/index.tsx` и `scripts/new-project.mjs`.

## 3. Адаптеры движков

Контракт: `engines/base.mjs` — `MotionEngineAdapter`:

| Метод | Назначение |
|---|---|
| `health(config)` | Проверка установки/версии/доступности (Blender: `--version` + фоновый Python-пробник; Remotion: наличие пакетов) |
| `validate(scene, ctx)` | Проверка сцены до запуска |
| `generate(projectDir, scene, ctx)` | Генерация исходников движка (Blender сохраняет `.blend`; Remotion — no-op) |
| `prepare(projectDir, scene, ctx)` | Подготовка каталогов, эффективных настроек |
| `render(projectDir, scene, ctx)` | Рендер клипа сцены `renders/scenes/<sceneId>.mp4` (чанки, кэш чанков, прогресс) |
| `preview(projectDir, scene, ctx)` | Кадр предпросмотра из клипа |
| `export(projectDir, scene, ctx)` | Финансовый результат сцены для сборки (по умолчанию = `render`) |
| `getStatus(job, sceneId)` | Статус сцены в job |
| `cleanup(projectDir, scene, ctx)` | Удаление чанков/клипа по запросу (для корректировки) |

Регистрация — `engines/index.mjs` (`adapters`, `getAdapter`, `doctor`). Оркестратор не содержит ветвлений по конкретным движкам, кроме выбора адаптера и подписи исходников; новый движок добавляется реализацией контракта и регистрацией.

### RemotionAdapter (`engines/remotion.mjs`)
1. Валидирует `entry`, `composition`, `durationFrames`.
2. Бандлит entry через `@remotion/bundler` (`bundle`) в `cache/studio-bundles/<projectId>/<sourceHash16>`; повторно использует бандл по маркеру `.bundle-ok.json`.
3. Открывает headless-браузер (`openBrowser('chrome', {chromiumOptions:{headless:true, gl}})`), выбирает композицию (`selectComposition`), проверяет `startFrame + durationFrames <= composition.durationInFrames`.
4. Режет сцену на чанки `chunkFrames` (по умолчанию 600) и рендерит каждый `renderMedia({ codec:'h264', frameRange:[globalStart, globalEnd], muted:true, crf, pixelFormat:'yuv420p', colorSpace:'bt709', imageFormat:'jpeg', chromiumOptions:{gl:'angle'}, onProgress })`. Маркер чанка содержит `renderKey` (= подпись сцены) и число кадров; готовый чанк проверяется `ffprobe`.
5. Склеивает чанки в клип сцены (`concatClips`: stream-copy, при неудаче — нормализованный re-encode).
6. Прогресс: `onProgress(localFrames)` → pipeline пересчитывает общий прогресс job.

### BlenderAdapter (`engines/blender.mjs`)
1. Валидирует `.py`-источник и `settings.engine ∈ {BLENDER_EEVEE, CYCLES, BLENDER_WORKBENCH}`.
2. `generate()`: `blender -b --factory-startup --python <source> -- --prepare-only --blend-out <...>.blend --width … --height … --fps … --duration-frames … --settings-json '{…}'`; окружение `STUDIO_BLENDER_LIB=<repo>/engines/blender/templates`. Скрипт строит сцену через `scene_base.py` и сохраняет `.blend`.
3. `render()`: режет сцену на чанки кадров (по умолчанию 300), для каждого запускает `blender -b <blend> -noaudio -o <abs prefix> -s A -e B -a` (PNG-кадры `frame_0001.png`…), парсит `Fra:N` для прогресса, проверяет наличие всех кадров, пишет маркер чанка с `renderKey`.
4. После всех чанков кодирует PNG-последовательность через FFmpeg (`libx264`, `yuv420p`, `-frames:v durationFrames`, `faststart`) в клип сцены.
5. При повторном запуске готовые чанки с тем же `renderKey` пропускаются; при изменении исходника/настроек/формата/кода адаптера ключ меняется.

## 4. Пайплайн, кэш и восстановление (`core/pipeline.mjs`)

1. Загружает manifest, создаёт/открывает `JobStore` (`jobs/<jobId>.json`), пишет лог `logs/<jobId>.log`.
2. Для каждой сцены (или выбранных `--scene`):
   - считает **подпись сцены** (`sceneSignature`): SHA-256 от `engine`, `durationFrames`, `startFrame`, `format`, эффективных `settings` и хэшей файлов:
     - Remotion: все `.ts/.tsx/.js/.jsx/.json/.css/.html` в каталоге entry + `remotion.config.ts`, `package.json`, `engines/remotion.mjs`, `engines/ffmpeg.mjs`;
     - Blender: скрипт сцены + `scene_base.py` + `engines/blender.mjs`, `engines/ffmpeg.mjs`.
   - если маркер `renders/scenes/<sceneId>.json` совпадает по подписи, клип существует и проходит `validateClip` (ffprobe: разрешение, fps, длительность, число кадров, h264, yuv420p) — сцена помечается `cached` и не рендерится;
   - иначе — цикл попыток (до `maxSceneAttempts` / `scene.retries + 1`): `validate → prepare → generate → render → validateClip → запись маркера`; ошибки логируются, успешные сцены сохраняются, повторный запуск начинает с упавшей/изменённой сцены.
   - при провале одной сцены остальные независимые сцены всё равно рендерятся; сборка не запускается, пока все сцены не валидны.
3. **Сборка** (когда все сцены валидны): FFmpeg concat клипов (`renders/_assembly/video.mp4`), при наличии `audio` — `muxAudio` (loop/pad/trim, `volume`, `fadeOut`, AAC 192k, видео copy), атомарная запись в `exports/<id>.mp4`.
4. **QA**: `quality/qa.mjs` (см. ниже), отчёт `qa_reports/qa_report.json` + `.md` + `contact_sheet.png` + история `qa_reports/history/`.
5. **Supervisor-коррекция**: если QA не пройден и `corrections < qa.maxCorrections`:
   - для пустых кадров с известной сценой (`blank_frame` + `sceneId`) — очистка чанков/клипа/маркера этой сцены, перерендер, пересборка, повторный QA;
   - если сцена не определяется — повторная сборка.
   Все решения пишутся в `qa_reports/supervisor_decisions.json` и события job.
6. Итог: `job.status = succeeded | failed`, `output`, `qaReport`, `error`, `events`.

### Асинхронность и прогресс
- `kinetica render <project> --detach` создаёт job со статусом `queued` и запускает отдельный процесс `scripts/kinetica-worker.mjs` (`detached: true`, `unref`), сразу печатая `JOB_ID`, путь к job-файлу и логу. Долгий рендер не зависит от HTTP-соединения/родительского процесса.
- Job-файл обновляется атомарно (tmp + rename); запись прогресса троттлится (~180 мс), события и смена статусов — сразу. `kinetica status <project> [--job=id] [--watch] [--json]` читает job-файл и показывает процент, кадры, текущую сцену/стадию, статусы сцен.

## 5. QA и самокоррекция (`quality/`)

- **Технические проверки** (ffprobe): файл существует/читается, разрешение = format, эффективный fps (по кадрам/длительности) = format, длительность ±допуск, число кадров ±1, кодек h264, pixel format yuv420p, наличие аудио при `manifest.audio`.
- **Контрольные кадры**: `sampleTimes` — равномерные точки (по умолчанию 10–14) + границы сцен ±0.12 с, без t=0 (первый кадр 2D-ролика может быть пустым фоном по правилам стиля). Извлечение FFmpeg → `quality/analyze_frames.py` (Pillow/NumPy: luma mean/std/range, число цветов) → пустые кадры `lumaStd < minStd (2.0)` или `lumaRange < 8`.
- **Контактный лист** `qa_reports/contact_sheet.png` (для визуального контроля агентом/пользователем).
- **Motion-эвристика**: `freezedetect=n=-60dB:d=1.0` (advisory, отключаема в `qa.freezeDetect`, для видео ≤ `freezeDetectMaxSeconds` = 600 с); не является строгим гейтом.
- **Отчёт**: `qa_report.json` (машиночитаемый, с привязкой пустых кадров к сценам и временам), `qa_report.md` (человекочитаемый), история в `qa_reports/history/`.
- **Что не автоматизировано**: субъективная художественная оценка (vision-модели не подключены), оптический поток (OpenCV отсутствует), автоматическая перегенерация креативного контента — это делает агент по контактному листу и отчёту (Supervisor-цикл в пайплайне закрывает технические/пустые кадры).

## 6. Генеративные ассеты (`integrations/asset_providers.mjs`)

- `AssetProvider` (интерфейс `health`, `generate`) → `LocalProceduralProvider` (офлайн, Pillow+NumPy: детерминированный PNG по prompt+seed, sidecar-метаданные, кэш) и `OpenAICompatibleImageProvider` (`POST {baseUrl}/images/generations`, b64_json/url, кэш по параметрам, таймаут; требует `OPENAI_API_KEY`).
- CLI `kinetica asset --prompt=... --out=...` и `kinetica engines` (статус провайдеров).
- Внешние video/3D/audio/TTS провайдеры не реализованы — нет ключей/тестового окружения.

## 7. Проекты и файловая структура

Корень рабочего пространства состоит только из `projects/` (локальные проекты, в GitHub не коммитятся) и `tools/` (вся студия: движок, навыки, документация, локальные `node/`, `node_modules/`, `cache/`, `temp/`; в GitHub коммитятся только исходники `tools/`). Служебные `.git` и `.gitignore` — в корне.

```
projects/<id>/
  manifest.json            MotionSpec (для unified-пайплайна)
  project.json             параметры Remotion-композиции (для 2D-проектов)
  index.tsx / Video.tsx    Remotion entry (2D-проекты)
  source/remotion/         Remotion-исходники смешанного проекта
  source/blender/*.py      Blender-сцены
  source/blender/generated/*.blend  сгенерированные Blender-проекты
  renders/scenes/*.mp4     клипы сцен (кэш)
  renders/chunks/…         промежуточные чанки/PNG (кэш, переживает сбои)
  renders/_assembly/       промежуточная сборка
  renders/qa_frames/       извлечённые кадры QA
  exports/<id>.mp4         финальный файл
  previews/                превью-кадры
  qa_reports/              qa_report.json/.md, contact_sheet.png, history/, supervisor_decisions.json
  jobs/<jobId>.json        состояния job-ов
  logs/<jobId>.log         логи
```

`projects/` (целиком), `tools/node/`, `tools/node_modules/`, `tools/cache/`, `tools/temp/`, `tools/.env`, `__pycache__/` не коммитятся (см. `.gitignore`); в GitHub — только исходники `tools/`.

## 8. Почему без серверной инфраструктуры

В целевом окружении (один Windows-компьютер, локальный агент) нет запущенных PostgreSQL, Redis, MinIO, Temporal, Docker. Введение их без реальной необходимости усложнило бы запуск и противоречило бы принципу «переиспользуй существующее». Поэтому:
- очередь и состояние job-ов — атомарные JSON-файлы (переживают падение процесса, читаются вручную/CLI);
- асинхронность — отдельный процесс ОС (`detached`);
- масштабирование на несколько машин/параллельных воркеров и HTTP API (FastAPI) — задел на Phase 7: адаптеры и пайплайн уже разделены по контрактам, job-store можно заменить на Redis/БД без изменения движков (см. DECISIONS.md ADR-006).
