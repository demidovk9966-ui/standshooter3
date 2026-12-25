# Отчёт о сборках «СТАНДШУТЕР 3» 2.0

Дата: 25.12.2026

## Windows / ПК

- **Статус: собрано.**
- Артефакт: `dist/StandShooter3-win32-x64/StandShooter3.exe` (250 922 496 байт, ~239 МБ), рядом лежат `resources/app.asar`, `locales/` и библиотеки Electron — переносить нужно всю папку `StandShooter3-win32-x64`.
- Технология: Electron 45.8.2 + встроенный Node-сервер `server.js` на `127.0.0.1` (порт выбирается автоматически, можно зафиксировать переменной `SS3_PORT`).
- Сборка: `node scripts/build-win.cjs` (использует `@electron/packager`, asar, иконка `resources/icon.ico`).
- Проверка: `StandShooter3.exe --smoke-test` вывел:
  - `SS3_URL http://127.0.0.1:52879/`
  - `ELECTRON_SMOKE_OK http://127.0.0.1:52879/`
  После вывода `ELECTRON_SMOKE_OK` процесс не завершился за 45 секунд и был принудительно закрыт (тестовые процессы `StandShooter3` остановлены). Само окно и загрузка страницы прошли; если нужен полностью автоматический smoke-exit, стоит доработать `electron/main.cjs` (`app.exit` после закрытия окна/сервера).
- В `app.asar` попали актуальные `src/core.js`, `src/game.js`, `src/ui.js`, `src/style.css`, `src/index.html`, `src/shared/maps.js`, PWA-файлы и `server.js`.
- Подпись кода отсутствует — SmartScreen может предупредить о неизвестном издателе.

## Android

- **Статус: APK не собран в этом окружении; готовы PWA и Capacitor-проект.**
- `android/` создан Capacitor CLI 9.2.1 (appId `ru.standshooter3.game`, ландшафтная ориентация `sensorLandscape`, INTERNET, `usesCleartextTraffic=true`, сетевой конфиг для локального `ws://`).
- Веб-ассеты в `android/app/src/main/assets/public` синхронизированы с `src/` (хеши `core.js`, `game.js`, `ui.js`, `index.html`, `style.css`, `shared/maps.js` совпали на момент проверки).
- Название приложения в `capacitor.config.json` и `android/app/src/main/res/values/strings.xml` исправлено на `СтандШутер 3` (UTF-8).
- Для сборки APK скачаны только Android command-line tools в `D:\AndroidSDK\cmdline-tools`; платформы, build-tools и Gradle-сборка не завершены (процесс остановлен по таймауту). `dist/StandShooter3-android-debug.apk` отсутствует.
- Как собрать APK вручную:
  1. Установить JDK 21 и Android SDK: `platform-tools`, `platforms;android-36` (или 37, если доступна), `build-tools;36.0.0`.
  2. Задать `ANDROID_HOME`, `JAVA_HOME`, при необходимости `GRADLE_USER_HOME`.
  3. Выполнить `npm.cmd run android:sync`, затем в `android/` — `.\gradlew.bat assembleDebug`.
  4. Готовый файл: `android\app\build\outputs\apk\debug\app-debug.apk`.
- Рабочая альтернатива без APK: открыть игру по HTTPS-адресу сервера в Chrome на Android и установить как PWA («Установить приложение» / «Добавить на главный экран»); манифест, иконки 192/512 и service worker лежат в `src/`.

## Онлайн-сервер

- `server.js` + `server.test.mjs`: автотест `node server.test.mjs` — **26 проверок OK** (актуальный прогон 25.12.2026).
- Проверено в браузере двумя вкладками: оба клиента вошли в комнату `core`, увидели друг друга, игрок A выстрелом попал в голову игроку B (`you_hit`, `player_died`, killfeed «ВЫ → Браво · ХЕДШОТ», +25 монет), B умер и автоматически возродился через 3.5 с; вкладка «Друзья» показала обоих игроков в лобби.
- Локальный тестовый сервер запускался на порту 8090 (порт 8080 на машине был занят сторонним `python -m http.server`).

## GitHub

- Тяжёлые артефакты (`dist/`, `node_modules/`, `android/.gradle`, `android/app/build`) в `.gitignore`; exe ~239 МБ превышает лимит GitHub 100 МБ на файл, поэтому его нужно прикладывать к GitHub Releases (ZIP), а не коммитить.
- Репозиторий инициализируется локально; push требует URL удалённого репозитория и доступа к аккаунту GitHub от пользователя.
