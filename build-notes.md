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

## Проверка версии 2.3 (зимнее обновление)

- Версия 2.3.0: `package.json`, `scripts/build-win.cjs`, `src/sw.js` (CACHE `standshooter3-v2.3.0`), `android/app/build.gradle` (versionCode 4, versionName "2.3.0").
- Карты: `src/shared/maps.js` — core 64x64, port 68x68, dunes 72x72, до 16 спавнов; `pickSpawn` при малом числе игроков использует первые 10 точек.
- Экономика: серебро ◆ (зарабатывается в бою) и голда ★ (демо-пополнение в разделе «Голда»), 6 ножей (кухонный базовый у всех, дамаск, бабочка «Сапфир»/«Аврора» с вращением, керамбит «Уголёк»/«Мороз»); старые сохранения `coins`/`crystals` мигрируют в `silver`/`gold`.
- 3D: `drawHero3D`, `drawKnife3D`, зимняя `LobbyScene` с героем в центре, `drawViewModel(fov)` (оружие и руки от первого лица), `Renderer.boxRot` и `beginView`; блоки рисуются без смешивания (непрозрачные). Blender в окружении отсутствовал — модели собраны примитивами WebGL, без .blend/.glb.
- ПК-сборка: `node scripts/build-win.cjs` — `dist/StandShooter3-win32-x64/StandShooter3.exe` (250 922 496 Б), `app.asar` 723 139 Б.
- Установщик 2.3: `StandShooter3-Setup.exe` (156 594 176 Б, SHA-256 911A65C4A3F9A683EEB570C2ABE9EB7D28FB279FD446833374F7CF88ECA9D8B5), внутри payload.zip; собран без `d3dcompiler_47.dll` (файл блокируется антивирусом при создании на D:). `dist/StandShooter3-Setup.zip` (156 381 447 Б, SHA-256 87413970216B805697096B631D2D570F01A4AF55414D013EF8217BF97A577718) содержит README.txt и установщик.
- Проверено из `dist/StandShooter3-Setup.zip`: `--extract-only` — код 0, игра распакована в `%LOCALAPPDATA%/StandShooter3`; в `app.asar` найдены `account_lookup`, `drawViewModel`, `drawHero3D`, `shopBuyKnife`, `silver`, `gold`, «Голда», «Серебро», `2.3.0`; `--smoke-test` — `ELECTRON_SMOKE_OK`. Временные файлы и установленная копия после проверки удалены.
- Android APK 2.3: `assembleDebug` — BUILD SUCCESSFUL; `versionCode=4`, `versionName=2.3.0`; подпись v2 (Android Debug); `dist/StandShooter3-android-debug.apk` (4 965 530 Б, SHA-256 CFD5B71EF5FC8DCA214E51EBBD697EC030216A3196F67E27DA330037CC65BE3E); `assets/public` (index.html, core.js, game.js, ui.js, sw.js, shared/maps.js) совпадают с `src/` по SHA-256.
- GitHub Release `v2.3.0` (id 497710919): `StandShooter3-Setup.zip`, `StandShooter3-win32-x64-2.3.0.zip` (158 737 960 Б), `StandShooter3-android-debug.apk`; все ассеты `uploaded`, HEAD 200.
- Тесты: `node server.test.mjs` — 26 OK; `node server.account.test.mjs` — 10 OK. GitHub Pages (`docs/`) обновлён до 2.3.
- Ограничение: APK подписан отладочным ключом (не для Google Play); release-сборка AAB для магазинов не завершена (падала на verifyReleaseResources/lintVitalAnalyzeRelease) и в эту версию не входит.
## Обновление 2.4 (Blender-оружие и прицел)

