# PROJECT_STATUS — фактическое состояние Kinetica Studio

**Дата:** 2026-12-19  
**Примечание:** §1–§5 — исторические проверки 2026-12-16; приёмочные демо (`longform_demo`, `mixed_demo`, `ui_states_demo`, `echoes_3d`, `confetti_club`, `nova_matter`) удалены при реструктуризации 17.12. Актуальный состав `projects/` и статус — в §7.
**Процесс (2026-12-19):** перед каждым новым видео обязательно полное интервью с пользователем по скиллу `video-interview` → `INTERVIEW.md` + явное подтверждение; без него не начинаются `SCENARIO.md`, `new-project` и код (`AGENTS.md`, ADR-019). Основной производственный режим — showrunner (вариант 2): главный чат-режиссёр пишет документы и `EXECUTOR_TASK.md` и не пишет код; отдельный саб-агент-исполнитель делает ролик, свежий саб-агент-критик заполняет `REVIEW.md` (`AGENTS.md`, ADR-020).
**Репозиторий:** приватный GitHub `https://github.com/mtul-design/kinetica-studio` (ветка `main`; коммит внедрения showrunner — см. `git log -1`).
**Система:** Kinetica Studio — Remotion 4.0.548 + Blender 4.1.1 + FFmpeg 7.1, локальный файловый пайплайн с возобновляемым рендером и автоматическим QA.

## 1. Что проверено и работает (с доказательствами)

| Возможность | Статус | Доказательство |
|---|---|---|
| Инспекция существующего Remotion | **Verified** | `doctor`: Remotion 4.0.548, renderer 4.0.548; `remotion compositions` видит старые проекты; INTEGRATIONS.md §2 |
| Инспекция и переиспользование Blender 4.1.1 | **Verified** | `doctor`: `4.1.1 @ W:\program files\blender\blender.exe`, background Python 3.11.7; `hello_cube` и сцены `mixed_demo` отрендерены |
| Причина лимита 15 с найдена и устранена | **Verified** | INTEGRATIONS.md §3; `new-project.mjs tmp_smoke --duration=20 --fps=30` → композиция 600 кадров 20.00 с; `longform_demo` 600 кадров; `mixed_demo` 585 кадров |
| Remotion-рендер автоматический, чанками, любой длины | **Verified** | `longform_demo` 20.00 с (3 чанка по 200 кадров), `mixed_demo` Remotion-сцены (150/150/120 кадров), `ui_states_demo` (240 кадров), smoke-фикстура; QA PASS |
| Blender Python API headless, генерация `.blend`, рендер | **Verified** | `engines/blender/scripts/hello_cube.py`, `projects/mixed_demo/source/blender/scene_01_intro.py`, `scene_03_glass.py`; `.blend` в `source/blender/generated/`; клипы `intro-3d` (90 кадров), `glass-3d` (75 кадров) |
| FFmpeg: склейка, звук, кодирование, probe, кадры QA | **Verified** | `mixed_demo`: concat copy→reencode + muxAudio (AAC 44.1 kHz stereo), 19.5 с; smoke-тесты; QA-контактные листы |
| Единый контракт адаптеров + MotionSpec v1 | **Verified** | `engines/base.mjs`, `core/motion_spec/` + JSON Schema; unit-тесты валидации/миграции |
| Director-планировщик (выбор движков по брифу) | **Verified** | `core/director.mjs`, `kinetica plan` (пример: 3 сцены → remotion/blender/remotion, 90/120/150 кадров); unit-тесты |
| Асинхронные задачи, прогресс, detached-воркер | **Verified** | `render --detach` + `scripts/kinetica-worker.mjs`; `jobs/<id>.json` (progress, completedFrames, current, scenes, events); integration-тест detached + `status --json` |
| Возобновляемость, кэш сцен, независимый ретрай | **Verified** | integration-тесты: повторный запуск → `cached` (mtime клипов не меняется); изменение только Remotion-исходника → Blender остаётся cached; сломанная сцена → job failed, успешные сцены сохранены, после исправления перерендеривается только она |
| Автоматический QA + Supervisor-коррекция | **Verified (частично)** | `quality/qa.mjs`, `analyze_frames.py`, `contact_sheet.png`, `qa_report.json/.md`, история; негативный тест (чёрное видео → blank_frame); цикл коррекции в `core/pipeline.mjs`. Vision/оптический поток — нет |
| Генеративные ассеты | **Verified (локально) / Implemented (remote)** | `local-procedural` проверен тестом (детерминизм, кэш, метаданные); `openai-compatible` без ключа честно `not-configured`, живой вызов не тестировался |
| Старые 2D-проекты и скиллы не сломаны | **Verified** | `tsc --noEmit -p tsconfig.json` — 0 ошибок; `remotion compositions` перечисляет старые композиции; lint/QA-stills работают; старые `out/*.mp4` на месте |
| 30-секундный 3D-ролик ECHOES (3 Blender-сцены + 4 Remotion + FFmpeg-звук) | **Verified** | `projects/echoes_3d`: `exports/echoes_3d.mp4` 13.0 МБ, 30.0 с / 900 кадров / 1080×1920 @30, QA PASS (26 кадров, 0 issues); процедурный 3D-смартфон с эмиссивной Remotion-текстурой экрана, 3D-волна, 3D-иконка и титры; звук mean −20.4 dB / −18.5 LUFS |
| 12-секундный 3D-ролик «КОНФЕТТИ CLUB» (3 Blender-сцены + Remotion + FFmpeg-звук) | **Verified** | `projects/confetti_club`: `exports/confetti_club.mp4` 6.65 МБ, 12.0 с / 360 кадров / 1080×1920 @30, QA PASS (20 кадров, 0 issues), звук mean −19.5 dB / max −4.2 dB / −16.8 LUFS; 3D-коробка с крышкой и бантом, 39 форм конфетти, монета-смайлик с подмигиванием, 3D-«УРА!», финалка Remotion «ПОВОД — ПРОСТО ТАК.»; `REVIEW.md` 4.00/5, look-dev и 6 правок |
| Вкус, арт-дирекшн и look-dev (`art-direction`, `art-director`, `visual-critic`, `3d-artist`, `cinematographer`, `motion-designer`, `kinetica preview`) | **Verified (процесс + инструмент)** | Навыки и шаблоны в `.opencode/skills/` и `skills/`; `AGENTS.md`, `video-orchestrator`, `motion-levels-1-2`, `unified-studio`, `blender-motion`, роли агентов обновлены; `kinetica preview` проверен интеграционным тестом на Blender+Remotion smoke (сетки `previews/lookdev/*_sheet.png`, без клипов сцен); `add_bevel` проверен в Blender 4.1.1; рубрика `visual-critic`: нет оценок 1, взвешенный балл ≥ 3.5. Автоматической оценки эстетики по-прежнему нет — оценивает агент/человек по кадрам |

