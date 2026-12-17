# Звуковая библиотека сборки

Все файлы лежат в `public/audio/`, подключаются в Remotion через `staticFile('audio/<файл>')`.
Лицензия Mixkit Free License (звуки и музыка бесплатны для коммерческого и некоммерческого использования в видео, атрибуция не обязательна, перепродавать сами файлы нельзя): https://mixkit.co/license/

| Файл | Что это | Источник | Автор | Лицензия |
|---|---|---|---|---|
| `key-press.mp3` | Single key press in a laptop, 0.31 с | https://assets.mixkit.co/active_storage/sfx/2541/2541-preview.mp3 (https://mixkit.co/free-sound-effects/keyboard/) | Mixkit | Mixkit Sound Effects Free License |
| `tap.mp3` | Cool interface click tone, 0.24 с | https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3 (https://mixkit.co/free-sound-effects/click/) | Mixkit | Mixkit Sound Effects Free License |
| `select.mp3` | Modern technology select, 0.55 с | https://assets.mixkit.co/active_storage/sfx/3124/3124-preview.mp3 (https://mixkit.co/free-sound-effects/click/) | Mixkit | Mixkit Sound Effects Free License |
| `pop.mp3` | Bubble pop up alert notification, 0.42 с | https://assets.mixkit.co/active_storage/sfx/2357/2357-preview.mp3 (https://mixkit.co/free-sound-effects/pop/) | Mixkit | Mixkit Sound Effects Free License |
| `whoosh-fast.mp3` | Fast whoosh transition, 1.8 с | https://assets.mixkit.co/active_storage/sfx/1490/1490-preview.mp3 (https://mixkit.co/free-sound-effects/whoosh/) | Mixkit | Mixkit Sound Effects Free License |
| `whoosh-air.mp3` | Air woosh, 2.35 с | https://assets.mixkit.co/active_storage/sfx/1489/1489-preview.mp3 (https://mixkit.co/free-sound-effects/whoosh/) | Mixkit | Mixkit Sound Effects Free License |
| `success-tone.mp3` | Success software tone, 1.65 с | https://assets.mixkit.co/active_storage/sfx/2865/2865-preview.mp3 (https://mixkit.co/free-sound-effects/success/) | Mixkit | Mixkit Sound Effects Free License |
| `positive.mp3` | Positive notification, 2.85 с | https://assets.mixkit.co/active_storage/sfx/951/951-preview.mp3 (https://mixkit.co/free-sound-effects/notification/) | Mixkit | Mixkit Sound Effects Free License |
| `chime.mp3` | Crystal chime, 2.04 с | https://assets.mixkit.co/active_storage/sfx/3108/3108-preview.mp3 (https://mixkit.co/free-sound-effects/chime/) | Mixkit | Mixkit Sound Effects Free License |
| `music-soft-tech.mp3` | Digital Clouds (Chillout), фрагмент 0:00–0:15 с фейдами 0.35 с / 1.8 с | https://assets.mixkit.co/music/175/175.mp3 (https://mixkit.co/free-stock-music/tag/technology/) | Alejandro Magana (A. M.) | Mixkit Stock Music Free License |
| `music-corporate-soft.mp3` | Close Up (Corporate Music), фрагмент 0:08–0:23 с фейдами 0.35 с / 1.8 с | https://assets.mixkit.co/music/1167/1167.mp3 (https://mixkit.co/free-stock-music/tag/technology/) | Michael Ramir C. | Mixkit Stock Music Free License |
| `music-happy-home.mp3` | Happy Home (Pop), 01:50 | https://assets.mixkit.co/music/801/801.mp3 (https://mixkit.co/free-stock-music/mood/happy/) | Michael Ramir C. | Mixkit Stock Music Free License |

Новый звук: `tools\node\node.exe scripts/fetch-sound.mjs <url> <имя-файла.mp3>` и дописать строку в эту таблицу (файл, источник, автор, лицензия).
