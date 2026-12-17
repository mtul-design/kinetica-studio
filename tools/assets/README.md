# assets — библиотека ассетов

- `generated/` — ассеты, созданные локальным процедурным провайдером (`kinetica asset --prompt="..." --out=assets/generated/<имя>.png`). Рядом с каждым PNG лежит `<имя>.png.meta.json` (провайдер, prompt, seed, размеры, sha256, дата).
- Общая звуковая библиотека находится в `public/audio/` (лицензии и источники — `public/audio/SOURCES.md`); новые звуки — `scripts/fetch-sound.mjs <url> <имя.mp3>` + запись в `SOURCES.md`.
- Проектные ассеты (фоны, текстуры, превью) кладите в `projects/<id>/assets/` или `projects/<id>/source/...`; в 2D-роликах уровней 1–2 картинки запрещены правилами стиля (всё рисуется кодом), в unified-проектах локальные PNG можно использовать в Remotion или как текстуры Blender.

Провайдеры и статусы — `integrations/README.md`; внешние генеративные API без ключей не используются.
