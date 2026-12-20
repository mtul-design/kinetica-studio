# Kinetica Studio · техническое руководство

[Обзор](../README.md) · [Маршрут агента](../AGENTS.md) · [Правила студии](AGENTS.md) · [Справочник CLI](docs/api/cli.md)

Все команды ниже рассчитаны на PowerShell из **корня репозитория**, где лежат `tools/` и `стили/`. Для чтения инструкций и работы со сценариями рендерное окружение не требуется.

## 1. Выбери способ запуска

**На настроенной машине** используй существующие зависимости. Если Node лежит в `tools/node/`, добавь его в PATH текущего сеанса и запусти диагностику.

```powershell
$env:Path = "$(Resolve-Path tools/node);$env:Path"
node tools/scripts/check-agent-setup.mjs
node tools/scripts/kinetica.mjs doctor
node tools/scripts/kinetica.mjs list
```

**После клонирования** нужен Node.js 22+ с npm. Для полной совместимости с локальными скриптами и тестами размести Windows-дистрибутив Node в `tools/node/` так, чтобы там лежали `node.exe` и `npm.cmd`. В этом случае сначала выполни строку настройки PATH выше. Для новой установки выполни следующие команды. Учти, что `npm ci` пересоздаёт каталог установленных зависимостей.

```powershell
node tools/scripts/check-agent-setup.mjs --link
npm.cmd ci --prefix tools --no-audit --no-fund
New-Item -ItemType Directory -Force projects | Out-Null
if (-not (Test-Path projects/node_modules)) {
  New-Item -ItemType Junction -Path projects/node_modules -Target (Resolve-Path tools/node_modules)
}
```

Ссылка нужна для импорта React и Remotion из соседнего каталога проектов. Версии пакетов зафиксированы в [package-lock.json](package-lock.json). При переносе рабочего дерева с другого диска проверь цели существующих ссылок. Проверка стилей создаёт только недостающие связи.

**Шаблон Remotion.** Перенеси `projects/_template/` с настроенной машины в тот же относительный путь. В нём должны быть `project.json`, `index.tsx`, `Video.tsx`, `tsconfig.json` и `scenes/`. В Git шаблона нет. Без него `new-project.mjs` и проверка шаблона в модульных тестах завершатся ошибкой. Для продолжения существующего ролика отдельно перенеси папку этого проекта, включая локальные ассеты.

## 2. Проверь внешние инструменты

| Задача | Что понадобится | Переменные окружения |
|---|---|---|
| 2D и UI | Remotion, React, TypeScript из npm, браузер для рендера | см. [адаптер Remotion](docs/engines/remotion.md) |
| 3D | Blender с фоновым Python | `BLENDER_PATH` |
| Сборка и анализ видео | FFmpeg и FFprobe | `FFMPEG_PATH`, `FFPROBE_PATH` |
| Проверка кадров и локальная генерация ассетов | Python с Pillow и NumPy | `PYTHON_PATH` |

[Конфигурация](config/studio.config.json) содержит путь к Blender на исходной машине. На другом компьютере укажи свой путь через `$env:BLENDER_PATH`. Если отсутствуют библиотеки анализа кадров, установи их в используемое окружение Python командой `python -m pip install Pillow numpy`.

```powershell
node tools/scripts/kinetica.mjs doctor
node tools/scripts/kinetica.mjs engines
node tools/scripts/kinetica.mjs help
```

`doctor` проверяет инструменты. Доступность шаблона, исходников конкретного проекта и качество ролика проверяются отдельно. Интеграций с After Effects, DaVinci Resolve и Rive в студии нет. Генератор `local-procedural` работает локально. Для `openai-compatible` см. [настройки интеграций](.env.example). Не помещай ключи в Git.

## 3. Выбери маршрут производства

Перед новым видео следуй [интервью](.opencode/skills/video-interview/SKILL.md) и [оркестратору](.opencode/skills/video-orchestrator/SKILL.md). Для существующего проекта сначала проверь его документы и версию исходников. Команды ниже показывают отдельные этапы, между которыми нужно подготовить сцены и провести [визуальную проверку](.opencode/skills/visual-critic/SKILL.md).

### 2D в Remotion

`new-project.mjs` копирует шаблон. Имя может содержать строчные латинские буквы, цифры и подчёркивания. Папка назначения должна быть свободна. По умолчанию создаётся горизонтальный проект 1920×1080 на 15 секунд при 60 fps. Длительность можно изменить. Флаг `--vertical` выбирает 1080×1920.

```powershell
node tools/scripts/new-project.mjs my_promo --vertical --duration=30 --fps=30
node tools/scripts/studio.mjs my_promo --no-open
```

