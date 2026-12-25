# Отчёт о сборках «СТАНДШУТЕР 3» 2.1

Дата: 25.12.2026

## Windows / ПК

- **Статус: пересобрано для версии 2.1.0 (25.12.2026, 20:00 МСК).**
- Артефакт: `dist/StandShooter3-win32-x64/StandShooter3.exe` (250 922 496 байт, ~239 МБ; время изменения 20:00:41), рядом лежат `resources/app.asar` (649 976 байт), `locales/` и библиотеки Electron — переносить нужно всю папку `StandShooter3-win32-x64`.
- Технология: Electron 45.8.2 + встроенный Node-сервер `server.js` на `127.0.0.1` (порт выбирается автоматически, можно зафиксировать переменной `SS3_PORT`).
- Сборка: `node scripts/build-win.cjs` (использует `@electron/packager`, asar, иконка `resources/icon.ico`), версия в `package.json` и `scripts/build-win.cjs` — `2.1.0`.
- Проверка: `StandShooter3.exe --smoke-test` вывел:
  - `SS3_URL http://127.0.0.1:64960/`
  - `ELECTRON_SMOKE_OK http://127.0.0.1:64960/`
  Процесс smoke-теста завершился самостоятельно.
- В `app.asar` проверены хеши: `src/core.js`, `src/game.js`, `src/ui.js`, `src/index.html`, `src/style.css`, `src/shared/maps.js` совпадают с актуальными `src/`; версия внутри `package.json` — `2.1.0`.
- Подпись кода отсутствует — SmartScreen может предупредить о неизвестном издателе.
- Для GitHub Releases ПК-папка упаковывается в `StandShooter3-win32-x64-2.1.0.zip` (сам exe в git не коммитится).

## Android

- **Статус: debug APK собран и проверен.**
- Артефакт: `dist/StandShooter3-android-debug.apk` — 4 896 442 байта (~4,67 МБ), SHA-256 `411C144CC208EF188AA20977C287301EC446A21DF9ABCE08B6939FF8E1D6FEA5`.
- Сборка: Capacitor 9.2.1 + Gradle 9.8.2 + JDK 21 + Android SDK (`platforms/android-36`, `build-tools/36.0.0`), `assembleDebug` — BUILD SUCCESSFUL.
- Подпись: `apksigner verify` — Verifies, схема APK Signature Scheme v2, сертификат `CN=Android Debug` (отладочная сборка, не для публикации в Google Play).
- Содержимое APK проверено: `assets/public/core.js`, `game.js`, `ui.js`, `index.html`, `style.css` совпадают по SHA-256 с актуальными `src/`.
- `android/` создан Capacitor CLI 9.2.1 (appId `ru.standshooter3.game`, ландшафтная ориентация `sensorLandscape`, INTERNET, `usesCleartextTraffic=true`, сетевой конфиг для локального `ws://`).
- Название приложения в `capacitor.config.json` и `android/app/src/main/res/values/strings.xml` исправлено на `СтандШутер 3` (UTF-8).
- Пересборка APK вручную:
  1. Задать `JAVA_HOME`, `ANDROID_HOME`, `GRADLE_USER_HOME`.
  2. Выполнить `npm.cmd run android:sync` (копирует `src/` в `android/app/src/main/assets/public`), затем в `android/` — `D:\gigatool\gradle-9.8.2\bin\gradle.bat assembleDebug --no-daemon --console=plain` (или `.\gradlew.bat assembleDebug`).
  3. Готовый файл: `android\app\build\outputs\apk\debug\app-debug.apk`, скопировать в `dist\StandShooter3-android-debug.apk`.
- Установка на телефон: включить «Установка из неизвестных источников» для проводника/браузера и открыть APK. Для онлайна в локальной сети телефон и ПК должны быть в одной Wi-Fi-сети, а адрес сервера — доступен из браузера игры.
- Рабочая альтернатива без APK: открыть игру по HTTPS-адресу сервера в Chrome на Android и установить как PWA («Установить приложение» / «Добавить на главный экран»); манифест, иконки 192/512 и service worker лежат в `src/`.

## Проверка версии 2.1

- `node --check src/core.js`, `src/game.js`, `src/ui.js` — синтаксис OK.
- В браузере (`http://localhost:8090/?v=11`): магазин (4 вкладки, покупка, обмен валют), прицел (цвет/размер/толщина/зазор, сохранение), TDM (боты, таймер 60 с, победа спецназа по времени, компактные плашки, матч до 5 побед), магазин в бою по `B` (пистолет, броня, нож; курсор освобождается и возвращается).
- Режим «Закладка бомбы»: запускается с пистолетом у игрока, у одного из ботов-террористов бомба, таймер раунда 60 с; доступны закладка, разминирование удержанием `E`, взрыв и победа по взрыву/разминированию (по коду `plantBomb`, `updateDefuse`, `checkRoundEnd`).

## Онлайн-сервер

- `server.js` + `server.test.mjs`: автотест `node server.test.mjs` — **26 проверок OK** (актуальный прогон 25.12.2026).
- Версия 2.2 (аккаунты, друзья по ID, кастомные лобби): `node server.account.test.mjs` — **10 проверок OK** (автосоздание уникального 8-значного ID, вход по токену, взаимное добавление/удаление друзей, поиск по ID, дуэль 1×1 с лимитом 2 игрока и целью 10 убийств, кастомное лобби до 4 игроков, кик хостом, передача хоста, закрытие пустого лобби, сохранение в `dataFile` и восстановление после перезапуска).
- В браузере проверено: первый вход автоматически создаёт аккаунт и показывает ID (`96670105`), вкладка «Друзья» показывает свой ID, поля создания лобби и список лобби; создание дуэли 1×1 из UI запускает онлайн-матч (`mode: online`, `map: port`, `target: 10`, баннер «ДУЭЛЬ 1×1 · МОЯ ДУЭЛЬ»), имя хоста в лобби равно имени игрока.
- Сервер хранит аккаунты в `data/accounts.json` (папка `data/` исключена из git); для GitHub Pages нужен отдельный Node-сервер и адрес в настройках или `?server=...`.
- Проверено в браузере двумя вкладками: оба клиента вошли в комнату `core`, увидели друг друга, игрок A выстрелом попал в голову игроку B (`you_hit`, `player_died`, killfeed «ВЫ → Браво · ХЕДШОТ», +25 монет), B умер и автоматически возродился через 3.5 с; вкладка «Друзья» показала обоих игроков в лобби.
- Локальный тестовый сервер запускался на порту 8090 (порт 8080 на машине был занят сторонним `python -m http.server`).

## GitHub

- Тяжёлые артефакты (`dist/`, `node_modules/`, `android/.gradle`, `android/app/build`) в `.gitignore`; exe ~239 МБ превышает лимит GitHub 100 МБ на файл, поэтому его нужно прикладывать к GitHub Releases (ZIP), а не коммитить.
- Репозиторий инициализируется локально; push требует URL удалённого репозитория и доступа к аккаунту GitHub от пользователя.
