# IMPLEMENTATION_PLAN — фазы и статус

План следует приоритетам задания (сначала переиспользовать существующее, затем снять лимит 15 с, затем Blender/Remotion/FFmpeg-пайплайн, надёжность, QA, документация). Статусы: `DONE` — реализовано и проверено; `PARTIAL` — рабочая часть проверена, часть ограничена окружением; `PLANNED` — не реализовано (честно отражено в PROJECT_STATUS).

> **Историческая справка (2026-12-18):** демо-проекты, упомянутые в Phase 1–5 (`longform_demo`, `mixed_demo`, `ui_states_demo`), удалены при реструктуризации 17.12. Актуальные проекты — `ionfold`, `quest`, `quest_promo`, `quest_trip`, `quest_bookmark`, `_template` (см. `PROJECT_STATUS.md` §7).

## Phase 0 — Research & Foundation — DONE
- Инспекция существующего Remotion-окружения (package.json, remotion.config.ts, Root, скрипты, проекты, скиллы).
- Обнаружение Blender 4.1.1 (`W:\program files\blender\blender.exe`), проверка `--version` и фонового Python.
- Проверка FFmpeg/FFprobe 7.1, Python 3.12 + Pillow/NumPy, Node 26 (bundled), отсутствия Chrome/After Effects/DaVinci/Rive.
- Диагноз лимита 15 с (искусственный, не Remotion API).
- Созданы обязательные документы: README, AGENTS, ARCHITECTURE, IMPLEMENTATION_PLAN, PROJECT_STATUS, TASK_TRACKER, DECISIONS, REQUIREMENTS, INTEGRATIONS, TESTING_STRATEGY, SECURITY, CHANGELOG, `.env.example`, `docs/*`, `projAGENTS_MEMORY.md`.
- Git: baseline импортирован, приватный репозиторий `mtul-design/kinetica-studio`; изменения коммитятся/пушатся.
- MotionSpec v1 + JSON Schema, структура каталогов (`core/`, `engines/`, `quality/`, `integrations/`, `tests/`, `config/`, `skills/`, `agents/`, `assets/`, `infrastructure/`, `docs/`).

## Phase 1 — Core MVP (Remotion + длительность + надёжность) — DONE
- Снят лимит 15 с: `project.json` для Remotion-проектов, динамический `src/Root.tsx`, `new-project.mjs --duration/--fps`, обновлены lint/скиллы/шаблоны.
- `RemotionAdapter`: bundle-кэш, `renderMedia` чанками `frameRange`, `bt709`/`yuv420p`, прогресс, склейка чанков.
- `FFmpeg` медиа-слой: probe, encode PNG, concat (copy → reencode), audio mux, извлечение кадров, contact sheet.
- `JobStore`, `pipeline`, CLI `kinetica` (`doctor`, `render`, `status`, `detach`, `qa`, `plan`, `list`), фоновый воркер.
- Автоматический QA (техпроверки + пустые кадры + contact sheet) и Supervisor-коррекция.
- Приёмочный проект `longform_demo` (20 с, Remotion, QA PASS) — закрывает Test 1/2 в части 2D-логотипа и кинетической типографики.

## Phase 2 — Blender Integration — DONE (базовый уровень)
- `BlenderAdapter`: health, генерация `.blend`, чанковый headless-рендер PNG → H.264, прогресс, кэш чанков, cleanup, preview.
- `scene_base.py`: рендер-настройки (EEVEE/Cycles/Workbench), материалы (металл/стекло/эмиссия/coat), свет, камера, 3D-текст, keyframes/easing, сохранение `.blend`.
- `hello_cube.py` + smoke-фикстура; приёмочные 3D-сцены в `mixed_demo` (3D-интро и glass-сцена) — Test 3/4/6.
- `doctor` проверяет Blender и фоновый Python; интеграционные тесты рендерят Blender.

## Phase 3 — Multi-Agent Production — PARTIAL
- Реализованы: Director-планировщик (`core/director.mjs`: анализ брифа, выбор движка по сценам, распределение кадров, вертикаль/длинные планы), роли агентов в `agents/` и `docs/agents/roles.md`, навыки `unified-studio`/`blender-motion`, сценарий/договор для 2D-стиля, шаблоны.
- Ограничение: нет LLM-оркестрации (LangGraph) и автономного написания творческого кода без агента-исполнителя (агент = этот ИИ-агент + навыки); пайплайн исполняет подготовленный MotionSpec детерминированно. Это осознанное решение (ADR-006).

## Phase 4 — Professional Engines (After Effects, DaVinci/Fusion) — PLANNED (blocked by environment)
- Приложения не установлены; адаптеры не создавались (ADR-013).
- Рабочие аналоги: монтаж/звук/экспорт — FFmpeg; композитинг/графика — Blender + Remotion.
- Точка расширения: реализовать `MotionEngineAdapter` и зарегистрировать в `engines/index.mjs`, добавить сцены `engine: "<new>"` в MotionSpec.

## Phase 5 — Interactive Motion (Rive/Lottie) — PARTIAL
- Rive не установлен. Сделаны Remotion-сцены (`projects/quest_promo`, `projects/quest_trip`) и автономные HTML/CSS/JS-плееры (`projects/quest_trip/out/Quest-Trip.html`, `projects/quest_bookmark/out/Quest-Bookmark.html`).
- Lottie/Rive-экспорт не реализованы; при установке Rive — добавить адаптер/экспорт.

## Phase 6 — Autonomous Quality — PARTIAL/DONE
- DONE: технический QA, анализ пустых кадров, contact sheet, история отчётов, Supervisor-цикл перерендера сцены/пересборки, негативный тест QA.
- PARTIAL: Motion QA (freezedetect advisory; OpenCV/оптический поток отсутствует), Visual QA visión-моделями (нет ключей), автоматическая генерация «исправлений» контента (делает агент по контактному листу).
- Generative Asset subsystem: локальный процедурный провайдер (DONE, проверен), OpenAI-совместимый image-адаптер (Implemented, live-untested).

## Phase 7 — Production Readiness / Web UI — PARTIAL
- DONE: документация (полный набор), CLI, тесты (unit + integration), приёмочные проекты и QA-отчёты, Git-репозиторий, `.env.example`, безопасность/ограничения.
- PLANNED: Web UI (Dashboard/New Project/Workspace/Asset Library/Export Center), FastAPI, PostgreSQL/Redis/MinIO, Temporal/распределённые воркеры, аутентификация, мониторинг, бюджет-гарды внешних API, CI.
- Критерий перехода: появление серверного окружения/необходимости многопользовательской работы; ядро (MotionSpec, адаптеры, пайплайн, QA) уже отделено контрактами.

## Ближайшие шаги (если продолжать)

1. Подключить внешние ключи (Anthropic/OpenAI/Google) и реализовать `ModelProvider` + автономного Director/исполнителей на LangGraph (с тестами на реальных вызовах).
2. Добавить OpenCV-анализ (оптический поток, scene cut detection) в QA и порог для motion smoothness.
3. Web UI + FastAPI-обёртка над `core/pipeline.mjs` и файловым job-store (или замена на Redis/БД).
4. Адаптеры After Effects/DaVinci/Rive при установке приложений.
5. Пресеты Blender-симуляций (частицы/физика) в `engines/blender/` и шаблоны материалов.
6. CI (GitHub Actions self-hosted Windows runner с Blender/FFmpeg/Node) для автоматического прогона тестов и рендеров.
