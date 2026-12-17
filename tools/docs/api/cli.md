# CLI — `tools/scripts/kinetica.mjs`

Запуск из корня рабочего пространства (где лежат `projects/` и `tools/`; Node в PATH не прописан):
```powershell
tools\node\node.exe tools\scripts\kinetica.mjs <command> [options]
```
Флаги с значением принимают и `--key=value`, и `--key value` (для известных ключей).

## `doctor [--json]`
Проверяет Node, Remotion (версия, renderer), Blender (путь, версия, фоновый Python), FFmpeg/FFprobe, Python (Pillow/NumPy), наличие опциональных приложений (After Effects, DaVinci, Rive). Код выхода 0, если Remotion+Blender+FFmpeg готовы.

## `plan <project> --brief="..." [--duration=<сек>] [--fps=30] [--vertical] [--width=] [--height=] [--write] [--force]`
Director-планировщик (`tools/core/director.mjs`): разбивает бриф на сцены (по предложениям/точкам с запятой/маркерам «Сцена N:»), определяет движок по ключевым словам (3D/стекло/частицы/физика/камера/свет → `blender`; текст/UI/графики/данные → `remotion`), распределяет кадры (явные «3 секунды»/«4s» в клаузе учитываются, остаток делится между остальными). `--write` сохраняет `projects/<project>/manifest.json` (существующий не перезаписывает без `--force`). Исходники сцен планировщик не создаёт — их пишет агент/разработчик.

## `render <project> [options]`
`<project>` — имя в `projects/` или путь к каталогу с `manifest.json`. Основной пайплайн: кэш сцен → рендер недостающих/изменённых → сборка → QA → коррекция.

| Опция | Значение |
|---|---|
| `--scene=id1,id2` | Рендерить только выбранные сцены (сборка выполняется, только если все клипы манифеста валидны; иначе сборка пропускается) |
| `--scene-force=id` | Перерендерить сцену, даже если кэш совпадает |
| `--force` | Перерендерить все сцены |
| `--max-attempts=N` | Переопределить число попыток на сцену (по умолчанию `manifest.maxSceneAttempts` или 2; у сцены можно задать `retries`) |
| `--assemble=false` | Не собирать финальный файл (только сцены) |
| `--detach` | Запустить фоновый воркер (`tools/scripts/kinetica-worker.mjs`) и сразу вернуть `JOB_ID`, `JOB_FILE`, `LOG_FILE`; код 0 |
| `--json` | Печать итогового job в JSON (без detach) |

Коды выхода: 0 — `succeeded`; 1 — job `failed`; 2 — ошибка аргументов/манифеста/окружения.

## `status <project> [--job=<id>] [--watch] [--json]`
Показывает сводку последнего (или указанного) job: статус, процент и кадры, текущая сцена/стадия, статусы сцен (cached/attempts/error), output, QA report. `--watch` опрашивает job-файл раз в секунду до завершения (`succeeded`/`failed`), код выхода 0/1.

## `qa <project> [--video=<относительный путь>] [--json]`
Повторный QA финального видео (по умолчанию `manifest.output`). Пишет `qa_reports/qa_report.json/.md`, `contact_sheet.png`, историю; печатает issues; код 0/1.

## `preview <project> [--scene=id,id] [--frames=0,45,90] [--scale=50] [--samples=8] [--engine=workbench|eevee|cycles] [--json]`
Дешёвые look-dev кадры для сцен манифеста (по умолчанию старт/середина/конец) без клипа и без сборки. Для Blender генерируется `.blend` и кадры рендерятся из него с понижением разрешения/сэмплов (`--scale` 1–100, `--samples` 1–512, `--engine` — опционально сменить движок для блокинга); для Remotion вызывается `qa-stills.mjs` (учитывается `startFrame` сцены). Результат: `previews/lookdev/<sceneId>_sheet.png` (общая сетка) и PNG-кадры рядом; `--frames` — локальные 0-based кадры сцены. Каталог `previews/lookdev/` в `.gitignore`. Служит воротами вкуса: посмотреть сетку через `read`, заполнить `REVIEW.md` по рубрике `visual-critic` до полного рендера.

## `asset --prompt="..." [options]`
Генерация изображения через `integrations/asset_providers.mjs` (внутри `tools/`):
- `--provider=local-procedural` (по умолчанию; офлайн, Pillow+NumPy) или `openai-compatible` (требует `OPENAI_API_KEY`/`IMAGE_API_KEY`);
- `--out=path.png` (по умолчанию `tools/assets/generated/<slug>.png`), `--width=1280`, `--height=720`, `--seed=N`, `--style=auto|dark|light`, `--size=1024x1024`/`--model=...` (для remote), `--json`.
- Рядом пишется `<out>.meta.json` (провайдер, prompt, seed, sha256, дата); повторный запрос с теми же параметрами возвращает `cached: true`.

## `engines [--json]`
Статус asset-провайдеров (локальный — ready; remote — not configured без ключа).

## `list`
Список проектов `projects/*` с признаками: `manifest`, `remotion-config`, количество экспортов в `exports/`/`out/`.

## Файлы job и логов (внутри `projects/<id>/`)
- `projects/<id>/jobs/<jobId>.json` — состояние (атомарная запись): `status` (`queued|running|succeeded|failed`), `progress`, `completedFrames/totalFrames`, `current`, `scenes{...}`, `events[]`, `output`, `qaReport`, `decisions`.
- `projects/<id>/logs/<jobId>.log` — текстовый лог рендера.
- `projects/<id>/qa_reports/` — отчёт QA, contact sheet, история, решения Supervisor.
- `projects/<id>/previews/lookdev/` — look-dev сетки и кадры `kinetica preview` (локально, не коммитятся).
- `tools/cache/` и `tools/temp/` — бандлы/QA-кэш и временные файлы тестов (локально, не коммитятся).
