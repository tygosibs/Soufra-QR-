const { app, BrowserWindow, dialog, shell } = require('electron');
const { autoUpdater } = require('electron-updater');

const APP_URL = process.env.TYGOS_APP_URL || 'https://saas.tygos.workers.dev';
let mainWindow = null;

function getAllowedHosts() {
  const hosts = new Set(['accounts.google.com', 'nqittyufcmylatplnhki.supabase.co']);
  try {
    hosts.add(new URL(APP_URL).hostname);
  } catch {
    hosts.add('saas.tygos.workers.dev');
  }
  return Array.from(hosts);
}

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

  const allowedHosts = getAllowedHosts();
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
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

  autoUpdater.on('checking-for-update', () => {
    console.log('[TYGOS Updater] Checking for updates...');
  });

  autoUpdater.on('update-not-available', (info) => {
    console.log('[TYGOS Updater] Already up to date:', info?.version || app.getVersion());
  });

  autoUpdater.on('error', (err) => {
    // Log cleanly without breaking startup when no release artifact is published yet
    console.warn('[TYGOS Updater] Update check failed:', err?.message || err);
  });

  autoUpdater.on('update-available', async (info) => {
    if (!mainWindow) return;
    const { response } = await dialog.showMessageBox(mainWindow, {
      type: 'info',
      title: 'TYGOS — تحديث جديد',
      message: `يوجد تحديث جديد (${info?.version || 'latest'}) متاح الآن. هل ترغب في تنزيله وتطبيقه؟`,
      buttons: ['تحديث الآن', 'لاحقاً'],
      defaultId: 0,
      cancelId: 1,
    });
    if (response === 0) {
      autoUpdater.downloadUpdate().catch((err) => {
        console.warn('[TYGOS Updater] Download failed:', err?.message || err);
        if (mainWindow) {
          dialog.showMessageBox(mainWindow, {
            type: 'warning',
            title: 'TYGOS — تعذر تنزيل التحديث',
            message: 'تعذّر تنزيل التحديث حالياً. يرجى المحاولة لاحقاً.',
            buttons: ['حسناً'],
          });
        }
      });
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

  if (app.isPackaged) {
    autoUpdater.checkForUpdates().catch((err) => {
      console.warn('[TYGOS Updater] Could not reach update feed:', err?.message || err);
    });
  } else {
    console.log('[TYGOS Updater] Skipped in unpackaged dev mode.');
  }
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
