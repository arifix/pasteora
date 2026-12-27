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
  screen,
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
  getClipForCopy,
  getClipImage,
  getClipThumbnail,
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
  setCaptureImages,
  setExcludedApps,
  setMaxHistory,
  rememberClipboard,
  detectType,
} = require("./clipboardWatcher");

const {
  createDeviceId,
  getDeviceName,
  isDeviceId,
  dateStamp,
} = require("./cloudBackup");

const folderBackup = require("./folderBackup");
const { parseClipyXml, buildClipyXml } = require("./clipySnippets");
const { iconForClip, pruneIcons } = require("./menuIcons");

// ============================================================
// Global State
// ============================================================

const IS_MAC = process.platform === "darwin";
let mainWindow = null;
let tray = null;
let databaseCleanupInterval = null;
let backupTimer = null;
let lastBackupError = "";
const DATABASE_CLEANUP_INTERVAL_MS = 15 * 60 * 1000;
// Snapshots are once per calendar day; checking hourly is enough to catch the
// day rolling over and to cover a computer that was asleep at midnight.
const BACKUP_CHECK_MS = 60 * 60 * 1000;
const MAX_CONTENT_BYTES = 2 * 1024 * 1024;
const MAX_IMPORT_FILE_BYTES = 256 * 1024 * 1024;
const MAX_CLIPY_FILE_BYTES = 64 * 1024 * 1024;
const MAX_EXCLUDED_APPS = 100;

// Shortcuts offered for each of the three hotkeys. Command+Control only
// exists on macOS; elsewhere Control+Alt takes its place.
const SHORTCUT_OPTIONS = [
  "",
  "CommandOrControl+Shift+V",
  "CommandOrControl+Alt+V",
  "CommandOrControl+Shift+Space",
  ...(IS_MAC
    ? ["Command+Control+V", "Command+Control+B"]
    : ["Control+Alt+V", "Control+Alt+B"]),
  "CommandOrControl+Shift+B",
  "CommandOrControl+Alt+B",
];
const SHORTCUT_KEYS = ["globalShortcut", "historyMenuShortcut", "snippetsMenuShortcut"];
const NUMBER_OPTIONS = {
  menuInlineItems: [0, 5, 10, 15, 20],
  menuFolderSize: [5, 10, 15, 20, 25, 30],
  menuHistorySize: [20, 50, 100, 200, 300],
  menuTitleLength: [20, 30, 40, 50, 60, 80],
  historyRetentionDays: [0, 1, 7, 30, 90],
};

const DEFAULT_SETTINGS = {
  launchAtStartup: false,
  showTray: true,
  clipboardMonitoring: true,
  ignoreDuplicates: true,
  skipSensitive: true,
  captureImages: true,
  maxHistory: 500,
  historyRetentionDays: 0,
  // Opens the Pasteora window with the search box focused.
  globalShortcut: "CommandOrControl+Shift+V",
  // Clipy-style pop-up menus (same defaults as Clipy where available).
  historyMenuShortcut: IS_MAC ? "Command+Control+V" : "",
  snippetsMenuShortcut: "CommandOrControl+Shift+B",
  pasteAfterSelect: true,
  menuInlineItems: 0,
  menuFolderSize: 10,
  menuHistorySize: 100,
  menuTitleLength: 40,
  menuNumbered: true,
  menuShowIcons: true,
  appearance: "system",
  copyOnClick: false,
  notifications: true,
  excludedApps: [],
  folderBackup: false,
  backupFolder: "",
  backupLastAt: "",
  deviceId: "",
};
// Set only by the main process: the folder comes from a native folder picker
// and excluded apps from a native file picker, never from renderer input.
const MAIN_ONLY_SETTINGS = new Set(["backupFolder", "backupLastAt", "deviceId", "excludedApps"]);
let appSettings = { ...DEFAULT_SETTINGS };

