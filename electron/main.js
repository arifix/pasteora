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
  addFolder,
  getFolder,
  getFolders,
  renameFolder,
  deleteFolder,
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

ipcMain.handle("clips:add-folder", (_, name, description) => {
  return addFolder(name, description);
});

ipcMain.handle("clips:get-folder", (_, id) => {
  return getFolder(id);
});

ipcMain.handle("clips:get-folders", () => {
  return getFolders();
});

ipcMain.handle("clips:rename-folder", (_, id, newName) => {
  return renameFolder(id, newName);
});

ipcMain.handle("clips:delete-folder", (_, id) => {
  return deleteFolder(id);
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
  tray.setToolTip("Pasteora");

  const folders = getFolders();

  const folderItems = folders.map((folder) => ({
    label: folder.name,
    click: () => {
      const wins = BrowserWindow.getAllWindows();

      if (wins.length === 0) {
        createWindow();
      }

      const mainWin = BrowserWindow.getAllWindows()[0];

      mainWin.show();
      mainWin.focus();

      // Tell React which folder should be opened
      mainWin.webContents.send("folders:open", folder.id);
    },
  }));

  const contextMenu = Menu.buildFromTemplate([
    {
      label: "Open Pasteora",
      click: () => {
        const wins = BrowserWindow.getAllWindows();

        if (wins.length === 0) {
          createWindow();
        } else {
          wins[0].show();
          wins[0].focus();
        }
      },
    },

    { type: "separator" },

    ...(folderItems.length
      ? [
          {
            label: "My Snippets",
            submenu: folderItems,
          },
        ]
      : [
          {
            label: "My Snippets",
            enabled: false,
          },
        ]),

    { type: "separator" },

    {
      label: "Quit Pasteora",
      role: "quit",
    },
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
