# TESTING_STRATEGY — стратегия тестирования Kinetica Studio

## 1. Уровни тестов

| Уровень | Где | Что проверяет | Как запускать |
|---|---|---|---|
| **Unit** | `tests/unit.test.mjs` (12 тестов) | MotionSpec (валидация, миграция, произвольные длительности 5 с…3600 с, таймлайн), Director-планировщик (выбор движков, длинные/вертикальные планы), JobStore (прогресс, персистентность), подписи/кэш сцен, sampleTimes QA, preview-кадры, конфиг шаблона, поиск инструментов | `tools\node\node.exe --test tools\tests\unit.test.mjs` (~1.5 с) |
| **Integration (реальные движки)** | `tests/integration.test.mjs` (8 тестов) | `doctor` (Blender background Python, Remotion, FFmpeg, Python/Pillow), полный пайплайн на фикстуре `tests/fixtures/smoke` (Blender + Remotion → FFmpeg → QA), кэш/инкрементальный рендер, сбой сцены и восстановление без перерендера успешных, look-dev preview, detached async job + `status --json`, негативный QA (пустое видео), локальный ассет-провайдер (+ unconfigured remote), сохранённый экспорт `ionfold` >15 с и его QA | `tools\node\node.exe --test tools\tests\integration.test.mjs` (~105 с на этой машине) |
| **Acceptance / E2E** | `projects/ionfold` (30 с, Remotion-мастер + звук, QA PASS) и `tests/fixtures/smoke` | Реальные рендеры и QA-отчёты; автоматическая проверка в integration-тесте `kept project ionfold has a 30s export with passing QA report`. Прежние демо (`longform_demo`, `mixed_demo`, `ui_states_demo`) удалены при реструктуризации 17.12 и остаются историей | `kinetica render <project>`; `kinetica qa ionfold` |
| **Visual review** | `qa_reports/contact_sheet.png` | Агент/человек просматривает контрольные кадры (композиция, текст, пустые кадры, стыки) | `read` по PNG / `kinetica qa <project>` |
| **Remotion 2D-проекты** | `scripts/qa-stills.mjs`, `scripts/lint-project.mjs`, `tsc` | Контрольные кадры (0, середины сцен, стыки ±12, финал), гигиена кода, типы | см. `AGENTS.md` |

