# Восстановленный технический адаптер
lab/pack-engine.cjs содержит фабрику engine(base,{ready,modules,enabled}) и нормализацию пяти видов автономных модулей. По умолчанию доступна только Подмена. Прежняя полностью запускаемая лаборатория, HTTP fixture и проверенные скриншоты утрачены; здесь сохранён адаптер и автономный модуль, а не утверждение о готовой интеграции.

Подключать в отдельной копии основного приложения, не в main. base — исходный engine.cjs; ready — три старые игры, modules — проверенные автономные движки. Для включения каждого проекта сначала вернуть его UI и тесты. Mafia скрыта.

POST /api/action action=gameAction {phaseId,command,payload}, токен Bearer остаётся снаружи, payload.phaseId или payload.turn должен соответствовать снапшоту экрана. Внешний phaseId меняется при смене внутренней фазы. Неверный запрос применяется к копии состояния, не сохраняется. Публичный конверт packView только module.view(state,null), приватный — module.view(state,id), raw state никогда. Восстановление JSON предполагает атомарную запись только после meaningful изменения. Хост возвращается в лобби с confirmed=true. Отдельный игровой порт, session file, Electron userData и ключ токена обязательны.

Norm: mafia возвращает immutable state; bot возвращает команду или null. Shelter/evidence возвращают mutable state. Telephone возвращает {ok,reason} или boolean, не state. Cipher bot boolean, state mutable. UI evidence экспортирует tv, phone, bind, данные Canvas проверяются сервером. Восстановленные CSS/JS сохранены; браузерная проверка не выполнена после сброса.
