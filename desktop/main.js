const { app, BrowserWindow, dialog, shell } = require('electron');
const { autoUpdater } = require('electron-updater');

const APP_URL = 'https://saas.tygos.workers.dev';
let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 620,
    backgroundColor: '#081536',
    autoHideMenuBar: true,
    title: 'TYGOS',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.loadURL(APP_URL);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    const allowedHosts = ['saas.tygos.workers.dev', 'accounts.google.com', 'nqittyufcmylatplnhki.supabase.co'];
    try {
      const host = new URL(url).hostname;
      if (allowedHosts.some((h) => host === h || host.endsWith('.' + h))) {
        return { action: 'allow' };
      }
    } catch {
      // fall through to external open
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

function initAutoUpdater() {
  autoUpdater.autoDownload = false;
  autoUpdater.on('update-available', async () => {
    if (!mainWindow) return;
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'TYGOS — تحديث جديد',
      message: 'يوجد تحديث جديد متاح الآن. هل ترغب في تنزيله وتطبيقه؟',
      buttons: ['تحديث الآن', 'لاحقاً'],
      defaultId: 0,
      cancelId: 1,
    });
    if (response === 0) {
      autoUpdater.downloadUpdate();
    }
  });
  autoUpdater.on('update-downloaded', async () => {
    if (!mainWindow) return;
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'TYGOS — التحديث جاهز',
      message: 'تم تنزيل التحديث بنجاح. سيتم إعادة تشغيل التطبيق الآن.',
      buttons: ['إعادة التشغيل وتطبيق التحديث'],
      defaultId: 0,
    });
    if (response === 0) {
      autoUpdater.quitAndInstall();
    }
  });
  autoUpdater.checkForUpdates().catch(() => {});
}

app.whenReady().then(() => {
  createWindow();
  initAutoUpdater();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
