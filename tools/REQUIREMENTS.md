# REQUIREMENTS — требования и трассировка

> **Историческая справка (2026-12-18):** таблица отражает трассировку задания от 2026-12-16; демо `longform_demo`, `mixed_demo`, `ui_states_demo`, `echoes_3d`, `confetti_club`, `nova_matter` удалены при реструктуризации 17.12. Актуальные проекты и доказательства — `PROJECT_STATUS.md` §7 (`ionfold`, `quest`, `quest_promo`, `quest_trip`, `quest_bookmark`, `_template`).

## A. Ключевые требования из первого задания (интеграция Blender + Remotion + FFmpeg)

| # | Требование | Статус | Доказательство / примечание |
|---|---|---|---|
| A1 | Использовать существующие Blender и Remotion, не дублировать | **Выполнено** | Remotion 4.0.548 из `node_modules`; Blender 4.1.1 `W:\program files\blender\blender.exe`; новых установок нет (INTEGRATIONS.md) |
| A2 | Инспекция окружения и документирование в INTEGRATIONS.md / PROJECT_STATUS.md | **Выполнено** | INTEGRATIONS.md, PROJECT_STATUS.md |
| A3 | Найти реальную причину лимита 15 с (не предполагать) | **Выполнено** | Причина: захардкоженные 900 кадров в шаблоне/Root/new-project + правила скиллов; не Remotion API/сервис/таймаут (INTEGRATIONS.md §3) |
| A4 | Убрать глобальный лимит 15 с; поддержка произвольной длительности (5–15 с, 30–60 с, 2–5 мин, 10–30 мин, длинные композиции) | **Выполнено** | `project.json`, `new-project.mjs --duration`, MotionSpec `durationFrames`/`durationSeconds` без верхнего предела; unit-тесты 5…3600 с; рендеры 20 с и 19.5 с |
| A5 | Blender: 3D, процедурная геометрия, камера, материалы, свет, 3D-типографика, headless Python API | **Выполнено** | `engines/blender.mjs`, `engines/blender/templates/scene_base.py`, сцены `mixed_demo` (intro 3D-текст, glass-сцена), `hello_cube.py` |
| A6 | Remotion: 2D motion graphics, типографика, UI, инфографика, data-driven, композиции любой длины | **Выполнено** | `engines/remotion.mjs` (renderMedia чанками), `longform_demo` (20 с), `mixed_demo` (3 Remotion-сцены), `ui_states_demo` |
| A7 | FFmpeg как общий медиа-слой: склейка, звук, кодирование, конвертация, concat, экспорт | **Выполнено** | `engines/ffmpeg.mjs`: probe, encodeImageSequence, concatClips (copy/fallback reencode), muxAudio, extractFrame, contact sheet |
| A8 | Единый интерфейс адаптеров (validate/prepare/generate/render/preview/export/getStatus/cleanup) | **Выполнено** | `engines/base.mjs` `MotionEngineAdapter`; адаптеры используют контракт, оркестратор не знает деталей движков |
| A9 | Анализ требований и выбор движка (Director) | **Выполнено (эвристики + агент)** | `core/director.mjs` `planFromBrief` (3D/материалы/физика → Blender, 2D/UI/данные → Remotion), CLI `plan`; творческие решения — агент по навыкам |
| A10 | Независимый рендер сцен, валидация, сборка, финальный экспорт в нужном формате | **Выполнено** | `core/pipeline.mjs`, `validateClip`, `concatClips`/`muxAudio`, экспорт `exports/<id>.mp4` |
| A11 | Смешанный проект: Blender + Remotion + FFmpeg в одном ролике | **Выполнено** | `projects/mixed_demo`: 2 Blender + 3 Remotion + звук FFmpeg = 19.5 с, QA PASS |
| A12 | Асинхронные задачи, не зависящие от HTTP-запроса | **Выполнено** | `render --detach` + `scripts/kinetica-worker.mjs` (отдельный detached-процесс), job-файлы; integration-тест detached |
| A13 | Прогресс рендера | **Выполнено** | `progress`, `completedFrames/totalFrames`, `current.sceneId/stage`, `scenes[].framesDone` в job JSON; `status --watch`; интегральный тест проверяет job |
| A14 | Возобновляемость, независимый ретрай, сохранение успешных сцен | **Выполнено** | Подписи сцен + маркеры, кэш чанков (Remotion/Blender), ретраи сцены, integration-тест «failed scene → fix → cached scenes reused» |
| A15 | Промежуточные файлы сохраняются до успешной сборки | **Выполнено** | `renders/chunks/`, `renders/scenes/`, `renders/_assembly/` не удаляются при сбоях; экспорт пишется атомарно |
| A16 | Настройки рендера на проект и сцену | **Выполнено** | `config/studio.config.json` defaults + `scene.settings` (chunkFrames, crf, concurrency, samples, engine, bloom и т.д.) |
| A17 | Большие проекты без загрузки всех кадров в память | **Выполнено** | Покадровый/чанковый рендер Remotion (Chromium → ffmpeg pipe), PNG-чанки Blender, FFmpeg потоковая склейка; в памяти только метаданные/прогресс |
| A18 | Автоматический QA и цикл самокоррекции | **Частично** | Технический QA + пустые кадры + contact sheet + Supervisor rerender/пересборка (DONE, тесты); vision/оптический поток — нет (PARTIAL) |
| A19 | Проектная структура (specification/source/assets/renders/previews/exports/qa_reports/logs/manifest.json) | **Выполнено** | Каталоги создаются пайплайном; `projects/mixed_demo` содержит source/renders/exports/qa_reports/logs/jobs/manifest.json; `previews/` создаётся адаптерами |
| A20 | Приёмочные проекты (2D motion, kinetic typography, 3D, liquid glass, interactive UI, combined) | **Выполнено с оговоркой** | T1/T2 — `longform_demo` (логотип+частицы, кинетическая типографика); T3/T4 — Blender-сцены `mixed_demo`; T5 — `ui_states_demo` (Remotion-видео + HTML-аналог, Rive не установлен); T6 — `mixed_demo`. У всех исходники, рендер, QA-отчёт |
| A21 | Тесты (unit/integration/e2e), SKIPPED с причиной при отсутствии движка | **Выполнено** | `tests/unit.test.mjs` (12), `tests/integration.test.mjs` (8) — 20/20 pass, 0 skipped; acceptance-проверка длинного экспорта — `ionfold` (30 с) |
| A22 | Генеративные ассеты: универсальный провайдер, работа без внешних API, кэш/метаданные | **Частично** | Локальный процедурный провайдер работает и протестирован; OpenAI-совместимый image-адаптер реализован, живьём не проверялся; видео/3D/аудио — не реализованы (нет ключей/окружения) |
| A23 | Безопасность: секреты, изоляция, лимиты, таймауты, очистка | **Частично** | Валидация путей/ID, spawn без shell, таймауты, `.env` игнор, отсутствие секретов в логах, документированные риски; нет контейнерной изоляции, budget-гарда и авто-ротации логов (SECURITY.md) |
| A24 | Обязательные документы и структура каталогов | **Выполнено** | README, AGENTS, ARCHITECTURE, IMPLEMENTATION_PLAN, PROJECT_STATUS, TASK_TRACKER, DECISIONS, REQUIREMENTS, INTEGRATIONS, TESTING_STRATEGY, SECURITY, CHANGELOG, .env.example, docs/*, agents/, skills/, integrations/, infrastructure/, quality/, tests/, core/, engines/, config/, assets/ |
| A25 | Web UI / Backend / PostgreSQL / Redis / MinIO / LangGraph / Temporal | **Не реализовано (PLANNED)** | Осознанное решение ADR-006: сервисов нет в окружении; локальный файловый job-store + CLI закрывают автономный локальный цикл. Задел: адаптеры/пайплайн изолированы |
| A26 | After Effects / DaVinci Resolve / Rive | **Недоступно (PLANNED)** | Не установлены; адаптеры не создавались (ADR-013) |

## B. Дополнительные требования пользователя (сессия)

| # | Требование | Статус | Доказательство |
|---|---|---|---|
| B1 | Видео длиннее 15 секунд | **Выполнено** | `projects/ionfold` 30.00 с (1800 кадров @60, звук, QA PASS); Quest-ролики 32–45,33 с; исторические демо 20 с / 19.5 с удалены 17.12 |
| B2 | Использовать скилл `ade` | **Выполнено** | Навык загружен и применяется: документационный гейт, проверки, `PROJECT_STATUS`/`TASK_TRACKER`/`CHANGELOG`, `projAGENTS_MEMORY.md`, коммиты |
| B3 | Залить существующее состояние в приватный GitHub-репозиторий и коммитить изменения | **Выполнено** | `gh repo create kinetica-studio --private`; baseline-коммит и последующие изменения в `main` (`origin`) |
| B4 | Назвать систему нормальным именем | **Выполнено** | **Kinetica Studio** (README, AGENTS, CLI, документация) |

## C. Нефункциональные требования

- **Автономность**: агент проходит цикл «бриф → сценарий/манифест → исходники → рендер → QA → исправление → экспорт» без подтверждения каждого шага; CLI поддерживает планирование, рендер, статус, QA.
- **Повторяемость**: детерминированные seed/параметры; кэш по подписям; тесты на фикстуре; версии инструментов зафиксированы в INTEGRATIONS.md.
- **Наблюдаемость**: job-файл, лог-файл, QA-отчёты JSON/MD/история, contact sheet.
- **Расширяемость**: новый движок = адаптер + регистрация (без переписывания оркестратора); новый ассет-провайдер = класс + регистрация.
- **Производительность**: 20 с 1080p Remotion — ~56 с; mixed_demo 19.5 с с двумя Blender-сценами — ~8 мин на CPU/iGPU (см. PROJECT_STATUS).
- **Совместимость**: старые проекты и пайплайн уровней 1–2 не сломаны (tsc, compositions, lint, QA stills).
