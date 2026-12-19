# Маршрутизация оркестратора

## 1. Тип запроса
| Признаки в промте пользователя | Что делает оркестратор | Куда ведёт |
|---|---|---|
| «сделай ролик / промо / рилс / инфографику / видео про…» | Полное интервью (`video-interview` → `INTERVIEW.md` + подтверждение) → сценарий → маршрут → сборка | `video-interview`, шаги 0–4 `SKILL.md` |
| «поправь / измени / переделай сцену / текст / цвет / тайминг» | Не пишет новый сценарий: открывает `projects/<имя>/SCENARIO.md` и `CONTRACT.md`, обновляет изменённую часть сценария, потом код | `motion-levels-1-2`, Studio, QA, рендер |
| «добавь звук / подбери музыку / сделай со звуком» | Звук только у вертикали. Если проект горизонтальный — предлагает вертикальную версию или оставляет немой | `soundexpert` + `public/audio/SOURCES.md` + `fetch-sound.mjs` |
| «открой превью / покажи / где посмотреть» | Запускает/показывает Studio пользователю | `scripts/studio.mjs <имя> --no-open` + вкладка браузера |
| «а можно ли…», «что ты умеешь», обсуждение идеи | Отвечает по возможностям сборки, без сценария; если идея готова — предлагает сделать сценарий | `AGENTS.md`, `motion-levels-1-2`, `unified-studio` |
| «30 секунд», «5 минут», «10 сцен», «сделай 3D», «стекло», «частицы», «физика», «смешай 3D и 2D» | Это поддержано: Remotion — 2D/UI/типографика/данные, Blender — 3D/материалы/камера/частицы/физика, FFmpeg — склейка/звук/экспорт; длительность любая (`--duration=<сек>` или `manifest.json`). Выбирает движки по сценам и строит маршрут | `motion-levels-1-2` (2D), `blender-motion` + `unified-studio` (3D/смешанное/длинное), `AGENTS.md` |
| «Rive», «After Effects», «DaVinci/Fusion», «озвучь голосом», «сгенерируй видео нейросетью» | Честно объясняет, что эти приложения/API не установлены или не настроены (см. `INTEGRATIONS.md`); предлагает рабочий аналог: Remotion-анимацию + интерактивный HTML (как в `projects/quest_trip/out/Quest-Trip.html` и `projects/quest_bookmark/out/Quest-Bookmark.html`), Blender/FFmpeg, локальные процедурные ассеты; фиксирует в «Вне рамок» | `AGENTS.md`, `INTEGRATIONS.md` |

## 2. Матрица форматов
| Что в промте / материалы | Уровень | Формат |
|---|---|---|
| «инфографика», «объясни факт/процесс», «график», «доли», «сравни», «почему», «сколько» | 1 | 1920x1080 без звука (если не сказано «вертикально/рилс/шортс») |
| «приложение», «продукт», «промо», «интерфейс», «фича», «запуск» | 2 | 1080x1920 со звуком (если не сказано «горизонтально/YouTube/вставка») |
| «вертикально», «рилс», «reels», «шортс», «shorts», «tiktok», «stories», «9:16», «на телефон» | 1 или 2 | 1080x1920 со звуком |
| «горизонтально», «16:9», «для YouTube», «вставка в видео», «презентация» | 1 или 2 | 1920x1080 без звука |
| не указано ничего | 1 → горизонталь без звука; 2 → вертикаль со звуком | записать в «Допущения» |
| просят больше 15 с (30–60 с, 2–5 мин, 10–30 мин) | уровень/движки по смыслу | длительность из промта: `new-project.mjs <имя> --duration=<сек>` (60 fps по умолчанию) или `manifest.json` (`durationFrames`/`durationSeconds`, fps 30/60); сцены по 3–5 с |
| просят 3D/стекло/частицы/физику/процедурную графику | 3D Blender или смешанный проект | Blender через `manifest.json` (`engine: "blender"`), FFmpeg собирает сцены и звук; см. `unified-studio` |
| просят другое соотношение сторон (4K, 1:1, 4:5 и т.п.) | уровень/движки по смыслу | `manifest.json` `format.width/height/fps` (чётные размеры) или `project.json` у Remotion-проекта; 4K рендерится, но медленнее |
| просят звук в горизонтали уровня 1–2 | — | по умолчанию горизонталь 1–2 немая; в смешанном `manifest.json` можно `audio.file` (FFmpeg подмешивает дорожку) |

