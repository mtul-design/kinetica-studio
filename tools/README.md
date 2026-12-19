# Kinetica Studio

**Новому агенту** — открой [маршрут работы](../AGENTS.md) и [производственные правила](AGENTS.md).

После клонирования каталог и инструкции уже доступны в Git. Для автоматического обнаружения стилей агентами выполни из корня `node tools/scripts/check-agent-setup.mjs --link` (Node.js 22+). Команда создаёт недостающие локальные ссылки и проверяет их. После добавления новых стилей повтори команду. Если Node установлен в студии, вместо `node` используй `./tools/node/node.exe`.

**Kinetica Studio** — автономная моушн-студия на базе Remotion, Blender и FFmpeg. Агент формулирует сценарий и MotionSpec, движки рендерят сцены независимо и возобновляемо, FFmpeg собирает финальный файл, автоматический QA проверяет технические параметры и контрольные кадры.

| Движок | Зона ответственности | Статус |
|---|---|---|
| **Remotion 4.0.548** | 2D motion graphics, кинетическая типографика, UI-демо, инфографика, data-driven анимации | Работает; длительность любая (`project.json` / `manifest.json`), чанки и кэш |
| **Blender 4.1.1** | 3D-сцены, процедурная геометрия, материалы/свет/камера, частицы/физика через Python API, 3D-типографика, headless-рендер | Работает; `-b` + Python API, `.blend` генерируется скриптом, EEVEE/Cycles/Workbench |
| **FFmpeg 7.1** | Склейка сцен, звук, кодирование, нормализация, экспорт, извлечение кадров для QA | Работает (общий медиа-слой) |

> **15 секунд — не лимит.** Это только значение по умолчанию шаблона Remotion. Любая длительность задаётся `new-project.mjs --duration=<сек>` или `durationFrames`/`durationSeconds` в `manifest.json`. Подтверждено, например, `projects/ionfold` — 30 с, 1800 кадров @60 fps.

## Структура

Корневая папка рабочего пространства состоит ровно из двух каталогов:

```
<workspace>/
├─ projects/   локальные проекты и рендеры (НЕ коммитятся в GitHub)
└─ tools/      вся студия: движок, навыки, документация, Node, зависимости (коммитится в GitHub)
```

- `.git` и `.gitignore` в корне — служебные. Всё остальное в корне запрещено: не создавайте `cache/`, `temp/`, `node_modules/`, `public/`, `scripts/` и md-файлы на верхнем уровне.
- В GitHub (ветка `main`, приватный репозиторий `mtul-design/kinetica-studio`) попадают исходники `tools/`, инструкции агентов, плейбук и библиотека стилей. `projects/`, `tools/node/` (встроенный Node ~95 МБ), `tools/node_modules/`, `tools/cache/`, `tools/temp/` остаются локально и игнорируются.
- `projects/node_modules` — локальный Junction (Windows), ведущий на `tools/node_modules`: через него Remotion/TypeScript в проектах находят зависимости. Создаётся один раз: `cmd /c mklink /J projects\node_modules tools\node_modules`.
- Внутри `tools/`:

