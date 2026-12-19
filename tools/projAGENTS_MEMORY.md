# projAGENTS_MEMORY — Kinetica Studio

## Обязательное интервью перед новым видео (2026-12-19)
- Перед каждым новым роликом — до `SCENARIO.md`, `new-project` и любого кода — полное интервью с пользователем по скиллу `tools/.opencode/skills/video-interview/SKILL.md` (зеркало `tools/skills/creative/video-interview/`): 7 блоков (смысл, зритель/площадка/формат, материалы, тон/вкус/движение, звук, производство/приёмка, итог), 3 раунда по 4–6 вопросов через `question` + последний открытый вопрос о дополнительных пожеланиях в поле своего ответа, шаблон `templates/interview.md` → `projects/<имя>/INTERVIEW.md` (временный — `tools/temp/interview-<имя>.md`), раздел «Выводы для монтажа и моушна», сводка и явное подтверждение пользователя. Без подтверждённого `INTERVIEW.md` сценарий и код запрещены.
- Короткий промт не отменяет интервью; «реши сам» = конкретный дефолт с обоснованием, помеченный «решение агента», и подтверждение в сводке. Факты — только из ответов/материалов. Правка готового ролика — без полного интервью, только точечные вопросы. Порядок загрузки: `video-interview` → `video-orchestrator` → `art-direction`.

## Основной процесс — showrunner (вариант 2, 2026-12-19)
- Решением пользователя основной производственный режим — **вариант 2**: главный чат = сценарист-режиссёр (showrunner); он НЕ пишет код сцен/звук и не монтирует. Цикл: `video-interview` → `INTERVIEW.md` + подтверждение → `brief.md`/`SCENARIO.md`/`STYLE.md`/`SHOTS.md`/`CONTRACT.md` + `EXECUTOR_TASK.md` → отдельный саб-агент-исполнитель (`subagent`, `agent: general`) → отдельный свежий саб-агент-критик (`subagent`, `agent: general`, visual-critic) заполняет `REVIEW.md` → точечные правки исполнителю ≤ 2 итераций → повторное ревью → финальный рендер после прохода (нет оценок 1, взвешенный балл ≥ 3.5) → критик проверяет кадры финального mp4 и дополняет `REVIEW.md`.
- **Только главный чат верхнего уровня может вызывать `subagent`; субагенты не порождают субагентов** (проверено: в дочерней сессии инструмент недоступен). Если `subagent` недоступен — явный fallback в отчёте, без имитации делегирования.
- Шаблон задания: `tools/.opencode/skills/video-orchestrator/templates/executor_task.md`. Интегрировано в `AGENTS.md`, `video-orchestrator` SKILL (режим showrunner, шаги 3–4, красные флаги), `motion-levels-1-2`, `art-direction` (оба зеркала), `agents/{director,production,qa}.md`, `docs/agents/roles.md`, `skills/README.md`, `.opencode/skills/INSTALLED.md`, `DECISIONS.md` (ADR-020), `PROJECT_STATUS.md`, `TASK_TRACKER.md`, `CHANGELOG.md`.
- A/B-эксперимент 2026-12-18 (Quest, 24 с, 1080×1920 @60): solo-агент — 1 чат, ~41,0 млн токенов (без cache read ~0,54 млн), ~57 мин работы (+пауза 5 мин); showrunner — 3 чата (режиссёр + исполнитель + критик), 6 вызовов subagent, ~60,4 млн токенов (без cache read ~1,67 млн), ~1 ч 34 мин по часам; оба прошли ворота (v2 — 4,20/5), независимый критик нашёл и закрыл P1–P6; пользователь выбрал вариант 2.

**Обязательно для каждого ролика и визуальной правки.** До планирования прочитай [приёмы моушн-дизайна](docs/agents/motion-recipes.md). Для каждой новой или изменяемой сцены выбери и примени ведущий приём, зафиксируй его номер, цель, тайминг и неподвижную опору в SHOTS.md. Перед полным рендером проверь эффект в движении на превью и запиши результат в REVIEW.md. Если приём мешает чтению или нарушает бриф, замени его и повтори проверку.

## Раскладка (2026-12-17, реструктуризация)
- Корень рабочего пространства `W:\ВАЖНОЕ\AI projects\Монтаж видео` состоит только из `projects/` (локальные проекты) и `tools/` (вся студия) + служебные `.git`, `.gitignore`.
- В GitHub (`mtul-design/kinetica-studio`, `main`) коммитятся **только исходники `tools/`** (+ корневой `.gitignore`). История переписана в orphan-коммит; локально старая история сохранена веткой `archive/pre-restructure`.
- Внутри `tools/`: `scripts/`, `core/`, `engines/`, `quality/`, `integrations/`, `src/`, `public/`, `config/`, `tests/`, `docs/`, `agents/`, `skills/`, `.opencode/skills/`, `node/` (встроенный Node, локально), `node_modules/` (локально), `cache/`, `temp/`. Документация — `tools/README.md`, `tools/AGENTS.md`, `tools/docs/`.
- `projects/node_modules` — локальный Windows Junction на `tools/node_modules` (проекты резолвят Remotion/React через него). Создать при необходимости: `cmd /c mklink /J projects\node_modules tools\node_modules`.
- `core/tools.mjs`: `TOOLS_DIR` = `tools/`, `ROOT` = корень рабочего пространства (родитель `tools/`), `resolvePublicDir(projectDir)` = `projects/<id>/public` если есть, иначе `tools/public`.