## 2. Приёмочные проекты (исторические; удалены при реструктуризации 17.12)

> Эти рендеры были проверены 2026-12-16 и удалены 17.12. В интеграционном тесте их заменил `projects/ionfold` (30 с, звук, QA PASS); фактический состав `projects/` — в §7.

| Проект | Движки | Параметры | Результат | QA |
|---|---|---|---|---|
| `projects/longform_demo` | Remotion (3 чанка × 200 кадров) | 1920×1080, 30 fps, 600 кадров = **20.00 с**, без звука | `exports/longform_demo.mp4` (2.59 МБ), `qa_reports/`, `previews/` | **PASS** (`ok:true`, 12 контрольных кадров, 0 issues) |
| `projects/mixed_demo` | Blender (90 + 75 кадров) + Remotion (150 + 150 + 120 кадров) + FFmpeg (concat, AAC звук) | 1920×1080, 30 fps, 585 кадров = **19.50 с**, AAC 44.1 kHz stereo | `exports/mixed_demo.mp4` (8.21 МБ), `qa_reports/`, `previews/`, `.blend` | **PASS** (`ok:true`, 22 контрольных кадра, 0 issues) |
| `projects/ui_states_demo` | Remotion (2 чанка × 120 кадров) + HTML/CSS/JS интерактив | 1080×1080, 30 fps, 240 кадров = **8.00 с** | `exports/ui_states_demo.mp4` (0.53 МБ), `interactive/index.html`, `qa_reports/`, `previews/` | **PASS** (`ok:true`, 8 контрольных кадров, 0 issues) |
| `projects/echoes_3d` | Blender (105 + 90 + 135 кадров: 3D-смартфон, 3D-волна, 3D-финал) + Remotion (165 + 120 + 180 + 105 кадров: запись, история, деталь, экспорт) + FFmpeg (сборка, AAC 48 кГц stereo) | 1080×1920, 30 fps, 900 кадров = **30.00 с**, звук — `source/audio/soundtrack.wav` (музыка + 44 SFX) | `exports/echoes_3d.mp4` (13.0 МБ), `qa_reports/`, `previews/`, `source/textures/`, `.blend` | **PASS** (`ok:true`, 26 контрольных кадров, 0 issues; звук mean −20.4 dB, max −1.8 dB, −18.5 LUFS) |
| `projects/confetti_club` | Blender (90 + 132 + 90 кадров: коробка, взрыв конфетти, смайлик-монета и «УРА!») + Remotion (48 кадров: финальная типографика) + FFmpeg (сборка, AAC 48 кГц stereo) | 1080×1920, 30 fps, 360 кадров = **12.00 с**, звук — `source/audio/soundtrack.wav` (фрагмент `music-happy-home.mp3` + 21 SFX) | `exports/confetti_club.mp4` (6.65 МБ), `qa_reports/`, `previews/approved-lookdev-*.png`, `source/audio/soundtrack.wav` | **PASS** (`ok:true`, 20 контрольных кадров, 0 issues; звук mean −19.5 dB, max −4.2 dB, −16.8 LUFS, true peak −4.1 dBTP) |
| `tests/fixtures/smoke` | Blender (8 кадров, 2 чанка) + Remotion (12 кадров, 3 чанка) | 320×180, 24 fps, 20 кадров = 0.83 с | создаётся тестами в `temp/kinetica-tests/` | **PASS** в integration-тестах (включая кэш/восстановление) |