```
tools/
├─ node/              встроенный Node.js (локально, не в git)
├─ node_modules/      Remotion, React, TypeScript и др. (локально, не в git)
├─ scripts/           kinetica.mjs (CLI), kinetica-worker.mjs, studio.mjs, new-project.mjs, qa-stills.mjs, lint-project.mjs, fetch-sound.mjs
├─ core/              MotionSpec, job-store, пайплайн, Director, preview, tools.mjs (ROOT/TOOLS_DIR)
├─ engines/           адаптеры Remotion/Blender + FFmpeg + библиотека Blender (scene_base.py)
├─ quality/           автоматический QA и анализатор кадров (analyze_frames.py)
├─ integrations/      провайдеры ассетов (локальный процедурный + OpenAI-совместимый)
├─ src/               общий Remotion-вход (`src/index.ts`, `src/Root.tsx`)
├─ public/            общие медиа (stock-звук `audio/`, `SOURCES.md`)
├─ assets/            библиотека/кэш ассетов
├─ config/            studio.config.json (пути к Blender/FFmpeg/Python и дефолты рендера)
├─ tests/             unit/integration тесты и фикстура smoke
├─ docs/              архитектура, движки, API, спецификации, setup, troubleshooting
├─ skills/            библиотека навыков (категории + зеркала)
├─ .opencode/skills/  навыки, загружаемые агентом (video-orchestrator, art-direction, unified-studio, …)
├─ agents/            роли агентов
├─ infrastructure/    описание локальной инфраструктуры
├─ AGENTS.md          инструкции для агентов (этот файл — в tools/)
├─ README.md          этот файл
├─ ARCHITECTURE.md, DECISIONS.md, CHANGELOG.md, PROJECT_STATUS.md, TASK_TRACKER.md,
│  REQUIREMENTS.md, INTEGRATIONS.md, TESTING_STRATEGY.md, SECURITY.md, IMPLEMENTATION_PLAN.md,
│  projAGENTS_MEMORY.md
├─ package.json / package-lock.json / tsconfig.json / remotion.config.ts / opencode.json / .env.example
└─ cache/, temp/      локальные кэши и временные файлы (не в git)
```

## Быстрый старт

Все команды — из корня рабочего пространства (`<workspace>`); Node в PATH не прописан:

```powershell
# 1. Проверить окружение (Remotion, Blender, FFmpeg, Python/QA)
tools\node\node.exe tools\scripts\kinetica.mjs doctor

# 2. Список проектов
tools\node\node.exe tools\scripts\kinetica.mjs list

# 3. Рендер проекта (кэш сцен, сборка FFmpeg, QA)
tools\node\node.exe tools\scripts\kinetica.mjs render ionfold

# 4. Только выбранные/изменённые сцены и асинхронный запуск
tools\node\node.exe tools\scripts\kinetica.mjs render ionfold --scene=master
tools\node\node.exe tools\scripts\kinetica.mjs render ionfold --detach
tools\node\node.exe tools\scripts\kinetica.mjs status ionfold --watch

# 5. Тесты (unit + интеграционные с реальными движками)
tools\node\node.exe --test tools\tests\

# 6. Живой предпросмотр Remotion
tools\node\node.exe tools\scripts\studio.mjs ionfold --no-open

# 7. Дешёвый look-dev 3D/смешанных сцен до полного рендера
tools\node\node.exe tools\scripts\kinetica.mjs preview ionfold --scale=50 --samples=8
```

Проекты лежат в `projects/`. Сейчас там:

- `projects/ionfold` — **NØVA CORE · Matter in Motion**, 30 с, 1920×1080 @60 fps, звук; `exports/NOVA.mp4` (71 МБ), `qa_reports/` (QA PASS). Подробности — `projects/ionfold/README.md`.
- `projects/quest` — ранняя итерация ролика Quest (17.12): HTML-прототип, Python/Remotion, версии `Quest.mp4`, `Quest-motion.mp4`, `Quest-Studio-V3.mp4`.
- `projects/quest_promo` — Remotion-промо «5 приёмов, чтобы сдвинуть зависшую задачу», 1080×1920 @30, 45,33 с, звук; `out/quest_promo.mp4` (22,9 МБ), `REVIEW.md` 4,20/5.
- `projects/quest_trip` — **Quest · Две даты**, 1080×1920 @60, 38 с, звук; `out/Quest-Trip.mp4` (52,8 МБ), `Quest-Trip.html`, обложка, `Quest-Source.zip`.
- `projects/quest_bookmark` — **Quest · Закладка**, 1080×1920 @60, 32 с, звук; `out/Quest-Bookmark.mp4` (79,5 МБ), `Quest-Bookmark.html`, обложка, `Quest-Source.zip`.
- `projects/_template` — шаблон нового Remotion-проекта (используется `src/Root.tsx` и `new-project.mjs`).

### Новый Remotion-ролик любой длины

```powershell
tools\node\node.exe tools\scripts\new-project.mjs my_promo --duration=30 --fps=60
tools\node\node.exe tools\scripts\new-project.mjs my_call --duration=45 --fps=30 --vertical
```

