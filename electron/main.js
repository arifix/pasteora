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
const { pathToFileURL } = require("url");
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
  getRecentClips,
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
let databaseCleanupInterval = null;
const DATABASE_CLEANUP_INTERVAL_MS = 15 * 60 * 1000;
const MAX_CONTENT_BYTES = 2 * 1024 * 1024;
const MAX_CLIPBOARD_WRITE_BYTES = 32 * 1024 * 1024;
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
    const settingsPath = path.join(app.getPath("userData"), "preferences.json");
    fs.writeFileSync(
      settingsPath,
      JSON.stringify(appSettings, null, 2),
      { mode: 0o600 },
    );
    if (process.platform !== "win32") fs.chmodSync(settingsPath, 0o600);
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

function isAppUrl(value) {
  if (!value) return false;
  if (!app.isPackaged) {
    try {
      const url = new URL(value);
      return url.origin === "http://127.0.0.1:5173" && url.pathname === "/";
    } catch {
      return false;
    }
  }
  return value === pathToFileURL(path.join(__dirname, "../dist/index.html")).href;
}

function handleIpc(channel, listener) {
  ipcMain.handle(channel, (event, ...args) => {
    if (
      !mainWindow ||
      event.sender.id !== mainWindow.webContents.id ||
      event.senderFrame !== event.sender.mainFrame ||
      !isAppUrl(event.senderFrame.url)
    ) {
      throw new Error("Untrusted IPC sender");
    }
    return listener(event, ...args);
  });
}

function validateText(value, field, { optional = false, maxBytes = MAX_CONTENT_BYTES } = {}) {
  if (optional && (value === null || value === undefined)) return null;
  if (typeof value !== "string" || Buffer.byteLength(value, "utf8") > maxBytes) {
    throw new TypeError(`Invalid or oversized ${field}`);
  }
  return value;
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

  const clips = getRecentClips(100);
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
    const snippets = getSnippetsByFolder(folder.id, 10);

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
        notifyClipsChanged();
      },
    },
    { label: "Edit Snippets…", click: () => navigateToPage("snippets") },
    { label: "Preferences…", click: () => navigateToPage("preferences") },
    { type: "separator" },
    { label: "Quit Pasteora", role: "quit" },
  ]);

  tray.setContextMenu(contextMenu);
}

function notifyClipsChanged() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send("clips:changed");
  }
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
      sandbox: true,
      devTools: !app.isPackaged,
    },

    icon: logo,
  });

  mainWindow = win;

  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (event, url) => {
    if (!isAppUrl(url)) event.preventDefault();
  });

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

handleIpc("clips:get", () => {
  return getClips();
});
handleIpc("clipboard:write", (_, content) => {
  const text = validateText(content, "clipboard text", {
    maxBytes: MAX_CLIPBOARD_WRITE_BYTES,
  });
  clipboard.writeText(text);
  setClipboardSnapshot(text);
  return true;
});
handleIpc("clips:get-one", (_, id) => getClip(id));
handleIpc("clips:search", (_, query) =>
  searchClips(validateText(query, "search query", { optional: true, maxBytes: 1024 })),
);

handleIpc("clips:add", (_, content, type = "text") => {
  validateText(content, "clip content");
  const clip = addClip(content, type, appSettings.ignoreDuplicates);
  enforceClipLimit(appSettings.maxHistory);

  updateTrayMenu();

  return clip;
});

handleIpc("clips:delete", (_, id) => {
  const result = deleteClip(id);

  updateTrayMenu();

  return result;
});

handleIpc("clips:toggle-pin", (_, id) => {
  const result = togglePin(id);

  updateTrayMenu();

  return result;
});

handleIpc("clips:clear", () => {
  const result = clearClips();

  updateTrayMenu();

  return result;
});

handleIpc("clips:type-count", () => {
  return getClipCountByType();
});

handleIpc("clips:increase-copy-count", (_, id) => {
  return incrementCopyCount(id);
});
handleIpc("clips:increase-view-count", (_, id) => incrementViewCount(id));
handleIpc("clips:delete-all", () => {
  const result = deleteAllClips();
  updateTrayMenu();
  notifyClipsChanged();
  return result;
});
handleIpc("app:settings:get", () => {
  const login = getLaunchAtStartupStatus();
  return {
    ...appSettings,
    launchAtStartup: login.openAtLogin,
    loginItemStatus: login.status,
    loginAtLogin: login.openAtLogin,
  };
});
handleIpc("app:settings:set", (_, key, value) => {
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
      ? startClipboardWatcher(mainWindow, updateTrayMenu)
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

handleIpc("folders:add", (_, name, description = null) => {
  validateText(name, "folder name", { maxBytes: 512 });
  validateText(description, "folder description", { optional: true, maxBytes: 4096 });
  const folder = addFolder(name, description);

  updateTrayMenu();

  return folder;
});

handleIpc("folders:get-one", (_, id) => {
  return getFolder(id);
});

handleIpc("folders:get", () => {
  return getFolders();
});

handleIpc("folders:rename", (_, id, newName) => {
  validateText(newName, "folder name", { maxBytes: 512 });
  const folder = renameFolder(id, newName);

  updateTrayMenu();

  return folder;
});

handleIpc("folders:delete", (_, id) => {
  const result = deleteFolder(id);

  updateTrayMenu();

  return result;
});

// ============================================================
// IPC - Snippets
// ============================================================

handleIpc("folders:update-description", (_, id, description) =>
  updateFolderDescription(
    id,
    validateText(description, "folder description", { optional: true, maxBytes: 4096 }),
  ),
);
handleIpc("folders:update-order", (_, id, order) => {
  const result = updateFolderOrder(id, order);
  updateTrayMenu();
  return result;
});
handleIpc("snippets:add", (_, folderId, title, content, type) => {
  validateText(title, "snippet title", { maxBytes: 512 });
  validateText(content, "snippet content");
  const result = addSnippet(folderId, title, content, type);
  updateTrayMenu();
  return result;
});
handleIpc("snippets:get-one", (_, id) => getSnippet(id));
handleIpc("snippets:get-all", () => getAllSnippets());
handleIpc("snippets:search", (_, query, folderId) =>
  searchSnippets(
    validateText(query, "search query", { optional: true, maxBytes: 1024 }),
    folderId,
  ),
);
handleIpc("snippets:update", (_, id, title, content, type) => {
  validateText(title, "snippet title", { maxBytes: 512 });
  validateText(content, "snippet content");
  const result = updateSnippet(id, title, content, type);
  updateTrayMenu();
  return result;
});
handleIpc("snippets:delete", (_, id) => {
  const result = deleteSnippet(id);
  updateTrayMenu();
  return result;
});
handleIpc("snippets:increase-view-count", (_, id) =>
  incrementSnippetViewCount(id),
);
handleIpc("snippets:update-order", (_, id, order) => {
  const result = updateSnippetOrder(id, order);
  updateTrayMenu();
  return result;
});
handleIpc("snippets:save-clip", (_, clipId, folderId, title) => {
  const result = saveClipAsSnippet(clipId, folderId, title);
  updateTrayMenu();
  return result;
});

handleIpc("snippets:get-by-folder", (_, folderId) => {
  return getSnippetsByFolder(folderId);
});

handleIpc("snippets:increase-copy-count", (_, id) => {
  return incrementSnippetCopyCount(id);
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
  if (appSettings.clipboardMonitoring) startClipboardWatcher(win, updateTrayMenu);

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