Покрытие обязательных приёмочных проектов из ТЗ:
- **Test 1 (2D Motion Graphics, логотип):** акт 1 `longform_demo` — появление логотипа-сквиркла, орбиты частиц, побуквенное появление «KINETICA», плавное завершение/дыхание. (Полноценная «трансформация» логотипа ограничена рамками акта; при необходимости расширяется.)
- **Test 2 (Kinetic Typography):** акт 2 `longform_demo` и сцена `type-2d` в `mixed_demo` — несколько фраз, контролируемый easing, переходы.
- **Test 3 (3D Motion Graphics):** `intro-3d` в `mixed_demo` — 3D-текст, металлические/эмиссивные материалы, студийный свет, орбиты, движение камеры.
- **Test 4 (Liquid Glass):** `glass-3d` в `mixed_demo` — стеклянная сфера/тор (EEVEE SSR/refraction), эмиссивное ядро, отражения, свет, плавное движение камеры. Приближение EEVEE (не path tracing); Cycles доступен.
- **Test 5 (Interactive UI):** `ui_states_demo` — видео состояний idle → hover → pressed → active → success + рабочий HTML state machine. Rive не установлен → экспорт `.riv` не выполнялся (честно указано).
- **Test 6 (Combined Production):** `mixed_demo` — 3D + 2D + типографика + частицы/свечение (в 3D и 2D) + постобработка/сборка/звук FFmpeg.

## 3. Результаты тестов (финальный прогон)

```
tools\node\node.exe --test tests\
ℹ tests 20
ℹ pass 20
ℹ fail 0
ℹ skipped 0
ℹ duration_ms ~126 с (зависит от загрузки CPU)
```
- `tests/unit.test.mjs` — 12 тестов (MotionSpec, произвольные длительности до 3600 с, Director, JobStore, подписи/кэш, QA sampleTimes, кадры `kinetica preview`, конфиг шаблона, инструменты).
- `tests/integration.test.mjs` — 8 тестов (doctor; полный пайплайн smoke с Blender+Remotion+FFmpeg+QA; кэш/инкрементальность; сбой сцены и восстановление; `kinetica preview` Blender+Remotion без клипов сцен; detached job + status; QA reject blank video; ассет-провайдер; acceptance exports >15 с + ui_states).
- `tsc --noEmit -p tsconfig.json` — 0 ошибок; `lint-project.mjs longform_demo` и `ui_states_demo` — 0 ошибок/0 предупреждений.
- Визуально просмотрены: `projects/longform_demo/qa_reports/contact_sheet.png`, `projects/mixed_demo/qa_reports/contact_sheet.png`, `projects/ui_states_demo/qa_reports/contact_sheet.png`, промежуточная сетка 20 кадров `longform_demo`.

