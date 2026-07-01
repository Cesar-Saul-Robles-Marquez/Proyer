import { app, BrowserWindow, ipcMain, screen } from 'electron';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// --- Native Store Implementation ---
const storePath = path.join(app.getPath('userData'), 'proyer-store.json');

function readStore() {
  try {
    if (fs.existsSync(storePath)) {
      const data = fs.readFileSync(storePath, 'utf-8');
      return JSON.parse(data);
    }
  } catch (e) {
    console.error('Error reading store', e);
  }
  return {};
}

function writeStore(data) {
  try {
    fs.writeFileSync(storePath, JSON.stringify(data, null, 2));
  } catch (e) {
    console.error('Error writing store', e);
  }
}

// IPC Handlers for Store
ipcMain.handle('store-get', (event, key) => {
  const store = readStore();
  return store[key];
});

ipcMain.handle('store-set', (event, key, value) => {
  const store = readStore();
  store[key] = value;
  writeStore(store);
  return true;
});

// IPC Handler for Monitors
ipcMain.handle('get-displays', () => {
  return screen.getAllDisplays().map((d, index) => ({
    id: d.id,
    bounds: d.bounds,
    label: `Monitor ${index + 1}`
  }));
});
// -----------------------------------

function createWindow() {
  console.log('[Main Process] Creating window...');

  // Multi-Monitor and Position loading
  const store = readStore();
  const monitorSettings = store['proyer_monitor_settings'] || { defaultDisplayId: null, positions: {} };
  
  const displays = screen.getAllDisplays();
  let targetDisplay = displays[0];
  
  if (monitorSettings.defaultDisplayId) {
    const found = displays.find(d => d.id === monitorSettings.defaultDisplayId);
    if (found) targetDisplay = found;
  }
  
  const savedPos = monitorSettings.positions[targetDisplay.id];
  let windowX, windowY;
  
  if (savedPos && savedPos.x !== undefined && savedPos.y !== undefined) {
    windowX = savedPos.x;
    windowY = savedPos.y;
  } else {
    windowX = targetDisplay.bounds.x + Math.round((targetDisplay.bounds.width - 410) / 2);
    windowY = targetDisplay.bounds.y + Math.round((targetDisplay.bounds.height - 600) / 2);
  }

  const mainWindow = new BrowserWindow({
    width: 410,
    height: 600,
    x: windowX,
    y: windowY,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    center: false,
    resizable: false, // Formato vertical fijo
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: true,
      contextIsolation: true,
    },
  });

  // Save window position on move
  mainWindow.on('moved', () => {
    const bounds = mainWindow.getBounds();
    const currentDisplay = screen.getDisplayNearestPoint({ x: bounds.x, y: bounds.y });
    
    const curStore = readStore();
    const curSettings = curStore['proyer_monitor_settings'] || { defaultDisplayId: currentDisplay.id, positions: {} };
    
    curSettings.positions[currentDisplay.id] = { x: bounds.x, y: bounds.y };
    curStore['proyer_monitor_settings'] = curSettings;
    
    writeStore(curStore);
  });

  // IPC Handlers para minimizar y cerrar
  ipcMain.on('minimize-window', () => {
    mainWindow.minimize();
  });
  
  ipcMain.on('close-window', () => {
    mainWindow.close();
  });

  console.log('[Main Process] Window created. Removing menu...');
  mainWindow.removeMenu();
  
  console.log('[Main Process] Loading URL...');

  if (!app.isPackaged) {
    mainWindow.loadURL('http://localhost:5173');
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.show();
  mainWindow.focus();
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
