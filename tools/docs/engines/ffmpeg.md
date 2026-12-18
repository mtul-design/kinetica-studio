# FFmpeg — общий медиа-слой

**Версия в окружении:** `ffmpeg 7.1-full_build-www.gyan.dev` / `ffprobe` в PATH (`W:\FFmpeg\ffmpeg-7.1-full_build\bin\`). Пути можно переопределить `FFMPEG_PATH`/`FFPROBE_PATH` или `config/studio.config.json`.

## Функции (`engines/ffmpeg.mjs`)

| Функция | Назначение | Ключевые параметры |
|---|---|---|
| `probe(file, config)` | FFprobe JSON → `{ok, duration, width, height, fps (r_frame_rate), avgFps, effectiveFps (nbFrames/duration), codec, profile, pixFmt, nbFrames, hasAudio, audioCodec, audioChannels, audioSampleRate, sizeBytes, format}` | таймаут 60 с |
| `encodeImageSequence(opts)` | PNG-последовательность Blender → H.264 MP4 | `inputPattern`, `startNumber=1`, `frames`, `fps`, `crf=16`, `preset=medium`, `-pix_fmt yuv420p`, `-r fps`, `faststart`; пишет во временный `.encoding.mp4` и переименовывает |
| `concatClips(files, outPath, opts)` | Склейка клипов сцен | Сначала `-f concat -safe 0 -c copy` (с проверкой длительности по `opts.durations`); при ошибке/несовпадении — нормализованный re-encode (`fps`, `scale`, `setsar=1`, `format=yuv420p`, `concat`, libx264, crf/preset); `allowReencodeFallback` |
| `muxAudio(opts)` | Подмешивание звуковой дорожки | `-stream_loop -1` при `loop`, фильтр `[1:a]volume=…,afade=t=out:st=…:d=…[a]`, `-map 0:v:0 -map [a] -c:v copy -c:a aac -b:a 192k -t <duration> -movflags +faststart` |
| `extractFrame(video, time, outPng, config)` | Кадр для QA/превью | `-ss <t> -i video -frames:v 1 -update 1` |
| `makeContactSheet(tileFiles, labels, outPath, opts)` | Сетка контрольных кадров с подписями (fallback без шрифта) | `cols`, `tileWidth=360`, tile filter |
| `ffmpegHealth(config)` | Версии и доступность ffmpeg/ffprobe | — |

## Зачем именно так
- **copy → reencode**: однородные Remotion-чанки склеиваются без потерь и мгновенно; разнородные клипы (Remotion + Blender, разные timebase/профили) автоматически перекодируются в единый поток. Это проверено на `smoke` (copy не прошёл проверку длительности → reencode) и историческом `mixed_demo` (удалён 17.12).
- **Звук**: всегда отдельный слой после сборки видео; видео не перекодируется. Дорожка обрезается/зацикливается ровно под длительность видео (`-t`).
- **PNG → H.264**: единый pixel format `yuv420p` для совместимости с Remotion-клипами и плеерами.
- **Никаких «творческих» операций** (генерация картинок/анимаций) через FFmpeg — только медиа-конвейер.

## Ограничения
- Апскейл/изменение разрешения при reencode используют `scale` (lanczos); если клипы разных разрешений, итог = `manifest.format`.
- Аудио — AAC 192 kbps stereo/mono как в источнике; сложный микс (несколько дорожек, ducking) не автоматизирован — готовьте итоговый аудиофайл заранее (или используйте soundexpert/FFmpeg вручную), затем укажите в `manifest.audio`.
- Контейнер только MP4 (H.264/AAC); WebM/ProRes и др. не входят в текущий QA/пайплайн.
