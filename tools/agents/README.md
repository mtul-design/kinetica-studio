# Агенты Kinetica Studio

Здесь лежат ролевые карточки (системные инструкции) для агентов производственного цикла. В основном режиме showrunner (2026-12-19) главный чат — сценарист-режиссёр (`director.md`), отдельный саб-агент-исполнитель работает по `production.md` и `EXECUTOR_TASK.md`, отдельный свежий саб-агент-критик — по `qa.md` (visual-critic); детерминированные модули `core/`, `engines/`, `quality/` выполняют рендер/QA. Отдельная LLM-оркестрация (LangGraph/Temporal) не настроена (см. DECISIONS.md ADR-006).

| Файл | Роль | Инструменты / артефакты |
|---|---|---|
| [director.md](director.md) | Director Agent (showrunner) — интервью, сценарий/документы, `EXECUTOR_TASK.md`, запуск исполнителя и свежего критика; не пишет код сцен | `INTERVIEW.md`, `SCENARIO.md`, `EXECUTOR_TASK.md`, `kinetica plan`, `manifest.json` |
| [creative.md](creative.md) | Art Director, Motion Designer, Asset Designer, 3D Designer | `SCENARIO.md`, `CONTRACT.md`, `motion-levels-1-2`, `blender-motion`, `motion-design`, `integrations/asset_providers.mjs` |
| [production.md](production.md) | Исполнитель (саб-агент): Remotion Agent, Blender Agent, Media/FFmpeg Agent | `EXECUTOR_REPORT.md`, `engines/remotion.mjs`, `engines/blender.mjs`, `engines/ffmpeg.mjs`, `kinetica render` |
| [qa.md](qa.md) | Свежий критик (visual-critic), Motion QA, Technical QA, Supervisor | `REVIEW.md`, `quality/qa.mjs`, `qa_reports/`, `kinetica qa`, `TESTING_STRATEGY.md` |

Подробное описание обязанностей и передачи результатов — в [docs/agents/roles.md](../docs/agents/roles.md). Порядок работы для любого агента — в [AGENTS.md](../AGENTS.md).
