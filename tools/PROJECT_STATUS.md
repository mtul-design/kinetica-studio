# PROJECT_STATUS — фактическое состояние Kinetica Studio

**Дата:** 2026-12-16  
**Репозиторий:** приватный GitHub `https://github.com/mtul-design/kinetica-studio` (ветка `main`; baseline-коммит `c95d325`, изменения этой сессии — `0182346` (ядро/адаптеры/тесты), `9853330` (приёмочные проекты), `c06b3fb` (документация/скиллы) и финальный docs-коммит; всё запушено в `origin/main`).  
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

## 2. Приёмочные проекты (реальные рендеры)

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
tools\node\node.exe scripts\kinetica.mjs doctor
tools\node\node.exe --test tests\
tools\node\node.exe scripts\kinetica.mjs render mixed_demo
tools\node\node.exe scripts\studio.mjs longform_demo --no-open
```
Продолжение разработки — по `IMPLEMENTATION_PLAN.md` (ближайшие шаги: ModelProvider/LLM-оркестрация, OpenCV/vision QA, Web UI/FastAPI, адаптеры AE/DaVinci/Rive при установке, пресеты Blender-симуляций, CI). Текущие задачи и блокеры — `TASK_TRACKER.md`; решения — `DECISIONS.md`; интеграции — `INTEGRATIONS.md`.


## 2026-12-17 ? `nova_matter` N?VA ? MATTER IN MOTION (30 ?, 1920?1080 @60, 3D + 2D + ????)

| ??????????? | ?????? | ?????????????? |
|---|---|---|
| ?????? ????? N?VA ? MATTER IN MOTION | **Verified** | `projects/nova_matter/exports/nova_matter.mp4`: 30.000 ?, 1800 ??????, 1920?1080 @ 60 fps, H.264 yuv420p + AAC 48 ??? stereo, 66.9 ??; QA PASS (`ok:true`, 36 ??????, 0 issues). |
| 11 ???? (2 Remotion + 9 Blender) | **Verified** | `manifest.json`; ????? ?????????? ??????????? ????????? ? ????????????; ????? ?????? `kinetic_2d` ????????????? ?????? ???, MP4 ??????????. |
| N?VA CORE, PC2-???????, ????????-????, 3D-???????, 2D?3D ?????? | **Verified** | `nova_lib.py`, `build_particle_cache.py`, `scene_04/05/07/08`, `scene_03_reveal.py`, `scene_06b_rings.py`, `KineticScene.tsx`; look-dev ????? ? ????????? ??????????? ????? ???????????. |
| ???????????? ???? 120 BPM | **Verified** | `source/audio/soundtrack.wav` + `cues.json` (514 ???????), ?14.9 LUFS, true peak ?1.0 dBFS; ffmpeg ebur128. |
| ?????????? ???? ? ??????????? ????? | **Verified** | `exports/nova_matter_contact_sheet.png` (20 ??????, 4?5) ? 39 PNG ? `exports/control_frames/`; 10 ?????? ????????? ???????. |
| ???? / ???-????? | **Verified** | `brief.md`, `STYLE.md`, `SHOTS.md`, `SCENARIO.md`, `REVIEW.md` (4.00/5; ????????? ???????? ????? ??????). |

## 2026-12-17 · Ionfold
NØVA CORE — 30 с, 1080p60, AAC. projects/ionfold/exports/NOVA.mp4. QA пройден.

## 2026-12-17 · Реструктуризация: корень = `projects/` + `tools/`, в GitHub только `tools/`

| Изменение | Статус | Доказательство |
|---|---|---|
| Корень рабочего пространства состоит из `projects/` и `tools/` (+ `.git`, `.gitignore`) | **Verified** | листинг корня; `projects/ionfold` и `projects/_template` сохранены, `tools/` содержит движок/навыки/документацию/`node`/`node_modules`/`cache`/`temp` |
| Ненужное удалено | **Verified** | удалены `FormaNova/`, старые проекты (`nova_matter`, `nova_form_in_motion`, `nova_phase`, `echoes_3d`, `confetti_club`, `echoes_promo`, `quest_*`, `longform_demo`, `mixed_demo`, `ui_states_demo`), кэши/рендеры/логи/previews |
| Движок работает из `tools/` | **Verified** | `kinetica doctor` — READY; `tsc --noEmit -p tools/tsconfig.json` — 0 ошибок; `tools\node\node.exe --test tools\tests\` — 20/20 pass (12 unit + 8 integration), 0 skipped |
| Зависимости проектов через `projects/node_modules` Junction → `tools/node_modules` | **Verified** | integration smoke (Remotion bundle проектов + preview) проходит; unit-тест проверяет Junction |
| В GitHub коммитятся только исходники `tools/` | **Verified** | orphan-коммит в `origin/main`; `git ls-files` содержит только `.gitignore` и `tools/...` (без `tools/node`, `tools/node_modules`, `tools/cache`, `tools/temp`) |
| Документация обновлена | **Verified** | `tools/README.md`, `tools/AGENTS.md`, `tools/docs/setup/installation.md`, `tools/docs/api/cli.md`, `tools/docs/architecture/overview.md`, `tools/ARCHITECTURE.md`, `tools/DECISIONS.md` (ADR-018), `tools/projAGENTS_MEMORY.md` |