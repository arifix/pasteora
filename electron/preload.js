const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("pasteora", {
  getSettings: () => ipcRenderer.invoke("app:settings:get"),
  setSetting: (key, value) =>
    ipcRenderer.invoke("app:settings:set", key, value),
  onNavigate: (callback) => {
    const listener = (_, page) => callback(page);
    ipcRenderer.on("app:navigate", listener);
    return () => ipcRenderer.removeListener("app:navigate", listener);
  },
  // CLIPS
  getClips: () => ipcRenderer.invoke("clips:get"),
  writeClipboard: (text) => ipcRenderer.invoke("clipboard:write", text),

  getClip: (id) => ipcRenderer.invoke("clips:get-one", id),

  addClip: (content, type = "text") =>
    ipcRenderer.invoke("clips:add", content, type),

  deleteClip: (id) => ipcRenderer.invoke("clips:delete", id),

  deleteAllClips: () => ipcRenderer.invoke("clips:delete-all"),

  clearClips: () => ipcRenderer.invoke("clips:clear"),

  togglePin: (id) => ipcRenderer.invoke("clips:toggle-pin", id),

  incrementCopyCount: (id) =>
    ipcRenderer.invoke("clips:increase-copy-count", id),

  incrementViewCount: (id) =>
    ipcRenderer.invoke("clips:increase-view-count", id),

  searchClips: (query) => ipcRenderer.invoke("clips:search", query),

  getClipCountByType: () => ipcRenderer.invoke("clips:type-count"),

  // CLIPBOARD EVENTS
  onClipboardNew: (callback) => {
    const listener = (_, clip) => {
      callback(clip);
    };

    ipcRenderer.on("clipboard:new", listener);

    return () => {
      ipcRenderer.removeListener("clipboard:new", listener);
    };
  },

  onClipboardUpdated: (callback) => {
    const listener = (_, clip) => {
      callback(clip);
    };

    ipcRenderer.on("clipboard:updated", listener);

    return () => {
      ipcRenderer.removeListener("clipboard:updated", listener);
    };
  },

  // New generic clip change event
  onClipsChanged: (callback) => {
    const listener = (_, clip) => {
      callback(clip);
    };

    ipcRenderer.on("clips:changed", listener);

    return () => {
      ipcRenderer.removeListener("clips:changed", listener);
    };
  },

  // FOLDERS
  addFolder: (name, description = null) =>
    ipcRenderer.invoke("folders:add", name, description),

  getFolders: () => ipcRenderer.invoke("folders:get"),

  getFolder: (id) => ipcRenderer.invoke("folders:get-one", id),

  renameFolder: (id, name) => ipcRenderer.invoke("folders:rename", id, name),

  updateFolderDescription: (id, description) =>
    ipcRenderer.invoke("folders:update-description", id, description),

  updateFolderOrder: (id, sortOrder) =>
    ipcRenderer.invoke("folders:update-order", id, sortOrder),

  deleteFolder: (id) => ipcRenderer.invoke("folders:delete", id),

  // Open folder from tray
  onOpenFolder: (callback) => {
    const listener = (_, folderId) => {
      callback(folderId);
    };

    ipcRenderer.on("folders:open", listener);

    return () => {
      ipcRenderer.removeListener("folders:open", listener);
    };
  },

  // SNIPPETS
  addSnippet: (folderId, title, content, type = "text") =>
    ipcRenderer.invoke("snippets:add", folderId, title, content, type),

  getSnippet: (id) => ipcRenderer.invoke("snippets:get-one", id),

  getSnippetsByFolder: (folderId) =>
    ipcRenderer.invoke("snippets:get-by-folder", folderId),

  getAllSnippets: () => ipcRenderer.invoke("snippets:get-all"),

  searchSnippets: (query, folderId = null) =>
    ipcRenderer.invoke("snippets:search", query, folderId),

  updateSnippet: (id, title, content, type = "text") =>
    ipcRenderer.invoke("snippets:update", id, title, content, type),

  deleteSnippet: (id) => ipcRenderer.invoke("snippets:delete", id),

  incrementSnippetCopyCount: (id) =>
    ipcRenderer.invoke("snippets:increase-copy-count", id),

  incrementSnippetViewCount: (id) =>
    ipcRenderer.invoke("snippets:increase-view-count", id),

  updateSnippetOrder: (id, sortOrder) =>
    ipcRenderer.invoke("snippets:update-order", id, sortOrder),

  // Save an existing clipboard item into a snippet folder
  saveClipAsSnippet: (clipId, folderId, title = null) =>
    ipcRenderer.invoke("snippets:save-clip", clipId, folderId, title),
});