## 4. Замеры времени (эта машина: Ryzen 5 5625U, 6C/12T, Radeon iGPU)

| Этап | Время |
|---|---|
| `longform_demo` (600 кадров 1080p, Remotion, 3 чанка) | ~56 с (весь job с QA) |
| `mixed_demo`: `intro-3d` (90 кадров Blender EEVEE, чанки 45) | 3 мин 29 с (~2.3 с/кадр) |
| `mixed_demo`: `type-2d` (150 кадров Remotion, 2 чанка) | 24 с |
| `mixed_demo`: `glass-3d` (75 кадров Blender EEVEE) | 3 мин 21 с (~2.7 с/кадр) |
| `mixed_demo`: `stats-ui` (150 кадров Remotion) | 15 с |
| `mixed_demo`: `outro-2d` (120 кадров Remotion) | 10 с |
| `mixed_demo`: сборка FFmpeg (concat reencode + audio mux) | ~13 с |
| `mixed_demo`: QA (22 кадра + анализ + contact sheet) | ~15 с |
| `mixed_demo`: весь job | ~8 мин 07 с |
| `mixed_demo`: повторный запуск из кэша | секунды (без рендера сцен; QA пересобирается заново) |
| `ui_states_demo` (240 кадров 1080×1080 Remotion) | ~34 с (весь job) |
| `echoes_3d`: `intro-3d` (105 кадров Blender EEVEE, 1080×1920) | 197.6 с (~1.88 с/кадр) |
| `echoes_3d`: `wave-3d` (90 кадров Blender) | 164.4 с (~1.83 с/кадр) |
| `echoes_3d`: `outro-3d` (135 кадров Blender) | 253.5 с (~1.88 с/кадр) |
| `echoes_3d`: Remotion-сцены 165+120+180+105 кадров (1080×1920 @30) | 45.3 + 16.9 + 23.6 + 14.7 с |
| `echoes_3d`: весь job (7 сцен + сборка + звук + QA) | **757.5 с (~12 мин 37 с)** |
| `confetti_club`: `box-3d` (90 кадров Blender EEVEE, 1080×1920) / `burst-3d` (132) / `yay-3d` (90) | 174.8 с (~1.94 с/кадр) / 251.1 с (~1.90 с/кадр) / 175.0 с (~1.94 с/кадр) |
| `confetti_club`: `end-2d` (48 кадров Remotion) / сборка+QA | 21.1 с / ~18 с |
| `confetti_club`: весь job (4 сцены + сборка + звук + QA) | **650.1 с (~10 мин 50 с)**, все сцены с первой попытки |
| Integration-тесты (7, реальные движки) | ~60–105 с |

## 5. Ограничения и непроверенное (честно)

1. **After Effects, DaVinci Resolve/Fusion, Rive** — не установлены, адаптеров нет; интерактивный UI реализован HTML-аналогом, монтаж/звук — FFmpeg.
2. **Внешние генеративные API** (image/video/3D/audio/TTS) — не настроены (нет ключей). `openai-compatible` image-адаптер написан, но живой вызов не тестировался; видео/3D/аудио-провайдеры не реализованы. Единый Model Provider (Anthropic/OpenAI/Google) не реализован.
3. **Веб-UI, FastAPI, PostgreSQL, Redis, MinIO, LangGraph, Temporal** — не реализованы (нет сервисов в окружении; локальный файловый job-store + CLI закрывают автономный локальный цикл). См. DECISIONS.md ADR-006, IMPLEMENTATION_PLAN.md Phase 7.
4. **Vision QA и Optical Flow** — vision-модели не подключены, OpenCV отсутствует; Motion QA — эвристика `freezedetect` + визуальный просмотр агентом. Субъективное качество (композиция/эстетика) автоматически не оценивается: для него введены процесс `art-direction`, look-dev превью `kinetica preview` и доказательная рубрика `visual-critic` (оценка — агентом/человеком по кадрам, не автоматический балл).
5. **Blender EEVEE 4.1** — приближённое стекло/отражения (screen-space), не path tracing; Cycles доступен, но на CPU медленный. Готовых пресетов частиц/физики/Geometry Nodes нет (только общие хелперы и примеры); симуляции нужно запекать для чанкового рендера.
6. **Интерактивный HTML `ui_states_demo/interactive/index.html`** проверен статически (наличие состояний/логики); браузерная автоматизация кликов не запускалась.
7. **Один воркер на проект**, нет распределённого рендера и глобальной очереди; параллельные тяжёлые рендеры конкурируют за CPU/GPU.
8. **Budget guard** для платных внешних API и авто-ротация логов/истории QA не реализованы (SECURITY.md).
9. **CI** не настроен (тесты запускаются локально/агентом).
10. `Remotion` лицензия: для компаний может требоваться коммерческая лицензия (README).

