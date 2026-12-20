# Kinetica Studio — инструкции для агентов

**Kinetica Studio** живёт в `tools/`. Рабочий корень находится на уровень выше. Открой [маршрут и каталог стилей](../AGENTS.md). Проекты и локальные зависимости в чистой копии Git отсутствуют.

Два взаимодополняющих маршрута производства:

| Маршрут | Когда | Основа |
|---|---|---|
| **A. Remotion 2D (уровни 1–2)** | 2D-инфографика, продуктовые ролики в стиле Apple, кинетическая типографика, UI, данные | `projects/<имя>/project.json`, `Video.tsx`, `scenes/Scene*.tsx`, `CONTRACT.md`, `SCENARIO.md` |
| **B. Unified Studio (3D / смешанные / длинные)** | Всё, где нужен Blender, несколько движков в одном ролике, длительность >15 с в смешанном пайплайне, произвольные разрешения/fps, звуковая дорожка через FFmpeg | `projects/<имя>/manifest.json` (MotionSpec v1), `tools/scripts/kinetica.mjs` |

**Глобального лимита 15 секунд нет.** 15 с / 900 кадров при 60 fps — только значения по умолчанию шаблона Remotion. Любая длительность задаётся `new-project.mjs --duration=<сек>` или `durationFrames`/`durationSeconds` в `manifest.json`. Не отказывай пользователю в 30 с, 5 мин, 30 мин, 3D, стекле, частицах, физике, смешанных сценах — это поддержано.

## Основной производственный режим — showrunner (вариант 2)

Выбран пользователем по A/B-эксперименту 2026-12-18 и обязателен для каждого нового ролика и визуальной правки (кроме явного fallback при недоступности `subagent`).

- **Главный чат = сценарист-режиссёр (showrunner).** Проводит интервью (`video-interview` → `INTERVIEW.md`), пишет `brief.md`, `SCENARIO.md`, `STYLE.md`, `SHOTS.md`, `CONTRACT.md`, выбирает рискованную сцену и пишет `EXECUTOR_TASK.md`. **Сам не пишет код сцен и звук, не монтирует ролик** — это работа исполнителя.
- **Исполнитель — отдельный саб-агент с чистым контекстом** (`subagent`, `agent: general`): получает `EXECUTOR_TASK.md`, делает код/звук/look-dev/проверки, возвращает `EXECUTOR_REPORT.md` и пути к фактическим кадрам. Сначала только рискованная сцена, затем остальное.
- **Критик — отдельный свежий саб-агент** (`subagent`, `agent: general`, роль `visual-critic`): открывает фактические PNG/сетки/кадры через `read`, заполняет/обновляет `REVIEW.md` по рубрике и даёт замечания по формуле «где → что видно → что изменить → что сохранить → как проверить». Он не совпадает с исполнителем.
- **Цикл:** исполнитель → критик → точечные правки исполнителю (не более 2 итераций) → повторная проверка критиком → финальный рендер только после `REVIEW.md` без оценок 1 и взвешенного балла ≥ 3.5 → критик проверяет кадры из финального mp4.
- **Субагенты не порождают субагентов.** Режиссёр обязан быть главным чатом (новый верхнеуровневый чат), не саб-агентом: в дочерней сессии инструмент `subagent` недоступен.
- **Fallback:** если `subagent` недоступен, главный чат фиксирует это в отчёте и выполняет цикл сам, не имитируя делегирование. Это исключение, а не основной режим.
- **Шаблон задания:** `tools/.opencode/skills/video-orchestrator/templates/executor_task.md`; подробный процесс — в `video-orchestrator`, роли — в `tools/agents/*.md` и `tools/docs/agents/roles.md`.

## Перед любой работой

**Выбор стиля обязателен.** Во втором раунде интервью для нового видео задай вопрос 4.0 из банка вопросов `video-interview`. Включи выбранный стиль в сводку на подтверждение.

**Обязательное интервью перед каждым новым видео.** До `SCENARIO.md`, `new-project` и любого кода проведи полное интервью с пользователем по скиллу `video-interview` (`tools/.opencode/skills/video-interview/SKILL.md`): 7 блоков (смысл, зритель/площадка, материалы, вкус/референсы, звук, производство, итог), 3 раунда по 4–6 вопросов с вариантами ответов и последний открытый вопрос о дополнительных пожеланиях в поле своего ответа, `INTERVIEW.md` в проекте и явное подтверждение сводки пользователем. Короткий промт — не повод пропускать интервью. «Реши сам» — предложи конкретный дефолт, запиши как «решение агента» и подтверди в сводке. Без подтверждённого `INTERVIEW.md` сценарий и код не начинаются. Для правки уже готового ролика полное интервью не нужно — только точечные вопросы к правке.

