# Troubleshooting — частые проблемы

## Remotion
- **`Composition "X" has N frames, but scene needs M frames`** — `startFrame + durationFrames` в `manifest.json` больше `durationInFrames` композиции. Увеличьте `durationInFrames` в `durationInFrames` композиции (или разбейте сцену) — лимита 15 с нет.
- **Клип/IP не совпадает по fps/размеру** — `manifest.format` должен совпадать с `fps/width/height` `<Composition>`; проверьте `validateClip` в ошибке job.
- **`yuvj420p` или неверный fps** — адаптер уже передаёт `pixelFormat: 'yuv420p'`, `colorSpace: 'bt709'`; если видите `yuvj420p`, убедитесь, что рендер идёт через `kinetica render` (не старый кэш): удалите `renders/chunks/<sceneId>` или смените исходник (подпись инвалидирует кэш).
- **Remotion Studio не открывается / порт занят** — `scripts/studio.mjs <имя> --port=3101 --no-open`.
- **Старый проект в Studio показывает 900 кадров** — у старых проектов нет `project.json`, fallback 900/60fps. Создайте `project.json` рядом с `index.tsx`/`Video.tsx` и перепишите `index.tsx` на чтение из него (как в `_template`).
- **«Cannot find module @remotion/...»** — `node_modules` отсутствует (не коммитится). Восстановите `tools\node\npm.cmd ci` или скопируйте `node_modules` из рабочей копии.

## Blender
- **`blender executable not found`** — проверьте `config/studio.config.json → tools.blender` или `BLENDER_PATH`; `doctor` покажет статус.
- **`enum "BLENDER_EEVEE_NEXT" not found`** — в 4.1 используйте `"engine": "BLENDER_EEVEE"`.
- **`No module named 'scene_base'`** — запускайте через `kinetica render` (адаптер выставляет `STUDIO_BLENDER_LIB`), либо поправьте fallback-путь в скрипте.
- **Рендер Blender идёт очень долго** — уменьшите `samples` (16–24), `chunkFrames` (45–90), упростите геометрию/свет; не используйте Cycles на CPU для длинных сцен. Проверьте один кадр превью (см. `blender-motion`).
- **PNG сохраняются в `C:\temp\...`** — при ручном запуске `-o` должен быть абсолютным путём; адаптер использует абсолютные пути.
- **Кадр тёмный/пересвечен** — уменьшите `bloomIntensity`/эмиссию, добавьте fill-свет; для стекла в EEVEE 4.1 `use_screen_refraction` включён в `make_glass_material`.

## FFmpeg / сборка
- **`Concatenation mode: reencode (stream copy validation failed ...)`** — нормально для разнородных клипов (Remotion+Blender); это не ошибка, если job `succeeded`. Если reencode тоже упал — смотрите `logs/<jobId>.log` (последние 1200 символов stderr FFmpeg).
- **`audio track present` FAIL в QA** — проверьте `manifest.audio.file` (путь относительно проекта) и что файл не пустой; проверьте `ffprobe` вручную.
- **Длительность не совпадает** — проверьте сумму `durationFrames` и `fps`; `effectiveFps` считается как nb_frames/duration; допуск QA ±max(0.2 с, 2.5/fps).

## QA / тесты
- **`frame_analysis_failed`** — `python`/Pillow/NumPy недоступны; `kinetica doctor` покажет; задайте `PYTHON_PATH`.
- **`blank_frame` на границе сцен** — контент следующей сцены появляется позже ±0.12 с от границы; сдвиньте появление раньше/уберите полную темноту/серый crossfade (см. `projects/longform_demo/Video.tsx` — clip-reveal).
- **Тест `id "smoke" does not match project directory "..."`** — имя каталога тестового проекта должно совпадать с `manifest.id`; используйте `freshFixture(name)` в тестах или переименуйте id.
- **Integration-тест упал по таймауту** — проверьте, не запущен ли параллельно тяжёлый рендер (Blender/Remotion конкурируют за CPU); повторите после завершения.

## Job / процессы
- **`render --detach` вернул JOB_ID, но job «завис» в queued** — проверьте `projects/<id>/logs/<jobId>.log`; воркер мог не стартовать (антивирус/политики) — запустите без `--detach` для диагностики.
- **Несколько воркеров на один проект** — не запускайте одновременно; файловая очередь рассчитана на один воркер на проект (ADR-006).
- **Кэш не обновляется после правки** — подпись включает исходники в каталоге entry (Remotion) и скрипт+`scene_base.py` (Blender); если меняли общий `src/` или внешние импорты за пределами каталога entry, используйте `--force`/`--scene-force=<id>` или очистите `renders/scenes/<id>.*` и `renders/chunks/<id>`.
- **Раздулся диск** — удалите `cache/stills`, `cache/studio-bundles`, `temp/kinetica-tests`, старые `projects/*/renders/chunks/*` (готовые экспорты не затрагиваются).

## Git / GitHub
- **TLS/schannel ошибка push** — повторите push (сеть/VPN), как в этой сессии; проверьте `gh auth status`.
- **Случайно добавлены `node_modules`/`tools`** — они в `.gitignore`; проверьте `git status --ignored` и `git rm -r --cached node_modules tools` при необходимости.
