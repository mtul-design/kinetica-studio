# CHANGELOG - Kinetica Studio

## [2026-12-19] - quest_method: гайд «Выгрузи. Выбери. Разбей.» (редакция 2, финал)

### Added
- `projects/quest_method` (локально, не в git): вертикальный гайд-ролик про Quest — 1080×1920 @60, 30,0 с (1800 к), звук; 6 сцен на бумажном столе Ember, ритм 120 BPM: штампы мыслей → блок «Просто задача слишком большая» → «1 ВЫГРУЗИ» (лист, счётчик 0→8, скан) → «2 ВЫБЕРИ» (карточка с наездом) → «3 РАЗБЕЙ» (надрезы → полёт → 4 шага, «ПЕРВЫЙ ШАГ») → финал «Всё это можно не делать самому → Quest → Просто пользуйся Quest.». Документы: `INTERVIEW.md` (+§10 фидбек), `brief.md`, `SCENARIO.md`, `STYLE.md`, `SHOTS.md`, `CONTRACT.md`, `sonic-system.md`, `EXECUTOR_TASK.md`, `EXECUTOR_REPORT.md`, `REVIEW.md`.
- Звук: стоковые Mixkit — трек «Better Times are Coming» (Alejandro Magana, Synthpop, 120 BPM) + 15 SFX (попы, бумага, whoosh, wood-hit, success/chime), `scripts/build-audio.mjs`, `public/audio/quest-method.wav`, `public/audio/SOURCES.md`.
- Результаты: `out/quest_method.mp4`, `out/quest_method_cover.png` (кадр 232), `out/quest_method_storyboard.png` (20 кадров).

### Verified
- `REVIEW.md`: look-dev A2 4,30/5, полная сборка B2 4,30/5 «ПРОХОД», финальная проверка mp4 «ФИНАЛ ПРИНЯТ» (свежие критики-саб-агенты); `tsc --noEmit` и `lint-project.mjs` — 0 ошибок; QA 125 кадров; 855/856 и 1079/1080 бесшовны.
- Финальный mp4: 8 750 302 байт, H.264 1080×1920 @60 (1800 к, 30,000 с) + AAC 48 кГц стерео; `ebur128` −14,5 LUFS, TP −1,7 dBTP; `volumedetect` mean −16,5 / max −1,8 дБ. Не проверено инструментально: звук на слух, плавность на 60 fps; LRA 1,4 LU и моно-потеря 3,9 LU — свойства трека.

## [2026-12-19] - Showrunner (вариант 2) стал основным производственным режимом

### Added
- Шаблон `tools/.opencode/skills/video-orchestrator/templates/executor_task.md` — задание саб-агенту-исполнителю (`EXECUTOR_TASK.md`): цель, что читать, этапы A (рискованная сцена/look-dev) и B (остальные сцены), ограничения, команды проверки, что нельзя трогать, формат `EXECUTOR_REPORT.md`.

### Changed
- **Основной режим — showrunner (вариант 2):** главный чат = сценарист-режиссёр (интервью → `INTERVIEW.md`, документы, `EXECUTOR_TASK.md`; сам не пишет код сцен/звук и не монтирует); отдельный саб-агент-исполнитель (`subagent`, `general`) делает код/звук/look-dev/рендер и возвращает `EXECUTOR_REPORT.md`; отдельный свежий саб-агент-критик (`subagent`, `general`, visual-critic) проверяет фактические кадры и заполняет `REVIEW.md`; правки ≤ 2 итераций; финальный рендер после `REVIEW.md` (нет оценок 1, ≥ 3.5) и проверки кадров mp4 критиком. Субагенты не порождают субагентов; fallback при недоступности `subagent` фиксируется в отчёте.
- `AGENTS.md`: раздел «Основной производственный режим — showrunner (вариант 2)», шаг 3 и запреты; обязательное интервью `video-interview` сохранено.
- `video-orchestrator`: раздел showrunner, шаги 3–4 (передача исполнителю и независимый критик), новые красные флаги и шаблон `executor_task.md`; `motion-levels-1-2`: убрано «ролик делаешь один» → инструкция исполнителя, `REVIEW.md` заполняет свежий критик; `art-direction` (оба зеркала) и `unified-studio` (оба зеркала): роли showrunner-режима.
- `agents/{director,production,qa}.md`, `docs/agents/roles.md`: роли режиссёра-шоураннера, исполнителя и свежего критика, поток `EXECUTOR_TASK.md` → `EXECUTOR_REPORT.md` → `REVIEW.md`.
- `skills/README.md`, `.opencode/skills/INSTALLED.md`, `README.md`, `projAGENTS_MEMORY.md`, `DECISIONS.md` (ADR-020), `PROJECT_STATUS.md`, `TASK_TRACKER.md` — интеграция решения и статистика A/B.

