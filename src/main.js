const { app, BrowserWindow, ipcMain, dialog, session } = require('electron');
const path = require('path');

// Light ad/tracker blocklist for low-end PCs
const BLOCKED_HOSTS = [
  'doubleclick.net',
  'googlesyndication.com',
  'adservice.google.com',
  'pagead2.googlesyndication.com',
  'scorecardresearch.com',
  'taboola.com',
  'outbrain.com'
];

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 640,
    minHeight: 420,
    backgroundColor: '#0e1117',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      webviewTag: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const ses = session.defaultSession;

  // Lightweight network shield: block common ad/tracker hosts
  ses.webRequest.onBeforeRequest((details, callback) => {
    try {
      const hostname = new URL(details.url).hostname;
      const blocked = BLOCKED_HOSTS.some(
        (domain) => hostname === domain || hostname.endsWith(`.${domain}`)
      );
      return callback({ cancel: blocked });
    } catch {
      return callback({ cancel: false });
    }
  });

  // File download handler
  ses.on('will-download', (event, item) => {
    const fileName = item.getFilename();
    mainWindow.webContents.send('download-started', {
      fileName,
      totalBytes: item.getTotalBytes()
    });

    item.on('updated', (_, state) => {
      if (state === 'progressing' && !item.isPaused()) {
        mainWindow.webContents.send('download-progress', {
          fileName,
          receivedBytes: item.getReceivedBytes(),
          totalBytes: item.getTotalBytes(),
          state
        });
      }
    });

    item.once('done', (_, state) => {
      mainWindow.webContents.send('download-done', {
        fileName,
        state,
        savePath: item.getSavePath()
      });
    });
  });

  mainWindow.loadFile(path.join(__dirname, 'index.html'));
}

// Load an unpacked Chrome extension folder (containing manifest.json)
ipcMain.handle('load-extension', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Unpacked Extension Folder',
    properties: ['openDirectory']
  });

  if (result.canceled || result.filePaths.length === 0) {
    return { ok: false, message: 'Selection canceled.' };
  }

  try {
    const ext = await session.defaultSession.loadExtension(result.filePaths[0], {
      allowFileAccess: true
    });
    return { ok: true, name: ext.name, id: ext.id, path: result.filePaths[0] };
  } catch (err) {
    return { ok: false, message: err.message };
  }
});

// List currently loaded extensions
ipcMain.handle('get-extensions', () => {
  return session.defaultSession.getAllExtensions().map((ext) => ({
    id: ext.id,
    name: ext.name,
    version: ext.version
  }));
});

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
