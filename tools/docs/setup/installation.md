# Установка и запуск (setup)

## Раскладка

Корень рабочего пространства состоит из `projects/` и `tools/` (плюс служебные `.git` и `.gitignore`):

- `projects/` — проекты и их рендеры (локально, в GitHub не коммитятся);
- `tools/` — вся студия: движок (`scripts/`, `core/`, `engines/`, `quality/`, `integrations/`, `src/`), тесты, навыки, документация, конфиг, а также локальные `node/`, `node_modules/`, `cache/`, `temp/`.

В GitHub попадают только исходники `tools/` (без `tools/node/` и `tools/node_modules/`).

## Что уже есть в окружении (ничего устанавливать не нужно)
- **Node.js 26.15.0** — `tools\node\node.exe` (не в PATH). npm — `tools\node\npm.cmd` (запускать из `tools/`).
- **Remotion 4.0.548** — уже в `tools/node_modules/` (React 18.3.1, TypeScript 5.7.2, `@remotion/bundler`, `@remotion/renderer` и др.). Проекты находят зависимости через Junction `projects/node_modules` → `tools/node_modules`.
- **Blender 4.1.1** — `W:\program files\blender\blender.exe` (не в PATH). Путь прописан в `tools/config/studio.config.json`; переопределение — `BLENDER_PATH`.
- **FFmpeg/FFprobe 7.1** — в PATH (`W:\FFmpeg\ffmpeg-7.1-full_build\bin\`); переопределение — `FFMPEG_PATH`, `FFPROBE_PATH`.
- **Python 3.12.10** + Pillow + NumPy — `python` в PATH (QA-кадры и локальные ассеты); переопределение — `PYTHON_PATH`.
- **Браузер для Remotion**: адаптер использует системный Chrome (`C:\Program Files\Google\Chrome\Application\chrome.exe`), если его нет — Remotion скачает headless-shell.

## Чистая установка (после клонирования только `tools/`)
```powershell
# из корня рабочего пространства (каталог, где лежат projects/ и tools/)
cd tools
..\tools\node\npm.cmd ci
cd ..
cmd /c mklink /J projects\node_modules tools\node_modules
```
`projects/node_modules` — локальный Junction, чтобы `projects/*` резолвили `remotion`/`react` из `tools/node_modules`. В git он не попадает.

## Первый запуск
```powershell
# из корня рабочего пространства (где лежат projects/ и tools/)
tools\node\node.exe tools\scripts\kinetica.mjs doctor
tools\node\node.exe --test tools\tests\unit.test.mjs
tools\node\node.exe --test tools\tests\integration.test.mjs
```
Ожидаемо: `doctor` — все пункты `[OK]`, `Overall: READY (Remotion + Blender + FFmpeg)`; тесты — `pass` без `fail` (в текущем окружении 20/20: 12 unit + 8 integration).

## Если путь к инструменту другой
Отредактируйте `tools/config/studio.config.json`:
```json
{
  "tools": { "blender": "D:\\Tools\\Blender\\blender.exe", "ffmpeg": "ffmpeg", "ffprobe": "ffprobe", "python": "python" },
  "defaults": { "remotion": { "chunkFrames": 600, "crf": 18, "concurrency": 4, "gl": "angle" }, "blender": { "chunkFrames": 300, "crf": 16, "preset": "medium" } }
}
```
или задайте переменные окружения (см. `tools/.env.example`): `BLENDER_PATH`, `FFMPEG_PATH`, `FFPROBE_PATH`, `PYTHON_PATH`, `STUDIO_NODE_PATH`.

## Запуск проектов
```powershell
# список проектов (ionfold, quest, quest_promo, quest_trip, quest_bookmark, _template)
tools\node\node.exe tools\scripts\kinetica.mjs list

# 30-секундный ролик NØVA CORE (Remotion + звук; мастер собирает ionfold/master.ps1)
& ./projects/ionfold/master.ps1

# повторный QA готового экспорта
tools\node\node.exe tools\scripts\kinetica.mjs qa ionfold

# живой предпросмотр Remotion в браузере
tools\node\node.exe tools\scripts\studio.mjs ionfold --no-open
```

## Новый проект
- 2D Remotion (уровни 1–2): `tools\node\node.exe tools\scripts\new-project.mjs <имя> [--vertical] [--duration=15] [--fps=60]` → следуйте `tools/.opencode/skills/motion-levels-1-2/SKILL.md`.
- Смешанный/3D/длинный: `tools\node\node.exe tools\scripts\kinetica.mjs plan <имя> --brief="..." --duration=30 --write` или вручную `projects/<имя>/manifest.json` → следуйте `tools/.opencode/skills/unified-studio/SKILL.md` + `blender-motion`.
- Статика Remotion (`staticFile`) ищется в `projects/<имя>/public/`, затем в `tools/public/`.

## Переменные окружения
См. `tools/.env.example`. Секреты (`tools/.env`) не коммитятся. Для внешнего image-провайдера: `OPENAI_API_KEY` (или `IMAGE_API_KEY`), `OPENAI_BASE_URL`, `OPENAI_IMAGE_MODEL`.

## Проверка после обновления
```powershell
tools\node\node.exe tools\scripts\kinetica.mjs doctor
tools\node\node.exe tools\node_modules\typescript\bin\tsc --noEmit -p tools\tsconfig.json
tools\node\node.exe --test tools\tests\
```