### Verified
- A/B Quest (2026-12-18, оба ролика 24 с, 1080×1920 @60, со звуком): solo — 1 чат, ~41,0 млн токенов (с cache read; без кэша ~0,54 млн), ~57 мин чистой работы; showrunner — 3 чата (режиссёр + исполнитель + критик), 6 вызовов `subagent`, ~60,4 млн токенов (без кэша ~1,67 млн), ~1 ч 34 мин по часам; v2 прошёл ревью 4,20/5 (критик нашёл и закрыл P1–P6); выбор пользователя — вариант 2.
- Документация согласована (`git diff --check`), unit-тесты 12/12; изменения закоммичены и запушены в `origin main`.

## [2026-12-19] — Обязательное полное интервью перед каждым новым видео

### Added
- Скилл `video-interview` (`.opencode/skills/video-interview/`, зеркало `skills/creative/video-interview/`): зачем нужно интервью, 7 обязательных блоков (смысл, зритель/площадка/формат, содержание/материалы, тон/вкус/движение, звук, производство/приёмка, итог), банк вопросов с вариантами ответов (`references/questions.md`), шаблон `INTERVIEW.md` (`templates/interview.md`), правила 3 раундов по 4–6 вопросов через `question`, режим «реши сам» → «решение агента» + подтверждение, ворота и красные флаги.
- Финальный вопрос интервью — всегда открытый вопрос о дополнительных пожеланиях: в `question` заголовок «Дополнительные пожелания», вариант «Нет, всё учтено» и поле своего ответа; ответ дословно пишется в `INTERVIEW.md` (поле «Дополнительные пожелания») и учитывается в выводах и сводке.

### Changed
- `tools/AGENTS.md`: интервью обязательно до `SCENARIO.md`, `new-project` и кода; без подтверждённого `INTERVIEW.md` работа не начинается; добавлено в ворота качества и в запреты.
- `video-orchestrator` (`SKILL.md`, `references/routing.md`, `templates/scenario_template.md`): шаг 0 — материалы и полное интервью вместо «1–3 вопросов»; в сценарий добавлен раздел «0.1 Интервью»; обновлены ворота, маршрут и красные флаги; для правок полное интервью не требуется.
- `art-direction` (оба зеркала) + `templates/brief.md`: 8-е ворота — интервью `INTERVIEW.md` перед брифом; бриф строится на подтверждённых ответах, референсах и критериях успеха.
- `INSTALLED.md`, `skills/README.md`, `projAGENTS_MEMORY.md`, `TASK_TRACKER.md`, `PROJECT_STATUS.md`, `DECISIONS.md` (ADR-019) — скилл и правило зарегистрированы.

## [2026-12-18] — Quest-ролики и синхронизация документации с фактическим составом `projects/`

