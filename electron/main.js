const {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  Tray,
  nativeImage,
  clipboard,
} = require("electron");

const path = require("path");

const {
  // Clips
  addClip,
  getClips,
  deleteClip,
  togglePin,
  clearClips,
  getClipCountByType,
  incrementCopyCount,

  // Folders
  addFolder,
  getFolder,
  getFolders,
  renameFolder,
  deleteFolder,

  // Snippets
  getSnippetsByFolder,
  incrementSnippetCopyCount,
} = require("./database");

const {
  startClipboardWatcher,
  stopClipboardWatcher,
} = require("./clipboardWatcher");

// ============================================================
// Global State
// ============================================================

let mainWindow = null;
let tray = null;
let trayRefreshInterval = null;

// ============================================================
// Utility
// ============================================================

function showMainWindow() {
  const wins = BrowserWindow.getAllWindows();

  if (wins.length === 0) {
    return createWindow();
  }

  const win = wins[0];

  if (win.isMinimized()) {
    win.restore();
  }

  win.show();
  win.focus();

  return win;
}

function truncateText(text, maxLength = 80) {
  if (!text) {
    return "";
  }

  const normalized = String(text)
    .replace(/\r?\n/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength - 1)}…`;
}

function copyToClipboard(content) {
  if (!content) {
    return;
  }

  clipboard.writeText(String(content));
}

// ============================================================
// Tray Menu
// ============================================================

function updateTrayMenu() {
  if (!tray) {
    return;
  }

  // ----------------------------------------------------------
  // History
  // ----------------------------------------------------------

  const clips = getClips().slice(0, 100);

  const historyItems = clips.map((clip) => ({
    label: truncateText(clip.content, 25),

    click: () => {
      copyToClipboard(clip.content);

      // Update copy statistics
      try {
        incrementCopyCount(clip.id);
      } catch (error) {
        console.error("Failed to update clip copy count:", error);
      }
    },
  }));

  const historyMenu = historyItems.length
    ? historyItems
    : [
        {
          label: "No clipboard history",
          enabled: false,
        },
      ];

  // ----------------------------------------------------------
  // My Snippets
  // ----------------------------------------------------------

  const folders = getFolders();

  const folderItems = folders.map((folder) => {
    const snippets = getSnippetsByFolder(folder.id).slice(0, 10);

    const snippetItems = snippets.map((snippet) => ({
      label: truncateText(snippet.title || snippet.content, 25),

      click: () => {
        copyToClipboard(snippet.content);

        // Update snippet copy statistics
        try {
          incrementSnippetCopyCount(snippet.id);
        } catch (error) {
          console.error("Failed to update snippet copy count:", error);
        }
      },
    }));

    return {
      label: `${folder.name}${folder.snippet_count ? ` (${folder.snippet_count})` : ""}`,

      submenu: snippetItems.length
        ? snippetItems
        : [
            {
              label: "No snippets",
              enabled: false,
            },
          ],
    };
  });

  const snippetsMenu = folderItems.length
    ? folderItems
    : [
        {
          label: "No folders yet",
          enabled: false,
        },
      ];

  // ----------------------------------------------------------
  // Build Tray Menu
  // ----------------------------------------------------------

  const contextMenu = Menu.buildFromTemplate([
    // Open app
    {
      label: "Open Pasteora",
      click: () => {
        const win = showMainWindow();

        if (win && !win.isDestroyed()) {
          win.focus();
        }
      },
    },

    {
      type: "separator",
    },

    // History
    {
      label: "History",
      submenu: historyMenu,
    },

    // My Snippets
    {
      label: "Snippets",
      submenu: snippetsMenu,
    },

    {
      type: "separator",
    },

    // Quit
    {
      label: "Quit Pasteora",
      role: "quit",
    },
  ]);

  tray.setContextMenu(contextMenu);
}

// ============================================================
// Create Main Window
// ============================================================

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

  mainWindow = win;

  if (!app.isPackaged) {
    win.loadURL("http://127.0.0.1:5173");
  } else {
    win.loadFile(path.join(__dirname, "../dist/index.html"));
  }

  // ----------------------------------------------------------
  // Hide instead of destroy when window is closed
  // ----------------------------------------------------------

  win.on("close", (event) => {
    if (!app.isQuitting) {
      event.preventDefault();
      win.hide();
    }
  });

  // Dev tools
  // win.webContents.openDevTools();

  return win;
}

// ============================================================
// Create Tray
// ============================================================

function createTray() {
  const iconPath = path.join(__dirname, "../assets/icon_tray.png");

  const icon = nativeImage.createFromPath(iconPath);

  tray = new Tray(icon);

  tray.setToolTip("Pasteora");

  updateTrayMenu();

  return tray;
}

// ============================================================
// IPC - Clips
// ============================================================

ipcMain.handle("clips:get", () => {
  return getClips();
});

ipcMain.handle("clips:add", (_, content, type = "text") => {
  const clip = addClip(content, type);

  updateTrayMenu();

  return clip;
});

ipcMain.handle("clips:delete", (_, id) => {
  const result = deleteClip(id);

  updateTrayMenu();

  return result;
});

ipcMain.handle("clips:toggle-pin", (_, id) => {
  const result = togglePin(id);

  updateTrayMenu();

  return result;
});

ipcMain.handle("clips:clear", () => {
  const result = clearClips();

  updateTrayMenu();

  return result;
});

ipcMain.handle("clips:type-count", () => {
  return getClipCountByType();
});

ipcMain.handle("clips:increase-copy-count", (_, id) => {
  const result = incrementCopyCount(id);

  updateTrayMenu();

  return result;
});

// ============================================================
// IPC - Folders
// ============================================================

ipcMain.handle("clips:add-folder", (_, name, description = null) => {
  const folder = addFolder(name, description);

  updateTrayMenu();

  return folder;
});

ipcMain.handle("clips:get-folder", (_, id) => {
  return getFolder(id);
});

ipcMain.handle("clips:get-folders", () => {
  return getFolders();
});

ipcMain.handle("clips:rename-folder", (_, id, newName) => {
  const folder = renameFolder(id, newName);

  updateTrayMenu();

  return folder;
});

ipcMain.handle("clips:delete-folder", (_, id) => {
  const result = deleteFolder(id);

  updateTrayMenu();

  return result;
});

// ============================================================
// IPC - Snippets
// ============================================================

ipcMain.handle("snippets:get-by-folder", (_, folderId) => {
  return getSnippetsByFolder(folderId);
});

ipcMain.handle("snippets:increase-copy-count", (_, id) => {
  const result = incrementSnippetCopyCount(id);

  updateTrayMenu();

  return result;
});

// ============================================================
// App Ready
// ============================================================

app.whenReady().then(() => {
  const win = createWindow();

  createTray();

  // Start clipboard watcher
  startClipboardWatcher(win);

  // ----------------------------------------------------------
  // Refresh tray periodically
  //
  // Clipboard history can change in the background and
  // snippets/folders can change from the React UI.
  // ----------------------------------------------------------

  trayRefreshInterval = setInterval(() => {
    updateTrayMenu();
  }, 2000);

  // macOS
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else {
      showMainWindow();
    }
  });
});

// ============================================================
// Before Quit
// ============================================================

app.on("before-quit", () => {
  app.isQuitting = true;

  stopClipboardWatcher();

  if (trayRefreshInterval) {
    clearInterval(trayRefreshInterval);
    trayRefreshInterval = null;
  }
});

// ============================================================
// Window Handling
// ============================================================

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
