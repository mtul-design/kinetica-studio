# Remotion в Kinetica Studio

## Что уже было и что добавлено
- Установлен Remotion `4.0.548` (`remotion`, `@remotion/cli`, `@remotion/bundler`, `@remotion/renderer`, `@remotion/google-fonts`, `@remotion/shapes`, `@remotion/paths`, `@remotion/noise`, `@remotion/layout-utils`). Новых пакетов не добавлялось.
- **Было:** 2D-проекты уровней 1–2 с захардкоженными 900 кадрами (15 с при 60 fps), Studio, `qa-stills`, `lint-project`.
- **Добавлено:** `project.json` с параметрами композиции (`width,height,fps,durationInFrames,audio`), чтение его шаблоном и `src/Root.tsx`; `new-project.mjs --duration/--fps`; `RemotionAdapter` для unified-пайплайна (чанки, прогресс, кэш, `bt709`/`yuv420p`).

## Два способа рендера

### 1. Прямой Remotion-маршрут (2D-ролики уровней 1–2)
```powershell
tools\node\node.exe scripts\new-project.mjs my_promo --duration=30 --fps=60 [--vertical]
tools\node\node.exe scripts\studio.mjs my_promo --no-open        # живой предпросмотр
tools\node\node.exe scripts\qa-stills.mjs MyPromo 0,450,899,1799 --entry=projects\my_promo\index.tsx
tools\node\node.exe scripts\lint-project.mjs my_promo
tools\node\node.exe node_modules\@remotion\cli\remotion-cli.js render projects\my_promo\index.tsx MyPromo projects\my_promo\out\my_promo.mp4 --gl=angle
```
- `project.json` — источник истины по длительности/fps/размеру; сцены читают `durationInFrames` оттуда (не хардкодят 900).
- Правила стиля/движения/вертикального звука — в `.opencode/skills/motion-levels-1-2/SKILL.md` (обновлён: 15 с — только дефолт).

### 2. Remotion как движок внутри unified-пайплайна
- Сцена манифеста: `engine: "remotion"`, `entry`, `composition`, `durationFrames`, опционально `startFrame`.
- `RemotionAdapter.render()`:
  1. `bundle({ entryPoint, outDir: cache/studio-bundles/<projectId>/<hash>, enableCaching: false })` — кэш бандла по SHA-256 исходников;
  2. `openBrowser('chrome', { chromiumOptions: { headless: true, gl } })` (системный Chrome не требуется — используется браузер, управляемый Remotion);
  3. `selectComposition` — проверка, что `startFrame + durationFrames <= composition.durationInFrames`;
  4. чанки по `settings.chunkFrames` (по умолчанию 600): `renderMedia({ codec: 'h264', frameRange: [gStart, gEnd], muted: true, crf, concurrency, imageFormat: 'jpeg', jpegQuality: 90, pixelFormat: 'yuv420p', colorSpace: 'bt709', chromiumOptions: { gl: 'angle' }, onProgress })`;
  5. маркер чанка `{ count, renderKey, duration }`; при повторном запуске готовые чанки с тем же `renderKey` пропускаются;
  6. `concatClips` склеивает чанки в `renders/scenes/<sceneId>.mp4` (stream-copy, fallback — reencode);
  7. прогресс передаётся в job (`framesDone`).

## Ограничения и нюансы
- Композиция в unified-проекте должна иметь `durationInFrames`, `fps`, `width`, `height`, совпадающие с `manifest.format` (или покрывать сцену через `startFrame`). Несоответствие fps/размера ловится `validateClip`/QA.
- `muted: true`: звук Remotion-сцен в unified-пайплайне отключён; звук задаётся в `manifest.audio` (FFmpeg).
- `colorSpace: 'bt709'` нужен, чтобы получить `yuv420p` ограниченного диапазона (иначе с JPEG-кадрами Remotion выдаёт `yuvj420p`).
- `avg_frame_rate` у склеенного mp4 может отличаться от номинального; `probe()` считает `effectiveFps = nbFrames / duration`, по нему идёт валидация.
- Официальные справочники API — в `.opencode/skills/remotion-*`; лицензия Remotion — см. README.