### Added — проекты Quest (локально, в `projects/`)
- **`projects/quest`** — ранняя итерация ролика Quest (17.12): HTML-прототип + Python/Remotion, версии `Quest.mp4`, `Quest-motion.mp4`, `Quest-Studio-V3.mp4`.
- **`projects/quest_promo`** — Remotion-промо «5 приёмов, чтобы сдвинуть зависшую задачу»: 1080×1920 @30, 45,33 с (1360 кадров), звук, 7 сцен; `out/quest_promo.mp4` (22,9 МБ); `REVIEW.md` 4,20/5.
- **`projects/quest_trip`** — Quest · Две даты: 1080×1920 @60, 38 с, звук; `out/Quest-Trip.mp4` (52,8 МБ), `Quest-Trip.html`, обложка, `Quest-Source.zip`.
- **`projects/quest_bookmark`** — Quest · Закладка: 1080×1920 @60, 32 с, звук; `out/Quest-Bookmark.mp4` (79,5 МБ), `Quest-Bookmark.html`, обложка, `Quest-Source.zip`.
- `projects/ionfold` (NØVA CORE · Matter in Motion, 30 с, 1080p60, QA PASS) сохранён; прежние демо (`longform_demo`, `mixed_demo`, `ui_states_demo`, `echoes_3d`, `confetti_club`, `nova_matter`) удалены при реструктуризации 17.12.

### Changed — документация и память
- Синхронизированы с фактическим составом `projects/`: `tools/projAGENTS_MEMORY.md`, `tools/README.md`, корневой `README.md`, `tools/PROJECT_STATUS.md` (§7), `tools/TASK_TRACKER.md`, `tools/docs/setup/installation.md`.
- Убраны ссылки на удалённые демо и расхождения в счётчиках тестов: `tools/TESTING_STRATEGY.md`, `tools/REQUIREMENTS.md`, `tools/IMPLEMENTATION_PLAN.md`, `tools/INTEGRATIONS.md`, `tools/docs/engines/blender.md`, `tools/docs/specifications/motion-spec.md`, `tools/docs/troubleshooting/common-issues.md`, `tools/docs/agents/roles.md`, `tools/skills/README.md`, `tools/agents/creative.md`, `tools/engines/blender/README.md`, `tools/.opencode/skills/{unified-studio,blender-motion,video-orchestrator}`, `tools/skills/{studio/unified-studio,blender/3d-motion}`.
- Счётчики тестов приведены к фактическим: 12 unit + 8 integration = 20/20; интеграционная проверка длинного экспорта — `projects/ionfold` (30 с, звук, QA PASS).
- Удалён нечитаемый mojibake-блок `nova_matter` в `PROJECT_STATUS.md` и `TASK_TRACKER.md`, заменён исторической справкой.

## [2026-12-17] — Реструктуризация: корень = `projects/` + `tools/`, в GitHub только `tools/`

### Changed
- Вся студия перенесена в `tools/`: `scripts/`, `core/`, `engines/`, `quality/`, `integrations/`, `src/`, `public/`, `config/`, `tests/`, `docs/`, `agents/`, `skills/`, `.opencode/skills/`, `assets/`, `infrastructure/`, документация и конфиги; туда же перенесены `node_modules/` и оставлен `node/`.
- `core/tools.mjs`: `TOOLS_DIR` (`tools/`) и `ROOT` (родитель `tools/`); все внутренние пути движка/QA/скриптов переведены на `TOOLS_DIR`, проекты остались в `ROOT/projects`.
- Remotion/TypeScript в проектах резолвят зависимости через локальный Junction `projects/node_modules` → `tools/node_modules`.
- `staticFile(...)`: `projects/<id>/public/` (если есть) или `tools/public/`; `RemotionAdapter` и `qa-stills.mjs` передают `publicDir` явно. `profiles`-кэши и тестовые temp перенесены в `tools/cache` и `tools/temp`.
- `RemotionAdapter` использует системный Chrome, чтобы Remotion не скачивал браузер в корень (`.remotion`).
- Обновлены README, AGENTS, docs/setup/installation, docs/api/cli, docs/architecture/overview, ARCHITECTURE §7, projAGENTS_MEMORY, README проекта ionfold.

### Removed
- `FormaNova/` (старый NOVA), старые проекты `nova_matter`, `nova_form_in_motion`, `nova_phase`, `echoes_3d`, `confetti_club`, `echoes_promo`, `quest_*`, `longform_demo`, `mixed_demo`, `ui_states_demo`.
- Кэши и промежуточные: `cache/`, `temp/`, `projects/*/renders|jobs|logs|previews`, `__pycache__`, `public/phase-frames`, `public/ionfold-plates`.

