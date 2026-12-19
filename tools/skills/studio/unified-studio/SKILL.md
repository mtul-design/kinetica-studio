---
name: unified-studio
description: "Kinetica Studio unified pipeline: mixed Blender + Remotion + FFmpeg projects, 3D scenes, arbitrary duration (>15s), custom formats, resumable rendering, QA, art-direction look-dev gates. Use for any 3D, glass, particles/physics, mixed-engine, long-form, or manifest.json project."
---

# Unified Studio — Blender + Remotion + FFmpeg (любая длительность)

Навык для проектов `projects/<имя>/manifest.json` (MotionSpec v1). Дополняет `art-direction` (вкус, стиль, look-dev, арт-ревью — обязателен), `motion-levels-1-2` (стиль 2D-сцен) и `blender-motion` (Blender API). **Никакого глобального лимита 15 секунд нет.**

**Роль в основном режиме showrunner:** этот навык — инструкция для саб-агента-исполнителя (`EXECUTOR_TASK.md` от режиссёра); главный чат-режиссёр код сцен/звук не пишет, а получает `EXECUTOR_REPORT.md` и независимый `REVIEW.md` от свежего критика.

## Когда использовать
- Нужен 3D, стекло, материалы, камера, процедурная геометрия, частицы/физика, 3D-типографика → сцены `engine: "blender"`.
- В одном ролике несколько движков (3D-интро → 2D-типографика → 3D-продукт → 2D-статистика → аутро) и/или звук через FFmpeg.
- Длинный ролик (30–60 с, 2–5 мин, 10–30 мин+): дели на сцены по 3–5 с; каждая рендерится независимо и кэшируется.
- Нестандартный формат (`width`/`height`/`fps`), звуковая дорожка из файла.

## Маршрут
1. `tools\node\node.exe scripts\kinetica.mjs doctor` — убедись, что Remotion, Blender, FFmpeg зелёные.
2. **Вкус до кода:** загрузи `art-direction`, заполни `brief.md`, `STYLE.md`, `SHOTS.md` (референсы с «что беру», постоянные/переменные/исключить, два контрольных кадра, что остаётся неподвижным, рискованная сцена, 2–3 варианта ключевого движения, аниматик/метки если есть голос). Для 3D заранее распиши среду, три плана, свет (key/fill/rim), 2–3 материала, линзу и движение камеры.
3. `kinetica plan <имя> --brief="..." --duration=<сек> [--fps=30] [--vertical] [--write]` — черновик плана (эвристики Director); дальше правь `manifest.json` вручную под сценарий.
4. **Сначала рискованная сцена и дешёвый look-dev** (hero/переход/длинный текст/сложная камера):
   - Blender: `tools\node\node.exe scripts\kinetica.mjs preview <имя> --scene=<id> [--frames=0,<середина>,<конец>] --scale=50 --samples=8 [--engine=workbench|eevee|cycles]` → `previews/lookdev/<sceneId>_sheet.png`; посмотри лист через `read`. Блокинг/силуэт → камера/свет/материалы → 1–2 кадра в финальном качестве. Не запускай полный рендер, пока не утверждены 3 кадра (начало/середина/конец).
   - Remotion: `scripts/qa-stills.mjs <Composition> 0,<середина>,<конец> --entry=projects/<имя>/source/remotion/index.tsx` (либо `kinetica preview` — он вызывает qa-stills).
   - Посмотри кадры, сравни со `STYLE.md`, исправь, заполни `REVIEW.md` по рубрике `visual-critic` (нет оценок 1, взвешенный балл ≥ 3.5, быстрые вопросы вкуса). Только после этого делай остальные сцены/полный рендер.
5. Создай источники по утверждённому стилю:
   - Remotion: `source/remotion/index.tsx` (несколько `<Composition>` с фиксированной длительностью каждой сцены; `fps`/`width`/`height` совпадают с `manifest.format`). Цвета/тексты/тайминги/файлы — в одном объекте настроек; проверить самую длинную фразу и короткое аудио. Тиры, которым нужна идеальная читаемость, — слоем Remotion поверх 3D.
   - Blender: `source/blender/scene_XX.py` на `scene_base.py` (см. `blender-motion` + чек-лист вкуса в `art-direction`): среда/фон/пол, 2–3 плана глубины, key/fill/rim, фаски `add_bevel`, 2–3 контрастных материала, камера с дугой и удержанием на детали; без «шарика в темноте».
