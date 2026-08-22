const { app, BrowserWindow, ipcMain, Menu, Tray } = require("electron");
const path = require("path");
const { nativeImage } = require("electron/common");

const {
  addClip,
  getClips,
  deleteClip,
  togglePin,
  clearClips,
  getClipCountByType,
  incrementCopyCount,
} = require("./database");

const {
  startClipboardWatcher,
  stopClipboardWatcher,
} = require("./clipboardWatcher");

ipcMain.handle("clips:get", () => {
  return getClips();
});

ipcMain.handle("clips:add", (_, content, type) => {
  return addClip(content, type);
});

ipcMain.handle("clips:delete", (_, id) => {
  return deleteClip(id);
});

ipcMain.handle("clips:toggle-pin", (_, id) => {
  return togglePin(id);
});

ipcMain.handle("clips:clear", () => {
  return clearClips();
});

ipcMain.handle("clips:type-count", () => {
  return getClipCountByType();
});

ipcMain.handle("clips:increase-copy-count", () => {
  return incrementCopyCount();
});

// save a reference to the Tray object globally to avoid garbage collection
let tray = null;

function createWindow() {
  const logoPath = path.join(__dirname, "../assets/logo.icns");
  const logo = nativeImage.createFromPath(logoPath);

  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
    icon: logo,
  });

  if (!app.isPackaged) {
    win.loadURL("http://127.0.0.1:5173");
  } else {
    win.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  mainWindow = win;

  // Dev tools (inspect element)
  //mainWindow.webContents.openDevTools();

  return win;
}

app.whenReady().then(() => {
  const win = createWindow();
  startClipboardWatcher(win);

  const iconPath = path.join(__dirname, "../assets/icon_tray.png");
  const icon = nativeImage.createFromPath(iconPath);

  tray = new Tray(icon);
  tray.setToolTip("Tray Icon Demo");

  const contextMenu = Menu.buildFromTemplate([
    {
      label: "Open App",
      click: () => {
        const wins = BrowserWindow.getAllWindows();
        if (wins.length === 0) {
          createWindow();
        } else {
          wins[0].focus();
        }
      },
    },
    { role: "quit" },
  ]);

  tray.setContextMenu(contextMenu);
});

app.on("will-quit", () => {
  stopClipboardWatcher();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