// Settings arrive from the renderer and from preferences.json on disk. Coerce
// each one to its supported type and range instead of trusting either source.
function normalizeSetting(key, value) {
  if (Object.hasOwn(NUMBER_OPTIONS, key)) {
    const number = Number(value);
    if (NUMBER_OPTIONS[key].includes(number)) return number;
    throw new TypeError(`Invalid value for preference: ${key}`);
  }
  switch (key) {
    case "maxHistory":
      return Math.max(100, Math.min(5000, Math.round(Number(value) || 500)));
    case "appearance": {
      const appearance = String(value).toLowerCase();
      if (["system", "light", "dark"].includes(appearance)) return appearance;
      throw new TypeError("Invalid appearance");
    }
    case "globalShortcut":
    case "historyMenuShortcut":
    case "snippetsMenuShortcut":
      if (SHORTCUT_OPTIONS.includes(value)) return value;
      throw new TypeError("Invalid shortcut");
    case "backupLastAt":
      if (value === "" || (typeof value === "string" && !Number.isNaN(Date.parse(value))))
        return value;
      throw new TypeError("Invalid backup date");
    case "backupFolder":
      if (value === "" || (typeof value === "string" && path.isAbsolute(value))) return value;
      throw new TypeError("Invalid backup folder");
    case "deviceId":
      if (value === "" || isDeviceId(value)) return value;
      throw new TypeError("Invalid device ID");
    case "excludedApps":
      if (!Array.isArray(value)) throw new TypeError("Invalid excluded apps");
      return value
        .filter(
          (entry) =>
            typeof entry?.bundleId === "string" &&
            /^[\w.-]{1,255}$/.test(entry.bundleId) &&
            typeof entry?.name === "string",
        )
        .slice(0, MAX_EXCLUDED_APPS)
        .map((entry) => ({ bundleId: entry.bundleId, name: entry.name.slice(0, 120) }));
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
  // Two hotkeys must not share an accelerator; keep the first one.
  const used = new Set();
  for (const key of SHORTCUT_KEYS) {
    if (appSettings[key] && used.has(appSettings[key])) appSettings[key] = "";
    if (appSettings[key]) used.add(appSettings[key]);
  }
  // The device ID is derived once and then kept, so it stays stable even if
  // macOS later reports a different (private) network address.
  if (!appSettings.deviceId) appSettings.deviceId = createDeviceId();
  if (!appSettings.backupFolder) appSettings.folderBackup = false;
  saveSettings();

  // Release 1.1 signed in to Google Drive with OAuth; that is gone, so remove
  // its stored tokens.
  try {
    fs.rmSync(path.join(app.getPath("userData"), "google-tokens.bin"), { force: true });
  } catch {
    /* Nothing to remove. */
  }

  nativeTheme.themeSource = appSettings.appearance;
  setIgnoreDuplicates(appSettings.ignoreDuplicates);
  setSkipSensitive(appSettings.skipSensitive);
  setCaptureImages(appSettings.captureImages);
  setExcludedApps(appSettings.excludedApps);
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
    globalShortcutActive: Boolean(registeredShortcuts.globalShortcut),
    shortcutActive: Object.fromEntries(
      SHORTCUT_KEYS.map((key) => [key, Boolean(registeredShortcuts[key])]),
    ),
    shortcutOptions: SHORTCUT_OPTIONS,
    deviceName: getDeviceName(),
    backupProvider: folderBackup.providerForFolder(appSettings.backupFolder),
    backupError: lastBackupError,
  };
}

function notifySettingsChanged() {
  sendToRenderer("settings:changed", getPublicSettings());
}

// ============================================================
// Folder Backup
// ============================================================

// Writes today's snapshot into the chosen synced folder. The folder's sync
// app (Google Drive, Dropbox, ...) uploads it.
function runBackup() {
  let result;
  try {
    result = folderBackup.writeSnapshot(
      appSettings.backupFolder,
      appSettings.deviceId,
      getDeviceName(),
      exportBackup(),
    );
  } catch (error) {
    lastBackupError = error.message;
    notifySettingsChanged();
    throw error;
  }
  lastBackupError = "";
  appSettings.backupLastAt = new Date().toISOString();
  saveSettings();
  notifySettingsChanged();
  return result;
}

