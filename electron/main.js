const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");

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

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (!app.isPackaged) {
    win.loadURL("http://127.0.0.1:5173");
  } else {
    win.loadFile(path.join(__dirname, "../dist/index.html"));
  }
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
  createWindow();
  startClipboardWatcher();
});

app.on("will-quit", () => {
  stopClipboardWatcher();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