## Окружение
- Windows; Node только `tools\node\node.exe` (v26.15.0, не в PATH), npm — `tools\node\npm.cmd`.
- Remotion 4.0.548, React 18.3.1, TypeScript 5.7.2 в `tools/node_modules` (не переустанавливать). Blender 4.1.1 — `W:\program files\blender\blender.exe` (EEVEE/BLENDER_EEVEE, WORKBENCH, CYCLES). FFmpeg/FFprobe 7.1 в PATH. Python 3.12.10 + Pillow + NumPy. Системный Chrome используется адаптером Remotion, чтобы не качать браузер в корень.
- Команды из корня: `tools\node\node.exe tools\scripts\kinetica.mjs <cmd> ...`; тесты: `tools\node\node.exe --test tools\tests\` (20/20: 12 unit + 8 integration); проверка типов: `tools\node\node.exe tools\node_modules\typescript\bin\tsc --noEmit -p tools\tsconfig.json`.
- `staticFile(...)`: сначала `projects/<id>/public/`, затем `tools/public/`. `tools/scripts/qa-stills.mjs` принимает `--entry=projects/...` (относительно корня) и `--public-dir=...`.

## Проекты (актуально на 2026-12-18)
- `projects/ionfold` — NØVA CORE · Matter in Motion: 30 с, 1920×1080 @60, звук; `exports/NOVA.mp4` (71 МБ), QA PASS; мастер — `projects/ionfold/master.ps1` (временные кадры-плиты в `projects/ionfold/public/ionfold-plates`).
- `projects/quest` — ранняя итерация ролика Quest (17.12): HTML-прототип + Python/Remotion, версии `Quest.mp4`, `Quest-motion.mp4`, `Quest-Studio-V3.mp4`.
- `projects/quest_promo` — Remotion «5 приёмов, чтобы сдвинуть зависшую задачу»: 1080×1920 @30, 45,33 с (1360 кадров), звук; `out/quest_promo.mp4`; 7 сцен; `REVIEW.md` 4,20/5.
- `projects/quest_trip` — Quest · Две даты: 1080×1920 @60, 38 с, звук; `out/Quest-Trip.mp4`, `Quest-Trip.html`, обложка и `Quest-Source.zip`.
- `projects/quest_bookmark` — Quest · Закладка: 1080×1920 @60, 32 с, звук; `out/Quest-Bookmark.mp4`, `Quest-Bookmark.html`, обложка и `Quest-Source.zip`.
- `projects/quest_method` — гайд «Выгрузи. Выбери. Разбей.» (редакция 2, 19.12): 1080×1920 @60, 30,0 с, звук (Mixkit 120 BPM + 15 стоковых SFX); 6 сцен, финал «Всё это можно не делать самому → Просто пользуйся Quest.»; `out/quest_method.mp4` (8,34 МБ), `out/quest_method_cover.png`, `out/quest_method_storyboard.png`; `REVIEW.md` 4,30/5 «ФИНАЛ ПРИНЯТ»; прошёл цикл интервью → showrunner (режиссёр + 2 саб-агента, 4 вызова критиков) → 2 редакции по фидбеку пользователя.
- `projects/_template` — шаблон нового Remotion-проекта.
- `projects/node_modules` — Junction на `tools/node_modules`.
- При реструктуризации 17.12 старые проекты (включая прежние `quest_*`, `echoes_3d`, `confetti_club`, `nova_matter`, `longform_demo`, `mixed_demo`, `ui_states_demo`) удалены; 17–18.12 созданы новые Quest-проекты выше. Упоминания старых демо в документации — исторические.

## Звук и вкус
- Навыки (`tools/.opencode/skills/` + зеркала `tools/skills/`): `video-orchestrator` → `art-direction` (+ `art-director`, `visual-critic`, `3d-artist`, `cinematographer`, `motion-designer`) → `motion-levels-1-2` (2D) или `unified-studio` + `blender-motion` (3D/смешанное/длинное). Для звука: `motion-sound-system` → `soundexpert`. Ворота: `brief.md`/`STYLE.md`/`SHOTS.md` → look-dev → `REVIEW.md` (нет оценок 1, взвешенный балл ≥ 3.5).
- Глобального лимита 15 с нет. Скиллы больше не авто-подгружаются из корня (`.opencode` переехал в `tools/.opencode`) — читать файлы по пути `tools/.opencode/skills/...`.

## Git
- Коммит и push только в `origin main`; в индекс — только `tools/` и `.gitignore`. `projects/`, `tools/node/`, `tools/node_modules/`, `tools/cache/`, `tools/temp/` игнорируются.
- При TLS-ошибке push: `git -c http.sslBackend=openssl -c http.version=HTTP/1.1 -c http.postBuffer=524288000 push origin main`.
- В конце сессии обновлять `tools/PROJECT_STATUS.md`, `tools/TASK_TRACKER.md`, `tools/CHANGELOG.md`; решения — `tools/DECISIONS.md`.