### Git
- Корневой `.gitignore` переписан на whitelist: версионируется только `tools/` (без `tools/node/`, `tools/node_modules/`, `tools/cache/`, `tools/temp/`) + `.gitignore`. История переписана в чистый orphan-коммит и запушена force в `origin/main`; локальный архив прежней истории — ветка `archive/pre-restructure`.

### Verified
- `kinetica doctor` — READY; `tsc --noEmit -p tools/tsconfig.json` — 0 ошибок; тесты 20/20 pass (12 unit + 8 integration), 0 skipped.

## [Unreleased] — 2026-12-16

### Added
- **Kinetica Studio** — имя и приватный GitHub-репозиторий `mtul-design/kinetica-studio`; baseline существующей сборки импортирован первым коммитом (`c95d325`).
- **MotionSpec v1** (`core/motion_spec/`): валидатор, миграция, таймлайн, JSON Schema (`project`, `scene`, `animation`, `asset`, `export`).
- **Унифицированный CLI** `scripts/kinetica.mjs`: `doctor`, `plan`, `render` (включая `--scene`, `--scene-force`, `--force`, `--max-attempts`, `--detach`, `--json`), `status` (`--watch`, `--json`), `qa`, `asset`, `engines`, `list`; фоновый воркер `scripts/kinetica-worker.mjs`.
- **Адаптеры движков** (`engines/`): `MotionEngineAdapter` (`base.mjs`), `RemotionAdapter` (bundle-кэш, `renderMedia` чанками `frameRange`, прогресс, `bt709`/`yuv420p`, склейка), `BlenderAdapter` (health + background Python, генерация `.blend`, чанковый PNG-рендер, FFmpeg-кодирование, прогресс, cleanup/preview), `engines/blender/templates/scene_base.py` (материалы/стекло/свет/камера/3D-текст/animation helpers), `hello_cube.py`.
- **FFmpeg медиа-слой** (`engines/ffmpeg.mjs`): `probe`, `encodeImageSequence`, `concatClips` (stream-copy с fallback на нормализованный re-encode), `muxAudio` (loop/trim/volume/fadeOut, AAC), `extractFrame`, `makeContactSheet`, `ffmpegHealth`.
- **Надёжный пайплайн** (`core/pipeline.mjs`, `core/job.mjs`): файловые job-файлы с атомарной записью, прогресс по кадрам/процентам, события, кэш сцен по SHA-256 подписи (исходники + настройки + формат + код адаптера), независимый ретрай и сохранение успешных сцен, chunk-кэш, атомарный экспорт, сборка только при валидных сценах, Supervisor-цикл коррекции по QA.
- **Автоматический QA** (`quality/qa.mjs`, `quality/analyze_frames.py`): технические проверки FFprobe, контрольные кадры + анализ luma (Pillow/NumPy), детект пустых кадров с привязкой к сценам, contact sheet, `freezedetect` (advisory), отчёты JSON/MD и история, `supervisor_decisions.json`.
- **Director-планировщик** (`core/director.mjs`): выбор движка по брифу (3D/Blender vs 2D/Remotion), распределение кадров, вертикаль/длинные планы, `kinetica plan`.
- **Генеративные ассеты** (`integrations/`): `AssetProvider`, `LocalProceduralProvider` (Pillow+NumPy, офлайн, детерминизм, кэш, метаданные), `OpenAICompatibleImageProvider` (HTTP `/images/generations`, кэш, таймаут; живой вызов не тестировался — нет ключа); `procedural_asset.py`.
- **Приёмочные проекты**: `projects/longform_demo` (Remotion, 20 с, QA PASS), `projects/mixed_demo` (Blender + Remotion + FFmpeg + звук, 19.5 с, QA PASS), `projects/ui_states_demo` (Remotion 8 с + `interactive/index.html`, QA PASS); README, previews, экспорт, QA-отчёты.
- **Тесты**: `tests/unit.test.mjs` (11), `tests/integration.test.mjs` (7), фикстура `tests/fixtures/smoke`.
- **Документация**: README, AGENTS, ARCHITECTURE, IMPLEMENTATION_PLAN, PROJECT_STATUS, TASK_TRACKER, DECISIONS, REQUIREMENTS, INTEGRATIONS, TESTING_STRATEGY, SECURITY, CHANGELOG, `.env.example`, `projAGENTS_MEMORY.md`, `docs/{architecture,agents,engines,api,specifications,setup,troubleshooting}/`, `agents/`, `skills/` (индекс + новые навыки), `infrastructure/`, `assets/`, `engines/blender/README.md`, `integrations/README.md`.
- **Новые навыки**: `.opencode/skills/unified-studio`, `.opencode/skills/blender-motion`; корневые `skills/studio/unified-studio`, `skills/blender/3d-motion`, `skills/quality/automatic-qa`.

