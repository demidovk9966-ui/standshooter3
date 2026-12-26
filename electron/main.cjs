'use strict';
/*
 * StandShooter 3 — Electron main process.
 * Поднимает встроенный сервер (server.js) на 127.0.0.1 и открывает игру в BrowserWindow.
 * Поддерживает --smoke-test (скрытое окно, проверка загрузки, ELECTRON_SMOKE_OK <url>)
 * и переменную окружения SS3_PORT (фиксированный порт сервера).
 */
const path = require('path');
const fs = require('fs');
const os = require('os');
const { app, BrowserWindow, Menu, session } = require('electron');

const SMOKE = process.argv.includes('--smoke-test');
const SERVER_WAIT_MS = 60000;
const APP_TITLE = 'СтандШутер 3';

let serverInst = null;
let appOrigin = null;
let mainWindow = null;
let quitting = false;
let appLanUrl = '';

function log(line) {
  try {
    process.stdout.write(line + '\n');
  } catch (_) { /* ignore */ }
}

function logErr(line) {
  try {
    process.stderr.write(line + '\n');
  } catch (_) { /* ignore */ }
}

function resolvePort() {
  const raw = process.env.SS3_PORT;
  if (!raw) return 8080;
  const n = Number(raw);
  if (Number.isInteger(n) && n > 0 && n < 65536) return n;
  return 8080;
}

function lanIPv4() {
  try {
    const ifs = os.networkInterfaces();
    const list = [];
    for (const name of Object.keys(ifs)) {
      for (const it of ifs[name] || []) {
        if (!it || it.family !== 'IPv4' || it.internal) continue;
        const ip = String(it.address || '');
        if (!ip || ip.startsWith('169.254.')) continue;
        list.push(ip);
      }
    }
    list.sort((a, b) => {
      const score = (ip) => /^192\.168\./.test(ip) ? 0 : (/^10\./.test(ip) ? 1 : (/^172\.(1[6-9]|2\d|3[01])\./.test(ip) ? 2 : 3));
      return score(a) - score(b);
    });
    return list[0] || '';
  } catch (_) { return ''; }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function resolveServerPath() {
  return path.join(app.getAppPath(), 'server.js');
}

// Ждём появления и готовности server.js (до SERVER_WAIT_MS), затем стартуем.
async function waitForServer(timeoutMs) {
  const serverPath = resolveServerPath();
  const started = Date.now();
  let lastErr = null;
  let attempt = 0;
  while (Date.now() - started < timeoutMs) {
    attempt += 1;
    try {
      if (fs.existsSync(serverPath)) {
        // Свежий require, чтобы подхватить дописанный файл.
        try {
          delete require.cache[require.resolve(serverPath)];
        } catch (_) { /* ignore */ }
        const mod = require(serverPath);
        if (mod && typeof mod.startServer === 'function') {
          const remaining = Math.max(1000, timeoutMs - (Date.now() - started));
          const dataFile = path.join(app.getPath('userData'), 'accounts.json');
          const wanted = resolvePort();
          const startOnce = (p) => Promise.race([
            mod.startServer({ port: p, host: '0.0.0.0', dataFile }),
            new Promise((_, reject) => setTimeout(() => reject(new Error('startServer timeout')), Math.min(remaining, 15000)))
          ]);
          let inst;
          try { inst = await startOnce(wanted); }
          catch (e) { if (wanted !== 0) inst = await startOnce(0); else throw e; }
          if (inst && inst.port) return inst;
          lastErr = new Error('startServer вернул пустой результат');
        } else {
          lastErr = new Error('server.js не экспортирует startServer');
        }
      } else {
        lastErr = new Error('server.js не найден: ' + serverPath);
      }
    } catch (err) {
      lastErr = err;
    }
    if (Date.now() - started >= timeoutMs) break;
    await sleep(attempt < 5 ? 500 : 1000);
  }
  throw lastErr || new Error('Сервер не запустился за ' + timeoutMs + ' мс');
}

function getIconPath() {
  try {
    const ico = path.join(app.getAppPath(), 'resources', 'icon.ico');
    if (fs.existsSync(ico)) return ico;
  } catch (_) { /* ignore */ }
  return undefined;
}

function isAllowedUrl(target) {
  if (!appOrigin) return false;
  try {
    const u = new URL(target);
    return u.origin === appOrigin;
  } catch (_) {
    return false;
  }
}

function installSessionPermissions() {
  const allowedPermissions = new Set([
    'pointerLock',
    'fullscreen',
    'keyboardLock',
    'clipboard-sanitized-write'
  ]);

  try {
    const ses = session.defaultSession;
    ses.setPermissionRequestHandler((_wc, permission, callback) => {
      callback(allowedPermissions.has(permission));
    });
    ses.setPermissionCheckHandler((_wc, permission) => allowedPermissions.has(permission));
  } catch (err) {
    logErr('SS3_WARN permission handler: ' + (err && err.message ? err.message : String(err)));
  }
}

function installSecurityGuards() {
  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.on('will-navigate', (event, url) => {
      if (!isAllowedUrl(url)) {
        event.preventDefault();
        logErr('SS3_BLOCKED_NAV ' + url);
      }
    });
    contents.on('will-redirect', (event, url) => {
      if (!isAllowedUrl(url)) {
        event.preventDefault();
        logErr('SS3_BLOCKED_REDIRECT ' + url);
      }
    });
    contents.on('will-attach-webview', (event) => {
      event.preventDefault();
    });
  });

  app.on('web-contents-created-child', () => {});
}

