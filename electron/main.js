const {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  Tray,
  nativeImage,
  nativeTheme,
  clipboard,
  session,
  shell,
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
  getClips,
  getRecentClips,
  getClip,
  getClipContent,
  deleteClip,
  deleteAllClips,
  cleanupDatabase,
  checkpoint,
  togglePin,
  clearClips,
  getClipCountByType,
  incrementCopyCount,
  incrementViewCount,
  searchClips,

  // Folders
  addFolder,
  getFolders,
  updateFolder,
  deleteFolder,

  // Snippets
  getSnippetsByFolder,
  getSnippet,
  incrementSnippetCopyCount,
  addSnippet,
  getAllSnippets,
  updateSnippet,
  deleteSnippet,

  // Backup
  exportBackup,
  importBackup,
} = require("./database");

const {
  startClipboardWatcher,
  stopClipboardWatcher,
  isClipboardWatcherRunning,
  setIgnoreDuplicates,
  setSkipSensitive,
  setMaxHistory,
  setClipboardSnapshot,
} = require("./clipboardWatcher");

const {
  createDeviceId,
  getDeviceName,
  isDeviceId,
  dateStamp,
} = require("./cloudBackup");

const googleDrive = require("./googleDrive");

// ============================================================
// Global State
// ============================================================

let mainWindow = null;
let tray = null;
let databaseCleanupInterval = null;
let registeredShortcut = null;
let cloudBackupTimer = null;
const DATABASE_CLEANUP_INTERVAL_MS = 15 * 60 * 1000;
// Snapshots are once per calendar day; checking a few times a day is enough to
// catch the day rolling over and to cover a computer that was asleep at midnight.
const CLOUD_BACKUP_CHECK_MS = 60 * 60 * 1000;
const MAX_CONTENT_BYTES = 2 * 1024 * 1024;
const MAX_IMPORT_FILE_BYTES = 256 * 1024 * 1024;
const SHORTCUT_OPTIONS = [
  "",
  "CommandOrControl+Shift+V",
  "CommandOrControl+Alt+V",
  "CommandOrControl+Shift+Space",
];
const DEFAULT_SETTINGS = {
  launchAtStartup: false,
  showTray: true,
  clipboardMonitoring: true,
  ignoreDuplicates: true,
  skipSensitive: true,
  maxHistory: 500,
  historyRetentionDays: 0,
  globalShortcut: "CommandOrControl+Shift+V",
  appearance: "system",
  copyOnClick: false,
  notifications: true,
  googleDriveBackup: false,
  googleBackupLastAt: "",
  deviceId: "",
};
// Set only by the main process: the renderer can toggle Google Drive backup on
// and off, but the backup timestamp and device ID are managed here.
const MAIN_ONLY_SETTINGS = new Set(["googleBackupLastAt", "deviceId"]);
let appSettings = { ...DEFAULT_SETTINGS };

// Settings arrive from the renderer and from preferences.json on disk. Coerce
// each one to its supported type and range instead of trusting either source.
function normalizeSetting(key, value) {
  switch (key) {
    case "maxHistory":
      return Math.max(100, Math.min(5000, Math.round(Number(value) || 500)));
    case "historyRetentionDays": {
      const days = Number(value);
      if ([0, 1, 7, 30, 90].includes(days)) return days;
      throw new TypeError("Invalid history retention");
    }
    case "appearance": {
      const appearance = String(value).toLowerCase();
      if (["system", "light", "dark"].includes(appearance)) return appearance;
      throw new TypeError("Invalid appearance");
    }
    case "globalShortcut":
      if (SHORTCUT_OPTIONS.includes(value)) return value;
      throw new TypeError("Invalid shortcut");
    case "googleBackupLastAt":
      if (value === "" || (typeof value === "string" && !Number.isNaN(Date.parse(value))))
        return value;
      throw new TypeError("Invalid backup date");
    case "deviceId":
      if (value === "" || isDeviceId(value)) return value;
      throw new TypeError("Invalid device ID");
    default:
      if (typeof value === "boolean") return value;
      throw new TypeError(`Invalid value for preference: ${key}`);
  }
}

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
  let saved = {};
  try {
    saved = JSON.parse(
      fs.readFileSync(
        path.join(app.getPath("userData"), "preferences.json"),
        "utf8",
      ),
    );
  } catch {
    saved = {};
  }
  appSettings = { ...DEFAULT_SETTINGS };
  for (const key of Object.keys(DEFAULT_SETTINGS)) {
    if (saved && Object.hasOwn(saved, key)) {
      try {
        appSettings[key] = normalizeSetting(key, saved[key]);
      } catch {
        /* Keep the default for invalid stored values. */
      }
    }
  }
  // The device ID is derived once and then kept, so it stays stable even if
  // macOS later reports a different (private) network address.
  if (!appSettings.deviceId) {
    appSettings.deviceId = createDeviceId();
    saveSettings();
  }
  nativeTheme.themeSource = appSettings.appearance;
  setIgnoreDuplicates(appSettings.ignoreDuplicates);
  setSkipSensitive(appSettings.skipSensitive);
  setMaxHistory(appSettings.maxHistory);
  runCleanup();
}