**Обязательно для каждого ролика и визуальной правки.** До планирования прочитай [приёмы моушн-дизайна](docs/agents/motion-recipes.md). Для каждой новой или изменяемой сцены выбери и примени ведущий приём, зафиксируй его номер, цель, тайминг и неподвижную опору в SHOTS.md. Перед полным рендером проверь эффект в движении на превью и запиши результат в REVIEW.md. Если приём мешает чтению или нарушает бриф, замени его и повтори проверку.

1. Сверься с памятью: `~/.config/opencode/AGENTS_MEMORY.md` и `tools/projAGENTS_MEMORY.md`. Если локальная память отсутствует, продолжай по доступным инструкциям и материалам проекта.
2. Проведи интервью по `video-interview` (для нового ролика) → `INTERVIEW.md` + подтверждение пользователя.
3. Загрузи навык-оркестратор `video-orchestrator` (`tools/.opencode/skills/video-orchestrator/SKILL.md`): интервью + короткий промт → `SCENARIO.md` и маршрут. Действуй в основном режиме showrunner (см. выше): после интервью и документов напиши `EXECUTOR_TASK.md` и привлеки отдельного исполнителя и свежего критика.
4. Загрузи навык вкуса `art-direction` (`tools/.opencode/skills/art-direction/SKILL.md`): до кода — `brief.md`, `STYLE.md`, `SHOTS.md` (референсы, два контрольных кадра, что остаётся неподвижным, рискованная сцена, 2–3 варианта ключевого движения); до полного рендера — look-dev превью и `REVIEW.md` по рубрике `visual-critic` (нет оценок 1, взвешенный балл ≥ 3.5). Для направления/3D/камеры/движения подключай `art-director`, `3d-artist`, `cinematographer`, `motion-designer`. Без этого не запускай полный рендер.
5. Выбери и прочитай профильный навык:
   - 2D-ролик уровней 1–2 (горизонт 1920x1080 без звука / вертикаль 1080x1920 со звуком): `tools/.opencode/skills/motion-levels-1-2/SKILL.md` целиком.
   - 3D/Blender, длинный или смешанный ролик: `tools/.opencode/skills/unified-studio/SKILL.md` + `tools/.opencode/skills/blender-motion/SKILL.md`; для 2D-сцен внутри него — правила движения из `motion-levels-1-2`/`motion-design`.
   - Если в ролике есть звук/музыка (вертикаль, смешанный проект или звук прямо задан брифом): `tools/.opencode/skills/motion-sound-system/SKILL.md` (единая звуковая система: ДНК, палитра, арка, аудит когезии) → `tools/.opencode/skills/soundexpert/SKILL.md` (споттинг, слои, синхронизация, LUFS).
6. Проверь окружение: `tools\node\node.exe tools\scripts\kinetica.mjs doctor`.
7. При правке существующего проекта — сначала прочитай его `INTERVIEW.md`, `SCENARIO.md`, `CONTRACT.md`, `STYLE.md`, `SHOTS.md`, `REVIEW.md`, `manifest.json`/`project.json`. Правки формулируй по формуле «где → что видно → что изменить → что сохранить → как проверить».

## Подбор аудио и шрифтов