function createWindow(show) {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 640,
    backgroundColor: '#05070c',
    title: APP_TITLE,
    icon: getIconPath(),
    show: show,
    autoHideMenuBar: true,
    useContentSize: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      spellcheck: false,
      backgroundThrottling: false,
      safeDialogs: true,
      navigateOnDragDrop: false
    }
  });

  try {
    win.setMenu(null);
  } catch (_) { /* ignore */ }
  try {
    win.setMenuBarVisibility(false);
  } catch (_) { /* ignore */ }

  // F11 — переключение полноэкранного режима; Alt+F4 обрабатывает ОС/Electron.
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      event.preventDefault();
      try {
        win.setFullScreen(!win.isFullScreen());
      } catch (_) { /* ignore */ }
    }
  });

  // Никаких новых окон, даже если содержимое пытается их создать.
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));

  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });

  return win;
}

function shutdownServer() {
  if (!serverInst) return;
  const inst = serverInst;
  serverInst = null;
  try {
    if (inst.wss && inst.wss.clients) {
      for (const client of inst.wss.clients) {
        try { client.terminate(); } catch (_) { /* ignore */ }
      }
    }
  } catch (_) { /* ignore */ }
  try {
    const res = inst.close();
    if (res && typeof res.catch === 'function') res.catch(() => {});
  } catch (_) { /* ignore */ }
}

function runSmoke(url) {
  return new Promise((resolve) => {
    let settled = false;
    const target = url + '/';
    const finish = (ok, detail) => {
      if (settled) return;
      settled = true;
      clearTimeout(guard);
      if (ok) {
        log('ELECTRON_SMOKE_OK ' + target);
        setTimeout(() => resolve(0), 2000);
      } else {
        logErr('ELECTRON_SMOKE_FAIL ' + detail);
        log('ELECTRON_SMOKE_FAIL ' + detail);
        setTimeout(() => resolve(1), 200);
      }
    };

    const guard = setTimeout(() => finish(false, 'timeout waiting did-finish-load for ' + target), 45000);

    try {
      const win = createWindow(false);
      mainWindow = win;

      win.webContents.on('did-fail-load', (_e, errorCode, errorDescription, validatedURL, isMainFrame) => {
        if (isMainFrame) {
          finish(false, 'did-fail-load ' + errorCode + ' ' + errorDescription + ' ' + validatedURL);
        }
      });
      win.webContents.on('render-process-gone', (_e, details) => {
        finish(false, 'render-process-gone ' + (details ? details.reason : 'unknown'));
      });
      win.webContents.once('did-finish-load', () => {
        finish(true, '');
      });
      win.webContents.on('console-message', (details) => {
        const level = details && typeof details.level === 'number' ? details.level : 0;
        const message = details && details.message ? details.message : '';
        if (level >= 3) logErr('SS3_CONSOLE_ERROR ' + message);
      });

      win.loadURL(target).catch((err) => {
        finish(false, 'loadURL rejected: ' + (err && err.message ? err.message : String(err)));
      });

      win.on('closed', () => {
        if (!settled) finish(false, 'window closed before load finished');
      });
    } catch (err) {
      finish(false, 'exception: ' + (err && err.message ? err.message : String(err)));
    }
  });
}

function pageUrl() {
  return appOrigin + '/' + (appLanUrl ? ('?lan=' + encodeURIComponent(appLanUrl)) : '');
}

async function main() {
  app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
  // Отключаем меню и ускоряем старт.
  app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling');

  if (!SMOKE) {
    const gotLock = app.requestSingleInstanceLock();
    if (!gotLock) {
      app.quit();
      return;
    }
    app.on('second-instance', () => {
      if (mainWindow) {
        try {
          if (mainWindow.isMinimized()) mainWindow.restore();
          mainWindow.show();
          mainWindow.focus();
        } catch (_) { /* ignore */ }
      }
    });
  }

  installSecurityGuards();

  app.on('window-all-closed', () => {
    app.quit();
  });

  app.on('before-quit', () => {
    if (quitting) return;
    quitting = true;
    shutdownServer();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0 && appOrigin && !SMOKE) {
      mainWindow = createWindow(true);
      mainWindow.loadURL(pageUrl());
    }
  });

  await app.whenReady();

  installSessionPermissions();
  Menu.setApplicationMenu(null);

  let inst;
  try {
    inst = await waitForServer(SERVER_WAIT_MS);
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    logErr('SS3_SERVER_ERROR ' + msg);
    if (SMOKE) log('ELECTRON_SMOKE_FAIL server: ' + msg);
    app.exit(1);
    return;
  }

  serverInst = inst;
  appOrigin = 'http://127.0.0.1:' + inst.port;
  const lanIp = lanIPv4();
  appLanUrl = lanIp ? ('ws://' + lanIp + ':' + inst.port + '/ws') : '';
  log('SS3_URL ' + appOrigin + '/');
  if (appLanUrl) log('SS3_LAN_URL ' + appLanUrl);

  if (SMOKE) {
    const code = await runSmoke(appOrigin);
    shutdownServer();
    app.exit(code);
    return;
  }

  mainWindow = createWindow(true);
  mainWindow.loadURL(pageUrl()).catch((err) => {
    logErr('SS3_LOAD_ERROR ' + (err && err.message ? err.message : String(err)));
  });

  mainWindow.webContents.once('did-finish-load', () => {
    log('SS3_READY ' + appOrigin + '/');
  });
}

main().catch((err) => {
  const msg = err && err.stack ? err.stack : String(err);
  logErr('SS3_FATAL ' + msg);
  if (SMOKE) log('ELECTRON_SMOKE_FAIL fatal: ' + msg);
  app.exit(1);
});

process.on('uncaughtException', (err) => {
  logErr('SS3_UNCAUGHT ' + (err && err.stack ? err.stack : String(err)));
});