## 6. Как запустить и продолжить

```powershell
tools\node\node.exe tools\scripts\kinetica.mjs doctor
tools\node\node.exe --test tools\tests\
tools\node\node.exe tools\scripts\kinetica.mjs render ionfold
tools\node\node.exe tools\scripts\studio.mjs quest_promo --no-open
```
Продолжение разработки — по `IMPLEMENTATION_PLAN.md` (ближайшие шаги: ModelProvider/LLM-оркестрация, OpenCV/vision QA, Web UI/FastAPI, адаптеры AE/DaVinci/Rive при установке, пресеты Blender-симуляций, CI). Текущие задачи и блокеры — `TASK_TRACKER.md`; решения — `DECISIONS.md`; интеграции — `INTEGRATIONS.md`.


## 2026-12-17 · `nova_matter` (удалён при реструктуризации)
Проект `nova_matter` (NØVA CORE / Matter in Motion, 30 с, 1920×1080 @60, Blender + Remotion + FFmpeg) был выполнен и проверен 17.12, затем удалён при реструктуризации; его место занял `projects/ionfold` (NØVA CORE · Matter in Motion, 30 с, 1080p60, QA PASS).

## 2026-12-17 · Ionfold
NØVA CORE — 30 с, 1080p60, AAC. projects/ionfold/exports/NOVA.mp4. QA пройден.

## 2026-12-17 · Реструктуризация: корень = `projects/` + `tools/`, в GitHub только `tools/`

