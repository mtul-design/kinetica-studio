# projAGENTS_MEMORY — Kinetica Studio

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

## Проекты
- Оставлены только `projects/ionfold` (NØVA CORE · Matter in Motion: 30 с, 1920×1080 @60, звук; `exports/NOVA.mp4`, QA PASS; мастер — `projects/ionfold/master.ps1`, кадры-плиты во временный `projects/ionfold/public/ionfold-plates`) и `projects/_template`.
- Удалены как ненужные: `FormaNova/`, старые демо/quest/echoes/nova_* проекты, кэши/рендеры/логи/previews всех проектов, `cache/`, `temp/`, `public/phase-frames`, `public/ionfold-plates`.

## Звук и вкус
- Навыки (`tools/.opencode/skills/` + зеркала `tools/skills/`): `video-orchestrator` → `art-direction` (+ `art-director`, `visual-critic`, `3d-artist`, `cinematographer`, `motion-designer`) → `motion-levels-1-2` (2D) или `unified-studio` + `blender-motion` (3D/смешанное/длинное). Для звука: `motion-sound-system` → `soundexpert`. Ворота: `brief.md`/`STYLE.md`/`SHOTS.md` → look-dev → `REVIEW.md` (нет оценок 1, взвешенный балл ≥ 3.5).
- Глобального лимита 15 с нет. Скиллы больше не авто-подгружаются из корня (`.opencode` переехал в `tools/.opencode`) — читать файлы по пути `tools/.opencode/skills/...`.

## Git
- Коммит и push только в `origin main`; в индекс — только `tools/` и `.gitignore`. `projects/`, `tools/node/`, `tools/node_modules/`, `tools/cache/`, `tools/temp/` игнорируются.
- При TLS-ошибке push: `git -c http.sslBackend=openssl -c http.version=HTTP/1.1 -c http.postBuffer=524288000 push origin main`.
- В конце сессии обновлять `tools/PROJECT_STATUS.md`, `tools/TASK_TRACKER.md`, `tools/CHANGELOG.md`; решения — `tools/DECISIONS.md`.