### Added — 30-секундный 3D-ролик `echoes_3d` (ECHOES, маршрут B)
- **`projects/echoes_3d`** — первый смешанный 3D-проект: 30.0 с / 900 кадров / 1080×1920 @ 30 fps / звук, QA PASS (`ok:true`, 26 контрольных кадров, 0 issues).
  - Blender 4.1.1 (EEVEE, headless): `source/blender/phone_lib.py` (процедурный 3D-смартфон: скруглённая металлическая плита, стекло, эмиссивный экран-текстура, кнопки; `rounded_slab`, `make_screen_material`), `scene_01_intro.py` (3D-герой в студии: кольца, стеклянная/хромовая сферы, орбы, искры), `scene_02_wave.py` (21 капсула-эквалайзер, стеклянная сфера с розовым и лавандовым ядрами, прецессирующий тор), `scene_03_outro.py` (3D-иконка ECHOES с 5 полосами waveform, экструдированный «ECHOES», 3D-слоган «Твой голос — готовый текст.», телефон, кольца).
  - Remotion (`source/remotion/index.tsx`, `shared.tsx`, `scenes/*`): `EchoesRecord` (консоль → запись с живым текстом), `EchoesHistory` (6 aura-карточек), `EchoesDetail` (саммари и «Главное»), `EchoesExport` (TXT/MD/DOCX → «Поделиться») + текстуры экрана 1080×2340 `EchoesTexConsole`/`EchoesTexRecord` (`source/textures/tex_console.png`, `tex_record.png`).
  - Звук: `source/audio/build_soundtrack.mjs` → `soundtrack.wav` (кроссфейд-луп `music-soft-tech.mp3` + 44 SFX по кадрам, `alimiter` −1 dB); в mp4 mean −20.4 dB, max −1.8 dB, integrated −18.5 LUFS, true peak −1.7 dBTP.
  - Артефакты: `manifest.json`, `SCENARIO.md`, `CONTRACT.md`, `README.md`, `previews/01..07-*.png`, `qa_reports/`, `exports/echoes_3d.mp4` (13.0 МБ).
- **DECISIONS.md ADR-016**: 3D-экран — эмиссивная Remotion-текстура на процедурном смартфоне; кэш Blender-сцены не хэширует `phone_lib.py`/PNG — после их правок нужен `--scene-force=<id>`.

