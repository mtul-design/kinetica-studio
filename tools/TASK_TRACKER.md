# TASK_TRACKER — Kinetica Studio

> **Историческая справка (2026-12-18):** проекты `longform_demo`, `mixed_demo`, `ui_states_demo`, `echoes_3d`, `confetti_club`, `nova_matter` и прежние `quest_*` удалены при реструктуризации 17.12. Актуальные проекты — `ionfold`, `quest`, `quest_promo`, `quest_trip`, `quest_bookmark`, `_template` (см. `PROJECT_STATUS.md` §7). Строки T-015…T-030 ниже — история выполненных проверок.

Статусы: `DONE` — выполнено и проверено; `PARTIAL` — рабочая часть проверена, часть ограничена; `PLANNED` — не начато; `BLOCKED` — внешнее ограничение. Обновлено 2026-12-18.

## Выполнено (с доказательствами)

| ID | Задача | Приоритет | Статус | Результат / доказательство |
|---|---|---|---|---|
| T-001 | Инспекция окружения: Remotion, Blender, FFmpeg, Python, Chrome, опциональные приложения | P0 | DONE | `doctor`; INTEGRATIONS.md §1–§6 |
| T-002 | Найти причину лимита 15 с | P0 | DONE | Искусственный: 900 кадров в шаблоне/Root/new-project + правила скиллов; не Remotion API (INTEGRATIONS.md §3) |
| T-003 | Снять лимит 15 с: `project.json`, динамический `Root.tsx`, `new-project --duration/--fps`, lint, скиллы | P0 | DONE | `remotion compositions` (TmpSmoke 600 кадров 20 с), unit-тесты 5…3600 с, `longform_demo` 20 с |
| T-004 | MotionSpec v1 + JSON Schema + валидация/миграция | P0 | DONE | `core/motion_spec/`, 5 JSON Schema, unit-тесты (валидность/ошибки/миграция/таймлайн) |
| T-005 | CLI `kinetica` (doctor/plan/render/status/qa/asset/engines/list) + фоновый воркер | P0 | DONE | `scripts/kinetica.mjs`, `kinetica-worker.mjs`; integration-тест detached + status |
| T-006 | RemotionAdapter: bundle, selectComposition, renderMedia чанками, прогресс, кэш, yuv420p/bt709 | P0 | DONE | `engines/remotion.mjs`; smoke/longform/mixed/ui рендеры; integration-тесты |
| T-007 | BlenderAdapter + `scene_base.py` + примеры сцен | P0 | DONE | `engines/blender.mjs`, `engines/blender/templates/scene_base.py`, `hello_cube.py`, `mixed_demo` 2 сцены; integration-тест smoke |
| T-008 | FFmpeg медиа-слой (probe, PNG→H.264, concat copy/fallback, audio mux, кадры, contact sheet) | P0 | DONE | `engines/ffmpeg.mjs`; `mixed_demo` (19.5 с + AAC); smoke/recovery тесты |
| T-009 | Файловый JobStore: статусы, прогресс, атомарная запись, события, восстановление | P0 | DONE | `core/job.mjs`; unit-тест персистентности; integration recovery-тест |
| T-010 | Пайплайн: независимый рендер сцен, кэш по SHA-256 подписи, ретраи, сборка, QA-цикл | P0 | DONE | `core/pipeline.mjs`; integration-тесты кэша/восстановления/приёмки |
| T-011 | Автоматический QA (техпроверки, пустые кадры, contact sheet, отчёты, история) | P1 | DONE | `quality/qa.mjs`, `quality/analyze_frames.py`; QA PASS на 3 проектах + smoke; негативный тест blank video |
| T-012 | Supervisor-коррекция (перерендер сцены с пустым кадром / пересборка) | P1 | DONE | Цикл в `core/pipeline.mjs`, `qa_reports/supervisor_decisions.json`; проверено кодовым путём и тестами пайплайна |
| T-013 | Director-планировщик по брифу (выбор движков, распределение кадров) | P1 | DONE | `core/director.mjs`; unit-тесты (remotion/blender/remotion, 300 с вертикаль) |
| T-014 | Asset providers: локальный процедурный + OpenAI-совместимый адаптер | P2 | PARTIAL | `integrations/`; локальный проверен integration-тестом; remote без ключа `not-configured`, живой вызов не тестировался |
| T-015 | Приёмочный проект `longform_demo` (Remotion 20 с) | P0 | DONE | `exports/longform_demo.mp4` 2.59 МБ, QA PASS, README, previews |
| T-016 | Приёмочный проект `mixed_demo` (Blender + Remotion + FFmpeg + звук, 19.5 с) | P0 | DONE | `exports/mixed_demo.mp4` 8.21 МБ, QA PASS (22 кадра), README, previews, `.blend` |
| T-017 | Приёмочный проект `ui_states_demo` (Test 5: UI состояния) | P1 | DONE | `exports/ui_states_demo.mp4` 8 с QA PASS + `interactive/index.html`; Rive-экспорт недоступен (см. T-104) |
| T-018 | Unit-тесты | P0 | DONE | 11/11 pass (`tests/unit.test.mjs`) |
| T-019 | Integration-тесты с реальными движками | P0 | DONE | 7/7 pass (`tests/integration.test.mjs`), суммарно 18/18 pass, 0 skipped |
| T-020 | Документация (README, AGENTS, ARCHITECTURE, IMPLEMENTATION_PLAN, STATUS, TRACKER, DECISIONS, REQUIREMENTS, INTEGRATIONS, TESTING, SECURITY, CHANGELOG, .env.example, docs/*, agents/*, skills/*) | P1 | DONE | Файлы в репозитории; проверены на соответствие фактам |
| T-021 | Обновление скиллов (video-orchestrator, motion-levels-1-2, шаблоны) + новые навыки unified-studio, blender-motion, automatic-qa | P1 | DONE | `.opencode/skills/`, `skills/`, `INSTALLED.md`; навыки зарегистрированы хостом |
| T-022 | Git: приватный репозиторий, baseline, коммиты изменений, push | P0 | DONE | `https://github.com/mtul-design/kinetica-studio` (private), baseline `c95d325`, коммиты `0182346`, `9853330`, `c06b3fb` + финальный docs-коммит запушены в `origin/main` |
| T-023 | Визуальная проверка контактных листов и исправление замечаний | P1 | DONE | Longform: обрезка подписи «54 000 кадров», серые переходы → clip-reveal; Mixed/UI просмотрены |
| T-024 | `projAGENTS_MEMORY.md` | P2 | DONE | Создан, отражает окружение/правила |
| T-025 | Проект `echoes_3d` — 30-секундный 3D-ролик ECHOES (Blender + Remotion + FFmpeg, маршрут B) | P1 | DONE | `projects/echoes_3d`: `exports/echoes_3d.mp4` 13.0 МБ, 30.0 с / 900 кадров / 1080×1920 @30, QA PASS (26 кадров, 0 issues), звук −18.5 LUFS / mean −20.4 dB; 3D-смартфон с эмиссивной Remotion-текстурой экрана, 3D-волна, 3D-иконка и титры; `.blend` в `source/blender/generated/` |
| T-026 | Вкус и арт-дирекшн: `art-direction` (+ шаблоны), адаптация `3d-skills` (`art-director`, `visual-critic`, `3d-artist`, `cinematographer`, `motion-designer`), интеграция в `AGENTS.md`/скиллы/роли/документацию | P0 | DONE | `.opencode/skills/`, `skills/creative/`, `skills/blender/`, `AGENTS.md`, `video-orchestrator`, `motion-levels-1-2` (+бланки), `unified-studio`, `blender-motion`, `agents/*.md`, `docs/agents/roles.md`, `README.md`, `INSTALLED.md`; ADR-017 |
| T-027 | CLI `kinetica preview` (look-dev старт/середина/конец для Blender/Remotion) + `add_bevel` в `scene_base.py` | P0 | DONE | `core/preview.mjs`, `scripts/kinetica.mjs`, `docs/api/cli.md`; unit-тест `resolvePreviewFrames`, интеграционный тест Blender+Remotion на smoke-фикстуре; `add_bevel` проверен в Blender 4.1.1; total 20/20 tests pass |
| T-028 | Проект `confetti_club` — 12-секундный 3D-моушн «КОНФЕТТИ CLUB» (Blender + Remotion + FFmpeg, маршрут B) | P1 | DONE | `projects/confetti_club`: `exports/confetti_club.mp4` 6.65 МБ, 12.0 с / 360 кадров / 1080×1920 @30, QA PASS (`ok:true`, 20 кадров, 0 issues), звук mean −19.5 dB / max −4.2 dB / −16.8 LUFS; `SCENARIO.md`, `brief.md`, `STYLE.md`, `SHOTS.md`, `REVIEW.md` (4.00/5), look-dev `burst-3d` первым, 6 правок; 3 Blender-сцены + `ConfettiEnd` Remotion |

## Запланировано / заблокировано

| ID | Задача | Приоритет | Статус | Причина / следующий шаг |
|---|---|---|---|---|
| T-101 | Web UI (Dashboard/New Project/Workspace/Asset Library/Export Center) + FastAPI | P2 | PLANNED | Нет серверного окружения; Phase 7. Обернуть `core/pipeline.mjs`/`JobStore`/`runQA` |
| T-102 | PostgreSQL/Redis/MinIO/Temporal или распределённые воркеры | P3 | PLANNED | Не нужны для локального режима (ADR-006); нужны при многопользовательской работе |
| T-103 | Model Provider (Anthropic/OpenAI/Google/Open-source) + LLM-мультиагентная оркестрация (LangGraph) | P2 | BLOCKED | Нет API-ключей в окружении; сначала настроить ключи и тесты реальных вызовов |
| T-104 | Адаптер Rive / экспорт `.riv` / Lottie | P3 | BLOCKED | Rive не установлен; HTML-аналоги — `projects/quest_trip/out/Quest-Trip.html`, `projects/quest_bookmark/out/Quest-Bookmark.html` |
| T-105 | Адаптеры After Effects (ExtendScript/UXP) и DaVinci Resolve/Fusion | P3 | BLOCKED | Приложения не установлены; при установке — реализовать `MotionEngineAdapter` |
| T-106 | OpenCV оптический поток / scene-cut / Vision QA | P2 | PLANNED | OpenCV и vision-модели недоступны; добавить в `quality/` после установки/ключей |
| T-107 | Blender-пресеты частиц/физики/Geometry Nodes | P3 | PLANNED | Базовые хелперы есть; нужны запекаемые симуляции под чанковый рендер |
| T-108 | Живой тест `openai-compatible` image-провайдера | P3 | BLOCKED | Нужен `OPENAI_API_KEY`/совместимый endpoint |
| T-109 | Бюджет-гард внешних API, авто-ротация логов/истории QA | P3 | PLANNED | SECURITY.md §3–§4 |
| T-110 | CI (GitHub Actions self-hosted Windows runner) | P3 | PLANNED | Нужен runner с Blender/FFmpeg/Node |
| T-111 | Полноценная «трансформация логотипа» в Test 1 (сейчас появление + орбиты + дыхание) | P3 | PLANNED | Исторический проект `longform_demo` удалён; при необходимости расширить 2D-ролик на базе `quest_promo` или нового проекта |
| T-112 | Автоматическая браузерная проверка `interactive/index.html` | P3 | PLANNED | Нет запущенной браузерной автоматизации для локального HTML |

## Блокеры
- Внешние ключи (LLM/изображения/видео/3D/аудио) — отсутствуют.
- After Effects, DaVinci Resolve/Fusion, Rive, OpenCV, Docker/Postgres/Redis — не установлены.
- Сеть до GitHub периодически нестабильна (TLS/schannel); push выполнен с повтором.

## История удалённых проектов (реструктуризация 17.12)
- `nova_matter` (NØVA CORE / Matter in Motion, 30 с, 1920×1080 @60, Blender + Remotion + FFmpeg) — выполнен и удалён; заменён `projects/ionfold`.

- [x] 2026-12-17 · Ionfold — девять сцен, контроль стыков и звука.

## 2026-12-17 · Реструктуризация (root = projects + tools, GitHub = tools only)

| ID | Задача | Приоритет | Статус | Результат / доказательство |
|---|---|---|---|---|
| T-031 | Корень только `projects/` и `tools/`; движок/навыки/доки/зависимости перенесены в `tools/` | P0 | DONE | `core/tools.mjs` (`TOOLS_DIR`/`ROOT`), `resolvePublicDir`, Junction `projects/node_modules` → `tools/node_modules`; `tools/scripts`, `tools/core`, `tools/engines`, `tools/quality`, `tools/src`, `tools/tests`, `tools/public`, `tools/docs`, `tools/.opencode/skills` |
| T-032 | Удалены ненужные файлы/проекты/кэши | P1 | DONE | удалены `FormaNova/`, старые проекты и все кэши/рендеры/логи; на момент реструктуризации оставлены `projects/ionfold` и `projects/_template`; 17–18.12 созданы новые Quest-проекты (см. ниже) |
| T-033 | GitHub: только исходники `tools/`, чистая история | P0 | DONE | whitelist `.gitignore`, orphan-коммит + force-push `origin main`; локальный архив прежней истории — `archive/pre-restructure` |
| T-034 | Проверка после реструктуризации | P0 | DONE | `doctor` READY; `tsc --noEmit -p tools/tsconfig.json` 0 ошибок; `tools\node\node.exe --test tools\tests\` 20/20 pass |

## 2026-12-17–18 · Текущие проекты и синхронизация документации

| ID | Задача | Приоритет | Статус | Результат / доказательство |
|---|---|---|---|---|
| T-035 | `projects/ionfold` — NØVA CORE · Matter in Motion | P0 | DONE | 30 с, 1920×1080 @60, звук; `exports/NOVA.mp4` (71 МБ), QA PASS; `REVIEW.md` 4/5; мастер `master.ps1`; интеграционный тест `kept project ionfold has a 30s export with passing QA report` |
| T-036 | `projects/quest` — ранняя итерация ролика Quest | P2 | DONE | HTML-прототип + Python/Remotion; версии `Quest.mp4`, `Quest-motion.mp4`, `Quest-Studio-V3.mp4`; черновик без `out/` |
| T-037 | `projects/quest_promo` — Remotion-промо «5 приёмов…» | P1 | DONE | 1080×1920 @30, 45,33 с (1360 кадров), звук, 7 сцен; `out/quest_promo.mp4` (22,9 МБ); `REVIEW.md` 4,20/5 |
| T-038 | `projects/quest_trip` — Quest · Две даты | P1 | DONE | 1080×1920 @60, 38 с, звук; `out/Quest-Trip.mp4` (52,8 МБ), `Quest-Trip.html`, обложка, `Quest-Source.zip` |
| T-039 | `projects/quest_bookmark` — Quest · Закладка | P1 | DONE | 1080×1920 @60, 32 с, звук; `out/Quest-Bookmark.mp4` (79,5 МБ), `Quest-Bookmark.html`, обложка, `Quest-Source.zip` |
| T-040 | Документация и память синхронизированы с фактическим составом `projects/` | P1 | DONE | обновлены `projAGENTS_MEMORY.md`, `README.md`, `PROJECT_STATUS.md`, `TASK_TRACKER.md`, `CHANGELOG.md`, `TESTING_STRATEGY.md`, `REQUIREMENTS.md`, `IMPLEMENTATION_PLAN.md`, `INTEGRATIONS.md`, `docs/setup/installation.md`, `docs/engines/blender.md`, `docs/specifications/motion-spec.md`, `docs/troubleshooting/common-issues.md`, `docs/agents/roles.md`, `skills/README.md`, `agents/creative.md`, `engines/blender/README.md`, скиллы `.opencode/skills/*`; убраны ссылки на удалённые демо и расхождения в счётчиках тестов |

## 2026-12-19 · Обязательное интервью перед новым видео

| ID | Задача | Приоритет | Статус | Результат / доказательство |
|---|---|---|---|---|
| T-041 | Полное интервью с пользователем перед каждым новым видео | P0 | DONE | скилл `video-interview` (SKILL + `references/questions.md` + `templates/interview.md`) и зеркало `skills/creative/video-interview/`; правило внесено в `AGENTS.md`, `video-orchestrator` (SKILL, routing, scenario_template), `art-direction` (8 ворот) и `templates/brief.md`, `INSTALLED.md`, `skills/README.md`, `projAGENTS_MEMORY.md`, `DECISIONS.md` (ADR-019); проверено: файлы на месте, ссылки/шаблоны согласованы, `git diff --check` чист |
| T-042 | Финальный открытый вопрос интервью о дополнительных пожеланиях | P1 | DONE | в `video-interview` (SKILL, `questions.md` 6.6, `templates/interview.md`) и зеркале: последним в `question` задаётся открытый вопрос с полем своего ответа («Нет, всё учтено» + пожелания пользователя), ответ пишется в `INTERVIEW.md`; обновлены `AGENTS.md`, `video-orchestrator`, `scenario_template.md`, `INSTALLED.md`, `skills/README.md`, `projAGENTS_MEMORY.md`; зеркала совпадают, zip пересобран |

## 2026-12-19 · Showrunner (вариант 2) — основной производственный режим

| ID | Задача | Приоритет | Статус | Результат / доказательство |
|---|---|---|---|---|
| T-042 | A/B-эксперимент Quest: solo-агент (v1) против showrunner (v2) | P1 | DONE | `quest_benefit_v1` (1 чат, ~41,0 млн токенов с cache read / ~0,54 млн без кэша, ~57 мин работы, звук заменён) vs `quest_benefit_v2` (3 чата: режиссёр + исполнитель + критик, 6 вызовов subagent, ~60,4 млн токенов / ~1,67 млн без кэша, ~1 ч 34 мин; критик нашёл P1–P6, v1 3,80 → v2 4,20/5); выбор пользователя — вариант 2 |
| T-043 | Сделать showrunner основным режимом и интегрировать | P0 | DONE | `AGENTS.md`; `video-orchestrator` SKILL (раздел showrunner, шаги 3–4, красные флаги, новый шаблон `templates/executor_task.md`); `motion-levels-1-2`; `art-direction` + зеркало; `unified-studio` + зеркало; `agents/{director,production,qa}.md`; `docs/agents/roles.md`; `skills/README.md`; `.opencode/skills/INSTALLED.md`; `projAGENTS_MEMORY.md`; `DECISIONS.md` (ADR-020); `PROJECT_STATUS.md`; `CHANGELOG.md`; `README.md`; `TASK_TRACKER.md` |
| T-044 | Проверка документации и публикация | P0 | DONE | `git diff --check` чист; unit-тесты 12/12; коммит и push в `origin main` (см. `git log`) |

## 2026-12-19 · `quest_method` — гайд «Выгрузи. Выбери. Разбей.» (редакция 2)

| ID | Задача | Приоритет | Статус | Результат / доказательство |
|---|---|---|---|---|
| T-045 | `projects/quest_method` — вертикальный гайд-ролик про Quest (30 с, 1080×1920 @60, звук): интервью → showrunner-цикл (режиссёр + 2 саб-агента, свежие критики на look-dev, полную сборку и финальный mp4) → редакция 2 по фидбеку пользователя (динамика, разнообразие, новый первый экран, стоковый звук Mixkit, финал «Всё это можно не делать самому → Просто пользуйся Quest.») | P1 | DONE | `REVIEW.md` 4,30/5, «ФИНАЛ ПРИНЯТ»; `out/quest_method.mp4` (8 750 302 байт, 30,000 с, H.264+AAC, −14,5 LUFS, TP −1,7 dBTP), `out/quest_method_cover.png` (кадр 232), `out/quest_method_storyboard.png` (20 кадров); документы: `INTERVIEW.md` (+§10), `brief.md`, `SCENARIO.md`, `STYLE.md`, `SHOTS.md`, `CONTRACT.md`, `sonic-system.md`, `EXECUTOR_TASK.md`, `EXECUTOR_REPORT.md` |
- 2026-12-20 · day_in_paper — готов локальный MP4, 1080×1920, 60 fps, 80 с, звук −15 LUFS. Проверены кадры и позиции речи. Отчёты в projects/day_in_paper/.
