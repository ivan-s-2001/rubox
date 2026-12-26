# RuBox: оригинальные ведущие

36 коротких реплик, 4 синтетических актёра. Три игры: Надя («Ложка дёгтя», gameId spoil), Семён («Это когда было», year), Волна + Искра («На одной волне», wave).

Не используется ни один реальный актёр, сторонняя запись или музыка. Все голоса получаются из оригинального текстового описания через Qwen3-TTS VoiceDesign. Для каждой игры выбирается постоянный синтетический голос: короткий reference создаётся через VoiceDesign, затем Base clone сохраняет его тембр. Обработка минимальная, без театрального эха, питчшифта; у пары радио лёгкое ограничение полосы для характерного оттенка. Модель/код Apache-2.0; лицензию модели включаем в архив, происхождение и SHA256 каждого файла в манифесте. Исходные тексты оригинальны.
Официальные источники: https://github.com/QwenLM/Qwen3-TTS, https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign, https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base.

## Интеграция
Копировать `narration/`, `scripts/`, `licenses/`, `.github/workflows/rubox-voice.yml` в корень репозитория RuBox, не затрагивая существующие файлы. Запустить workflow вручную. После 4 успешных задач получить artifact rubox-voice. Положить `manifest.json`, 36 Ogg, файл лицензии и при необходимости оригинальные references в `public/assets/voice/`. References не нужны при запуске игры, но их SHA256 и описание происхождения обязательны; лучше хранить отдельно в исходном репозитории и выложить в production только клипы и manifest/license. Полностью локальное воспроизведение.

Манифест содержит `cues[gameId][event] = [{file,seconds,part,id}]`. Для radio cue с несколькими part проигрывать по порядку, без наложения двух голосов; между фразами выдерживать 160–240 мс. Все аудиозаписи одномонофонические Ogg Vorbis 24 кГц, нормализация -17 LUFS и true peak -1.5 dB. Перед выпуском выслушать четыре оригинальных голоса и несколько ключевых cue, оценить тембр, ударения и скорость.

### Правила режиссуры
- Лобби: game-specific lobby cue звучит **только** при выборе/предпросмотре игры, а не при общем лобби и не все три сразу.
- В `instructions` первого раунда intro; следующих — round-next (у wave нет отдельного round-next, играть prompt только при answer).
- В `answer` prompt в начале; задумать readUntil до активации таймера, либо использовать только короткий cue без изменения доступности ответа. Если пользователь ответил мгновенно, не проигрывать отложенный prompt поверх reveal.
- Если <= 5 s и таймер не завершился, один answer-five на phaseId. Не повторять при polling. Только если кто-либо ещё не ответил. Нельзя запускать этот cue при поздней загрузке страницы с 0–1 секундами остатка.
- spoil vote: vote, затем vote-five один раз. reveal выбрать один вариант (нет голосов → no-votes; несколько лидеров с одинаковыми положительными баллами → tie; иначе reveal).
- year reveal: generic reveal либо no-answers если все ответы null; exact если кто-то назвал точный год; close в ином случае. Не проигрывать два reveal подряд. При нескольких лидерах tie — нейтральная, но не должна означать отмену действующего правила рейтинга.
- wave reveal: no-matches если result.groups не содержит групп с ids.length>1, иначе reveal; ничья нескольких лидеров с положительным счётом tie — уместно после сцены результатов, но не вместо объяснения группы.
- final: final, затем возможный return при возвращении из этой игры. Финальная реплика не произносит имя, чтобы поддерживать произвольные ники; не делать догадок о личности.
- Только ТВ/desktop renderer воспроизводит голоса (телефоны не должны повторять их). Хост может нажать «Далее» после реплики, либо мягко прервать/отменить старый cue при смене phaseId; очередь старой фазы обнуляется. На свежей загрузке посреди раунда не стартовать intro; предпочтительно start trigger от фактического перехода.
- Если manifest или файл отсутствуют, игра работает тихо, без синтетического браузерного голоса или вымышленных длительностей. При ошибке воспроизведения таймеры и «Далее» не зависают.

## Локальная генерация
```bash
python scripts/generate-rubox-voice.py --validate-only
pip install torch==2.8.0 torchaudio==2.8.0 --index-url https://download.pytorch.org/whl/cpu
pip install qwen-tts==0.1.1 soundfile librosa scipy huggingface_hub
python scripts/generate-rubox-voice.py --voice nadya --out output/voices/nadya
python scripts/generate-rubox-voice.py --voice semen --out output/voices/semen
python scripts/generate-rubox-voice.py --voice radio-boy --out output/voices/radio-boy
python scripts/generate-rubox-voice.py --voice radio-girl --out output/voices/radio-girl
python scripts/merge-rubox-voice.py --input output/voices --out output/rubox-voice
```
FFmpeg/ffprobe/sox должны быть установлены. CUDA доступна явно через --device cuda (требуется подходящая установка PyTorch); CPU является дефолтом. Артефакты с сохранённой reference можно использовать повторно через --reference-manifest с проверкой SHA256 текста и параметров голосового дизайна.