Проверь [локальные наборы by hall](../AGENTS.md#локальные-звуки-и-шрифты-by-hall) в корне до поиска внешних материалов. Передай исполнителю пути к отобранным файлам, а при проверке убедись, что проект загружает собственные копии шрифтов и аудио.

Источник обоих архивов — Telegram-канал [Кирилл Холл](https://t.me/hall2me), [публикация № 284](https://t.me/hall2me/284). Перед выбором файла проверь [условия использования](docs/hall-assets.md). Папка `MUSIC/vibing/` исключена из заявления автора о музыке «без АП».

## Команды (из корня рабочего пространства; Node в PATH не прописан)

```powershell
tools\node\node.exe tools\scripts\kinetica.mjs doctor
tools\node\node.exe tools\scripts\new-project.mjs <имя> [--vertical] [--duration=15] [--fps=60]
tools\node\node.exe tools\scripts\kinetica.mjs plan <имя> --brief="..." [--duration=30] [--fps=30] [--write]
tools\node\node.exe tools\scripts\kinetica.mjs render <имя> [--scene=id,id] [--force] [--scene-force=id] [--max-attempts=N] [--detach]
tools\node\node.exe tools\scripts\kinetica.mjs status <имя> [--job=id] [--watch] [--json]
tools\node\node.exe tools\scripts\kinetica.mjs qa <имя> [--video=path.mp4]
tools\node\node.exe tools\scripts\kinetica.mjs preview <имя> [--scene=id] [--frames=0,45,90] [--scale=50] [--samples=8] [--engine=workbench|eevee|cycles]
tools\node\node.exe tools\scripts\kinetica.mjs asset --prompt="..." --out=assets/generated/x.png [--width=1280 --height=720 --seed=7]
tools\node\node.exe tools\scripts\kinetica.mjs engines
tools\node\node.exe tools\scripts\studio.mjs <имя> [--port=3100] [--no-open]
tools\node\node.exe tools\scripts\qa-stills.mjs <Комп> <кадры> --entry=projects/<имя>/index.tsx
tools\node\node.exe tools\scripts\lint-project.mjs <имя>
tools\node\node.exe tools\node_modules\typescript\bin\tsc --noEmit -p tools\tsconfig.json
tools\node\node.exe tools\node_modules\typescript\bin\tsc --noEmit -p projects/<имя>/tsconfig.json
tools\node\node.exe --test tools\tests\
```

Прямой Remotion CLI запускается из `tools/` (там `remotion.config.ts` и `node_modules`): `..\tools\node\node.exe node_modules\@remotion\cli\remotion-cli.js render ..\projects\<имя>\index.tsx <Комп> ..\projects\<имя>\out\<имя>.mp4 --gl=angle`.

Зависимости проектов находятся через локальный Junction `projects/node_modules` → `tools/node_modules`. Если его нет: `cmd /c mklink /J projects\node_modules tools\node_modules`.

## Правила движков

- **Remotion** — только программируемая 2D/UI-графика (React/TSX): текст, фигуры, переходы, данные, интерфейсы. Никаких `setTimeout`, CSS-анимаций, `transition`, `Math.random()`; всё от `useCurrentFrame()`, `interpolate()` с `extrapolateLeft/Right: 'clamp'` и `easing`. `<Audio>` в горизонтали запрещён (уровни 1–2); в смешанном `manifest.json` звук подмешивает FFmpeg. `staticFile(...)` ищется в `projects/<имя>/public/`, затем в `tools/public/`.
- **Blender** — только через Python API и headless `-b` (скрипты в `projects/<имя>/source/blender/*.py` на базе `tools/engines/blender/templates/scene_base.py`). Адаптер сам генерирует `.blend` и рендерит чанки PNG → H.264 через FFmpeg. Не запускай GUI-операции, не полагайся на ручные правки в интерфейсе.
- **FFmpeg** — только общий медиа-слой (склейка, кодирование, звук, извлечение кадров), не «творческий движок» вместо Remotion/Blender.
- **After Effects, DaVinci Resolve/Fusion, Rive** не установлены — не создавай фиктивных адаптеров и не заявляй их поддержку. Если просят — объясни ограничение и предложи рабочий аналог (Remotion/Blender/FFmpeg/HTML).
- **Внешние генеративные API** без ключей не вызывай. Локальный процедурный провайдер ассетов работает офлайн.
- **Рабочие файлы.** Проекты храни в `projects/`, кэши и временные файлы в `tools/cache` и `tools/temp`, Node в `tools/node`, зависимости в `tools/node_modules`.

## Живой предпросмотр Remotion

Как только появился каркас Remotion-ролика, запусти в фоне `tools\node\node.exe tools\scripts\studio.mjs <имя> --no-open` и открой вкладку `http://localhost:3100/<Комп>` (занят порт — `--port=`). Studio сам обновляется после правок. Для смешанных проектов предпросмотр — `kinetica preview <имя> --scene=<id> --scale=50 --samples=8` (Blender: старт/середина/конец в `previews/lookdev/<sceneId>_sheet.png`; Remotion — через `qa-stills`) и `qa-stills` по Remotion-композициям; полный ролик — `kinetica render`.

## Качество и тесты (без доказательства не закрывать задачи)

- **Вкус и арт-ревью:** `INTERVIEW.md` подтверждён пользователем; `brief.md`, `STYLE.md`, `SHOTS.md` заполнены; рискованная сцена проверена первой дешёвым look-dev (сетка просмотрена через `read`); для ключевого движения сравнены 2–3 варианта; `REVIEW.md` по рубрике `visual-critic` (1–5): нет оценок 1, взвешенный балл ≥ 3.5, быстрые вопросы вкуса закрыты; утверждённые версии сохранены. Последний кадр/переходы/длительность/звук проверены на финальном файле. В основном режиме showrunner `REVIEW.md` заполняет свежий критик-саб-агент, а не исполнитель/автор.
- Remotion 2D: `tsc --noEmit`, `lint-project.mjs` (0 ошибок), `qa-stills` (кадр 0, середины сцен, стыки S-12/S/S+12, финал; сетка просмотрена), финальный рендер, для вертикали — проверка аудио через `ffprobe`/`volumedetect`. Тексты, цвета, тайминги — в одном объекте настроек (`PROJECT`), проверить самую длинную фразу и короткое аудио.
- Unified Studio: `kinetica render` должен завершиться `status: succeeded`, `qa_reports/qa_report.json` — `ok: true`; `contact_sheet.png` просмотрен; для длинных/смешанных — проверить длительность, звук, отсутствие пустых кадров. Титры, которые должны быть идеально читаемы, — слоем Remotion поверх 3D; 3D-сцена без look-dev-превью на полный рендер не запускается.
- Изменения ядра/адаптеров/QA: обязательно `tools\node\node.exe --test tools\tests\` (unit + интеграционные с реальными движками). Если движок отсутствует — тест получает SKIPPED с причиной, а не выдаётся за успешный.
- Обновляй `tools/PROJECT_STATUS.md`, `tools/TASK_TRACKER.md`, `tools/CHANGELOG.md` в конце сессии; архитектурные решения — в `tools/DECISIONS.md`.

## Git и процесс (ADE)

- Репозиторий: приватный GitHub `mtul-design/kinetica-studio` (ветка `main`). В Git входят исходники студии, инструкции агентов, плейбук и файлы SKILL.md и agents/openai.yaml из `стили/итоговые/`; `projects/` — локальные данные и в git не попадают.
- Не коммить: `projects/`, `tools/node/`, `tools/node_modules/`, `tools/cache/`, `tools/temp/`, `.env`, ключи, `__pycache__/`, `*.pyc`, `renders/`, `jobs/`, `logs/`, `previews/lookdev/`.
- Перед изменениями: `git status`, `git diff`; коммиты осмысленные: `feat:`, `fix:`, `docs:`, `test:`, `chore:`. После изменений — тесты, затем коммит и push в `origin main` (при TLS-ошибке: `git -c http.sslBackend=openssl -c http.version=HTTP/1.1 -c http.postBuffer=524288000 push origin main`).
- Не перезаписывай успешные версии без причины: рендеры пишутся атомарно, кэш сцен инвалидируется по подписи исходников/настроек.

## Запрещено

- Начинать новое видео (`SCENARIO.md`, `new-project`, код) без проведённого и подтверждённого пользователем интервью (`INTERVIEW.md`).
- В основном режиме showrunner писать код сцен/звук или монтировать ролик в главном чате-режиссёре (кроме явного fallback при недоступности `subagent` с фиксацией в отчёте).
- Возвращать глобальный лимит 15 с / 900 кадров / 4 сцены как обязательный.
- Писать документацию о возможностях, которых нет; скрывать падения; выдавать непроверенное за готовое.
- Создавать второй независимый Remotion/Blender/Node; использовать чужие инструменты вместо существующих (`W:\program files\blender\blender.exe`, `tools/node_modules`, `tools/node/node.exe`, `ffmpeg`).
- Добавлять тяжёлые инфраструктурные зависимости (Postgres/Redis/FastAPI/Temporal) без работающей инсталляции и без реальной необходимости — текущий файловый job-store самодостаточен.
- Класть в корень рабочие ассеты, промежуточные рендеры, кэши или зависимости.