`new-project.mjs` пишет `projects/<имя>/project.json` (`width`, `height`, `fps`, `durationInFrames`) — шаблон и общий `tools/src/Root.tsx` читают его.

### Смешанный проект или 3D (Blender + Remotion + FFmpeg)

1. Создайте `projects/<имя>/manifest.json` (MotionSpec v1) — см. [docs/specifications/motion-spec.md](docs/specifications/motion-spec.md).
2. Источники: Remotion-композиции в `source/remotion/` (или `index.tsx` в корне проекта), Blender-скрипты в `source/blender/`.
3. Запустите `kinetica render <имя>` — сцены рендерятся чанками, кэшируются по подписи исходников и настроек, FFmpeg склеивает и подмешивает звук, QA пишет `qa_reports/qa_report.json` + `contact_sheet.png`.
4. Планировщик по текстовому брифу: `kinetica plan <имя> --brief="..." --duration=30 --write`.
5. Статические файлы Remotion (`staticFile(...)`) ищутся сначала в `projects/<имя>/public/`, затем в `tools/public/`.

```powershell
tools\node\node.exe tools\scripts\kinetica.mjs plan my_mixed --brief "Сцена 1: кинетическая типографика 4с. Сцена 2: 3D стеклянный объект и камера 5с. Сцена 3: дашборд со статистикой 6с" --duration=15 --write
```

### Прямой запуск Remotion CLI / tsc

Конфиг Remotion (`remotion.config.ts`) и `node_modules` лежат в `tools/`, поэтому CLI запускается из `tools/` (а проект указывается относительно `../projects/`):

```powershell
tools\node\node.exe tools\scripts\qa-stills.mjs <Композиция> 0,450,1799 --entry=projects/<имя>/index.tsx
tools\node\node.exe tools\scripts\lint-project.mjs <имя>
tools\node\node.exe tools\node_modules\typescript\bin\tsc --noEmit -p tools\tsconfig.json
tools\node\node.exe tools\node_modules\typescript\bin\tsc --noEmit -p projects\<имя>\tsconfig.json
# из папки tools:
#   ..\tools\node\node.exe node_modules\@remotion\cli\remotion-cli.js render ..\projects\<имя>\index.tsx <Комп> ..\projects\<имя>\out\<имя>.mp4 --gl=angle
```

## Вкус и арт-дирекшн (обязательный слой)

Технический QA ловит пустые кадры и параметры, но не вкус. В систему встроен обязательный процесс (`tools/AGENTS.md`, `tools/.opencode/skills/`):

1. **До кода:** интервью с пользователем по `video-interview` → `INTERVIEW.md` + подтверждённая сводка; затем `brief.md`, `STYLE.md` (референсы с «что беру», постоянное/переменное/исключить, два контрольных кадра), `SHOTS.md` (раскадровка, что движется/что неподвижно, 2–3 варианта ключевого движения).
2. **Сначала рискованная сцена:** дешёвый look-dev, `previews/lookdev/<sceneId>_sheet.png`, просмотр через `read`. Полный рендер 3D запрещён до утверждения кадров.
3. **Арт-ревью:** `REVIEW.md` по рубрике `visual-critic` (8 критериев с весами, шкала 1–5; нет оценок 1, взвешенный балл ≥ 3.5).
4. **Правки:** «где → что видно → что изменить → что сохранить → как проверить».

Навыки: `tools/.opencode/skills/` (и зеркала в `tools/skills/`): `video-interview`, `video-orchestrator`, `art-direction`, `art-director`, `visual-critic`, `3d-artist`, `cinematographer`, `motion-designer`, `motion-designer`, `motion-sound-system`, `soundexpert`, `unified-studio`, `blender-motion`, `motion-levels-1-2` и др.

**Основной режим — showrunner (вариант 2, с 2026-12-19):** главный чат-режиссёр проводит интервью, пишет документы и `EXECUTOR_TASK.md` (шаблон `tools/.opencode/skills/video-orchestrator/templates/executor_task.md`), **не пишет код сцен/звук**; отдельный саб-агент-исполнитель (`subagent`) делает код/звук/look-dev/рендер; отдельный свежий саб-агент-критик (`visual-critic`) заполняет `REVIEW.md`; правки ≤ 2 итераций; полный рендер — после `REVIEW.md` без оценок 1 и ≥ 3.5. Субагенты не порождают субагентов — режиссёр запускается главным чатом; при недоступности `subagent` — явный fallback. Решение — ADR-020.

