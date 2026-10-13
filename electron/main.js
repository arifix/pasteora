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
const fs = require("fs");
const { execFile, execFileSync } = require("child_process");
const hasAppLock = app.requestSingleInstanceLock();

if (!hasAppLock) {
  app.quit();
} else {
  app.on("second-instance", (_event, commandLine) => {
    if (!commandLine.includes("--pasteora-startup-hidden")) showMainWindow();
  });
}

const {
  // Clips
  addClip,
  getClips,
  getClip,
  deleteClip,
  deleteAllClips,
  enforceClipLimit,
  cleanupDatabase,
  togglePin,
  clearClips,
  getClipCountByType,
  incrementCopyCount,
  incrementViewCount,
  searchClips,

  // Folders
  addFolder,
  getFolder,
  getFolders,
  renameFolder,
  deleteFolder,

  // Snippets
  getSnippetsByFolder,
  incrementSnippetCopyCount,
  addSnippet,
  getSnippet,
  getAllSnippets,
  searchSnippets,
  updateSnippet,
  deleteSnippet,
  incrementSnippetViewCount,
  updateSnippetOrder,
  saveClipAsSnippet,
  updateFolderDescription,
  updateFolderOrder,
} = require("./database");

const {
  startClipboardWatcher,
  stopClipboardWatcher,
  setIgnoreDuplicates,
  setMaxHistory,
  setClipboardSnapshot,
} = require("./clipboardWatcher");

// ============================================================
// Global State
// ============================================================

let mainWindow = null;
let tray = null;
let trayRefreshInterval = null;
let databaseCleanupInterval = null;
const DATABASE_CLEANUP_INTERVAL_MS = 15 * 60 * 1000;
const DEFAULT_SETTINGS = {
  launchAtStartup: false,
  showTray: true,
  clipboardMonitoring: true,
  ignoreDuplicates: true,
  maxHistory: 500,
};
let appSettings = { ...DEFAULT_SETTINGS };

function saveSettings() {
  try {
    fs.writeFileSync(
      path.join(app.getPath("userData"), "preferences.json"),
      JSON.stringify(appSettings, null, 2),
    );
  } catch (error) {
    console.error("Could not save preferences:", error);
  }
}

function loadSettings() {
  try {
    appSettings = {
      ...DEFAULT_SETTINGS,
      ...JSON.parse(
        fs.readFileSync(
          path.join(app.getPath("userData"), "preferences.json"),
          "utf8",
        ),
      ),
    };
  } catch {
    appSettings = { ...DEFAULT_SETTINGS };
  }
  setIgnoreDuplicates(appSettings.ignoreDuplicates);
  setMaxHistory(appSettings.maxHistory);
  cleanupDatabase(appSettings.maxHistory);
}

