---
name: automatic-qa
description: "Kinetica Studio automated QA: interpret qa_report.json/.md, contact_sheet.png, tune thresholds in manifest.qa, use the Supervisor correction loop, and understand what is gated vs advisory (no vision models/optical flow configured)."
---

# Automatic QA — отчёты, пороги, коррекция

## Когда использовать
После каждого `kinetica render` (QA запускается автоматически) или для перепроверки готового файла `kinetica qa <project>`. Также перед сдачей 2D-ролика Remotion (см. `qa-stills.mjs` и правила `motion-levels-1-2`).

## Что проверяется (гейт)
1. **Технические проверки FFprobe** (`qa_report.json → technical.checks`):
   - файл существует и читается, есть видеопоток;
   - разрешение = `manifest.format.width × height`;
   - `effectiveFps` (nb_frames / duration) = `format.fps` ±0.05;
   - длительность = `totalFrames / fps` ±max(0.2 с, 2.5/fps);
   - число кадров = сумме `durationFrames` ±1 (если ffprobe его показывает);
   - кодек `h264`, pixel format `yuv420p`;
   - при `manifest.audio` — аудиодорожка присутствует (кодек/частота/каналы).
2. **Контрольные кадры** (`frames.samples`): равномерные точки (`qa.sampleFrames`, по умолчанию 10) + границы сцен ±0.12 с, исключая t=0. Каждый кадр: `lumaMean`, `lumaStd`, `lumaRange`, `uniqueColors`; пустой при `lumaStd < qa.minStd` (2.0) или `lumaRange < 8`. Пустой кадр → `issues[]` с `code: "blank_frame"`, временем и `sceneId`.
3. **Контактный лист** `qa_reports/contact_sheet.png` — обязателен к визуальному просмотру агентом (`read`), т.к. объективные метрики не ловят перекрытия, обрезку текста, некрасивые стыки.
4. **Отчёты**: `qa_reports/qa_report.json`, `qa_report.md`, `qa_reports/history/qa_<timestamp>.json`; последний отчёт перезаписывается, история сохраняется.

Advisory (не блокирует): `motion.freezeEvents` (ffmpeg `freezedetect=n=-60dB:d=1.0`, проверяется для видео ≤ `qa.freezeDetectMaxSeconds`, по умолчанию 600 с; отключается `qa.freezeDetect: false`). Предупреждения (`issues[].severity = "warning"`) не делают `ok=false`.

## Настройка порогов (`manifest.json → qa`)
```json
"qa": { "sampleFrames": 14, "minStd": 2.0, "freezeDetect": false, "maxCorrections": 1 }
```
- `sampleFrames`: 3–24 (больше — чаще проверка, дольше QA).
- `minStd`: ниже — мягче (риск пропустить пустой кадр), выше — строже.
- `freezeDetect`: выключай для роликов с намеренно статичными участками/тёмным фоном, чтобы не получать ложные warn.
- `maxCorrections` (по умолчанию 1): сколько циклов исправления делает Supervisor.
- `freezeDetectMaxSeconds` (по умолчанию 600): выше этой длительности freezedetect пропускается (чтобы не декодировать 30-минутное видео ради эвристики).

## Цикл самокоррекции (Supervisor)
1. После сборки запускается QA. Если `ok: true` → job `succeeded`.
2. Если есть `blank_frame` с известной сценой и `corrections < maxCorrections`:
   - очищаются чанки/клип/маркер этой сцены, сцена перерендеривается, видео пересобирается, QA повторяется;
   - решение пишется в `qa_reports/supervisor_decisions.json` и события job (`supervisor.correct`).
3. Если причина не привязана к сцене (например, ошибка сборки/техническая) — выполняется повторная сборка.
4. Если после `maxCorrections` QA всё ещё не пройден → job `failed`, `error` содержит список проблем, промежуточные файлы и отчёты сохранены.

## Как действовать агенту при провале QA
- Прочитай `qa_report.json` → `issues` и `technical.errors`.
- Технические ошибки (resolution/fps/duration/codec/pix_fmt): проверь `manifest.format`, `project.json`/`<Composition>` (длительность, fps, размеры), настройки адаптера; после правки `kinetica render <имя> --scene-force=<id>` или просто `kinetica render <имя>` (изменившиеся исходники инвалидируют кэш).
- `blank_frame`: открой `contact_sheet.png` и проверь соответствующий таймкод; в Remotion-сцене сдвинь появление контента раньше (первый кадр не должен быть пустым в контрольных точках), в Blender — добавь видимый объект/свет с первых кадров; можно ужесточить/ослабить `minStd`, но не скрывай реальную пустоту.
- `frame_analysis_failed`: проверь Python + Pillow/NumPy (`kinetica doctor`).
- Отсутствие аудио при заданном `audio`: проверь путь к файлу в манифесте и FFmpeg.
- Нельзя снижать пороги и отключать проверки, чтобы «пройти» QA без исправления реальной проблемы; изменения порогов фиксируй в отчёте.

## Ограничения
- Vision-модели и OpenCV (оптический поток) не подключены: субъективная эстетика, читаемость и плавность проверяются агентом по contact sheet/кадрам, а не автоматическим баллом.
- Motion QA — только эвристика freezedetect; резкие скачки/неправильный easing автоматикой не ловятся.
- Для 2D-роликов Remotion сохраняются отдельные требования `motion-levels-1-2` (qa-stills, стыки S-12/S/S+12, пустой кадр 0 разрешён, если так задумано стилем) — `kinetica qa` проверяет финальный экспорт и не заменяет визуальный контроль стиля.

## Проверка самого QA
- `tools\node\node.exe --test tests\integration.test.mjs` — тест `QA objectively rejects a blank video even when technical parameters match` (чёрное видео → `ok=false`, `blank_frame` с привязкой к сцене) и тесты пайплайна (QA PASS на фикстуре и приёмочных проектах).
