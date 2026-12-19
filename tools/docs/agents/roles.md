# Роли агентов и передача задач

## Основной режим — showrunner (вариант 2)

Выбран пользователем по A/B-эксперименту 2026-12-18. Обязателен для каждого нового ролика и визуальной правки (кроме явного fallback при недоступности `subagent`).

```
Главный чат (Director / Showrunner)
  интервью → INTERVIEW.md + подтверждение
  документы: brief.md, SCENARIO.md, STYLE.md, SHOTS.md, CONTRACT.md
  проект (new-project) + EXECUTOR_TASK.md
        │  subagent (agent: general, чистый контекст)
        ▼
Исполнитель ── код, звук, look-dev, проверки → EXECUTOR_REPORT.md + пути к кадрам
        │
        ▼  subagent (agent: general, свежий контекст, visual-critic)
Критик ── открывает фактические PNG/сетки/видео через read → REVIEW.md + замечания
        │
        ▼  точечные правки (≤ 2 итераций) → повторное ревью
Финальный рендер (исполнитель) → критик проверяет кадры mp4 и дополняет REVIEW.md
```

- Субагенты **не порождают субагентов** — режиссёр обязан быть главным (верхнеуровневым) чатом; в дочерней сессии инструмент `subagent` недоступен.
- Если `subagent` недоступен — fallback: главный чат фиксирует это в отчёте и выполняет цикл сам, не имитируя делегирование.
- Шаблон задания исполнителю: `tools/.opencode/skills/video-orchestrator/templates/executor_task.md`.

## Director Agent (сценарист-режиссёр)
- **Обязанности:** интервью и подтверждённый `INTERVIEW.md`; анализ запроса, выбор формата/движков по сценам, MotionSpec/план; документы `brief.md`, `SCENARIO.md`, `STYLE.md`, `SHOTS.md`, `CONTRACT.md`; `EXECUTOR_TASK.md`; запуск исполнителя и свежего критика; контроль цикла правок (≤ 2 итераций); приёмка `REVIEW.md` и итогового mp4; обновление документации и git.
- **Вход:** бриф, материалы, ограничения; `AGENTS.md`, память, `doctor`.
- **Выход:** `INTERVIEW.md`, `SCENARIO.md`, `brief.md`, `STYLE.md`, `SHOTS.md`, `CONTRACT.md`, `EXECUTOR_TASK.md`, `EXECUTOR_REPORT.md`, `REVIEW.md`, `manifest.json` или `project.json`, план сцен, итоговый отчёт.
- **Не делает сам:** не пишет код сцен/звук и не монтирует ролик; не подменяет независимого критика.

## Исполнитель (саб-агент, `general`)
- **Обязанности:** выполняет `EXECUTOR_TASK.md` в `projects/<id>`: рискованная сцена и look-dev первой, затем остальные сцены, звук, проверки `tsc`/`lint`/`qa-stills`/QA, финальный рендер после проходного `REVIEW.md`.
- **Отчёт:** `EXECUTOR_REPORT.md` (статус, файлы, пути к фактическим кадрам и какие открыты через `read`, результаты команд, правки, ограничения, подтверждение изоляции).
- **Не делает:** не заполняет `REVIEW.md` вместо критика и не запускает своих субагентов.

## Creative Department
- **Art Director:** `art-direction` + `art-director` — бриф, референсы с «что беру», стиль, композиция, палитра, типографика, свет, материалы, два контрольных кадра, стоп-лист, профиль вкуса. Выход — `brief.md`, `STYLE.md`, числа в `SCENARIO.md`/`CONTRACT.md`.
- **Motion Designer:** `motion-designer` — ключевые позы/контакты/паузы, тайминг, easing, переходы, сравнение вариантов, что неподвижно; выход — `SHOTS.md`, покадровый сценарий и параметры анимации.
- **Asset Designer:** иконки/иллюстрации/текстуры/фоны; локальные ассеты (`kinetica asset`), метаданные в sidecar.
- **3D Designer:** `3d-artist` + `cinematographer` + `blender-motion` — геометрия (силуэт, фаски, слои), 2–3 материала, среда и три плана, свет key/fill/rim, камера (линза, дуга → удержание), look-dev через `kinetica preview`, физика/процедурные сцены; выход — Blender-скрипты и look-dev листы.