function escapePlist(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function configureLaunchAtStartup(enabled) {
  if (process.platform === "darwin" && app.isPackaged) {
    const label = "net.arif-khan.pasteora";
    const plistPath = path.join(
      app.getPath("home"),
      "Library",
      "LaunchAgents",
      `${label}.plist`,
    );
    const domain = `gui/${process.getuid()}`;
    if (enabled) {
      fs.mkdirSync(path.dirname(plistPath), { recursive: true });
      const executable = escapePlist(app.getPath("exe"));
      const plist = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict><key>Label</key><string>${label}</string><key>ProgramArguments</key><array><string>${executable}</string><string>--pasteora-startup-hidden</string></array><key>RunAtLoad</key><true/><key>KeepAlive</key><false/></dict></plist>`;
      fs.writeFileSync(plistPath, plist, { mode: 0o644 });
      execFileSync("launchctl", ["enable", `${domain}/${label}`], {
        stdio: "ignore",
      });
      try {
        execFileSync("launchctl", ["bootstrap", domain, plistPath], {
          stdio: "ignore",
        });
      } catch (error) {
        // An already-loaded job is the desired state after an app-launched change.
        try {
          execFileSync("launchctl", ["print", `${domain}/${label}`], {
            stdio: "ignore",
          });
        } catch {
          throw error;
        }
      }
      return { status: "enabled", openAtLogin: true };
    }
    try {
      execFileSync("launchctl", ["disable", `${domain}/${label}`], {
        stdio: "ignore",
      });
    } catch {
      /* Keep the preference off if no job is loaded. */
    }
    try {
      fs.unlinkSync(plistPath);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
    return { status: "not-registered", openAtLogin: false };
  }
  app.setLoginItemSettings({ openAtLogin: enabled });
  return app.getLoginItemSettings();
}

function getLaunchAtStartupStatus() {
  if (process.platform === "darwin" && app.isPackaged) {
    const plistPath = path.join(
      app.getPath("home"),
      "Library",
      "LaunchAgents",
      "net.arif-khan.pasteora.plist",
    );
    const enabled = fs.existsSync(plistPath);
    return {
      status: enabled ? "enabled" : "not-registered",
      openAtLogin: enabled,
    };
  }
  try {
    return app.getLoginItemSettings();
  } catch {
    return { status: "not-registered", openAtLogin: false };
  }
}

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
  setClipboardSnapshot(String(content));
}

function pasteFromTray(content) {
  if (!content) return;

  copyToClipboard(content);

  // The tray menu closes before this runs, returning focus to the app that
  // was active when the menu opened. Use the macOS paste shortcut there.
  if (process.platform === "darwin") {
    execFile(
      "osascript",
      [
        "-e",
        'delay 0.15\ntell application "System Events" to keystroke "v" using {command down}',
      ],
      (error) => {
        if (error) {
          console.warn(
            "Could not paste from the tray. Allow Pasteora (or osascript) under System Settings > Privacy & Security > Accessibility.",
            error.message,
          );
        }
      },
    );
  }
}

function navigateToPage(page) {
  const win = showMainWindow();
  const navigate = () => win.webContents.send("app:navigate", page);
  if (win.webContents.isLoading())
    win.webContents.once("did-finish-load", navigate);
  else navigate();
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
  const historyItems = [];
  for (let offset = 0; offset < 100; offset += 10) {
    const group = clips.slice(offset, offset + 10);
    if (!group.length) break;
    historyItems.push({
      label: `${offset + 1} - ${offset + 10}`,
      submenu: group.map((clip) => ({
        label: truncateText(clip.content, 50),
        click: () => {
          pasteFromTray(clip.content);
          try {
            incrementCopyCount(clip.id);
          } catch (error) {
            console.error("Failed to update clip copy count:", error);
          }
        },
      })),
    });
  }
  if (!historyItems.length)
    historyItems.push({ label: "No clipboard history", enabled: false });

  // ----------------------------------------------------------
  // My Snippets
  // ----------------------------------------------------------

  const folders = getFolders();

  const folderItems = folders.map((folder) => {
    const snippets = getSnippetsByFolder(folder.id).slice(0, 10);

    const snippetItems = snippets.map((snippet) => ({
      label: truncateText(snippet.title || snippet.content, 25),

      click: () => {
        pasteFromTray(snippet.content);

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

  // ----------------------------------------------------------
  // Build Tray Menu
  // ----------------------------------------------------------

  const contextMenu = Menu.buildFromTemplate([
    { label: "History", enabled: false },
    ...historyItems,
    { type: "separator" },
    { label: "Snippet", enabled: false },
    ...(folderItems.length
      ? folderItems
      : [{ label: "No folders yet", enabled: false }]),
    { type: "separator" },
    {
      label: "Clear History",
      click: () => {
        clearClips();
        updateTrayMenu();
      },
    },
    { label: "Edit Snippets…", click: () => navigateToPage("snippets") },
    { label: "Preferences…", click: () => navigateToPage("preferences") },
    { type: "separator" },
    { label: "Quit Pasteora", role: "quit" },
  ]);

  tray.setContextMenu(contextMenu);
}

// ============================================================
// Create Main Window
// ============================================================

function createWindow({ show = true } = {}) {
  const logoPath = path.join(__dirname, "../assets/icon_big.png");

  const logo = nativeImage.createFromPath(logoPath);

  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    show,

    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      devTools: !app.isPackaged,
    },

    icon: logo,
  });

  mainWindow = win;

  if (app.isPackaged) {
    win.webContents.on("before-input-event", (event, input) => {
      if (input.type !== "keyDown") return;

      const key = input.key.toLowerCase();
      const commandOrControl = input.meta || input.control;
      const devToolsShortcut =
        key === "f12" ||
        (input.control && input.shift && ["i", "j", "c"].includes(key)) ||
        (input.meta && input.alt && ["i", "j", "c"].includes(key));
      const reloadShortcut = key === "f5" || (commandOrControl && key === "r");

      if (devToolsShortcut || reloadShortcut) event.preventDefault();
    });
  }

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
  const iconPath = path.join(__dirname, "../assets/trayTemplate.png");
  const icon = nativeImage.createFromPath(iconPath);
  if (icon.isEmpty())
    throw new Error(`Could not load tray icon at ${iconPath}`);
  icon.setTemplateImage(true);

  tray = new Tray(icon);

  tray.setToolTip("Pasteora");
  tray.on("double-click", () => showMainWindow());

  updateTrayMenu();

  return tray;
}

// ============================================================
// IPC - Clips
// ============================================================

ipcMain.handle("clips:get", () => {
  return getClips();
});
ipcMain.handle("clipboard:write", (_, content) => {
  const text = String(content ?? "");
  clipboard.writeText(text);
  setClipboardSnapshot(text);
  return true;
});
ipcMain.handle("clips:get-one", (_, id) => getClip(id));
ipcMain.handle("clips:search", (_, query) => searchClips(query));

ipcMain.handle("clips:add", (_, content, type = "text") => {
  const clip = addClip(content, type, appSettings.ignoreDuplicates);
  enforceClipLimit(appSettings.maxHistory);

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
ipcMain.handle("clips:increase-view-count", (_, id) => incrementViewCount(id));
ipcMain.handle("clips:delete-all", () => deleteAllClips());
ipcMain.handle("app:settings:get", () => {
  const login = getLaunchAtStartupStatus();
  return {
    ...appSettings,
    launchAtStartup: login.openAtLogin,
    loginItemStatus: login.status,
    loginAtLogin: login.openAtLogin,
  };
});
ipcMain.handle("app:settings:set", (_, key, value) => {
  if (!Object.hasOwn(DEFAULT_SETTINGS, key))
    throw new Error("Unknown preference");

  // IPC values come from the renderer. Normalize each supported type instead
  // of allowing strings such as "false" to become truthy preferences.
  const nextValue =
    key === "maxHistory"
      ? Math.max(100, Math.min(5000, Math.round(Number(value) || 500)))
      : typeof value === "boolean"
        ? value
        : (() => {
            throw new TypeError(`Invalid value for preference: ${key}`);
          })();
  const previousValue = appSettings[key];
  appSettings[key] = nextValue;
  let loginStatus = null;
  if (key === "launchAtStartup") {
    try {
      loginStatus = configureLaunchAtStartup(appSettings.launchAtStartup);
      if (
        appSettings.launchAtStartup &&
        loginStatus.status === "requires-approval"
      ) {
        console.warn(
          "macOS requires approval for Pasteora in System Settings > General > Login Items.",
        );
      }
    } catch (error) {
      appSettings[key] = previousValue;
      throw error;
    }
  }
  if (key === "clipboardMonitoring")
    appSettings.clipboardMonitoring
      ? startClipboardWatcher(mainWindow)
      : stopClipboardWatcher();
  if (key === "ignoreDuplicates")
    setIgnoreDuplicates(appSettings.ignoreDuplicates);
  if (key === "maxHistory") {
    setMaxHistory(appSettings.maxHistory);
    cleanupDatabase(appSettings.maxHistory);
  }
  if (key === "showTray") {
    if (appSettings.showTray && !tray) createTray();
    else if (!appSettings.showTray && tray) {
      tray.destroy();
      tray = null;
    }
  }
  saveSettings();
  return {
    ...appSettings,
    loginItemStatus: loginStatus?.status ?? null,
    loginAtLogin: loginStatus?.openAtLogin ?? appSettings.launchAtStartup,
  };
});

// ============================================================
// IPC - Folders
// ============================================================

ipcMain.handle("folders:add", (_, name, description = null) => {
  const folder = addFolder(name, description);

  updateTrayMenu();

  return folder;
});

ipcMain.handle("folders:get-one", (_, id) => {
  return getFolder(id);
});

ipcMain.handle("folders:get", () => {
  return getFolders();
});

ipcMain.handle("folders:rename", (_, id, newName) => {
  const folder = renameFolder(id, newName);

  updateTrayMenu();

  return folder;
});

ipcMain.handle("folders:delete", (_, id) => {
  const result = deleteFolder(id);

  updateTrayMenu();

  return result;
});

// ============================================================
// IPC - Snippets
// ============================================================

ipcMain.handle("folders:update-description", (_, id, description) =>
  updateFolderDescription(id, description),
);
ipcMain.handle("folders:update-order", (_, id, order) =>
  updateFolderOrder(id, order),
);
ipcMain.handle("snippets:add", (_, folderId, title, content, type) =>
  addSnippet(folderId, title, content, type),
);
ipcMain.handle("snippets:get-one", (_, id) => getSnippet(id));
ipcMain.handle("snippets:get-all", () => getAllSnippets());
ipcMain.handle("snippets:search", (_, query, folderId) =>
  searchSnippets(query, folderId),
);
ipcMain.handle("snippets:update", (_, id, title, content, type) =>
  updateSnippet(id, title, content, type),
);
ipcMain.handle("snippets:delete", (_, id) => deleteSnippet(id));
ipcMain.handle("snippets:increase-view-count", (_, id) =>
  incrementSnippetViewCount(id),
);
ipcMain.handle("snippets:update-order", (_, id, order) =>
  updateSnippetOrder(id, order),
);
ipcMain.handle("snippets:save-clip", (_, clipId, folderId, title) =>
  saveClipAsSnippet(clipId, folderId, title),
);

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
  if (!hasAppLock) return;
  loadSettings();
  databaseCleanupInterval = setInterval(() => {
    try {
      cleanupDatabase(appSettings.maxHistory);
    } catch (error) {
      console.error("Could not clean up database history:", error);
    }
  }, DATABASE_CLEANUP_INTERVAL_MS);
  try {
    if (
      appSettings.launchAtStartup &&
      !(process.platform === "darwin" && app.isPackaged)
    )
      configureLaunchAtStartup(true);
  } catch (error) {
    console.error("Could not configure launch at startup:", error);
  }
  let wasOpenedAtLogin = false;
  if (process.platform === "darwin") {
    try {
      wasOpenedAtLogin = app.getLoginItemSettings().wasOpenedAtLogin;
    } catch {
      /* This can be absent for LaunchAgent starts. */
    }
  }
  const launchedAtLogin =
    wasOpenedAtLogin || process.argv.includes("--pasteora-startup-hidden");
  const win = createWindow({ show: !launchedAtLogin });

  if (appSettings.showTray) createTray();

  // Start clipboard watcher
  if (appSettings.clipboardMonitoring) startClipboardWatcher(win);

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

  if (databaseCleanupInterval) {
    clearInterval(databaseCleanupInterval);
    databaseCleanupInterval = null;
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