// Runs at most once per calendar day: today's snapshot is skipped if it was
// already written (for example after a restart later the same day).
function runScheduledBackup() {
  if (!appSettings.folderBackup || !appSettings.backupFolder) return;
  const last = appSettings.backupLastAt;
  if (last && dateStamp(new Date(Date.parse(last))) === dateStamp()) return;
  try {
    runBackup();
  } catch (error) {
    console.error("Scheduled backup failed:", error.message);
  }
}

// ============================================================
// Launch at Login
// ============================================================

function escapePlist(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function configureLaunchAtStartup(enabled) {
  if (IS_MAC && app.isPackaged) {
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
  if (IS_MAC && app.isPackaged) {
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
// IPC Helpers
// ============================================================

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

function copyText(content) {
  if (!content) return false;
  clipboard.writeText(String(content));
  rememberClipboard();
  return true;
}

// Put a history item back on the clipboard: its text, or its image.
function copyClip(id) {
  const clip = getClipForCopy(id);
  if (!clip) return false;
  if (clip.type === "image") {
    const image = clip.image ? nativeImage.createFromBuffer(clip.image) : null;
    if (!image || image.isEmpty()) return false;
    clipboard.writeImage(image);
    rememberClipboard();
    return true;
  }
  return copyText(clip.content);
}

// Send Command+V to the frontmost app (macOS only). Returns whether a paste
// was attempted.
function sendPasteKeystroke() {
  if (!IS_MAC) return false;
  execFile(
    "osascript",
    [
      "-e",
      'delay 0.15\ntell application "System Events" to keystroke "v" using {command down}',
    ],
    (error) => {
      if (error) {
        console.warn(
          "Could not paste. Allow Pasteora (or osascript) under System Settings > Privacy & Security > Accessibility.",
          error.message,
        );
      }
    },
  );
  return true;
}

// Hide Pasteora so the previously active app gets focus back, then paste
// there. Outside macOS the window is hidden so the user can paste.
function pasteIntoPreviousApp() {
  if (IS_MAC) app.hide();
  else if (mainWindow && !mainWindow.isDestroyed()) mainWindow.hide();
  return sendPasteKeystroke();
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

function notifySnippetsChanged() {
  sendToRenderer("snippets:changed");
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

function toDataUrl(png) {
  return png?.length ? `data:image/png;base64,${png.toString("base64")}` : null;
}

// ============================================================
// Global Shortcuts
// ============================================================

let registeredShortcuts = {}; // setting key -> registered accelerator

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

const SHORTCUT_HANDLERS = {
  globalShortcut: toggleFromShortcut,
  historyMenuShortcut: () => popUpMenu("history"),
  snippetsMenuShortcut: () => popUpMenu("snippets"),
};

// (Re)register every hotkey; returns the setting keys that failed.
function applyShortcuts() {
  for (const accelerator of Object.values(registeredShortcuts)) {
    globalShortcut.unregister(accelerator);
  }
  registeredShortcuts = {};
  const failed = [];
  for (const key of SHORTCUT_KEYS) {
    const accelerator = appSettings[key];
    if (!accelerator) continue;
    try {
      if (globalShortcut.register(accelerator, SHORTCUT_HANDLERS[key])) {
        registeredShortcuts[key] = accelerator;
        continue;
      }
    } catch (error) {
      console.error("Could not register global shortcut:", error);
    }
    failed.push(key);
  }
  return failed;
}

// ============================================================
// Menus (tray and pop-up)
// ============================================================

// A history or snippet row. Numbered menus get 1–9, 0 as key equivalents so
// an item can be picked by typing its number while the menu is open.
function menuEntry({ label, number, position, icon, toolTip, click }) {
  const numbered = appSettings.menuNumbered;
  return {
    label: `${numbered ? `${number}. ` : ""}${label}`,
    ...(numbered && position < 10
      ? { accelerator: String((position + 1) % 10), registerAccelerator: false }
      : {}),
    ...(icon ? { icon } : {}),
    ...(toolTip && IS_MAC ? { toolTip } : {}),
    click,
  };
}

// Selecting an item copies it and, with "Paste after selecting", pastes into
// the active app. Hold Shift to do the opposite of that setting for one item,
// or Option (Alt) to delete the item from history instead.
function onMenuClipClick(id, event) {
  if (event?.altKey) {
    try {
      deleteClip(id);
      checkpoint();
    } catch (error) {
      console.error("Could not delete clip:", error);
    }
    updateTrayMenu();
    notifyClipsChanged();
    return;
  }
  if (!copyClip(id)) return;
  if (appSettings.pasteAfterSelect !== Boolean(event?.shiftKey)) sendPasteKeystroke();
  try {
    incrementCopyCount(id);
  } catch (error) {
    console.error("Failed to update clip copy count:", error);
  }
  updateTrayMenu();
  notifyClipsChanged();
}

function onMenuSnippetClick(snippet, event) {
  if (!copyText(snippet.content)) return;
  if (appSettings.pasteAfterSelect !== Boolean(event?.shiftKey)) sendPasteKeystroke();
  try {
    incrementSnippetCopyCount(snippet.id);
  } catch (error) {
    console.error("Failed to update snippet copy count:", error);
  }
}

function clipMenuItem(clip, number, position) {
  const label = `${clip.is_pinned ? "📌 " : ""}${truncateText(clip.content, appSettings.menuTitleLength)}`;
  return menuEntry({
    label,
    number,
    position,
    icon: appSettings.menuShowIcons ? iconForClip(clip) : undefined,
    toolTip: clip.type === "image" ? undefined : clip.content.slice(0, 300),
    click: (_item, _window, event) => onMenuClipClick(clip.id, event),
  });
}

function buildHistoryItems() {
  const clips = getRecentClips(appSettings.menuHistorySize);
  pruneIcons(clips);
  if (!clips.length) return [{ label: "No clipboard history", enabled: false }];

  const inline = clips.slice(0, appSettings.menuInlineItems);
  const items = inline.map((clip, index) => clipMenuItem(clip, index + 1, index));
  const size = appSettings.menuFolderSize;
  for (let offset = inline.length; offset < clips.length; offset += size) {
    const group = clips.slice(offset, offset + size);
    items.push({
      label: `${offset + 1} – ${offset + group.length}`,
      submenu: group.map((clip, index) => clipMenuItem(clip, offset + index + 1, index)),
    });
  }
  return items;
}

function buildSnippetItems() {
  const folders = getFolders();
  if (!folders.length) return [{ label: "No snippet folders yet", enabled: false }];
  return folders.map((folder) => {
    const snippets = getSnippetsByFolder(folder.id, 100);
    return {
      label: `${folder.name}${folder.snippet_count ? ` (${folder.snippet_count})` : ""}`,
      submenu: snippets.length
        ? snippets.map((snippet, index) =>
            menuEntry({
              label: truncateText(snippet.title || snippet.content, appSettings.menuTitleLength),
              number: index + 1,
              position: index,
              toolTip: snippet.content.slice(0, 300),
              click: (_item, _window, event) => onMenuSnippetClick(snippet, event),
            }),
          )
        : [{ label: "No snippets", enabled: false }],
    };
  });
}

function updateTrayMenu() {
  if (!tray) {
    return;
  }

  const contextMenu = Menu.buildFromTemplate([
    { label: "Open Pasteora", click: () => navigateToPage("history") },
    { type: "separator" },
    { label: "History", enabled: false },
    ...buildHistoryItems(),
    { type: "separator" },
    { label: "Snippets", enabled: false },
    ...buildSnippetItems(),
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

function loadTrayIcon() {
  const iconPath = path.join(__dirname, "../assets/trayTemplate.png");
  const icon = nativeImage.createFromPath(iconPath);
  if (icon.isEmpty()) throw new Error(`Could not load tray icon at ${iconPath}`);
  icon.setTemplateImage(true);
  return icon;
}

// Clipy-style hotkey menus. They open from the menu bar icon, which, unlike
// a window, does not take focus from the app being pasted into.
function popUpMenu(kind) {
  if (process.platform === "linux") {
    // Linux trays cannot open a menu programmatically.
    navigateToPage(kind === "snippets" ? "snippets" : "history");
    return;
  }
  const menu = Menu.buildFromTemplate([
    { label: kind === "snippets" ? "Snippets" : "History", enabled: false },
    ...(kind === "snippets" ? buildSnippetItems() : buildHistoryItems()),
    { type: "separator" },
    { label: "Open Pasteora", click: () => navigateToPage(kind === "snippets" ? "snippets" : "history") },
  ]);
  const position = IS_MAC ? undefined : screen.getCursorScreenPoint();
  if (tray) {
    tray.popUpContextMenu(menu, position);
    return;
  }
  // With the menu bar icon hidden, show one only while the menu is open.
  const temporary = new Tray(loadTrayIcon());
  menu.once("menu-will-close", () => setTimeout(() => temporary.destroy(), 500));
  temporary.popUpContextMenu(menu, position);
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
    ...(IS_MAC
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

  // Hide instead of destroy when the window is closed.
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
  tray = new Tray(loadTrayIcon());

  tray.setToolTip("Pasteora");
  tray.on("double-click", () => showMainWindow());
  // On Windows and Linux a left click does nothing by default; the context
  // menu opens on right click.
  if (!IS_MAC) tray.on("click", () => showMainWindow());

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
handleIpc("clips:thumbnail", (_, id) => toDataUrl(getClipThumbnail(validateId(id))));
handleIpc("clips:image", (_, id) => toDataUrl(getClipImage(validateId(id))));

// Copy by ID so the renderer never has to send clipboard content back to main.
handleIpc("clips:copy", (_, id) => {
  if (!copyClip(validateId(id))) throw new Error("Clip not found");
  const clip = incrementCopyCount(id);
  updateTrayMenu();
  notifyClipsChanged();
  return clip;
});

// Copy, then paste into the app that was active before Pasteora.
handleIpc("clips:paste", (_, id) => {
  if (!copyClip(validateId(id))) throw new Error("Clip not found");
  const pasted = pasteIntoPreviousApp();
  incrementCopyCount(id);
  updateTrayMenu();
  notifyClipsChanged();
  return { pasted };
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

const MENU_SETTINGS = new Set([
  "menuInlineItems",
  "menuFolderSize",
  "menuHistorySize",
  "menuTitleLength",
  "menuNumbered",
  "menuShowIcons",
]);

handleIpc("app:settings:get", () => getPublicSettings());
handleIpc("app:settings:set", (_, key, value) => {
  if (
    typeof key !== "string" ||
    !Object.hasOwn(DEFAULT_SETTINGS, key) ||
    MAIN_ONLY_SETTINGS.has(key)
  )
    throw new Error("Unknown preference");
  if (key === "folderBackup" && value === true && !appSettings.backupFolder)
    throw new Error("Choose a backup folder first");

  const nextValue = normalizeSetting(key, value);
  if (SHORTCUT_KEYS.includes(key) && nextValue) {
    const clash = SHORTCUT_KEYS.find((other) => other !== key && appSettings[other] === nextValue);
    if (clash) throw new Error("That shortcut is already used by another Pasteora shortcut");
  }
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
  if (key === "captureImages") setCaptureImages(nextValue);
  if (key === "maxHistory") setMaxHistory(nextValue);
  if (key === "maxHistory" || key === "historyRetentionDays") runCleanup();
  if (key === "appearance") nativeTheme.themeSource = nextValue;
  if (MENU_SETTINGS.has(key)) updateTrayMenu();
  if (SHORTCUT_KEYS.includes(key) && applyShortcuts().includes(key)) {
    appSettings[key] = previousValue;
    applyShortcuts();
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
  if (key === "folderBackup" && nextValue) runScheduledBackup();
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
// IPC - Excluded applications (macOS)
// ============================================================

function readBundleId(appPath) {
  try {
    return execFileSync(
      "/usr/bin/plutil",
      ["-extract", "CFBundleIdentifier", "raw", "-o", "-", path.join(appPath, "Contents", "Info.plist")],
      { encoding: "utf8", timeout: 2000 },
    ).trim();
  } catch {
    return "";
  }
}

handleIpc("exclusions:add", async () => {
  if (!IS_MAC) throw new Error("Excluding apps is available on macOS");
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: "Exclude Applications",
    message: "Text and images copied in these apps are not saved to history.",
    defaultPath: "/Applications",
    properties: ["openFile", "multiSelections"],
    filters: [{ name: "Applications", extensions: ["app"] }],
  });
  if (canceled || !filePaths?.length) return getPublicSettings();

  const apps = [...appSettings.excludedApps];
  for (const appPath of filePaths) {
    const bundleId = readBundleId(appPath);
    if (!bundleId || apps.some((entry) => entry.bundleId === bundleId)) continue;
    apps.push({ bundleId, name: path.basename(appPath, ".app") });
  }
  appSettings.excludedApps = normalizeSetting("excludedApps", apps);
  setExcludedApps(appSettings.excludedApps);
  saveSettings();
  return getPublicSettings();
});

handleIpc("exclusions:remove", (_, bundleId) => {
  validateText(bundleId, "app", { maxBytes: 255 });
  appSettings.excludedApps = appSettings.excludedApps.filter(
    (entry) => entry.bundleId !== bundleId,
  );
  setExcludedApps(appSettings.excludedApps);
  saveSettings();
  return getPublicSettings();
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
  const result = addSnippet(
    validateId(folderId, "folder"),
    title,
    content,
    detectType(content),
  );
  updateTrayMenu();
  return result;
});

handleIpc("snippets:update", (_, id, title, content, folderId = null) => {
  validateText(title, "snippet title", { maxBytes: 512 });
  validateText(content, "snippet content");
  const result = updateSnippet(
    validateId(id),
    title,
    content,
    detectType(content),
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
  if (!snippet || !copyText(snippet.content)) throw new Error("Snippet not found");
  return incrementSnippetCopyCount(id);
});

// Clipy's snippet XML, in both directions.
handleIpc("snippets:import-clipy", async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: "Import Clipy Snippets",
    properties: ["openFile"],
    filters: [{ name: "Clipy Snippets", extensions: ["xml"] }],
  });
  if (canceled || !filePaths?.length) return { canceled: true };
  if (fs.statSync(filePaths[0]).size > MAX_CLIPY_FILE_BYTES)
    throw new Error("The snippets file is too large");

  const { folders, snippets } = parseClipyXml(fs.readFileSync(filePaths[0], "utf8"));
  const result = importBackup({
    folders,
    snippets: snippets.map((snippet) => ({ ...snippet, type: detectType(snippet.content) })),
  });
  updateTrayMenu();
  notifySnippetsChanged();
  return { canceled: false, ...result };
});

handleIpc("snippets:export-clipy", async () => {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: "Export Snippets for Clipy",
    defaultPath: path.join(app.getPath("downloads"), "snippets.xml"),
    filters: [{ name: "Clipy Snippets", extensions: ["xml"] }],
  });
  if (canceled || !filePath) return { canceled: true };
  const folders = getFolders();
  const snippets = getAllSnippets();
  fs.writeFileSync(filePath, buildClipyXml(folders, snippets), { mode: 0o600 });
  return { canceled: false, folders: folders.length, snippets: snippets.length };
});

// ============================================================
// IPC - Backup file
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
  notifySnippetsChanged();
  return { canceled: false, ...result };
});

// ============================================================
// IPC - Daily folder backup
// ============================================================

handleIpc("backup:detect", () => folderBackup.detectSyncFolders());

// The folder always comes from the native picker; the renderer can only say
// which detected sync folder to start in.
handleIpc("backup:choose-folder", async (_, startIndex = null) => {
  const detected = folderBackup.detectSyncFolders();
  const start =
    (Number.isInteger(startIndex) && detected[startIndex]?.path) ||
    appSettings.backupFolder ||
    detected[0]?.path ||
    app.getPath("home");
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: "Choose Backup Folder",
    message:
      "Choose a folder inside Google Drive, Dropbox or another synced folder. A “Pasteora Backups” folder works well.",
    buttonLabel: "Use This Folder",
    defaultPath: start,
    properties: ["openDirectory", "createDirectory", "promptToCreate"],
  });
  if (canceled || !filePaths?.length) return { canceled: true, settings: getPublicSettings() };

  const folder = filePaths[0];
  fs.mkdirSync(folder, { recursive: true });
  folderBackup.assertFolder(folder);
  appSettings.backupFolder = normalizeSetting("backupFolder", folder);
  appSettings.folderBackup = true;
  // A new folder gets today's snapshot straight away.
  appSettings.backupLastAt = "";
  saveSettings();
  let backup = null;
  try {
    backup = runBackup();
  } catch {
    /* Reported through settings.backupError. */
  }
  return { canceled: false, backup, settings: getPublicSettings() };
});

handleIpc("backup:forget-folder", () => {
  appSettings.backupFolder = "";
  appSettings.folderBackup = false;
  appSettings.backupLastAt = "";
  lastBackupError = "";
  saveSettings();
  return getPublicSettings();
});

handleIpc("backup:run", () => runBackup());

handleIpc("backup:list", () =>
  folderBackup.listSnapshots(appSettings.backupFolder, appSettings.deviceId),
);

handleIpc("backup:restore", (_, file) => {
  const data = folderBackup.readSnapshot(appSettings.backupFolder, file);
  const result = importBackup(data);
  runCleanup();
  updateTrayMenu();
  notifyClipsChanged();
  notifySnippetsChanged();
  return result;
});

handleIpc("backup:open-folder", async () => {
  folderBackup.assertFolder(appSettings.backupFolder);
  const error = await shell.openPath(appSettings.backupFolder);
  if (error) throw new Error(error);
  return true;
});

// ============================================================
// Application Menu
// ============================================================

// Replaces Electron's default menu: adds Preferences (⌘,) and keeps the Edit
// menu so copy, paste and undo work in text fields. Reload and developer
// tools are offered only in development.
function createAppMenu() {
  const preferences = {
    label: IS_MAC ? "Settings…" : "Preferences…",
    accelerator: "CommandOrControl+,",
    click: () => navigateToPage("preferences"),
  };
  const template = [
    ...(IS_MAC
      ? [
          {
            label: app.name,
            submenu: [
              { role: "about" },
              { type: "separator" },
              preferences,
              { type: "separator" },
              { role: "services" },
              { type: "separator" },
              { role: "hide" },
              { role: "hideOthers" },
              { role: "unhide" },
              { type: "separator" },
              { role: "quit" },
            ],
          },
        ]
      : [{ label: "File", submenu: [preferences, { type: "separator" }, { role: "quit" }] }]),
    { role: "editMenu" },
    {
      label: "View",
      submenu: [
        ...(app.isPackaged
          ? []
          : [{ role: "reload" }, { role: "toggleDevTools" }, { type: "separator" }]),
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    { role: "windowMenu" },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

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

  createAppMenu();
  loadSettings();
  databaseCleanupInterval = setInterval(runCleanup, DATABASE_CLEANUP_INTERVAL_MS);
  backupTimer = setInterval(runScheduledBackup, BACKUP_CHECK_MS);
  runScheduledBackup();
  try {
    if (appSettings.launchAtStartup && !(IS_MAC && app.isPackaged))
      configureLaunchAtStartup(true);
  } catch (error) {
    console.error("Could not configure launch at startup:", error);
  }
  let wasOpenedAtLogin = false;
  if (IS_MAC) {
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

  applyShortcuts();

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
  if (backupTimer) {
    clearInterval(backupTimer);
    backupTimer = null;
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
