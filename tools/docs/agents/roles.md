# Роли агентов и передача задач

## Director Agent
- **Обязанности:** анализ запроса, категория motion design, выбор движков по сценам, MotionSpec/план, назначение задач, контроль зависимостей, приёмка промежуточных результатов (включая `STYLE.md`/`SHOTS.md`/`REVIEW.md` и look-dev кадры), запуск QA, решение о повторной генерации.
- **Вход:** бриф, материалы, ограничения; `AGENTS.md`, память, `doctor`.
- **Выход:** `SCENARIO.md`, `brief.md`, `STYLE.md`, `SHOTS.md`, `REVIEW.md` (+ `CONTRACT.md` для 2D-стиля), `manifest.json` или `project.json`, план сцен, итоговый отчёт.
- **Не делает сам:** не пишет все сцены/движки в одиночку там, где есть профильные агенты/навыки (в текущей конфигурации их функции исполняет агент по навыкам и детерминированные модули).

## Creative Department
- **Art Director:** `art-direction` + `art-director` — бриф, референсы с «что беру», стиль, композиция, палитра, типографика, свет, материалы, два контрольных кадра, стоп-лист, профиль вкуса. Выход — `brief.md`, `STYLE.md`, числа в `SCENARIO.md`/`CONTRACT.md`.
- **Motion Designer:** `motion-designer` — ключевые позы/контакты/паузы, тайминг, easing, переходы, сравнение вариантов, что неподвижно; выход — `SHOTS.md`, покадровый сценарий и параметры анимации.
- **Asset Designer:** иконки/иллюстрации/текстуры/фоны; локальные ассеты (`kinetica asset`), метаданные в sidecar.
- **3D Designer:** `3d-artist` + `cinematographer` + `blender-motion` — геометрия (силуэт, фаски, слои), 2–3 материала, среда и три плана, свет key/fill/rim, камера (линза, дуга → удержание), look-dev через `kinetica preview`, физика/процедурные сцены; выход — Blender-скрипты и look-dev листы.

## Production Department
- **Remotion Agent:** TSX-исходники, `project.json`/Composition, превью `qa-stills`/`kinetica preview`, соблюдение правил Remotion (только установленные пакеты, кадровая детерминированность, никаких CSS-анимаций/`Math.random`), данные в одном объекте `PROJECT`, маски фиксированной ширины, проверка длинной фразы/короткого аудио.
- **Blender Agent:** Python-сцены на `scene_base.py` (+ `add_bevel`), headless-генерация `.blend`, обязательный look-dev (`previews/lookdev/<sceneId>_sheet.png`, просмотр через `read`, `REVIEW.md`) до полного рендера, рендер через адаптер.
- **Media/FFmpeg Agent:** сборка, звук, probe, contact sheet.
- **After Effects / DaVinci / Rive Agents:** не реализованы (ПО отсутствует); не имитировать.

## QA Department
- **Technical QA:** ffprobe-проверки (разрешение, fps, длительность, кадры, кодек, pix_fmt, аудио).
- **Visual QA (visual-critic):** `REVIEW.md` по рубрике `visual-critic` (1–5, веса, нет оценок 1, балл ≥ 3.5), фактические кадры/contact sheet/video через `read`; vision-модели не подключены.
- **Motion QA:** `motion-designer` — позы/контакты/паузы, плавность/тайминг/стыки, варианты движения, синхронизация с метками (визуально + freezedetect advisory; OpenCV нет).
- **Supervisor:** принять / перерендерить сцену / пересобрать / отклонить с отчётом; лимит `maxCorrections`.

## Стандартизированная передача результата

Каждый исполнитель возвращает:
```json
{
  "role": "remotion-agent | blender-agent | ...",
  "projectId": "mixed_demo",
  "sceneId": "type-2d",
  "artifacts": ["projects/mixed_demo/source/remotion/index.tsx"],
  "clip": "renders/scenes/type-2d.mp4",
  "validation": { "ok": true, "duration": 5.0, "width": 1920, "height": 1080 },
  "notes": "…",
  "limitations": []
}
```
Фактически эту роль выполняют `core/pipeline.mjs` (валидация/маркеры/события job) и адаптеры; ошибки возвращаются в `scenes[id].error` и `events[]`.

## Выбор навыков по задаче
| Задача | Навык |
|---|---|
| Любой новый ролик / правка | `video-orchestrator` → `art-direction` (обязательно) |
| Направление/вкус/референсы | `art-director` (+ `references/taste.md`, `references/visual-library.md`) |
| 2D-ролик уровней 1–2 | `motion-levels-1-2` (+ `soundexpert` для вертикали) |
| 3D/Blender, стекло, частицы, смешанный или длинный ролик | `unified-studio` → `blender-motion` + `3d-artist` + `cinematographer` + `motion-designer` |
| Движение и тайминг | `motion-designer` + `motion-design` (числа `motion-levels-1-2` главнее) |
| Remotion API/Studio/рендер | `remotion-*` |
| Арт-ревью и проверка QA | `visual-critic` + `quality/automatic-qa` (корневой `skills/`) |
