# Архитектура — обзор

Полное описание компонентов, потоков данных и решений — в [ARCHITECTURE.md](../../ARCHITECTURE.md) и [DECISIONS.md](../../DECISIONS.md). Здесь краткая карта для быстрого входа.

Корень рабочего пространства: `projects/` (локальные проекты, не коммитятся) и `tools/` (вся студия; в GitHub коммитятся только исходники `tools/`). Пути `core/`, `engines/`, `quality/`, `scripts/` ниже — относительно `tools/`.

## Поток данных

1. **Бриф пользователя** → агент `video-orchestrator` (сценарий `SCENARIO.md`) → выбор маршрута:
   - 2D Remotion (`projects/<id>/project.json` + `index.tsx`/`Video.tsx`/`scenes/`), либо
   - Unified Studio (`projects/<id>/manifest.json`, MotionSpec v1, сцены Blender/Remotion).
2. **Director** (`core/director.mjs`, `kinetica plan`) выбирает движок на сцену и считает кадры; при необходимости агент правит манифест.
3. **Исполнение** (`kinetica render`):
   - `core/pipeline.mjs` загружает/валидирует MotionSpec, создаёт `JobStore` (`jobs/<jobId>.json`).
   - Для каждой сцены: проверка кэша по SHA-256 подписи → адаптер (`engines/remotion.mjs` или `engines/blender.mjs`) рендерит чанки с прогрессом → `validateClip` (ffprobe).
   - `engines/ffmpeg.mjs`: concat клипов (copy → fallback reencode) + `muxAudio` → `exports/<id>.mp4`.
   - `quality/qa.mjs`: технические проверки + контрольные кадры (`quality/analyze_frames.py`) + `contact_sheet.png` + отчёты; при ошибке Supervisor перерендеривает проблемную сцену в пределах `maxCorrections`.
4. **Статус/прогресс**: job-файл + `logs/<jobId>.log`; `kinetica status --watch`; detached-воркер для фонового выполнения.

## Границы модулей

- `core/` не знает внутренностей движков: только `MotionEngineAdapter` (`engines/base.mjs`) и `getAdapter()`.
- `engines/` реализуют `health/validate/generate/prepare/render/preview/export/getStatus/cleanup`.
- `quality/` работает с готовым медиафайлом и манифестом, не зависит от движков.
- `integrations/` — провайдеры ассетов (локальный процедурный + OpenAI-совместимый).
- `scripts/` — тонкие CLI-обёртки (`kinetica.mjs`, `kinetica-worker.mjs`) и существующие Remotion-скрипты.
- `agents/` и `skills/` — инструкции и рецепты для ИИ-агента, не исполняемый код.

## Расширение

- **Новый движок:** класс-наследник `MotionEngineAdapter`, регистрация в `engines/index.mjs`, значение `engine` в MotionSpec (`core/motion_spec/index.mjs` + JSON Schema), тесты/fixture, документация в `docs/engines/`.
- **Новый провайдер ассетов:** класс с `health`/`generate`, регистрация в `integrations/asset_providers.mjs`.
- **Новый формат/кодек:** поля `format`/`settings` в MotionSpec и `engines/ffmpeg.mjs`; проверки QA в `quality/qa.mjs`.