## 3. Какие скиллы читать
| Задача | Скилл / файл |
|---|---|
| Обязательное интервью перед новым видео (смысл, зритель/площадка, материалы, вкус, звук, производство, итог) | `.opencode/skills/video-interview/SKILL.md` + `references/questions.md` + `templates/interview.md` (первым, до сценария; для правок не требуется) |
| Вкус, стиль, референсы, контрольные кадры, раскадровка/аниматик, look-dev, арт-ревью, формула правок | `.opencode/skills/art-direction/SKILL.md` + `templates/{brief,style,shots,review}.md` (обязательно до кода и до полного рендера) |
| Художественное направление, приоритет внимания, профиль вкуса, библиотека референсов | `.opencode/skills/art-director/SKILL.md` (+ `references/taste.md`, `references/visual-library.md`) |
| Формальное арт-ревью по фактическим кадрам (рубрика 1–5 с весами) | `.opencode/skills/visual-critic/SKILL.md` + `references/review.md` |
| 3D-ремесло: силуэт, фаски, материалы, среда, свет, look-dev | `.opencode/skills/3d-artist/SKILL.md` + `blender-motion` |
| Виртуальная камера: перспектива, линза, движение/удержание, safe zones | `.opencode/skills/cinematographer/SKILL.md` |
| Режиссура движения: позы/контакты/паузы, траектории, варианты, звук | `.opencode/skills/motion-designer/SKILL.md` |
| Правила сборки 2D, уровни, палитры, 24 цвета, 22 сюжета, бланки, ошибки | `.opencode/skills/motion-levels-1-2/SKILL.md`, `TOOLMAP.md`, `templates/level1_contract.md`, `templates/level2_contract.md`, `templates/vertical_addon.md` |
| 3D/Blender: сцены, материалы, свет, камера, анимация, headless-рендер | `.opencode/skills/blender-motion/SKILL.md` + `engines/blender/README.md`, `engines/blender/templates/scene_base.py` |
| Длинные ролики (>15 с), смешанные проекты Blender+Remotion, очередь/возобновляемый рендер, QA | `.opencode/skills/unified-studio/SKILL.md` + `docs/api/cli.md` + `core/motion_spec/schema/` |
| Саунд-дизайн вертикали: cue sheet, синтез, громкость, люфс, синхронизация | `.opencode/skills/soundexpert/SKILL.md` + `references/adapters/remotion.md` (в сборке `<Audio>` из `remotion`, не `@remotion/media`) |
| Принципы движения, тайминг, кривые, хореография, паттерны | `.opencode/skills/motion-design/SKILL.md` + `reference/timing-easing-tables.md`, `patterns/*` (числа сборки главнее) |
| Remotion API, разметка, Studio, рендер, интеррактивность | `remotion-best-practices` → `remotion-markup`, `remotion-studio`, `remotion-render`, `remotion-interactivity` |
| Материалы продукта | папка проекта пользователя: PRD, дизайн-система, `projAGENTS_MEMORY.md`, `AGENTS.md` |
| Звуки | `public/audio/SOURCES.md`, `scripts/fetch-sound.mjs` |
| Список установленных скиллов и приоритеты | `.opencode/skills/INSTALLED.md` |

Приоритет правил: `AGENTS.md` → `art-direction` (процесс вкуса и арт-ревью — обязателен для любого маршрута) → `unified-studio` (смешанные/3D/длинные проекты) / `motion-levels-1-2` (точные числа 2D-стиля уровней 1–2) → `video-orchestrator` → `soundexpert`/`motion-design`/`remotion-*`/`blender-motion`. Если рекомендация общего скилла противоречит числам/запретам `motion-levels-1-2` или `art-direction`, побеждает более строгое правило сборки.

