<div align="center">

# ШЛЮЗ

### Последнее место в убежище — твоё?

**Игра для компании на телевизоре и телефонах.**<br/>
Катастрофа уже произошла. Мест меньше, чем выживших. Кого вы оставите?

[![Скачать Windows](https://img.shields.io/badge/Скачать-Windows%20EXE-42C5AE?style=for-the-badge&logo=windows&logoColor=white)](https://github.com/ivan-s-2001/shlyuz/releases/latest)
[![Сайт](https://img.shields.io/badge/Сайт-Шлюз-F1C673?style=for-the-badge)](https://ivan-s-2001.github.io/shlyuz/)

[![Версия](https://img.shields.io/github/v/release/ivan-s-2001/shlyuz?label=версия&color=42c5ae)](https://github.com/ivan-s-2001/shlyuz/releases/latest)
[![Звёзды](https://img.shields.io/github/stars/ivan-s-2001/shlyuz?label=звёзды&color=EAC771)](https://github.com/ivan-s-2001/shlyuz/stargazers)
[![Скачивания](https://img.shields.io/github/downloads/ivan-s-2001/shlyuz/total?label=скачивания&color=42c5ae)](https://github.com/ivan-s-2001/shlyuz/releases)
![Игроки](https://img.shields.io/badge/игроки-4–16-42c5ae)
![Сеть](https://img.shields.io/badge/сеть-локальная-34454d)

<a href="https://ivan-s-2001.github.io/shlyuz/"><img src="https://raw.githubusercontent.com/ivan-s-2001/shlyuz/main/site/screen30.webp" width="720" alt="Шлюз: настоящий игровой экран и пульт телефона" /></a>

[Скачать игру](https://github.com/ivan-s-2001/shlyuz/releases/latest) · [Посмотреть сайт](https://ivan-s-2001.github.io/shlyuz/) · [Исходники](https://github.com/ivan-s-2001/shlyuz/tree/main) · [Сообщить об ошибке](https://github.com/ivan-s-2001/shlyuz/issues/new)

</div>

## Как проходит партия

<table>
<tr>
<td width="50%"><img src="https://raw.githubusercontent.com/ivan-s-2001/shlyuz/main/site/screen0.webp" alt="Лобби: общий экран и телефон"><br/><strong>01. Соберите компанию</strong><br/>Один общий экран, каждый подключается с телефона.</td>
<td width="50%"><img src="https://raw.githubusercontent.com/ivan-s-2001/shlyuz/main/site/screen30.webp" alt="Раскрытие профессии"><br/><strong>02. Откройте карты</strong><br/>У каждого свои способности, слабости и секреты. Убедите остальных.</td>
</tr>
<tr>
<td width="50%"><img src="https://raw.githubusercontent.com/ivan-s-2001/shlyuz/main/site/screen40.webp" alt="Выбор сектора убежища"><br/><strong>03. Выбирайте план</strong><br/>Исследуйте убежище, принимайте решения и меняйте его состояние.</td>
<td width="50%"><img src="https://raw.githubusercontent.com/ivan-s-2001/shlyuz/main/site/screen65.webp" alt="Открытое голосование"><br/><strong>04. Голосуйте</strong><br/>Решайте, кто покинет убежище и кто останется.</td>
</tr>
</table>

*Кадры из настоящей тестовой партии, а не концепт-арты.*

## Что внутри

- **4–16 игроков** — телефоны заменяют пульты; есть тестовые боты.
- **Пять катастроф** с разными убежищами, сюжетами, комнатами и последствиями решений.
- **10 категорий карточек**, раскрываемых по ходу партии; специальные карты меняют правила и состояние убежища.
- **Тайное и открытое голосование**, обсуждения, изгнания и финал.
- **Семейный режим и 18+**, отдельная подборка контента и реплик Дежурного.
- **Оригинальный CSS-арт и анимация**, озвучка, музыка и игровые звуки.
- **Локальная сеть** — после установки не нужен сторонний игровой сервер.

## Начать играть

1. Скачайте [последний установщик Windows](https://github.com/ivan-s-2001/shlyuz/releases/latest). В релизе выберите файл `*-Setup.exe`.
2. Установите игру, запустите «Шлюз» на ПК и выведите общий экран на телевизор.
3. Подключите телефоны и ПК к одной домашней сети Wi-Fi/Ethernet; откройте QR-код на телефонах. Если Windows запрашивает доступ, разрешите приложению **частную сеть**.
4. Создайте комнату, выберите режим и начинайте партию.

> **Если телефон не подключается:** откройте адрес с экрана напрямую в мобильном браузере по HTTP. Убедитесь, что устройства не в гостевой сети, не изолированы роутером и не используют VPN. Не отключайте брандмауэр целиком.

## Приложение Windows

С версии 0.9.0 «Шлюз» открывается в собственном окне Windows без Electron. Установщик для Windows 10/11 x64 содержит сервер и автономный установщик Microsoft WebView2 на случай, если этого компонента ещё нет в системе. Закройте игру перед обновлением. Пользовательский каталог останется в профиле Windows.

Нажмите **F11**, чтобы развернуть игру на весь экран, и **Esc**, чтобы вернуться. В меню **Игра** доступны подключение телефонов и мастерская контента. В меню **Вид → Анимации ТВ** можно выбрать облегчённый режим.

## Для разработчиков

Актуальная игра, сайт и автоматическая публикация релизов находятся в `main`.

```bash
git clone https://github.com/ivan-s-2001/shlyuz.git
cd shlyuz
npm ci
npm run build
npm start
```

Требуется Node.js 24+. Откройте адрес, выведенный сервером. Без скачанного голосового банка могут отображаться текстовые реплики.

```bash
npm test
```

- [Архитектура и структура](https://github.com/ivan-s-2001/shlyuz/blob/main/docs/ARCHITECTURE.md)
- [Автоматические проверки](https://github.com/ivan-s-2001/shlyuz/actions)
- [Релизы и история обновлений](https://github.com/ivan-s-2001/shlyuz/releases)

<div align="center">

**Если понравилось — поставьте звёздочку ⭐.**<br>
Это помогает проекту развиваться.

</div>
