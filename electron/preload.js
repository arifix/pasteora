const { contextBridge, ipcRenderer } = require("electron");

// Subscribe to a main-process event and return an unsubscribe function. Event
// payloads are passed through without the IpcRendererEvent object.
const subscribe = (channel) => (callback) => {
  const listener = (_, ...args) => callback(...args);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
};

contextBridge.exposeInMainWorld("pasteora", {
  platform: process.platform,

  // APP
  getSettings: () => ipcRenderer.invoke("app:settings:get"),
  setSetting: (key, value) =>
    ipcRenderer.invoke("app:settings:set", key, value),
  openExternal: (url) => ipcRenderer.invoke("app:open-external", url),
  onNavigate: subscribe("app:navigate"),
  onFocusSearch: subscribe("app:focus-search"),
  onSettingsChanged: subscribe("settings:changed"),

  // CLIPS
  getClips: () => ipcRenderer.invoke("clips:get"),
  getClip: (id) => ipcRenderer.invoke("clips:get-one", id),
  searchClips: (query) => ipcRenderer.invoke("clips:search", query),
  copyClip: (id) => ipcRenderer.invoke("clips:copy", id),
  pasteClip: (id) => ipcRenderer.invoke("clips:paste", id),
  getClipThumbnail: (id) => ipcRenderer.invoke("clips:thumbnail", id),
  getClipImage: (id) => ipcRenderer.invoke("clips:image", id),
  deleteClip: (id) => ipcRenderer.invoke("clips:delete", id),
  deleteAllClips: () => ipcRenderer.invoke("clips:delete-all"),
  clearClips: () => ipcRenderer.invoke("clips:clear"),
  togglePin: (id) => ipcRenderer.invoke("clips:toggle-pin", id),
  incrementViewCount: (id) =>
    ipcRenderer.invoke("clips:increase-view-count", id),
  getClipCountByType: () => ipcRenderer.invoke("clips:type-count"),
  onClipboardNew: subscribe("clipboard:new"),
  onClipsChanged: subscribe("clips:changed"),

  // FOLDERS
  getFolders: () => ipcRenderer.invoke("folders:get"),
  addFolder: (name, description = null) =>
    ipcRenderer.invoke("folders:add", name, description),
  updateFolder: (id, name, description = null) =>
    ipcRenderer.invoke("folders:update", id, name, description),
  deleteFolder: (id) => ipcRenderer.invoke("folders:delete", id),

  // SNIPPETS
  getAllSnippets: () => ipcRenderer.invoke("snippets:get-all"),
  addSnippet: (folderId, title, content) =>
    ipcRenderer.invoke("snippets:add", folderId, title, content),
  updateSnippet: (id, title, content, folderId = null) =>
    ipcRenderer.invoke("snippets:update", id, title, content, folderId),
  deleteSnippet: (id) => ipcRenderer.invoke("snippets:delete", id),
  copySnippet: (id) => ipcRenderer.invoke("snippets:copy", id),

  // DATA
  exportData: () => ipcRenderer.invoke("data:export"),
  importData: () => ipcRenderer.invoke("data:import"),
  importClipySnippets: () => ipcRenderer.invoke("snippets:import-clipy"),
  exportClipySnippets: () => ipcRenderer.invoke("snippets:export-clipy"),
  onSnippetsChanged: subscribe("snippets:changed"),

  // EXCLUDED APPS (macOS)
  addExcludedApps: () => ipcRenderer.invoke("exclusions:add"),
  removeExcludedApp: (bundleId) =>
    ipcRenderer.invoke("exclusions:remove", bundleId),

  // DAILY BACKUP to a synced folder (Google Drive, Dropbox, ...)
  detectSyncFolders: () => ipcRenderer.invoke("backup:detect"),
  chooseBackupFolder: (startIndex = null) =>
    ipcRenderer.invoke("backup:choose-folder", startIndex),
  forgetBackupFolder: () => ipcRenderer.invoke("backup:forget-folder"),
  openBackupFolder: () => ipcRenderer.invoke("backup:open-folder"),
  runBackup: () => ipcRenderer.invoke("backup:run"),
  listBackups: () => ipcRenderer.invoke("backup:list"),
  restoreBackup: (file) => ipcRenderer.invoke("backup:restore", file),
});