## 4. Команды (из папки сборки)
- Проверка окружения: `tools\node\node.exe scripts\kinetica.mjs doctor`.
- Новый Remotion-проект: `tools\node\node.exe scripts/new-project.mjs <имя> [--vertical] [--duration=15] [--fps=60]` (длительность любая, например `--duration=30`, `--duration=300`).
- План по тексту: `tools\node\node.exe scripts\kinetica.mjs plan <имя> --brief="..." [--duration=30] [--fps=30] [--write]`.
- Смешанный/длинный проект: `tools\node\node.exe scripts\kinetica.mjs render <имя> [--scene=id] [--force] [--detach]`; статус — `kinetica status <имя> [--watch]`; QA — `kinetica qa <имя>`.
- Look-dev превью сцен (до полного рендера): `tools\node\node.exe scripts\kinetica.mjs preview <имя> [--scene=id] [--frames=0,<середина>,<конец>] [--scale=50] [--samples=8] [--engine=workbench|eevee|cycles]` → сетка `previews/lookdev/<sceneId>_sheet.png`, посмотреть через `read`.
- Ассет локально: `tools\node\node.exe scripts\kinetica.mjs asset --prompt="..." --out=assets/generated/x.png`.
- Studio: `tools\node\node.exe scripts/studio.mjs <имя> --no-open` → вкладка `http://localhost:<порт>/<Комп>` (по умолчанию 3100; занят — `--port=`).
- Типы: `tools\node\node.exe node_modules\typescript\bin\tsc --noEmit -p projects\<имя>\tsconfig.json`.
- Гигиена: `tools\node\node.exe scripts\lint-project.mjs <имя>`.
- Кадры: `tools\node\node.exe scripts\qa-stills.mjs <Комп> <кадры> --entry=projects/<имя>/index.tsx --cols=6 --width=300`.
- Рендер: `tools\node\node.exe node_modules\@remotion\cli\remotion-cli.js render projects\<имя>\index.tsx <Комп> projects\<имя>\out\<имя>.mp4 --gl=angle`.
- Проверка звука: `ffprobe ...`, `ffmpeg -i <mp4> -af volumedetect -f null -`, `python .opencode\skills\soundexpert\scripts\se.py loudness <mp4>`.
- Новый звук: `tools\node\node.exe scripts\fetch-sound.mjs <url> <имя.mp3>` + строка в `public/audio/SOURCES.md`.

## 5. Правки существующего ролика
> Полное интервью здесь не нужно — правка не новый ролик. Если запрос неоднозначен, задай 1–3 точечных вопроса по формуле ниже.

1. Найти `projects/<имя>/SCENARIO.md`, `CONTRACT.md`, `STYLE.md`, `SHOTS.md`, `REVIEW.md`; если `SCENARIO.md` нет — создать его из текущего `CONTRACT.md` по шаблону (это и есть длинный сценарий).
2. Сформулировать правку по формуле **где → что видно → что изменить → что сохранить → как проверить** (одна причина на сообщение/правку). Обновить в сценарии/`STYLE.md`/`SHOTS.md` затронутые кадры/числа/звук и коротко показать, что изменилось.
3. Синхронно поправить `CONTRACT.md` и сцены (общие числа стыков и данные — в `scenes/shared.tsx`/`PROJECT`). Менять только затронутую сцену/фрагмент, сохраняя удачное; утверждённые версии не перезаписывать.
4. Перезапускать `tsc`, `lint`, снять контрольные кадры изменённых сцен (если это уже вторая съёмка проекта — сначала исправить всё по списку, потом одна съёмка), для 3D — сначала `kinetica preview` нужной сцены; обновить `REVIEW.md`; перерендерить только изменённое (`--scene-force=<id>` при необходимости) и проверить финальный файл/звук.
5. Studio не закрывать — пользователь смотрит изменения вживую.

## 6. Красные флаги маршрутизации
- Новый ролик без подтверждённого `INTERVIEW.md` → стоп: сначала полное интервью по `video-interview` (3 раунда по 4–6 вопросов).
- «Сделай красиво» без темы/деталей → полное интервью, не придумывать продукт.
- «Реши сам» без конкретного предложения → предложи дефолт с обоснованием, запиши как «решение агента» и подтверди в сводке.
- «Красиво» не записано в `STYLE.md` (палитра/свет/материалы/камера/стоп-лист/2 контрольных кадра) → это не задание, а надежда; заполнить до кода.
- Для 3D-сцены пропущены look-dev превью и просмотр сетки кадров → полный рендер запрещён до `REVIEW.md`.
- В промте есть папка/ссылка на материалы → прочитать их до сценария; факты и числа только оттуда.
- Несколько продуктов/тем в одном промте → выбрать одну главную мысль, остальное — в «Вне рамок».
- Пользователь просит «как в примере» → взять структуру сценария, но не копировать образы и палитру примера.