Studio остаётся запущенной в терминале. В другом терминале проверь исходники и отдельные кадры. Для примера выше 30 секунд при 30 fps дают 900 кадров с номерами от 0 до 899. Сверь ID композиции с `projects/my_promo/index.tsx`.

```powershell
node tools/node_modules/typescript/bin/tsc --noEmit -p projects/my_promo/tsconfig.json
node tools/scripts/lint-project.mjs my_promo
node tools/scripts/qa-stills.mjs MyPromo 0,450,899 --entry=projects/my_promo/index.tsx
```

После одобрения кадров запускай прямой Remotion CLI из `tools/`, где находятся конфигурация и зависимости.

```powershell
Push-Location tools
try {
  node node_modules/@remotion/cli/remotion-cli.js render ../projects/my_promo/index.tsx MyPromo ../projects/my_promo/out/my_promo.mp4 --gl=angle
} finally {
  Pop-Location
}
```

### 3D и смешанный монтаж

Планировщик предлагает [MotionSpec](docs/specifications/motion-spec.md). Без `--write` можно изучить план до записи. С флагом он сохраняет `projects/my_mixed/manifest.json`. Проверь таймлайн, движки, пути и подготовь исходники сцен перед предпросмотром.

```powershell
node tools/scripts/kinetica.mjs plan my_mixed --brief="Продуктовый ролик с 3D-моделью и титрами" --duration=30 --fps=30 --write
```

```powershell
node tools/scripts/kinetica.mjs preview my_mixed --scale=50 --samples=8
```

Открой контактные листы в `projects/my_mixed/previews/lookdev/` и проверь движение на превью. После одобрения в `REVIEW.md` запусти рендер. Дождись завершения задания перед отдельной повторной проверкой QA.

```powershell
node tools/scripts/kinetica.mjs render my_mixed --detach
node tools/scripts/kinetica.mjs status my_mixed --watch
node tools/scripts/kinetica.mjs qa my_mixed
```

Очередь и кэш работают локально. Неизменившиеся сцены можно использовать повторно. Для выборочного запуска укажи `--scene=id1,id2`, для принудительного пересчёта выбранной сцены — `--scene-force=id1`. Итоговый MP4 проверь отдельно от отчёта QA.

## 4. Проверки и обслуживание

```powershell
node tools/scripts/check-agent-setup.mjs
node --test tools/tests/unit.test.mjs
node --test tools/tests/integration.test.mjs
```

Первая проверка читает инструкции, сравнивает копии интервью и проверяет связи стилей. Модульные тесты также проверяют локальную раскладку Node, зависимостей и шаблона. Интеграционные тесты используют реальные движки и требуют подготовленного окружения. Проверяй результат текущего запуска.

При добавлении стиля создай `стили/итоговые/<motion-id>/SKILL.md`, сверь поле `name` с именем папки, добавь ссылку в [каталог](../AGENTS.md) и обнови обзор в корневом README. Затем повтори `node tools/scripts/check-agent-setup.mjs --link`. В Git сохраняй оригиналы, локальные ссылки создаются на каждой машине.

## Локальные библиотеки by hall

Источник обоих архивов — Telegram-канал [Кирилл Холл](https://t.me/hall2me), [публикация № 284](https://t.me/hall2me/284). Перед выбором файла проверь [условия использования](docs/hall-assets.md). Папка `MUSIC/vibing/` исключена из заявления автора о музыке «без АП».

От корня репозитория доступны `SOUND PACK by hall/MUSIC/`, `SOUND PACK by hall/SFX/` и `ШРИФТЫ by hall/КАТАЛОГ.md`, если наборы перенесены на рабочую машину. [Правила подбора](../AGENTS.md#локальные-звуки-и-шрифты-by-hall). В Remotion используй относительные пути от `public/` через `staticFile()`. Загружай нужные начертания до рендера первого кадра. Файл MP4 в категории click содержит видео, для звуковой дорожки извлеки его аудио отдельно.

Отдельно от Git переносится локальная копия [lemo-opuscar](../AGENTS.md#дополнительная-библиотека-lemo-opuscar) — 99 стилей в `стили/lemo-opuscar/`.

## Справочники

[Архитектура](ARCHITECTURE.md) · [Роли агентов](docs/agents/roles.md) · [Приёмы движения](docs/agents/motion-recipes.md) · [Blender](docs/engines/blender.md) · [FFmpeg](docs/engines/ffmpeg.md) · [Устранение ошибок](docs/troubleshooting/common-issues.md) · [Проектные решения](DECISIONS.md) · [История изменений](CHANGELOG.md)