### Added — 12-секундный 3D-ролик `confetti_club` (КОНФЕТТИ CLUB, маршрут B)
- **`projects/confetti_club`** — авторский поп-арт 3D-моушн: 12.0 с / 360 кадров / 1080×1920 @30 fps / звук, QA PASS (`ok:true`, 20 контрольных кадров, 0 issues); 3 Blender-сцены (90 + 132 + 90 кадров) + Remotion-финалка (48 кадров) + FFmpeg-звук.
  - Вкус: `brief.md`, `STYLE.md` (палитра «Солнечный поп», Manrope 90/198 px, стоп-лист, два контрольных кадра), `SHOTS.md` (8 шотов, стыки S±12, варианты взрыва), `refs/README.md`, `REVIEW.md` (рубрика `visual-critic` 4.00/5, 0 оценок 1; 6 правок после look-dev).
  - Blender: `source/blender/confetti_lib.py` (общая коробка-подарок 2.06×1.56×1.75, крышка 2.28×1.78×0.26 с бантом, звезда с fan-триангуляцией под чистый bevel, монета-смайлик, 3D-«УРА!»), `scene_01_box.py` (масляная студия, anticipation крышки 38/47/56, срыв 68–89), `scene_02_burst.py` (кобальт, солнце r 2.35, 39 форм, ease-out + спираль), `scene_03_yay.py` (коралл, разворот монеты, подмигивание f48–64, буквы У/Р/А/! с onset 10/15/20/25, 14 форм орбиты). `viewTransform: Standard`, `look: None`, bloom 0.04–0.045, samples 16.
  - Remotion: `source/remotion/index.tsx` (`ConfettiEnd`: жёлтый фон, бейдж-смайлик 220 px, «CONFETTI CLUB», «ПОВОД —» 90 px, «ПРОСТО»/«ТАК.» 198 px, подпись 34 px; кириллица Manrope 600/700/800).
  - Звук: `source/audio/build_soundtrack.mjs` → `soundtrack.wav` (12.0 с, 48 кГц stereo; 12-с фрагмент `music-happy-home.mp3` 90.4–102.4 с + 21 SFX, мастер-гейн −0.8 дБ, limiter 0.891); в mp4 mean −19.5 dB / max −4.2 dB, −16.8 LUFS, true peak −4.1 dBTP; `music-happy-home.mp3` добавлен в `public/audio/SOURCES.md`.
  - Артефакты: `exports/confetti_club.mp4` (6.65 МБ), `qa_reports/qa_report.json`, `qa_reports/contact_sheet.png`, `previews/approved-lookdev-{box,burst,yay,end}.png`, `previews/lookdev` (в `.gitignore`); job 10 мин 50 с (Blender ~1.9 с/кадр 1080×1920).
  - Наблюдение: `confetti_lib.py` не входит в SHA-256 подпись Blender-сцены (как `phone_lib.py` в `echoes_3d`) — после правок библиотеки нужен `kinetica render confetti_club --scene-force=<id>`.

### Added — вкус, арт-дирекшн и look-dev (по гайду + `3d-skills`)
- **`art-direction`** (`.opencode/skills/art-direction/`, зеркало `skills/creative/art-direction/`): обязательный процесс из 7 ворот — `brief.md`, референсы с «что беру», `STYLE.md` (постоянное/переменное/исключить, два контрольных кадра, рискованные места), `SHOTS.md` (что движется/что неподвижно, аниматик/метки, покрытие таймлайна), рискованная сцена первой в дешёвом look-dev, 2–3 варианта ключевого движения и «один эффект за раз», `REVIEW.md`; шаблоны `templates/{brief,style,shots,review}.md`; разделы «плохо → хорошо», 3D-чек-лист, 2D-заметки, типовые симптомы, формула правок.
- **`art-director`** (`references/taste.md` — профиль вкуса, `references/visual-library.md` — библиотека референсов и принципы без сети), **`visual-critic`** (рубрика 1–5 с весами, доказательные замечания, ворота: нет оценок 1, взвешенный балл ≥ 3.5), **`3d-artist`**, **`cinematographer`**, **`motion-designer`** — адаптированы из пакета `3d-skills` под Blender 4.1/Remotion Kinetica Studio; зеркала в `skills/creative/` и `skills/blender/`.
- **CLI `kinetica preview <project>`** (`core/preview.mjs`, `scripts/kinetica.mjs`): дешёвые look-dev кадры start/mid/end для сцен манифеста — Blender из `.blend` с `--scale/--samples/--engine` (Workbench для блокинга), Remotion через `qa-stills`; сетка `previews/lookdev/<sceneId>_sheet.png` (`.gitignore`). Полный клип сцены не создаётся.
- **Интеграция ворот:** обновлены `AGENTS.md`, `video-orchestrator` (SKILL/routing/scenario_template), `motion-levels-1-2` (+ бланки `level1_contract.md`, `level2_contract.md`, `vertical_addon.md`), `unified-studio`, `blender-motion`, `agents/{creative,director,production,qa}.md`, `docs/agents/roles.md`, `docs/api/cli.md`, `docs/engines/blender.md`, `engines/blender/README.md`, `skills/README.md`, `INSTALLED.md`, `README.md`; в `scene_base.py` добавлен `add_bevel(obj, width, segments, angle_limit)`; в `motion-levels-1-2` — требование данных в одном объекте `PROJECT`, проверки длинной фразы/короткого аудио и маски фиксированной ширины.
- **Тесты:** unit-тест `resolvePreviewFrames` (старт/середина/конец, clamp явных кадров) и интеграционный тест `kinetica preview` на smoke-фикстуре (Blender + Remotion, PNG-сетки, отсутствие клипов сцен) → **20/20 pass**.