6. Полный рендер: `kinetica render <имя>` (или `--detach` → `kinetica status <имя> --watch`). Если не работает фрагмент — правь только его и перерендеривай только сцену (`--scene-force=<id>`), сохраняя утверждённое.
7. Проверь `qa_reports/qa_report.json` (`ok: true`), `qa_reports/contact_sheet.png` (посмотри глазами через `read`), начало/каждый переход/последний кадр, звук; обнови `REVIEW.md`. При необходимости поправь сцену и запусти `kinetica render <имя>` снова — изменённая сцена перерендерится, остальные возьмутся из кэша.
8. Отчёт пользователю: путь к `exports/<имя>.mp4`, длительность/формат, QA-отчёт, `STYLE.md`/`SHOTS.md`/`REVIEW.md`, что использовано (движки), ограничения.

## Вкус и look-dev (обязательные ворота)
- **Без `STYLE.md`/`SHOTS.md` не пиши сцены**, без `kinetica preview`/`qa-stills` и просмотра сетки через `read` — не запускай полный рендер. Автоматический QA ловит пустые кадры, но не вкус.
- **Рискованная сцена первой:** самая сложная сцена/переход в дешёвом качестве (Blender Workbench или EEVEE 8–16 сэмплов, 50%, 3 кадра). Правь ракурс/свет/композицию до полного рендера; 3D-кадр ~2 с/кадр на этой машине, полный рендер без look-dev — дорогая ошибка.
- **3D-чек-лист:** силуэт читается на миниатюре; один герой + 1–2 поддерживающих + среда/задник/пол с тенью; key/fill/rim/practical; 2–3 контрастных материала (matte/gloss/metal) + эмиссия умеренно; фаски на кромках; линза 40–70 мм и движение камеры с мягким входом и удержанием; bloom 0.03–0.09, без пересвета; стекло — только когда за ним есть что преломлять; титры — Remotion поверх 3D, если 3D-текст не идеален.
- **Варианты:** 2–3 варианта ключевого движения/ракурса/длительности — сравни на одинаковом кадре/времени, выбери читаемый, запиши причину. Один эффект за раз; пауза и статика — часть ритма.
- **Стыки:** в unified сцены стыкуются жёстко; на границе ±0.12 с должен быть виден контент следующей сцены; общий герой/палитра/свет не должны прыгать между сценами. Для 3D↔2D проверь соседние кадры визуально.
- **Правки:** формула «где → что видно → что изменить → что сохранить → как проверить»; сохраняй утверждённые версии; не переделывай всю сцену из-за локального дефекта.

## manifest.json — пример

```json
{
  "version": 1,
  "id": "my_mixed",
  "title": "My mixed film",
  "format": { "width": 1920, "height": 1080, "fps": 30 },
  "output": "exports/my_mixed.mp4",
  "audio": { "file": "../../public/audio/music-soft-tech.mp3", "volume": 0.9, "loop": true, "fadeOutSeconds": 1.5 },
  "maxSceneAttempts": 2,
  "qa": { "sampleFrames": 14, "minStd": 2.0, "maxDetect": 0, "freezeDetect": false, "maxCorrections": 1 },
  "scenes": [
    {
      "id": "intro-3d",
      "engine": "blender",
      "durationFrames": 90,
      "source": "source/blender/scene_01_intro.py",
      "settings": { "engine": "BLENDER_EEVEE", "samples": 24, "chunkFrames": 45, "bloom": true }
    },
    {
      "id": "title-2d",
      "engine": "remotion",
      "durationFrames": 150,
      "entry": "source/remotion/index.tsx",
      "composition": "MyTitle",
      "settings": { "chunkFrames": 75, "crf": 18, "concurrency": 4 }
    }
  ]
}
```