function runCleanup() {
  try {
    if (cleanupDatabase(appSettings.maxHistory, appSettings.historyRetentionDays)) {
      updateTrayMenu();
      notifyClipsChanged();
    }
  } catch (error) {
    console.error("Could not clean up database history:", error);
  }
}

function getPublicSettings() {
  const login = getLaunchAtStartupStatus();
  return {
    ...appSettings,
    launchAtStartup: login.openAtLogin,
    loginItemStatus: login.status,
    loginAtLogin: login.openAtLogin,
    globalShortcutActive: Boolean(registeredShortcut),
    deviceName: getDeviceName(),
  };
}

// ============================================================
// Cloud Backup
// ============================================================

// Writes this device's backup into the chosen synced folder. Scheduled runs
// skip the write when nothing changed since the last backup.
async function runCloudBackup() {
  const result = await googleDrive.uploadSnapshot(
    appSettings.deviceId,
    getDeviceName(),
    exportBackup(),
  );
  appSettings.googleBackupLastAt = new Date().toISOString();
  saveSettings();
  notifySettingsChanged();
  return result;
}

// Runs at most once per calendar day: today's snapshot is skipped if it was
// already uploaded (for example after a restart later the same day).
async function runScheduledCloudBackup() {
  if (!appSettings.googleDriveBackup || !googleDrive.getStatus().connected) return;
  const last = appSettings.googleBackupLastAt;
  if (last && dateStamp(new Date(Date.parse(last))) === dateStamp()) return;
  try {
    await runCloudBackup();
  } catch (error) {
    console.error("Scheduled cloud backup failed:", error);
  }
}

function notifySettingsChanged() {
  sendToRenderer("settings:changed", getPublicSettings());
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

// Record IDs are UUIDs generated by the database module.
function validateId(value, field = "id") {
  if (typeof value !== "string" || !/^[A-Za-z0-9-]{1,64}$/.test(value)) {
    throw new TypeError(`Invalid ${field}`);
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

function sendToRenderer(channel, ...args) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, ...args);
  }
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
    return false;
  }

  clipboard.writeText(String(content));
  setClipboardSnapshot(String(content));
  return true;
}