## Что реализовано

- **Единый CLI** `tools/scripts/kinetica.mjs`: `doctor`, `plan`, `render`, `status`, `qa`, `preview`, `asset`, `engines`, `list`.
- **MotionSpec v1** (`tools/core/motion_spec/`): валидация, миграция, JSON Schema, таймлайн.
- **Адаптеры движков** (`tools/engines/`): общий контракт `MotionEngineAdapter`, `RemotionAdapter`, `BlenderAdapter`, FFmpeg-медиа-слой; Blender-библиотека `scene_base.py` (+ `add_bevel`).
- **Надёжный рендер**: файловая очередь job-ов, прогресс, detached-воркер, чанки, кэш сцен по SHA-256 подписи, независимый ретрай, атомарный экспорт, сборка и QA только когда все сцены валидны.
- **Автоматический QA** (`tools/quality/`): ffprobe-проверки, контрольные кадры, анализ яркости/контраста (Pillow + NumPy), contact sheet, `freezedetect`, Supervisor-коррекция.
- **Генеративные ассеты** (`tools/integrations/`): локальный процедурный провайдер (офлайн) + OpenAI-совместимый адаптер (требует `OPENAI_API_KEY`).
- **Вкус и look-dev**: `kinetica preview`, шаблоны `brief.md`/`STYLE.md`/`SHOTS.md`/`REVIEW.md`, рубрика `visual-critic`, профиль вкуса и библиотека референсов.
- **Тесты**: `tools/tests/unit.test.mjs` (12) и `tools/tests/integration.test.mjs` (8) — 20/20 pass, 0 skipped.

## Ограничения (честно)

- **After Effects, DaVinci Resolve/Fusion, Rive** в окружении не установлены — адаптеры для них не реализованы и не имитируются. Для интерактивного UI используется HTML/CSS/JS, для монтажа/цвета — FFmpeg.
- **Внешние генеративные API** (изображения/видео/3D/аудио) не настроены: ключей в окружении нет. Локальный процедурный провайдер работает офлайн; облачный OpenAI-совместимый image-адаптер требует `OPENAI_API_KEY`.
- **Blender EEVEE 4.1** — растровый движок с screen-space эффектами; Cycles доступен, но медленнее на CPU. GPU-ускорение зависит от машины.
- **Нет веб-UI/сервера/распределённого рендера**: очередь локальная файловая, один воркер на проект.
- **Remotion** бесплатен для индивидуального использования и небольших команд; компаниям может понадобиться лицензия — см. remotion.dev/license. Шрифты и звуки — см. `projects/*/public`, `tools/public/audio/SOURCES.md`.

## Документация

- [AGENTS.md](AGENTS.md) — инструкции для агентов (структура, команды, правила, git)
- [INTEGRATIONS.md](INTEGRATIONS.md) — инспекция окружения и статусы интеграций
- [ARCHITECTURE.md](ARCHITECTURE.md) · [docs/architecture/overview.md](docs/architecture/overview.md)
- [docs/api/cli.md](docs/api/cli.md) — команды и опции
- [docs/specifications/motion-spec.md](docs/specifications/motion-spec.md) — формат `manifest.json`
- [docs/engines/blender.md](docs/engines/blender.md) · [docs/engines/remotion.md](docs/engines/remotion.md) · [docs/engines/ffmpeg.md](docs/engines/ffmpeg.md)
- [docs/setup/installation.md](docs/setup/installation.md) · [docs/troubleshooting/common-issues.md](docs/troubleshooting/common-issues.md)
- [DECISIONS.md](DECISIONS.md) · [PROJECT_STATUS.md](PROJECT_STATUS.md) · [CHANGELOG.md](CHANGELOG.md) · [TASK_TRACKER.md](TASK_TRACKER.md)
