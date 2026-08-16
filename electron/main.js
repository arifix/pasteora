const { app, BrowserWindow, ipcMain, Menu, Tray } = require("electron");
const path = require("path");
const { nativeImage } = require("electron/common");

const {
  addClip,
  getClips,
  deleteClip,
  togglePin,
  clearClips,
} = require("./database");

const {
  startClipboardWatcher,
  stopClipboardWatcher,
} = require("./clipboardWatcher");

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
  //mainWindow.webContents.openDevTools();

  return win;
}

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

app.whenReady().then(() => {
  const win = createWindow();

  startClipboardWatcher(win);

  const red = nativeImage.createFromDataURL(
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAACTSURBVHgBpZKBCYAgEEV/TeAIjuIIbdQIuUGt0CS1gW1iZ2jIVaTnhw+Cvs8/OYDJA4Y8kR3ZR2/kmazxJbpUEfQ/Dm/UG7wVwHkjlQdMFfDdJMFaACebnjJGyDWgcnZu1/lrCrl6NCoEHJBrDwEr5NrT6ko/UV8xdLAC2N49mlc5CylpYh8wCwqrvbBGLoKGvz8Bfq0QPWEUo/EAAAAASUVORK5CYII=",
  );
  const green = nativeImage.createFromDataURL(
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAACOSURBVHgBpZLRDYAgEEOrEzgCozCCGzkCbKArOIlugJvgoRAUNcLRpvGH19TkgFQWkqIohhK8UEaKwKcsOg/+WR1vX+AlA74u6q4FqgCOSzwsGHCwbKliAF89Cv89tWmOT4VaVMoVbOBrdQUz+FrD6XItzh4LzYB1HFJ9yrEkZ4l+wvcid9pTssh4UKbPd+4vED2Nd54iAAAAAElFTkSuQmCC",
  );

  const iconPath = path.join(__dirname, "../assets/tray.png");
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
    {
      label: "Set Green Icon",
      type: "checkbox",
      click: ({ checked }) => {
        checked ? tray.setImage(green) : tray.setImage(red);
      },
    },
    {
      label: "Set Title",
      type: "checkbox",
      click: ({ checked }) => {
        checked ? tray.setTitle("Title") : tray.setTitle("");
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
