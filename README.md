# K24: RISE OF CIVILIZATIONS — Alpha 0.1

Початковий каркас багатокористувацької Telegram Mini App-гри.

## Що вже є
- Глобальний спільний ігровий стан у Firebase Realtime Database.
- Вхід через Firebase Anonymous Auth (тимчасово для першого тесту).
- Створення однієї цивілізації на акаунт.
- Вибір вільного стартового регіону.
- Захоплення сусідніх вільних регіонів за ресурси.
- Автоматичний економічний цикл кожні 5 хвилин.
- Telegram-бот із кнопкою відкриття Mini App.
- Серверні перевірки ігрових дій через Firebase Callable Functions.

## Важливе обмеження Alpha
Авторизація поки що анонімна через Firebase. Це дозволяє швидко перевірити ігровий цикл, але ще не прив'язує профіль до Telegram ID. Перед публічним запуском потрібно додати перевірку Telegram WebApp `initData` на сервері та видачу Firebase custom token. Не відкривайте базу на запис клієнтам.

## Структура
- `web/` — Mini App (HTML/CSS/JS).
- `functions/` — серверна ігрова логіка.
- `database.rules.json` — правила RTDB.
- `bot/` — приклад TPY-обробника для кнопки Mini App.

## Налаштування Firebase
1. Створіть окремий Firebase project для гри (не використовуйте production-базу іншої гри).
2. Увімкніть Realtime Database.
3. Увімкніть Authentication → Sign-in method → Anonymous.
4. Створіть Cloud Functions project у цьому ж Firebase project.
5. Скопіюйте `web/firebase-config.example.js` у `web/firebase-config.js` та вставте конфігурацію свого Firebase Web App.
6. У `firebase.json` налаштуйте шлях до `database.rules.json` та `functions/`.
7. Встановіть Firebase CLI, виконайте `firebase login`, `firebase use --add`.
8. Деплой: `firebase deploy --only database,functions`.
9. Розмістіть вміст `web/` на HTTPS-хостингу (наприклад, GitHub Pages). Файл `firebase-config.js` має бути поруч з `index.html`.

## Локальний запуск
Mini App працює через HTTPS-хостинг або локальний сервер. Відкривати `index.html` напряму через `file://` не рекомендується.

## TPY-бот
У `bot/tpy_handler.py` — шаблон для команди `/start`. Замініть `https://YOUR-USERNAME.github.io/k24-rise/` на адресу Mini App. Додайте обробник у свій TPY-проєкт відповідно до його формату подій.

## Економіка Alpha
Кожні 5 хвилин сервер нараховує:
- 120 золота за кожен контрольований регіон;
- 60 їжі за кожен контрольований регіон;
- 15 їжі споживається на кожні 100 населення (округлення вгору).

Це тестові числа для балансування, не фінальні значення.

## Наступні модулі
1. Telegram `initData` verification + прив'язка до Telegram ID.
2. Міста та будівлі.
3. Армія, переміщення військ і бойові операції.
4. Дипломатія, альянси та торгівля.
5. Епохи, технології та світова історія.
6. Адмін-панель і модерація глобального світу.