| Изменение | Статус | Доказательство |
|---|---|---|
| Корень рабочего пространства состоит из `projects/` и `tools/` (+ `.git`, `.gitignore`) | **Verified** | листинг корня; на момент реструктуризации сохранены `projects/ionfold` и `projects/_template`; `tools/` содержит движок/навыки/документацию/`node`/`node_modules`/`cache`/`temp` |
| Ненужное удалено | **Verified** | удалены `FormaNova/`, старые проекты (`nova_matter`, `nova_form_in_motion`, `nova_phase`, `echoes_3d`, `confetti_club`, `echoes_promo`, прежние `quest_*`, `longform_demo`, `mixed_demo`, `ui_states_demo`), кэши/рендеры/логи/previews; 17–18.12 созданы новые `quest`, `quest_promo`, `quest_trip`, `quest_bookmark` |
| Движок работает из `tools/` | **Verified** | `kinetica doctor` — READY; `tsc --noEmit -p tools/tsconfig.json` — 0 ошибок; `tools\node\node.exe --test tools\tests\` — 20/20 pass (12 unit + 8 integration), 0 skipped |
| Зависимости проектов через `projects/node_modules` Junction → `tools/node_modules` | **Verified** | integration smoke (Remotion bundle проектов + preview) проходит; unit-тест проверяет Junction |
| В GitHub коммитятся только исходники `tools/` | **Verified** | orphan-коммит в `origin/main`; `git ls-files` содержит только `.gitignore` и `tools/...` (без `tools/node`, `tools/node_modules`, `tools/cache`, `tools/temp`) |
| Документация обновлена | **Verified** | `tools/README.md`, `tools/AGENTS.md`, `tools/docs/setup/installation.md`, `tools/docs/api/cli.md`, `tools/docs/architecture/overview.md`, `tools/ARCHITECTURE.md`, `tools/DECISIONS.md` (ADR-018), `tools/projAGENTS_MEMORY.md` |

## 7. Актуальный состав `projects/` (2026-12-18)

| Проект | Что это | Готовый результат | Документация / статус |
|---|---|---|---|
| `projects/ionfold` | NØVA CORE · Matter in Motion — 30 с, 1920×1080 @60, звук; Blender-модель → Python-рендер → Remotion-слой → синтез звука | `exports/NOVA.mp4` (71 МБ), `qa_reports/` | QA PASS; `REVIEW.md` 4/5; `README.md`, `master.ps1` |
| `projects/quest` | Ранняя итерация ролика Quest (17.12): HTML-прототип + Python/Remotion | `Quest.mp4`, `Quest-motion.mp4`, `Quest-Studio-V3.mp4` | Черновик без `out/` и README; сценарий/ревью в корне проекта |
| `projects/quest_promo` | Remotion-промо «5 приёмов, чтобы сдвинуть зависшую задачу» — 1080×1920 @30, 45,33 с (1360 кадров), звук, 7 сцен | `out/quest_promo.mp4` (22,9 МБ) | `REVIEW.md` 4,20/5; `README.md`, `SCENARIO.md`, `CONTRACT.md` |
| `projects/quest_trip` | Quest · Две даты — 1080×1920 @60, 38 с, звук; Remotion-сцены + Python/Playwright-сборка | `out/Quest-Trip.mp4` (52,8 МБ), `Quest-Trip.html`, обложка, `Quest-Source.zip` | `README.md`, `SCENARIO.md`, `SHOTS.md`, `STYLE.md`, `REVIEW.md` |
| `projects/quest_bookmark` | Quest · Закладка — 1080×1920 @60, 32 с, звук; извлечённые компоненты прототипа + HTML/CSS-отрисовка и сборка | `out/Quest-Bookmark.mp4` (79,5 МБ), `Quest-Bookmark.html`, обложка, `Quest-Source.zip` | `README.md`, `SCENARIO.md`, `sonic-system.md`; рабочие материалы в `work/` |
| `projects/quest_method` | Гайд-ролик «Выгрузи. Выбери. Разбей.» (редакция 2): 1080×1920 @60, 30,0 с (1800 к), вертикаль, звук; 6 сцен, 120 BPM, бумажный стол Ember; финал «Всё это можно не делать самому → Просто пользуйся Quest.» | `out/quest_method.mp4` (8,34 МБ), `out/quest_method_cover.png` (кадр 232), `out/quest_method_storyboard.png` (20 кадров), `out/quest_method_draft.mp4` (история) | `INTERVIEW.md`, `brief.md`, `SCENARIO.md`, `STYLE.md`, `SHOTS.md`, `CONTRACT.md`, `sonic-system.md`, `EXECUTOR_TASK.md`, `EXECUTOR_REPORT.md`, `REVIEW.md` (4,30/5, «ФИНАЛ ПРИНЯТ»); звук — Mixkit 120 BPM + 15 стоковых SFX (`public/audio/SOURCES.md`), −14,5 LUFS / TP −1,7 dBTP |
| `projects/_template` | Шаблон нового Remotion-проекта | — | Используется `new-project.mjs` и `src/Root.tsx` |

- `projects/node_modules` — Junction на `tools/node_modules` (локально, не в git).
- Старые демо (`longform_demo`, `mixed_demo`, `ui_states_demo`, `echoes_3d`, `confetti_club`, `nova_matter`) удалены 17.12; упоминания о них в §1–§6 и других документах — исторические.
- A/B-проекты 18.12 (локально, не в git): `projects/ab_v1` и `projects/ab_v2` («Пульс», solo vs showrunner), `projects/quest_benefit_v1` и `projects/quest_benefit_v2` (Quest, 24 с, 1080×1920 @60, со звуком; v2 — 4,20/5). Пользователь выбрал вариант 2 (showrunner) основным; `quest_benefit_v2` — референс-пример цикла «режиссёр → исполнитель → критик» (3 чата, 6 вызовов `subagent`).

## 2026-12-19 · Основной производственный режим — showrunner (вариант 2)

| Изменение | Статус | Доказательство |
|---|---|---|
| A/B-эксперимент Quest: solo (v1) против showrunner (v2) | **Verified** | `quest_benefit_v1`: 1 чат, ~41,0 млн токенов (с cache read; без кэша ~0,54 млн), ~57 мин работы; `quest_benefit_v2`: 3 чата, 6 вызовов `subagent`, ~60,4 млн токенов (без кэша ~1,67 млн), ~1 ч 34 мин; оба 24 с / 1080×1920 @60 / звук; v2 — `REVIEW.md` 4,20/5 (критик нашёл P1–P6, после итерации 3,80 → 4,20); выбор пользователя — вариант 2 |
| Showrunner закреплён как основной режим | **Verified** | `AGENTS.md` (раздел «Основной производственный режим — showrunner (вариант 2)», запреты); `video-orchestrator` SKILL (раздел showrunner, шаги 3–4, красные флаги, `templates/executor_task.md`); `motion-levels-1-2`; `art-direction` + зеркало; `unified-studio` + зеркало; `agents/{director,production,qa}.md`; `docs/agents/roles.md`; `skills/README.md`; `.opencode/skills/INSTALLED.md`; `DECISIONS.md` ADR-020; `projAGENTS_MEMORY.md`; `README.md`; `PROJECT_STATUS.md`; `TASK_TRACKER.md` (T-042…T-044); `CHANGELOG.md` |
| Обязательное интервью `video-interview` сохранено | **Verified** | `AGENTS.md` шаг 2 и запреты; `video-orchestrator` шаг 0 и ворота; интервью проводится режиссёром до сценария/кода |
| Субагенты не порождают субагентов; fallback явный | **Verified** | в эксперименте у дочерней сессии инструмент `subagent` отсутствовал (fallback команды №2 зафиксирован в отчёте); правило внесено в `AGENTS.md`, `video-orchestrator`, `agents/director.md`, `docs/agents/roles.md`; основной режим требует главный чат верхнего уровня |
| Документы согласованы | **Verified** | `git diff --check` чист; unit-тесты 12/12; коммит и push в `origin main` |

## 2026-12-19 · `quest_method` — гайд «Выгрузи. Выбери. Разбей.» (редакция 2, финал)

| Изменение | Статус | Доказательство |
|---|---|---|
| Первый ролик, полностью прошедший новый цикл: `video-interview` (3 раунда + подтверждение) → showrunner-документы → исполнитель (этапы A/A2 → B/B2) → свежий критик (look-dev A2, полная сборка B2, финальный mp4) → финал | **Verified** | `projects/quest_method`: `INTERVIEW.md` (§10 — фидбек по черновику v1), `EXECUTOR_TASK.md`, `EXECUTOR_REPORT.md`, `REVIEW.md` (look-dev A2 4,30/5 → B2 4,30/5, «ПРОХОД» → финальная проверка mp4 «ФИНАЛ ПРИНЯТ», блокирующих правок нет) |
| Редакция 2 по 5 правкам пользователя (динамика/разнообразие, новый звук, новый первый экран, гайд-first с финалом «Просто пользуйся Quest.», исправление недочётов v1) | **Verified** | `out/quest_method.mp4` — 8 750 302 байт, H.264 1080×1920 @60, 1800 кадров = 30,000 с, AAC 48 кГц стерео; `ebur128` −14,5 LUFS, TP −1,7 dBTP, `volumedetect` mean −16,5 / max −1,8 дБ; `tsc --noEmit` и `lint-project.mjs` — 0 ошибок; QA 125 кадров (`previews/qa_r3/qa_grid.png`), финальные кадры `previews/final_mp4/`; 855/856 и 1079/1080 бесшовны (diff в исходниках max 1 / 14) |
| Звук полностью заменён на стоковый: Mixkit «Better Times are Coming» (120 BPM) + 15 SFX Mixkit (88 событий), сборка `scripts/build-audio.mjs` | **Verified** | `public/audio/SOURCES.md` (лицензии и URL), `sonic-system.md` §7/§9 и «Фактические метрики»; `public/audio/quest-method.wav` 48 кГц/16 бит/стерео/1 440 000 сэмплов; ограничения: LRA 1,4 LU и моно-потеря 3,9 LU — свойства трека; звук на слух и плавность на 60 fps не проверялись инструментально |
| Доп. материалы | **Verified** | `out/quest_method_cover.png` (1080×1920, побитово кадр 232 финала), `out/quest_method_storyboard.png` (1796×4177, 4×5 = 20 кадров финала с подписями) |
- 2026-12-20 · day_in_paper — готов локальный MP4, 1080×1920, 60 fps, 80 с, звук −15 LUFS. Проверены кадры и позиции речи. Отчёты в projects/day_in_paper/.
