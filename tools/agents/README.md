# Агенты Kinetica Studio

Здесь лежат ролевые карточки (системные инструкции) для агентов производственного цикла. В текущем локальном окружении роли исполняет ИИ-агент (OpenCode) вместе с детерминированными модулями `core/`, `engines/`, `quality/`; отдельная LLM-оркестрация (LangGraph/Temporal) не настроена (см. DECISIONS.md ADR-006).

| Файл | Роль | Инструменты / артефакты |
|---|---|---|
| [director.md](director.md) | Director Agent — анализ брифа, выбор движков, MotionSpec, план | `core/director.mjs`, `kinetica plan`, `manifest.json` |
| [creative.md](creative.md) | Art Director, Motion Designer, Asset Designer, 3D Designer | `SCENARIO.md`, `CONTRACT.md`, `motion-levels-1-2`, `blender-motion`, `motion-design`, `integrations/asset_providers.mjs` |
| [production.md](production.md) | Remotion Agent, Blender Agent, Media/FFmpeg Agent | `engines/remotion.mjs`, `engines/blender.mjs`, `engines/ffmpeg.mjs`, `kinetica render` |
| [qa.md](qa.md) | Visual QA, Motion QA, Technical QA, Supervisor | `quality/qa.mjs`, `qa_reports/`, `kinetica qa`, `TESTING_STRATEGY.md` |

Подробное описание обязанностей и передачи результатов — в [docs/agents/roles.md](../docs/agents/roles.md). Порядок работы для любого агента — в [AGENTS.md](../AGENTS.md).