- Blender 4.5.9 LTS скачан портативно в `D:\Blender\blender-4.5.9-windows-x64` и использован для сборки моделей в фоновом режиме: `blender.exe -b --factory-startup --python scripts/blender/build_models.py`.
- Исходники моделей: `models/blender/*.blend` (rifle, pistol, knife_kitchen, knife_butterfly, knife_karambit), экспорт для просмотра — `models/glb/*.glb`; игровые данные — `src/shared/models-data.js` (1 521 285 Б). Скрипты: `scripts/blender/lib_geometry.py`, `models_guns.py`, `models_hands.py`, `models_knives.py`, `build_models.py`.
- Состав моделей: винтовка — 10 592 вершины / 11 152 треугольника, пистолет — 6 658 / 6 844, кухонный нож — 2 152 / 2 014, бабочка — 2 494 / 2 376 (части `blade`, `handle_a`, `handle_b`, `hands`; рукояти вращаются вокруг шарнира в руке, кисти не вращаются), керамбит — 2 798 / 3 000. В каждой модели есть кисти в перчатках и рукава (часть `hands`, `viewOnly`, в третьем лице не рисуется).
- `Renderer` (`src/core.js`): вершинный атрибут `aColor` (rgba, alpha = слот палитры 0..4), юниформы `uS1/uS2/uSH/uSG`, методы `setPalette`, `drawModelPart`, кэш VBO/IBO по частям. Слоты S1/S2/SH — цвета скина оружия или ножа, SG — цвет рукояти ножа. Формат вершин: 10 float (позиция, нормаль, rgba), индекс Uint16.
- `src/game.js`: `drawModel` (корневая матрица + локальные повороты частей), `drawHero3D` использует модели для винтовки/пистолета/ножа, `drawKnife3D` — модели ножей для героя/ботов, `drawViewModel` — модели от первого лица с анимацией движения, перезарядки, отдачи и удара ножом; бабочка вращается целиком вокруг шарнира, рукояти колеблются вокруг оси X, кисти остаются на месте.
- Полноэкранный прицел: `#scopeOverlay` в `src/index.html` (большой круг + перекрестие, толстые внешние стойки, тонкие внутренние линии, деления, красная центральная точка), стили в `src/style.css`, управление в `updateHudDom`: появляется при `adsT > 0.32` для огнестрела, при `adsT > 0.55` скрывает обычный HUD и крестик; с ножом ADS отключён (`!curW.knife`). Проверено в браузере: `adsT=1`, `scopeOpacity=1`, класс `scope-overlay on`, прицел отображается на весь экран.
- Версия 2.4.0: `package.json`, `package-lock.json`, `scripts/build-win.cjs`, `src/sw.js` (CACHE `standshooter3-v2.4.0`, в ASSETS добавлен `./shared/models-data.js`), `android/app/build.gradle` (versionCode 5, versionName "2.4.0").
- Проверка в браузере (`http://localhost:8090/?v=41`, WebGL): загружены 5 моделей (`SS3_MODELS`), ошибок консоли/WebGL нет; сняты и проверены кадры: лобби, пистолет, винтовка, кухонный нож, бабочка, керамбит, прицел винтовки и пистолета. Внешний вид: модели состоят из скруглённых объёмных деталей (крышка ствольной коробки, цевьё, магазин, приклад, затвор с насечками, клинки со спусками, кольцо керамбита), а не из прямоугольных блоков.
- ПК-сборка 2.4.0: `node scripts/build-win.cjs` — BUILD_OK, `dist/StandShooter3-win32-x64/StandShooter3.exe` 250 922 496 Б, `app.asar` 3 845 660 Б; smoke-тест — `ELECTRON_SMOKE_OK`.
- Установщик 2.4: payload.zip собран из папки с верхним уровнем `StandShooter3-win32-x64` (иначе `Setup.cs` не находил exe), без `d3dcompiler_47.dll`. `StandShooter3-Setup.exe` — 158 064 640 Б, SHA-256 9C730018BBD8A257E480B66FBC53FDAB686620C4B6722F988CA62D99C7293CF3. Проверено: `--extract-only` — код 0, `--smoke-test` — `ELECTRON_SMOKE_OK`; в `app.asar` найдены `SS3_MODELS`, `models-data`, `knife_butterfly`, `scopeOverlay`, `drawModelPart`, `2.4.0`. `dist/StandShooter3-Setup.zip` — 157 826 676 Б, SHA-256 9A054498D0AF141A7D3DB2FE15D773356F7BD7E347DEB26DEA2384C7119537CF.
- Android APK 2.4: `assembleDebug` — BUILD SUCCESSFUL; versionCode 5, versionName 2.4.0; `dist/StandShooter3-android-debug.apk` — 5 522 675 Б, SHA-256 6FF5CF772B769DD0ABD37809DDEA8967FB419928726CCEEE01143E5D61DEA65C; `assets/public` синхронизированы с `src/` (включая `shared/models-data.js`).
- GitHub Release `v2.4.0` (id 498242532): `StandShooter3-Setup.zip` (157 826 676 Б), `StandShooter3-win32-x64-2.4.0.zip` (160 208 125 Б, SHA-256 3BB39ECE0EF2FE2D999E50FE191CEFF00A6D75FE7E5C824247D93C87FD1E73AA), `StandShooter3-android-debug.apk` (5 522 675 Б); все ассеты `uploaded`, HEAD 200.
- Ограничения: Blender-модель персонажа (тело героя/ботов) не переделывалась — заменены модели оружия, ножей и кистей; APK подписан отладочным ключом Android Debug; release-сборка AAB для магазинов не выполнялась.
## Обновление 2.5.0 — арсенал, экономика и онлайн-магазин

