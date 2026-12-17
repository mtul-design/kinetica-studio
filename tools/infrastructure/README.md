# infrastructure — локальная инфраструктура

Kinetica Studio работает как локальный набор процессов на одной машине Windows; Docker/PostgreSQL/Redis/MinIO/Temporal не требуются и не установлены (обоснование — `DECISIONS.md` ADR-006).

## Компоненты
| Компонент | Роль | Где |
|---|---|---|
| CLI `scripts/kinetica.mjs` | Точка входа: doctor/plan/render/status/qa/asset/engines/list | Node `tools\node\node.exe` |
| Фоновый воркер `scripts/kinetica-worker.mjs` | Выполнение job при `--detach` (отдельный detached-процесс ОС) | Node |
| Файловый job-store | `jobs/<jobId>.json` (атомарная запись), `logs/<jobId>.log` | каталог проекта |
| Remotion | 2D-рендер (bundle → headless-браузер → ffmpeg), Studio для предпросмотра | `node_modules`, `src/`, `projects/*/source/remotion`, `projects/*/index.tsx` |
| Blender | 3D-сцены headless (`-b`), генерация `.blend`, PNG-чанки | `W:\program files\blender\blender.exe`, `engines/blender*` |
| FFmpeg/FFprobe | Склейка, звук, кодирование, probe, кадры QA | `W:\FFmpeg\ffmpeg-7.1-full_build\bin` (PATH) |
| Python | Анализ кадров QA, локальные ассеты | системный Python 3.12 + Pillow/NumPy |
| Общий кэш | Бандлы Remotion | `cache/studio-bundles/` (не коммитится, пересоздаётся) |
| Временное | Тесты, превью | `temp/` (не коммитится) |

## Ресурсы и поведение при сбоях
- Один воркер на проект; сцены рендерятся последовательно (внутри сцены Remotion использует `concurrency` браузера, Blender — свои потоки).
- При падении/убийстве воркера job остаётся в состоянии `running`/`queued` в `jobs/<jobId>.json`; повторный запуск `kinetica render <project>` создаёт новый job, переиспользует валидные клипы сцен и докэширует чанки (прогресс потерянных сцен продолжится с готовых чанков).
- Успешные сцены и промежуточные файлы сохраняются до успешной сборки; экспорт пишется атомарно.
- Очистка: вручную удалить `cache/`, `temp/`, `projects/*/renders/`, `projects/*/jobs/` (кэш пересоздастся), старые `projects/*/qa_reports/history/`.

## Масштабирование (задел)
- Для нескольких машин/параллельных воркеров: вынести `JobStore` в Redis/БД, добавить распределённую очередь (Temporal/Celery) и блокировки по сцене; адаптеры и пайплайн уже разделены контрактами.
- Для HTTP API/Web UI: обернуть `runProject`, `JobStore`, `runQA` в FastAPI/Node-сервер; добавить прогресс через SSE/WebSocket.
- CI: self-hosted Windows runner с Blender 4.1, FFmpeg 7.1, Node 26 и `npm ci`; шаги — `doctor`, unit, integration (или smoke), проверка QA приёмочных экспортов.