function pasteFromTray(content) {
  if (!copyToClipboard(content)) return;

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

function notifyClipsChanged() {
  sendToRenderer("clips:changed");
}

function onClipCaptured(clip) {
  updateTrayMenu();
  if (clip.isNew) sendToRenderer("clipboard:new");
  notifyClipsChanged();
}

function setClipboardMonitoring(enabled) {
  appSettings.clipboardMonitoring = enabled;
  if (enabled) startClipboardWatcher(onClipCaptured);
  else stopClipboardWatcher();
}

// ============================================================
// Global Shortcut
// ============================================================

function toggleFromShortcut() {
  if (mainWindow && mainWindow.isVisible() && mainWindow.isFocused()) {
    mainWindow.hide();
    return;
  }
  const win = showMainWindow();
  const focusSearch = () => win.webContents.send("app:focus-search");
  if (win.webContents.isLoading())
    win.webContents.once("did-finish-load", focusSearch);
  else focusSearch();
}

function applyGlobalShortcut() {
  if (registeredShortcut) {
    globalShortcut.unregister(registeredShortcut);
    registeredShortcut = null;
  }
  const accelerator = appSettings.globalShortcut;
  if (!accelerator) return true;
  try {
    if (globalShortcut.register(accelerator, toggleFromShortcut)) {
      registeredShortcut = accelerator;
      return true;
    }
  } catch (error) {
    console.error("Could not register global shortcut:", error);
  }
  return false;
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
      label: `${offset + 1} - ${offset + group.length}`,
      submenu: group.map((clip) => ({
        label: `${clip.is_pinned ? "📌 " : ""}${truncateText(clip.content, 50)}`,
        click: () => {
          // Tray rows only carry a preview; paste the full stored content.
          pasteFromTray(getClipContent(clip.id));
          try {
            incrementCopyCount(clip.id);
            notifyClipsChanged();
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
    { label: "Open Pasteora", click: () => navigateToPage("history") },
    { type: "separator" },
    { label: "History", enabled: false },
    ...historyItems,
    { type: "separator" },
    { label: "Snippets", enabled: false },
    ...(folderItems.length
      ? folderItems
      : [{ label: "No folders yet", enabled: false }]),
    { type: "separator" },
    {
      label: "Pause Clipboard Monitoring",
      type: "checkbox",
      checked: !appSettings.clipboardMonitoring,
      click: (item) => {
        setClipboardMonitoring(!item.checked);
        saveSettings();
        updateTrayMenu();
        notifySettingsChanged();
      },
    },
    {
      label: "Clear History…",
      click: async () => {
        const { response } = await dialog.showMessageBox({
          type: "warning",
          buttons: ["Clear History", "Cancel"],
          defaultId: 1,
          cancelId: 1,
          message: "Clear clipboard history?",
          detail: "All unpinned items will be permanently removed. Pinned items are kept.",
        });
        if (response !== 0) return;
        clearClips();
        checkpoint();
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

// ============================================================
// Create Main Window
// ============================================================

function createWindow({ show = true } = {}) {
  const logoPath = path.join(__dirname, "../assets/icon_big.png");

  const logo = nativeImage.createFromPath(logoPath);

  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    show,
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#0b1120" : "#f7f8fa",
    ...(process.platform === "darwin"
      ? { titleBarStyle: "hiddenInset", trafficLightPosition: { x: 18, y: 18 } }
      : {}),

    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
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

handleIpc("clips:get", () => getClips());
handleIpc("clips:get-one", (_, id) => getClip(validateId(id)));
handleIpc("clips:search", (_, query) =>
  searchClips(validateText(query, "search query", { optional: true, maxBytes: 1024 })),
);

// Copy by ID so the renderer never has to send clipboard text back to main.
handleIpc("clips:copy", (_, id) => {
  const content = getClipContent(validateId(id));
  if (!copyToClipboard(content)) throw new Error("Clip not found");
  const clip = incrementCopyCount(id);
  updateTrayMenu();
  notifyClipsChanged();
  return clip;
});

handleIpc("clips:delete", (_, id) => {
  const result = deleteClip(validateId(id));
  updateTrayMenu();
  notifyClipsChanged();
  return result.changes > 0;
});

handleIpc("clips:toggle-pin", (_, id) => {
  const result = togglePin(validateId(id));
  updateTrayMenu();
  notifyClipsChanged();
  return result;
});

handleIpc("clips:clear", () => {
  const result = clearClips();
  checkpoint();
  updateTrayMenu();
  notifyClipsChanged();
  return result.changes;
});

handleIpc("clips:delete-all", () => {
  const result = deleteAllClips();
  checkpoint();
  updateTrayMenu();
  notifyClipsChanged();
  return result.changes;
});

handleIpc("clips:type-count", () => getClipCountByType());
handleIpc("clips:increase-view-count", (_, id) => incrementViewCount(validateId(id)));

// ============================================================
// IPC - Settings
// ============================================================

handleIpc("app:settings:get", () => getPublicSettings());
handleIpc("app:settings:set", (_, key, value) => {
  if (
    typeof key !== "string" ||
    !Object.hasOwn(DEFAULT_SETTINGS, key) ||
    MAIN_ONLY_SETTINGS.has(key)
  )
    throw new Error("Unknown preference");
  if (
    key === "googleDriveBackup" &&
    value === true &&
    !googleDrive.getStatus().connected
  )
    throw new Error("Connect your Google account first");

  const nextValue = normalizeSetting(key, value);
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
  if (key === "clipboardMonitoring") {
    setClipboardMonitoring(nextValue);
    updateTrayMenu();
  }
  if (key === "ignoreDuplicates") setIgnoreDuplicates(nextValue);
  if (key === "skipSensitive") setSkipSensitive(nextValue);
  if (key === "maxHistory") setMaxHistory(nextValue);
  if (key === "maxHistory" || key === "historyRetentionDays") runCleanup();
  if (key === "appearance") nativeTheme.themeSource = nextValue;
  if (key === "globalShortcut" && !applyGlobalShortcut()) {
    appSettings[key] = previousValue;
    applyGlobalShortcut();
    throw new Error("The shortcut is already used by another app");
  }
  if (key === "showTray") {
    if (appSettings.showTray && !tray) createTray();
    else if (!appSettings.showTray && tray) {
      tray.destroy();
      tray = null;
    }
  }
  saveSettings();
  if (key === "googleDriveBackup" && nextValue) {
    runCloudBackup().catch((error) =>
      console.error("Cloud backup failed:", error),
    );
  }
  return {
    ...getPublicSettings(),
    loginItemStatus: loginStatus?.status ?? getLaunchAtStartupStatus().status,
  };
});

// Only web links can be opened; other schemes (file:, custom app handlers)
// could launch local programs.
handleIpc("app:open-external", (_, value) => {
  const url = new URL(validateText(value, "URL", { maxBytes: 4096 }).trim());
  if (!["http:", "https:"].includes(url.protocol)) throw new Error("Unsupported link");
  return shell.openExternal(url.href);
});

// ============================================================
// IPC - Folders
// ============================================================

handleIpc("folders:get", () => getFolders());

handleIpc("folders:add", (_, name, description = null) => {
  validateText(name, "folder name", { maxBytes: 512 });
  validateText(description, "folder description", { optional: true, maxBytes: 4096 });
  const folder = addFolder(name, description);
  updateTrayMenu();
  return folder;
});

handleIpc("folders:update", (_, id, name, description = null) => {
  validateText(name, "folder name", { maxBytes: 512 });
  validateText(description, "folder description", { optional: true, maxBytes: 4096 });
  const folder = updateFolder(validateId(id), name, description);
  updateTrayMenu();
  return folder;
});

handleIpc("folders:delete", (_, id) => {
  const result = deleteFolder(validateId(id));
  updateTrayMenu();
  return result;
});

// ============================================================
// IPC - Snippets
// ============================================================

handleIpc("snippets:get-all", () => getAllSnippets());

handleIpc("snippets:add", (_, folderId, title, content) => {
  validateText(title, "snippet title", { maxBytes: 512 });
  validateText(content, "snippet content");
  const result = addSnippet(validateId(folderId, "folder"), title, content, "text");
  updateTrayMenu();
  return result;
});

handleIpc("snippets:update", (_, id, title, content, folderId = null) => {
  validateText(title, "snippet title", { maxBytes: 512 });
  validateText(content, "snippet content");
  const existing = getSnippet(validateId(id));
  const result = updateSnippet(
    id,
    title,
    content,
    existing?.type,
    folderId === null ? null : validateId(folderId, "folder"),
  );
  updateTrayMenu();
  return result;
});

handleIpc("snippets:delete", (_, id) => {
  const result = deleteSnippet(validateId(id));
  updateTrayMenu();
  return result;
});

handleIpc("snippets:copy", (_, id) => {
  const snippet = getSnippet(validateId(id));
  if (!snippet || !copyToClipboard(snippet.content)) throw new Error("Snippet not found");
  return incrementSnippetCopyCount(id);
});

// ============================================================
// IPC - Backup
// ============================================================

handleIpc("data:export", async () => {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: "Export Pasteora Backup",
    defaultPath: path.join(
      app.getPath("downloads"),
      `pasteora-backup-${new Date().toISOString().slice(0, 10)}.json`,
    ),
    filters: [{ name: "Pasteora Backup", extensions: ["json"] }],
  });
  if (canceled || !filePath) return { canceled: true };

  const backup = exportBackup();
  // The backup holds readable clipboard text; keep it private to this user.
  fs.writeFileSync(filePath, JSON.stringify(backup, null, 2), { mode: 0o600 });
  if (process.platform !== "win32") fs.chmodSync(filePath, 0o600);
  return {
    canceled: false,
    clips: backup.clips.length,
    folders: backup.folders.length,
    snippets: backup.snippets.length,
  };
});

handleIpc("data:import", async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: "Import Pasteora Backup",
    properties: ["openFile"],
    filters: [{ name: "Pasteora Backup", extensions: ["json"] }],
  });
  if (canceled || !filePaths?.length) return { canceled: true };

  const filePath = filePaths[0];
  if (fs.statSync(filePath).size > MAX_IMPORT_FILE_BYTES)
    throw new Error("The backup file is too large");

  let data;
  try {
    data = JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    throw new Error("The file is not valid JSON");
  }
  const result = importBackup(data);
  runCleanup();
  updateTrayMenu();
  notifyClipsChanged();
  return { canceled: false, ...result };
});

// ============================================================
// IPC - Cloud Backup (Google Drive)
// ============================================================

handleIpc("backup:status", () => ({
  configured: googleDrive.isConfigured(),
  ...googleDrive.getStatus(),
}));

handleIpc("backup:connect", async () => {
  const result = await googleDrive.connect();
  notifySettingsChanged();
  return result;
});

handleIpc("backup:disconnect", () => {
  googleDrive.disconnect();
  appSettings.googleDriveBackup = false;
  saveSettings();
  notifySettingsChanged();
  return { connected: false };
});

handleIpc("backup:run", () => runCloudBackup());

handleIpc("backup:list", () => googleDrive.listSnapshots(appSettings.deviceId));

handleIpc("backup:restore", async (_, fileId) => {
  const data = await googleDrive.downloadSnapshot(fileId);
  const result = importBackup(data);
  runCleanup();
  updateTrayMenu();
  notifyClipsChanged();
  return result;
});

// ============================================================
// Security Hardening
// ============================================================

app.on("web-contents-created", (_event, contents) => {
  contents.on("will-attach-webview", (event) => event.preventDefault());
  contents.setWindowOpenHandler(() => ({ action: "deny" }));
});

// ============================================================
// App Ready
// ============================================================

app.whenReady().then(() => {
  if (!hasAppLock) return;

  // The UI needs no camera, microphone, notifications, or other web permissions.
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) =>
    callback(false),
  );
  session.defaultSession.setPermissionCheckHandler(() => false);

  loadSettings();
  googleDrive.loadTokens();
  databaseCleanupInterval = setInterval(runCleanup, DATABASE_CLEANUP_INTERVAL_MS);
  cloudBackupTimer = setInterval(runScheduledCloudBackup, CLOUD_BACKUP_CHECK_MS);
  runScheduledCloudBackup();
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
  createWindow({ show: !launchedAtLogin });

  if (appSettings.showTray) createTray();

  applyGlobalShortcut();

  // Start clipboard watcher
  if (appSettings.clipboardMonitoring) setClipboardMonitoring(true);

  nativeTheme.on("updated", () => {
    if (mainWindow && !mainWindow.isDestroyed())
      mainWindow.setBackgroundColor(
        nativeTheme.shouldUseDarkColors ? "#0b1120" : "#f7f8fa",
      );
  });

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

  if (isClipboardWatcherRunning()) stopClipboardWatcher();
  globalShortcut.unregisterAll();
  checkpoint();

  if (databaseCleanupInterval) {
    clearInterval(databaseCleanupInterval);
    databaseCleanupInterval = null;
  }
  if (cloudBackupTimer) {
    clearInterval(cloudBackupTimer);
    cloudBackupTimer = null;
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