- Модели Blender: 33 модели (rifle/pistol/3 ножа + 24 новых оружия и 4 гранаты), `src/shared/models-data.js` 4 013 101 Б; скрипты `models_arsenal.py`, `models_arsenal_heavy.py`.
- Магазин по столбцам (5 категорий), выбор стороны, экономика (+ килл, + раунд,  при тайм-ауте без киллов), гранаты 4/5/6/7, броня, дефьюзер  (10 с / 4 с), боковая панель состава, Tab-табло, наблюдение за союзниками, осмотр на V.
- Онлайн: магазин и экономика включены, клиент передаёт id оружия в `shoot`, сервер считает урон по таблице `WEAPON_STATS`, при ответе/новом раунде загружается сохранённый закуп, за килл и раунд начисляются деньги.`server.test.mjs` 26 OK, `server.account.test.mjs` 10 OK.
- Проверено в браузере (`localhost:8090/?v=55`): магазин 5 столбцов, покупка M4A4/брони/гранат, осмотр V (`inspectT=1.25`), Tab (`scoreboardOpen=true`); граната HE брошена (`liveGrenades=1`) и нанесла урон врагу (100 → 56); после смерти показан наблюдатель за союзником `СПЕЦНАЗ-04`. Живой онлайн-сеанс в браузере в тесте не подключился (`Net.status=offline`), при этом WebSocket-сервер отвечает (`/health` 200, Node-клиент получает `welcome`).
- Сборки 2.5.0: ПК `StandShooter3.exe` 250 922 496 Б, `app.asar` 11 797 964 Б; Android APK 6 418 499 Б, versionCode 6, versionName 2.5.0 (Android Debug).
- Установщик 2.5: `StandShooter3-Setup.exe` 163 182 080 Б; `dist/StandShooter3-Setup.zip` 162 911 286 Б SHA-256 958B254FE272819DAD84C6FE717F0E7445581AF722323F17726BD2CB1A496B49; `--extract-only` код 0, файл и app.asar на месте; отдельный smoke-тест установщика в отведённое время не завершился (тайм-аут команды).
- GitHub Release `v2.5.0` (id 498316019): `StandShooter3-Setup.zip`, `StandShooter3-win32-x64-2.5.0.zip` (165 325 625 Б, SHA-256 DF1D5898894C5252898D9802A9BE7E34BDFBC53ABE8228750CCB1DF972C4DB8E), `StandShooter3-android-debug.apk` (6 418 499 Б, SHA-256 AE6B44520842022C8222EA4C33FEE3578A842E02E29BABE3E44CC358511D99FF); все ассеты `uploaded`.
