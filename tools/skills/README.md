# Библиотека навыков Kinetica Studio

Здесь — индекс и новые навыки. Основная библиотека, которую агент загружает через инструмент `skill`, лежит в `.opencode/skills/` (официальные Remotion-скиллы, motion-design, soundexpert, motion-levels-1-2, video-orchestrator + добавленные `unified-studio` и `blender-motion`).

## Карта категорий

| Категория из ТЗ | Где лежит | Статус |
|---|---|---|
| `remotion/*` (typography, transitions, particles, ui_animation, abstract_graphics, compositing) | `.opencode/skills/remotion-*` (16 официальных навыков), `motion-levels-1-2` (стиль и правила 2D), `skills/studio/unified-studio` | Готово; переиспользуются существующие, без дублирования |
| `blender/*` (materials, lighting, camera_animation, procedural_animation, geometry_nodes, particles, physics) | `skills/blender/3d-motion/SKILL.md` = `.opencode/skills/blender-motion/SKILL.md`, примеры `engines/blender/`, `projects/ionfold/source/blender/model.py` | Готово (базовый уровень); частицы/физика/Geometry Nodes — через Python API, готовых пресетов пока нет |
| `motion_principles/*` (easing, timing, anticipation, follow_through, squash_stretch, transitions) | `.opencode/skills/motion-design/` (director/*, patterns/*, reference/timing-easing-tables.md и др.) + `.opencode/skills/motion-designer/` (ключевые позы, контакты, паузы, варианты) | Готово (существующий навык + ролевой навык) |
| **Вкус и арт-дирекшн** | `.opencode/skills/video-interview/` (интервью до сценария: 7 блоков, банк вопросов, `INTERVIEW.md`), `.opencode/skills/art-direction/` (brief/STYLE/SHOTS/REVIEW, 8 ворот, плохо→хорошо, look-dev, формула правок), `.opencode/skills/art-director/` (направление, `references/taste.md`, `references/visual-library.md`), `.opencode/skills/3d-artist/`, `.opencode/skills/cinematographer/` | Готово: процесс и шаблоны; профиль вкуса пополняется по явным предпочтениям пользователя |
| `quality/*` (visual_qa, motion_qa, export_validation) | `skills/quality/automatic-qa/SKILL.md`, `.opencode/skills/visual-critic/` (рубрика 1–5 с весами, доказательства кадром), `quality/qa.mjs`, `quality/analyze_frames.py`, `TESTING_STRATEGY.md`, `REVIEW.md` проекта | Готово частично: техпроверки/пустые кадры/contact sheet автоматизированы, арт-ревью — вручную агентом по рубрике; vision/оптический поток — нет |
| `after_effects/*` | — | Недоступно: After Effects не установлен; адаптер не создавался (INTEGRATIONS.md) |
| `rive/*` | — | Недоступно: Rive не установлен; аналог — HTML-плееры Quest (`projects/quest_trip/out/Quest-Trip.html`, `projects/quest_bookmark/out/Quest-Bookmark.html`) и Remotion-ролик `projects/quest_promo` |
| `soundexpert` (аудио) | `.opencode/skills/soundexpert/`, `public/audio/SOURCES.md`, `scripts/fetch-sound.mjs` | Готово (существующий навык); в unified-пайплайне звук подмешивает FFmpeg из `manifest.audio` |
| `motion-sound-system` (звуковая система) | `.opencode/skills/motion-sound-system/` + `skills/creative/motion-sound-system/`: sonic brief, ДНК, палитра 6–10 клеток, аудио-арка, луп, аудит когезии, `references/research.md` | **Новый (2026-12-17)**: обязательный спутник `soundexpert` для роликов со звуком; лечит «зоопарк тембров» и разрозненность |
| `video-orchestrator` | `.opencode/skills/video-orchestrator/` (+ шаблон `templates/executor_task.md`) | **Обновлён (2026-12-19):** основной режим showrunner — главный чат-режиссёр пишет сценарий и `EXECUTOR_TASK.md`; исполнитель и свежий критик — отдельные `subagent`-сессии; длительность любая, 3D/Blender и mixed поддержаны |
| `video-interview` | `.opencode/skills/video-interview/` + `skills/creative/video-interview/` | **Новый (2026-12-19)**: обязательное полное интервью перед каждым новым видео — 7 блоков, банк вопросов, шаблон `INTERVIEW.md`, 3 раунда по 4–6 вопросов + финальный открытый вопрос о дополнительных пожеланиях, сводка и явное подтверждение до сценария/кода |

## Новые навыки (синхронизированы с `.opencode/skills/`)

- `skills/creative/video-interview/` ↔ `.opencode/skills/video-interview/` — обязательное интервью до сценария: зачем оно, 7 блоков, банк вопросов с вариантами, шаблон `INTERVIEW.md`, финальный открытый вопрос о пожеланиях, ворота и красные флаги.
- `skills/studio/unified-studio/SKILL.md` ↔ `.opencode/skills/unified-studio/SKILL.md` — смешанные/3D/длинные проекты, `manifest.json`, команды `kinetica`, кэш/возобновление, QA, look-dev ворота.
- `skills/blender/3d-motion/SKILL.md` ↔ `.opencode/skills/blender-motion/SKILL.md` — Blender 4.1 Python API, `scene_base.py` (включая `add_bevel`), материалы/свет/камера/3D-текст, look-dev, headless-рендер.
- `skills/quality/automatic-qa/SKILL.md` — чтение QA-отчётов, пороги, Supervisor-коррекция, ограничения. (В `.opencode/skills/` не дублируется; агент может читать по этому пути.)
- `skills/creative/art-direction/` ↔ `.opencode/skills/art-direction/` — вкус и процесс: `brief.md`, `STYLE.md`, `SHOTS.md`, `REVIEW.md`, рубрика, look-dev, формула правок.
- `skills/creative/art-director/` ↔ `.opencode/skills/art-director/` — арт-директор: профиль вкуса `references/taste.md`, библиотека референсов `references/visual-library.md`.
- `skills/creative/visual-critic/` ↔ `.opencode/skills/visual-critic/` — визуальный критик: рубрика 1–5 с весами, доказательства кадром/таймкодом.
- `skills/blender/3d-artist/` ↔ `.opencode/skills/3d-artist/` — 3D-художник: силуэт, среда, материалы, свет, фаски, look-dev.
- `skills/blender/cinematographer/` ↔ `.opencode/skills/cinematographer/` — виртуальная камера: перспектива, линза, движение, удержание, безопасные зоны.
- `skills/creative/motion-designer/` ↔ `.opencode/skills/motion-designer/` — моушн-дизайнер: ключевые позы/контакты/паузы, траектории, варианты, синхронизация со звуком.
- `skills/creative/motion-sound-system/` ↔ `.opencode/skills/motion-sound-system/` — **новый (2026-12-17):** единая звуковая система для моушна/бренд-роликов: sonic brief, 6 инвариантов ДНК, палитра 6–10 клеток, общие слои/пространство, карта «движение → звук», аудио-арка, луп, 10-тестовый аудит когезии; `references/research.md` (Murch, Thom, Chion, Titeux, Daruma, School of Motion, WithFeeling, Spence, Mellon, Dumais) и `templates/sonic-system.md`. Загружать до `soundexpert`.
- Вкус пришёл из гайда «Моушн-графика с ИИ-агентами — от сценария до рендера» и пакета `3d-skills`; тексты адаптированы под Kinetica Studio (Blender 4.1 headless, Remotion, `kinetica preview`).

## Как сохранять удачные решения в библиотеку
1. Решение должно быть реально проверено рендером/тестом в проекте.
2. Оформи как `SKILL.md` с frontmatter (`name`, `description`), разделами: когда использовать, рецепт/пример, параметры, типичные ошибки, ограничения, ссылки.
3. Положи в `skills/<категория>/<навык>/SKILL.md` и скопируй в `.opencode/skills/<имя>/SKILL.md`, если навык должен подгружаться агентом автоматически; обнови `skills/README.md`.
4. Не добавляй навык для непроверенной или фиктивной интеграции (например, Rive без Rive).