Правила:
- `id` = имя каталога проекта (`^[a-z0-9][a-z0-9_-]*$`), `scene.id` уникальны, только `a-z0-9_-`.
- Длительность сцены: `durationFrames` или `durationSeconds` (пересчитается по fps); верхнего предела нет. `output`, `entry`, `source` — только относительные пути внутри проекта.
- Remotion-сцена: `startFrame` (по умолчанию 0) + `durationFrames` ≤ `durationInFrames` композиции (композиция может быть длиннее сцены — удобно для нарезки длинного Remotion-ролика на сцены).
- Звук: `audio.file` (относительно каталога проекта), `volume` 0–4, `loop`, `fadeOutSeconds`. Видео сцен рендерится без звука (`muted: true`), дорожку подмешивает FFmpeg.
- Настройки сцен: Remotion — `chunkFrames` (по умолчанию 600), `crf`, `concurrency`, `gl`; Blender — `engine` (`BLENDER_EEVEE`|`CYCLES`|`BLENDER_WORKBENCH`), `samples`, `chunkFrames` (по умолчанию 300; для 3D 45–90 даёт более частый прогресс), `bloom`, `bloomIntensity`, `crf`, `timeoutMs`.

## Длина, сцены и стыки
- Дели ролик на сцены по 3–5 секунд (30 fps → 90–150 кадров; 60 fps → 180–300). Для 10–30 минут это десятки сцен — нормально: каждая кэшируется и перерендеривается независимо.
- В Remotion-сценах избегай пустого первого кадра и «серых» переходов: QA берёт кадры на границах сцен ±0.12 с и равномерные точки. Делай так, чтобы на границе уже был виден контент следующей сцены (clip-reveal, перекрытие, быстрый вход).
- В Blender-сценах камера/объекты должны быть видны с первых кадров (лёгкий вход масштабом/светом, а не полная темнота).
- Соблюдай законы движения из `motion-levels-1-2`/`motion-design`: easing `Easing.bezier(0.45,0,0.15,1)` / `(0.65,0,0.35,1)`, без линейных сдвигов, без отскоков/тряски, всегда что-то движется; в Blender — BEZIER с AUTO_CLAMPED ключами.

## Remotion-сцены внутри unified
- Один entry `source/remotion/index.tsx` может содержать несколько `<Composition>`; каждая сцена манифеста ссылается на свою композицию.
- Только разрешённые пакеты: `react`, `remotion`, `@remotion/google-fonts/Inter|Manrope`, `@remotion/*` из установленных. Никаких `setTimeout`, CSS-transition/keyframes, `Math.random` — детерминированно от `useCurrentFrame()`.
- Шрифты: `const { fontFamily } = loadFont('normal', { weights: [...], subsets: ['cyrillic','latin'] })`.
- Текст ≥ 24 px (для 1080p), безопасные поля ≥ 80 px от края.
- Для сложных форм используй SVG/div; для 3D — только Blender (не псевдо-3D на CSS, если нужен настоящий 3D).

## Надёжность и команды
```powershell
kinetica render <имя>                      # всё: кэш + недостающие сцены + сборка + QA
kinetica render <имя> --detach             # асинхронно; печатает JOB_ID
kinetica status <имя> --watch              # прогресс по кадрам/сценам
kinetica render <имя> --scene=title-2d     # только выбранные сцены (сборка, если все клипы валидны)
kinetica render <имя> --scene-force=title-2d  # перерендерить сцену даже при совпадении кэша
kinetica render <имя> --force              # перерендерить все сцены
kinetica qa <имя>                          # повторный QA по exports/<id>.mp4
kinetica preview <имя> --scene=<id> --frames=0,<середина>,<конец> --scale=50 --samples=8  # look-dev лист в previews/lookdev/
kinetica asset --prompt="..." --out=assets/generated/bg.png   # локальный процедурный ассет
```
- Кэш сцены инвалидируется автоматически при изменении исходников, настроек, формата или кода адаптера (SHA-256 подпись). Упавшая сцена не мешает успешным: они остаются в `renders/scenes/` и переиспользуются.
- `--detach` создаёт отдельный процесс-воркер; закрытие терминала/HTTP-соединения не прерывает рендер (процесс живёт до завершения; прогресс — в `jobs/<jobId>.json`).
- Если сцена упала: смотри `jobs/<jobId>.json` → `scenes[<id>].error` и `logs/<jobId>.log`, исправь причину, повтори `kinetica render <имя>` (успешные сцены не перерендериваются).

## Границы
- After Effects, DaVinci Resolve/Fusion, Rive не установлены — не обещай их экспорт. Для интерактивного UI используй Remotion-видео + HTML-аналог (см. `projects/quest_promo` и `projects/quest_trip/out/Quest-Trip.html`).
- Внешние генеративные API — только при наличии ключей; офлайн-ассеты — `local-procedural`.
- Не создавай фиктивных интеграций и не помечай непроверенное как готовое.
