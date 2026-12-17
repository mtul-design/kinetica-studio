# integrations — провайдеры ассетов и внешние интеграции

## Asset providers (`asset_providers.mjs`)
Единый интерфейс `AssetProvider` (`health()`, `generate(request)`), реестр `assetProviders`, функция `generateAsset`, CLI `kinetica asset` и `kinetica engines`.

| Провайдер | Статус | Описание |
|---|---|---|
| `local-procedural` | **Verified** | Офлайн-генерация PNG (Pillow+NumPy): детерминированный абстрактный постер/фон по prompt+seed (градиент, арки, точки, зерно), sidecar-метаданные `<out>.meta.json`, кэш по параметрам. Тест: одинаковый seed → одинаковый SHA-256, другой seed → другой файл, повтор → `cached: true`. |
| `openai-compatible` | **Implemented, live-untested** | HTTP `POST {OPENAI_BASE_URL}/images/generations` (по умолчанию `https://api.openai.com/v1`), модель `OPENAI_IMAGE_MODEL` (по умолчанию `gpt-image-1`), `b64_json` или `url`, таймаут `ASSET_HTTP_TIMEOUT_MS`, кэш по `prompt/model/size/seed`, метаданные (модель, размер, usage, revisedPrompt). Без `OPENAI_API_KEY`/`IMAGE_API_KEY` возвращает статус `not-configured`. Живой вызов не выполнялся — ключей в окружении нет. |

Пример:
```powershell
tools\node\node.exe scripts\kinetica.mjs asset --prompt="abstract liquid glass background" --out=assets/generated/glass-bg.png --width=1920 --height=1080 --seed=7
tools\node\node.exe scripts\kinetica.mjs engines
```

## Чего нет (честно)
- Провайдеры генерации видео, text-to-3D/image-to-3D, генерации текстур отдельными сервисами, аудио/TTS, background removal/segmentation — не реализованы: в окружении нет ключей/локальных моделей, а создавать фиктивные адаптеры запрещено.
- Рабочие альтернативы без внешних API: Remotion/Blender для графики, локальные звуки `public/audio/` (см. `SOURCES.md`), `local-procedural` для фонов/постеров, FFmpeg для обработки.
- После появления ключей/сервисов: добавьте провайдера в `integrations/asset_providers.mjs` (класс + запись в `assetProviders`), настройте бюджет/лимиты и интеграционный тест с реальным вызовом.

## Единый Model Provider (текст/vision/embeddings)
Не реализован: в окружении нет ключей Anthropic/OpenAI/Google и не на что проверить живые вызовы. В текущей конфигурации функцию «интеллекта» исполняет агент OpenCode; детерминированный Director-планировщик — `core/director.mjs`. Планы и статус — `IMPLEMENTATION_PLAN.md` (Phase 7 / ближайшие шаги), `REQUIREMENTS.md` A25–A26.
