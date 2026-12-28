# Банк заданий RuBox

Для каждой классической игры: откройте /classic-content.html?kind=board (другие kind: word, popular, closest, quiz). Через вкладки можно перейти в другую игру. Редактор находится на компьютере ведущего; банк никогда не отправляется телефонам игроков. Сохранение делает банк активным до отключения. Кнопка «Промпт для ИИ» выдаёт готовую инструкцию и JSON-образец для генерации 1000 вопросов. Вручную можно создавать и редактировать задания, искать, листать, удалять, импортировать или экспортировать полный JSON. Максимум 5000 заданий на игру, 25 МБ на файл. Импорт целиком валидируется, ошибки показываются с номерами строк items (считая с 1), первые 16 ошибок и общий остаток. Невалидный импорт не уничтожает текущий черновик.

## Схема

{"schema":"rubox-classic-catalog","version":1,"kind":"quiz","title":"Мой набор","items":[{"question":"Сколько ног у паука?","options":["4","6","8","10"],"correct":2}],"settings":{"count":1}}

- board: item {category,points,question,answer}; категория ≤32, points целое 1–10000. Несколько альтернатив одной стоимости допустимы в банке. settings {categoryCount:2–6,rows:1–6}, выборка случайных тем и уникальных стоимостей; при наличии общих уровней использует одинаковую шкалу. Механика допускает независимые уровни по теме.
- word: item {question,answer}; слово ≤24 русские буквы, дефис, пробел.
- popular: item {question,answers:[{text,points,aliases}]}; 3–6 ответов; text ≤42, points целое 1–1000, aliases строка синонимов через запятую ≤160, не пересекаются. Очки — условные игровые веса, не данные исследования.
- closest: item {question,answer,unit}; answer конечное JSON-число от −1 трлн до 1 трлн, unit ≤18.
- quiz: item {question,options:[...4 разных строк ≤80],correct:0–3}; correct — индекс с нуля.
- Ограничения вопроса/ответа унаследованы из engine.validatePack. Каждая строка имеет уникальную нормализованную формулировку вопроса. Обычные настройки count:1–40 раундов. Старые small-pack {title,categories} / {title,items}, а также массив items поддерживаются.

## Интеграция (TV host only)

import {loadCatalog,sampleCatalog} from "./catalog.js";
const c=await loadCatalog(kind); const pack=c?sampleCatalog(kind,c):legacyPack;
// затем E.setup(kind,pack,names). Не передавать полный c на сервер или телефоны.

sampleCatalog принимает {count,categoryCount,rows,seed,rng} (необязательно), возвращает строгий engine.validatePack-compatible набор. На каждую новую партию выборка выполняется один раз, не при ререндере. При ошибке доступности настроек показать понятный текст, не скрывать ошибку и не заменять silently. IndexedDB хранит отдельные банки без 5 МБ localStorage ceiling; fallback localStorage по игре с явной ошибкой квоты. Старая выбранная библиотека не изменяется.

## Проверка

node --test test/classic-catalog.test.cjs