## Production Department (исполняет саб-агент-исполнитель)
- **Remotion Agent:** TSX-исходники, `project.json`/Composition, превью `qa-stills`/`kinetica preview`, соблюдение правил Remotion (только установленные пакеты, кадровая детерминированность, никаких CSS-анимаций/`Math.random`), данные в одном объекте `PROJECT`, маски фиксированной ширины, проверка длинной фразы/короткого аудио.
- **Blender Agent:** Python-сцены на `scene_base.py` (+ `add_bevel`), headless-генерация `.blend`, обязательный look-dev (`previews/lookdev/<sceneId>_sheet.png`, просмотр через `read`) до полного рендера, рендер через адаптер.
- **Media/FFmpeg Agent:** сборка, звук, probe, contact sheet.
- **After Effects / DaVinci / Rive Agents:** не реализованы (ПО отсутствует); не имитировать.

## QA Department
- **Technical QA:** ffprobe-проверки (разрешение, fps, длительность, кадры, кодек, pix_fmt, аудио).
- **Visual QA (visual-critic, свежий саб-агент):** `REVIEW.md` по рубрике `visual-critic` (1–5, веса, нет оценок 1, балл ≥ 3.5), фактические кадры/contact sheet/видео через `read`; vision-модели не подключены. Запускается режиссёром отдельно от исполнителя.
- **Motion QA:** `motion-designer` — позы/контакты/паузы, плавность/тайминг/стыки, варианты движения, синхронизация с метками (визуально + freezedetect advisory; OpenCV нет).
- **Supervisor:** принять / перерендерить сцену / пересобрать / отклонить с отчётом; лимит `maxCorrections`.

## Стандартизированная передача результата

В основном режиме отчёт исполнителя сохраняется в `projects/<id>/EXECUTOR_REPORT.md` (файлы, пути к кадрам, проверки, правки, ограничения); критик пишет `REVIEW.md`. Формат результата сцены/исполнителя:

```json
{
  "role": "remotion-agent | blender-agent | ...",
  "projectId": "ionfold",
  "sceneId": "master",
  "artifacts": ["projects/ionfold/index.tsx"],
  "clip": "renders/scenes/master.mp4",
  "validation": { "ok": true, "duration": 30.0, "width": 1920, "height": 1080 },
  "notes": "…",
  "limitations": []
}
```
Фактически валидацию/маркеры/события job выполняют `core/pipeline.mjs` и адаптеры; ошибки возвращаются в `scenes[id].error` и `events[]`.

## Выбор навыков по задаче
| Задача | Навык |
|---|---|
| Новый ролик | `video-interview` (интервью + `INTERVIEW.md`) → `video-orchestrator` (showrunner) → `art-direction` |
| Правка готового ролика | `video-orchestrator` → `art-direction` (полное интервью не требуется) |
| Направление/вкус/референсы | `art-director` (+ `references/taste.md`, `references/visual-library.md`) |
| 2D-ролик уровней 1–2 | `motion-levels-1-2` (+ `soundexpert` для вертикали) |
| 3D/Blender, стекло, частицы, смешанный или длинный ролик | `unified-studio` → `blender-motion` + `3d-artist` + `cinematographer` + `motion-designer` |
| Исполнение сцен/звука/рендера | отдельный саб-агент-исполнитель по `EXECUTOR_TASK.md` |
| Независимое арт-ревью | свежий саб-агент `visual-critic` → `REVIEW.md` |
| Движение и тайминг | `motion-designer` + `motion-design` (числа `motion-levels-1-2` главнее) |
| Remotion API/Studio/рендер | `remotion-*` |
| Арт-ревью и проверка QA | `visual-critic` + `quality/automatic-qa` (корневой `skills/`) |
