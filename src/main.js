// Proceso principal: ventana y guardado de datos en disco.
const { app, BrowserWindow, Menu, ipcMain, screen, nativeTheme } = require('electron');
const fs = require('fs');
const path = require('path');

// Dónde se guardan los datos (por orden de prioridad):
// - NOTEPAD_DATA_DIR (para pruebas), si está definida.
// - Argumento --data-dir="carpeta" (lo usa el acceso directo del escritorio).
// - Ejecutable portable: en la misma carpeta que el .exe.
// - Si no: carpeta de datos de usuario de la app (AppData).
function dataDir() {
  if (process.env.NOTEPAD_DATA_DIR) return process.env.NOTEPAD_DATA_DIR;
  const arg = app.commandLine.getSwitchValue('data-dir');
  if (arg) return arg;
  if (process.env.PORTABLE_EXECUTABLE_DIR) return process.env.PORTABLE_EXECUTABLE_DIR;
  return app.getPath('userData');
}

const DATA_FILE = () => path.join(dataDir(), 'ClaudeNotepad-datos.json');
const BACKUP_FILE = () => path.join(dataDir(), 'ClaudeNotepad-datos.bak.json');

function readJson(file) {
  try {
    // Se quita la marca BOM que añaden algunos editores al guardar en UTF-8.
    return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^﻿/, ''));
  } catch {
    return null;
  }
}

// Escritura atómica: primero a un temporal y luego se renombra,
// para que un cierre a medias nunca deje el fichero corrupto.
function writeJson(file, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

let data = null;

function loadData() {
  data = readJson(DATA_FILE());
  if (data) {
    // Copia de seguridad de cómo estaba todo al abrir la app (solo si el fichero se leyó bien,
    // para no machacar una copia buena con un fichero dañado).
    try { fs.copyFileSync(DATA_FILE(), BACKUP_FILE()); } catch { /* sin copia, se sigue */ }
  } else {
    // El principal existe pero no se puede leer: se aparta (por si se quiere recuperar a mano)
    // antes de que el primer guardado lo sobrescriba, y se tira de la copia.
    if (fs.existsSync(DATA_FILE())) {
      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      try { fs.copyFileSync(DATA_FILE(), path.join(dataDir(), `ClaudeNotepad-datos.danado-${stamp}.json`)); } catch { /* se sigue */ }
    }
    data = readJson(BACKUP_FILE());
  }
  if (!data) data = { projects: [], selectedProjectId: null, selectedNoteId: null };
  return data;
}

function saveData(next) {
  // El tamaño de la ventana lo gestiona este proceso, no la interfaz.
  next.window = data.window;
  next.windowMaximized = data.windowMaximized;
  data = next;
  writeJson(DATA_FILE(), data);
}

function createWindow() {
  let bounds = (data && data.window) || { width: 1200, height: 750 };
  // Si la posición guardada cae fuera de las pantallas actuales (p. ej. monitor desconectado), se centra.
  if (bounds.x !== undefined) {
    const visible = screen.getAllDisplays().some(({ workArea: a }) =>
      bounds.x < a.x + a.width - 50 && bounds.x + bounds.width > a.x + 50 &&
      bounds.y >= a.y - 10 && bounds.y < a.y + a.height - 50);
    if (!visible) bounds = { width: bounds.width, height: bounds.height };
  }
  const win = new BrowserWindow({
    ...bounds,
    minWidth: 700,
    minHeight: 400,
    title: 'ClaudeNotepad',
    icon: path.join(__dirname, 'icon.ico'),
    backgroundColor: THEME_BG[data.theme] || THEME_BG.light,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });
  if (data && data.windowMaximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, 'index.html'));

  // Tamaño y posición de la ventana: se recuerdan en cada cambio y se escriben al cerrar.
  const rememberBounds = () => {
    data.windowMaximized = win.isMaximized();
    if (!win.isMaximized() && !win.isMinimized()) data.window = win.getBounds();
  };
  ['resize', 'move', 'maximize', 'unmaximize'].forEach((ev) => win.on(ev, rememberBounds));
  win.on('close', () => {
    try { rememberBounds(); writeJson(DATA_FILE(), data); } catch { /* no impide cerrar */ }
  });
}

// Modos oscuro y MS-DOS: barra de título de Windows en oscuro y fondo del modo mientras carga.
const THEME_BG = { light: '#ffffff', dark: '#191a1b', dos: '#0000aa' };
function applyTheme(win, theme) {
  nativeTheme.themeSource = theme === 'dark' || theme === 'dos' ? 'dark' : 'light';
  if (win) win.setBackgroundColor(THEME_BG[theme] || THEME_BG.light);
}
ipcMain.on('set-theme', (e, theme) => applyTheme(BrowserWindow.fromWebContents(e.sender), theme));

ipcMain.on('load-data', (e) => { e.returnValue = data; });
ipcMain.on('save-data', (e, next) => {
  try { saveData(next); e.returnValue = true; } catch (err) { e.returnValue = String(err); }
});
ipcMain.handle('save-data-async', (e, next) => {
  saveData(next);
  return true;
});

// Una sola instancia: si se abre otra vez, se enfoca la ventana existente.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    loadData();
    applyTheme(null, data.theme);
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
}