### Changed
- **Снят искусственный лимит 15 секунд:** `projects/_template/index.tsx` и `src/Root.tsx` читают `project.json` (`width,height,fps,durationInFrames`); `scripts/new-project.mjs` получил `--duration=<сек>` и `--fps=<n>` и пишет `project.json`; старые проекты без `project.json` работают с fallback 900 кадров / 60 fps.
- `scripts/lint-project.mjs` определяет вертикальность по `project.json`.
- `package.json`: добавлены скрипты `kinetica`, `doctor`, `test`.
- Обновлены скиллы и шаблоны: `.opencode/skills/video-orchestrator/` (SKILL, routing, scenario_template), `.opencode/skills/motion-levels-1-2/` (SKILL, level1/level2 contract blanks, vertical_addon), `.opencode/skills/INSTALLED.md` — 15 с только дефолт, 3D/Blender и смешанные проекты разрешены, добавлены новые навыки.
- `.gitignore`: исключены `node_modules/`, `tools/`, `cache/`, `temp/`, `projects/*/renders/`, `projects/*/jobs/`, `projects/*/logs/`, `.env`, временные файлы.

### Fixed
- Remotion-клипы теперь кодируются в `yuv420p` (через `colorSpace: 'bt709'`), а не `yuvj420p`; валидация fps использует `effectiveFps` (nbFrames/duration), т.к. `avg_frame_rate` у concat-контейнера может быть неточным.
- Blender-адаптер использует абсолютные пути для `-o` (относительный путь мог писать в `C:\temp`).
- Устранены двойная генерация `.blend` за один рендер и отсутствие `expectedDuration` в области видимости сборки.
- Longform: исправлена обрезка подписи «54 000 кадров» и «серые» кроссфейды между светлыми/тёмными актами (заменены на clip-reveal).
- Локальный `project.json`/`index.tsx` шаблона синхронизированы с `new-project.mjs`.

### Removed / Not added
- Не добавлены зависимости (используются существующие Remotion, React, TS, Pillow, NumPy, системные Blender/FFmpeg/Node).
- Не создавались фиктивные адаптеры After Effects / DaVinci / Rive и фиктивные внешние генеративные интеграции.

### Verified
- `tools\node\node.exe --test tests\` → **20 tests, 20 pass, 0 fail, 0 skipped** (unit 12 + integration 8), ~126 с.
- `kinetica preview` проверен на `tests/fixtures/smoke` (Blender `cube-3d` + Remotion `card-2d`): созданы `previews/lookdev/{cube-3d,card-2d}_sheet.png` и кадры `f0000/f0004/f0007.png`, клипы сцен не созданы; `add_bevel` проверен в Blender 4.1.1 (`BEVEL_OK`).
- `tsc --noEmit -p tsconfig.json` → 0 ошибок; `lint-project.mjs longform_demo|ui_states_demo` → 0 ошибок.
- `doctor` → Remotion 4.0.548, Blender 4.1.1 (background Python 3.11.7), FFmpeg/FFprobe 7.1, Python 3.12.10 + Pillow/NumPy; READY.
- Рендеры: `longform_demo` 20.00 с (QA PASS), `mixed_demo` 19.50 с + AAC (QA PASS, 22 кадра), `ui_states_demo` 8.00 с (QA PASS).

## 2026-12-17 · Ionfold
Добавлен проект NØVA с процедурной геометрией, синтезом звука и проверкой экспорта.

- 2026-12-20 · day_in_paper — готов локальный MP4, 1080×1920, 60 fps, 80 с, звук −15 LUFS. Проверены кадры и позиции речи. Отчёты в projects/day_in_paper/.
