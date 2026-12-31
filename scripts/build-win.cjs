'use strict';
/*
 * Сборка Windows-версии StandShooter 3 через @electron/packager.
 * Результат: dist/StandShooter3-win32-x64/StandShooter3.exe
 * Запуск: node scripts/build-win.cjs  (или npm run build:win)
 */
const path = require('path');
const fs = require('fs');

const ROOT = path.join(__dirname, '..');
const OUT = process.env.SS3_OUT ? path.resolve(process.env.SS3_OUT) : path.join(ROOT, 'dist');
const APP_NAME = 'StandShooter3';
const APP_VERSION = '2.18.1';

async function main() {
  const iconPath = path.join(ROOT, 'resources', 'icon.ico');
  if (!fs.existsSync(iconPath)) {
    console.log('[build-win] Иконка не найдена, генерирую...');
    require('./make-icon.cjs');
  }
  if (!fs.existsSync(path.join(ROOT, 'server.js'))) {
    throw new Error('server.js не найден в ' + ROOT);
  }
  if (!fs.existsSync(path.join(ROOT, 'src', 'index.html'))) {
    throw new Error('src/index.html не найден в ' + ROOT);
  }

  // Обход EPERM/EBUSY при переименовании распакованного шаблона Electron:
  // антивирус на Windows может временно держать файлы шаблона. Пробуем повторно,
  // затем откатываемся на копирование + удаление (как EXDEV в самом packager).
  const fsp = fs.promises;
  const origRename = fsp.rename.bind(fsp);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  fsp.rename = async function patchedRename(from, to) {
    let lastErr;
    for (let attempt = 0; attempt < 6; attempt++) {
      try {
        return await origRename(from, to);
      } catch (err) {
        lastErr = err;
        if (!err || (err.code !== 'EPERM' && err.code !== 'EBUSY' && err.code !== 'EACCES')) throw err;
        await sleep(500 * (attempt + 1));
      }
    }
    try {
      const st = await fsp.stat(from);
      if (st.isDirectory()) {
        await fsp.cp(from, to, { recursive: true, force: true, preserveTimestamps: true, verbatimSymlinks: true });
        await fsp.rm(from, { recursive: true, force: true });
        console.log('[build-win] rename fallback (copy+rm): ' + from + ' -> ' + to);
        return;
      }
    } catch (_) { /* ignore fallback error, пробрасываем исходную */ }
    throw lastErr;
  };

  // @electron/packager v20 — ESM, поэтому динамический import из CJS.
  const packagerMod = await import('@electron/packager');
  const packager = packagerMod.packager || packagerMod.default;
  if (typeof packager !== 'function') {
    throw new Error('Не удалось загрузить функцию packager из @electron/packager');
  }

  const electronPkg = require(path.join(ROOT, 'node_modules', 'electron', 'package.json'));
  const electronVersion = electronPkg.version;

  // Что не кладём в asar.
  const ignore = [
    /^\/dist($|\/)/,
    /^\/android($|\/)/,
    /^\/scripts($|\/)/,
    /^\/build-notes\.md$/,
    /^\/StandShooter3\.html$/,
    /^\/package-lock\.json$/,
    /^\/\.gitignore$/,
    /^\/node_modules\/\.package-lock\.json$/,
    /^\/node_modules\/electron($|\/)/,
    /^\/node_modules\/@electron($|\/)/,
    /^\/node_modules\/@capacitor($|\/)/,
    /^\/node_modules\/\.bin($|\/)/,
    /^\/node_modules\/electron-windows-sign($|\/)/,
    /^\/node_modules\/@electron\/packager($|\/)/,
    /^\/node_modules\/app-builder-bin($|\/)/,
    /^\/node_modules\/builder-util($|\/)/,
    /^\/node_modules\/dmg-builder($|\/)/,
    /^\/resources\/icon-256\.png$/
  ];

  fs.mkdirSync(OUT, { recursive: true });

  console.log('[build-win] electron ' + electronVersion + ' → ' + APP_NAME + ' ' + APP_VERSION + ' (win32/x64, asar)');
  const started = Date.now();

  const appPaths = await packager({
    dir: ROOT,
    out: OUT,
    name: APP_NAME,
    executableName: APP_NAME,
    appVersion: APP_VERSION,
    buildVersion: APP_VERSION,
    platform: 'win32',
    arch: 'x64',
    electronVersion: electronVersion,
    icon: iconPath,
    asar: true,
    overwrite: true,
    prune: true,
    ignore: ignore,
    appCopyright: '© 2026 StandShooter 3',
    win32metadata: {
      CompanyName: 'StandShooter 3',
      FileDescription: 'СтандШутер 3',
      ProductName: 'StandShooter 3',
      InternalName: APP_NAME,
      OriginalFilename: APP_NAME + '.exe',
      ShortcutName: 'СтандШутер 3'
    }
  });

  const secs = ((Date.now() - started) / 1000).toFixed(1);
  console.log('[build-win] Готово за ' + secs + ' с');

  let ok = true;
  for (const p of appPaths) {
    const exe = path.join(p, APP_NAME + '.exe');
    const resources = path.join(p, 'resources');
    const asar = path.join(resources, 'app.asar');
    const exists = fs.existsSync(exe);
    if (!exists) ok = false;
    console.log('[build-win] DIR ' + p);
    console.log('[build-win] EXE ' + exe + ' exists=' + exists + (exists ? ' size=' + fs.statSync(exe).size : ''));
    if (fs.existsSync(asar)) {
      console.log('[build-win] ASAR ' + asar + ' size=' + fs.statSync(asar).size);
    }
  }

  if (!ok) {
    console.error('[build-win] ОШИБКА: exe не найден после сборки');
    process.exit(1);
  }
  console.log('[build-win] BUILD_OK');
}

main().catch((err) => {
  console.error('[build-win] BUILD_FAIL', err && err.stack ? err.stack : err);
  process.exit(1);
});
