# Голос Кота Баюна, RuBox / Слово волхва

19 оригинальных русских реплик и оригинальный синтетический голос без имитации конкретных людей. VoiceDesign → собственный synthetic reference → Qwen Base clone. Никаких внешних записей или музыки.

Ветка voice-bayun-v1. Не меняет main. CI после push собирает artifact rubox-bayun-voice.

- `manifest.json`: cues.word-remix[event] = ordered parts, {file, seconds, part, id}; mouthCues[id] = [{start,end,frame}]. Runtime выставляет frame по Audio.currentTime; 0 при pause/end, на смене phaseId старый audio и animation останавливаются, следующий clip начинает с 0. Frame 5 только независимое моргание.
- `lip-sync/raw/<id>.json`: исходный результат Rhubarb; lip-sync.json — нормализованная карта. `validation-report.json` — SHA-256, длительность и метод каждого файла.
- Rhubarb 1.14.0 Linux, MIT: https://github.com/DanielSWolf/rhubarb-lip-sync/releases/tag/v1.14.0. SHA-256 официального архива, полученного отдельно и закреплённого для проверки CI: a9a9074862cff47b2d59b8bf399a678a3b0b74f9452ad6ad94cb292913dd8667. GitHub API релиза не содержит publisher digest, поэтому это наш проверенный pin официального download, а не утверждение о подписи издателя.
- Языконезависимый phonetic recognizer анализирует именно звук. Это автоматическое приближение, не точное русское фонемное выравнивание. A/X→0, B/G/H→1, C→4, D→2, E/F→3. Если tool недоступен, явный amplitude-envelope-fallback содержит только 0/1/2 и помечен отдельно.
- Голос оригинальный, тёплый глубокий баритон сказочника, с лёгкой лукавой интонацией. Слышимость/ударения проверять при интеграции, не считать автоматическую генерацию художественным утверждением.

Для UI: briefing→intro; warmup→warmup; compose→compose; vote→vote (или duel); duelReveal→duel-reveal/duel-tie/no-votes/no-answer; reveal→reveal; следующая warmup фаза→round-next по выбору; complete→final или tie по условию жребия; return→return. Предупреждения warmup-five/compose-five/vote-five – только при переходе границы <=5 сек один раз. Не накладывать две реплики в 9-секундной дуэли. 3-секундные reveal фразы короткие. Если cue закончен или не установлен, рот закрыт.