Все тесты запускаются одним прогоном: `tools\node\node.exe --test tools\tests\`.

## 2. Политика SKIPPED

Если движок или утилита отсутствуют, соответствующий integration-тест помечается `skip` с причиной (например, `Blender not installed`), а не считается успешным. В текущем окружении пропусков нет: все 20 тестов выполняются и проходят (`pass 20, fail 0, skipped 0`).

## 3. Что именно проверяют интеграционные тесты

1. **doctor**: Remotion version, Blender version + `backgroundOk` + Python version, FFmpeg/FFprobe, Python+Pillow/NumPy.
2. **pipeline smoke** (`tests/fixtures/smoke`, 320×180 @24fps, 20 кадров):
   - Blender-сцена (8 кадров, 2 чанка по 4) генерирует `.blend`, рендерит PNG-чанки, кодирует H.264 yuv420p;
   - Remotion-сцена (12 кадров, 3 чанка 5/5/2) рендерит `renderMedia` с bt709/yuv420p, склеивает;
   - FFmpeg собирает 20 кадров, QA проходит, contact sheet и отчёты созданы;
   - повторный запуск: обе сцены `cached`, mtime клипов не меняется;
   - изменение только Remotion-исходника: Blender остаётся cached, Remotion перерендеривается.
3. **failure recovery**: в манифест добавляется сцена с несуществующей композицией `NoSuchComposition`; первый запуск → `job.status = failed`, но `cube-3d` и `card-2d` успешно отрендерены и сохранены, финальный экспорт не создан; после исправления только этой сцены повторный запуск → `succeeded`, успешные сцены взяты из кэша (mtime не изменился), финальный файл 32 кадра, QA PASS.
4. **detached job**: CLI `render --detach` возвращает `JOB_ID` сразу и создаёт job-файл; фоновый воркер завершает рендер, job переходит в `succeeded` с `progress = 1`; `status --json` подтверждает.
5. **QA blank detection**: чёрное видео 320×180 @24fps, 12 кадров проходит технические проверки, но QA возвращает `ok=false`, `frames.ok=false`, `blank_frame` с привязкой к сцене.
6. **asset provider**: локальный PNG детерминирован по seed (одинаковый SHA-256), разный seed даёт другой файл, повторный вызов `cached=true`, sidecar-метаданные и PNG-сигнатура проверяются; remote-провайдер без ключа возвращает `no API key` и ошибку `not configured`.
7. **acceptance export**: `projects/ionfold` — `exports/NOVA.mp4` существует, длительность > 29 с (фактически 30 с), есть звук, probe успешен, `qa_reports/qa_report.json` → `ok: true`. Прежние проверки `longform_demo`/`mixed_demo`/`ui_states_demo` — история (проекты удалены 17.12).

## 4. Критерии качества рендера (QA-гейт)

- Технические: FFprobe — разрешение = формат, `effectiveFps` = формат ±0.05, длительность = ожидаемая ±max(0.2 с, 2.5/fps), число кадров ±1, кодек h264, `pix_fmt = yuv420p`, наличие аудио если задано.
- Кадры: контрольные точки (равномерно + границы сцен ±0.12 с, исключая t=0) извлекаются FFmpeg; Pillow/NumPy считает luma std/range; пустой кадр при `lumaStd < 2.0` или `lumaRange < 8`.
- Motion: `freezedetect=n=-60dB:d=1.0` — предупреждение, не блокирует (отключается в `qa.freezeDetect`; в `ionfold` длительность 30 с < `freezeDetectMaxSeconds` = 600 с).
- Коррекция: при пустом кадре Supervisor перерендеривает сцену, к которой он привязан (`maxCorrections`), затем пересобирает и повторяет QA; решения пишутся в `qa_reports/supervisor_decisions.json`.

## 5. Ручные/визуальные проверки (выполнены)

- `projects/ionfold`: `REVIEW.md` 4/5 (24 позы `dev.jpg`, финальные 48 кадров, переходы и звук); `exports/NOVA.mp4` QA PASS.
- `projects/quest_promo`: `REVIEW.md` 4,20/5; `out/quest_promo.mp4` — 24 контрольных кадра проверены, звук −15,5 LUFS / −1,1 dBTP.
- `projects/quest_trip`: `out/Quest-Trip.mp4` (38 с, 1080×1920 @60, звук) + автономный `Quest-Trip.html`; см. `REVIEW.md`.
- `projects/quest_bookmark`: `out/Quest-Bookmark.mp4` (32 с, 1080×1920 @60, звук) + автономный `Quest-Bookmark.html`; отчёты в `work/qa.json`, `work/cuts.jpg`, `work/boundary.jpg`, `work/story.jpg`.
- Исторические проверки (демо удалены 17.12): `longform_demo` (12 кадров contact sheet), `mixed_demo` (22 кадра), `ui_states_demo` (8 кадров).

## 6. Ограничения тестирования

- Нет CI-пайплайна (локальный Windows-репозиторий); тесты запускаются вручную/агентом.
- Нет OpenCV/оптического потока и vision-моделей — «Motion QA» ограничен эвристикой; художественная оценка — на агенте.
- Живой вызов OpenAI-совместимого image-провайдера не тестировался (нет ключа); проверено только корректное поведение при отсутствии ключа.
- After Effects / DaVinci / Rive отсутствуют — тесты для них не пишутся и не пропускаются под видом успешных.
- Проверка автономных HTML-плееров (`projects/quest_trip/out/Quest-Trip.html`, `projects/quest_bookmark/out/Quest-Bookmark.html`) выполнена статически/по исходникам; автоматическая браузерная проверка кликов не запускалась.

## 7. Как добавить тест

- Unit — в `tests/unit.test.mjs` для чистой логики (валидация, планировщик, подписи, job-store).
- Integration — в `tests/integration.test.mjs`; используйте `freshFixture(name)` (копирует `tests/fixtures/smoke` во `temp/kinetica-tests/<name>` и приводит `manifest.id` к имени каталога), не полагайтесь на порядок тестов; для движков используйте `skip` с причиной.
- Для нового движка: добавьте проверку `health()` и прогон сцены через `runProject` на минимальной фикстуре, затем E2E-проект.
