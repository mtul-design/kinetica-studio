# MotionSpec v1 — формат `manifest.json`

Центральный контракт между Director, пайплайном, адаптерами и QA. Валидатор — `core/motion_spec/index.mjs`, JSON Schema — `core/motion_spec/schema/` (`project`, `scene`, `animation`, `asset`, `export`).

## Верхний уровень (`project.schema.json`)

| Поле | Тип | Обязательно | Описание |
|---|---|---|---|
| `version` | `1` | да | Версия схемы; `migrateManifest` переводит манифесты без версии (v0) в v1 |
| `id` | string `^[a-z0-9][a-z0-9_-]*$` | да | Должен совпадать с именем каталога проекта |
| `title` | string | нет | Человеческое название |
| `format` | `{width, height, fps}` | да | `width/height` — положительные чётные целые; `fps` — целое 1..240. Верхнего предела разрешения/длительности нет |
| `output` | string | нет | Относительный путь внутри проекта; по умолчанию `exports/<id>.mp4`; `..` и абсолютные пути запрещены |
| `audio` | `{file, volume?, loop?, fadeOutSeconds?}` | нет | `file` — путь к аудиофайлу относительно каталога проекта; `volume` 0..4; `loop` boolean; `fadeOutSeconds >= 0`. Подмешивается FFmpeg после сборки видео |
| `maxSceneAttempts` | integer 1..20 | нет | Попыток на сцену по умолчанию (2) |
| `qa` | object | нет | Переопределения QA: `sampleFrames` (3–24), `minStd` (2.0), `freezeDetect` (true), `freezeDetectMaxSeconds` (600), `maxCorrections` (1) |
| `scenes` | array ≥1 | да | Сцены (`scene.schema.json`) |

## Сцена (`scene.schema.json`)

Общие поля:
- `id` (string, `^[a-z0-9][a-z0-9_-]*$`, уникален в проекте), `title` (нет), `engine` (`remotion` | `blender`), `durationFrames` (integer >0) **или** `durationSeconds` (>0; пересчитывается `round(sec*fps)`), `retries` (0..10 — дополнительное число повторов к первой попытке), `settings` (object — параметры движка).

Для `engine: "remotion"`:
- `entry` — путь к Remotion entry относительно проекта (файл должен существовать);
- `composition` — id композиции (`^[A-Za-z0-9-]+$`);
- `startFrame` — необязательное смещение внутри композиции (integer ≥0; по умолчанию 0). Должно выполняться `startFrame + durationFrames <= durationInFrames` композиции;
- `settings`: `chunkFrames` (600), `crf` (18), `concurrency` (4), `gl` (`angle`), `imageFormat` (`jpeg`), `jpegQuality` (90), `inputProps` (object), `timeoutMs` (120000 на кадр).

Для `engine: "blender"`:
- `source` — путь к `.py`-скрипту сцены относительно проекта (файл должен существовать);
- `settings`: `engine` (`BLENDER_EEVEE` по умолчанию | `CYCLES` | `BLENDER_WORKBENCH`), `samples` (32), `chunkFrames` (300), `crf` (16), `preset` (`medium`), `blendPath` (необязательный относительный путь для `.blend`), `timeoutMs` (на чанк, по умолчанию 6 ч), а также произвольные ключи, которые читает скрипт сцены (`bloom`, `bloomIntensity`, `filmTransparent`, `viewTransform`, `look`, …).

> Движковые параметры намеренно не сведены к одному универсальному набору: общие поля типизированы, специфика живёт в `settings` и читается адаптером/скриптом.

## Вспомогательные схемы
- `animation.schema.json` — переносимые описания анимации (fps, durationFrames, именованные cubic-bezier easing, tracks с keyframes) для будущих конвертеров/инструментов; Blender-сцены используют `Track`/`keyframe` из `scene_base.py`, Remotion — `interpolate`.
- `asset.schema.json` — дескриптор ассета (`id, kind, path, provider, prompt, seed, license, meta`).
- `export.schema.json` — настройки экспорта (mp4, h264, aac/none, crf, preset, yuv420p, faststart, width/height/fps).
- `project.schema.json` — полный манифест.

## Версионирование и миграции
- `SCHEMA_VERSION = 1`. `migrateManifest()` принимает манифест без `version`/с `version: 0` и проставляет 1; неизвестные версии отклоняются `validateManifest` (`version must be 1`).
- При изменении контракта: увеличить `SCHEMA_VERSION`, добавить миграцию в `migrateManifest`, обновить JSON Schema, валидатор и тесты (`tests/unit.test.mjs`).

## Семантика кэша и подписи
Подпись сцены (`sceneSignature` в `core/pipeline.mjs`) = SHA-256 от:
`engine`, `durationFrames`, `startFrame`, `format`, эффективных `settings` и хэшей файлов:
- Remotion: все `.ts/.tsx/.js/.jsx/.json/.css/.html` в каталоге entry + `remotion.config.ts`, `package.json`, `engines/remotion.mjs`, `engines/ffmpeg.mjs`;
- Blender: скрипт сцены + `engines/blender/templates/scene_base.py` + `engines/blender.mjs`, `engines/ffmpeg.mjs`.

Маркер `renders/scenes/<sceneId>.json` хранит подпись, путь к клипу, probe-результат; совпадение подписи + валидный клип → сцена `cached`. Любое изменение исходника/настройки/формата/кода адаптера автоматически вызывает перерендер.

## Пример (Remotion-проект)
См. `projects/ionfold/manifest.json`: 1 Remotion-сцена `master` (1800 кадров = 30 с при 60 fps), звук `score.wav`, `qa.sampleFrames = 24`. Исторический пример многодвижкового манифеста (`projects/mixed_demo`, 5 сцен) удалён при реструктуризации 17.12.

## Валидация в коде
```js
import { loadManifest, validateManifest, totalFrames } from './core/motion_spec/index.mjs';
const manifest = loadManifest('projects/ionfold', { expectedId: 'ionfold' });
```
Ошибки собираются все сразу и бросаются `ManifestError` со списком.
