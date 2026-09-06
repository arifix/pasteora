const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("pasteora", {
  getClips: () => ipcRenderer.invoke("clips:get"),

  addClip: (content, type) => ipcRenderer.invoke("clips:add", content, type),

  deleteClip: (id) => ipcRenderer.invoke("clips:delete", id),

  togglePin: (id) => ipcRenderer.invoke("clips:toggle-pin", id),

  clearClips: () => ipcRenderer.invoke("clips:clear"),

  getClipCountByType: () => ipcRenderer.invoke("clips:type-count"),

  incrementCopyCount: () => ipcRenderer.invoke("clips:increase-copy-count"),

  addFolder: (name, description) =>
    ipcRenderer.invoke("clips:add-folder", name, description),

  getFolder: () => ipcRenderer.invoke("clips:get-folder"),

  getFolders: (id) => ipcRenderer.invoke("clips:get-folders", id),

  renameFolder: (id, newName) =>
    ipcRenderer.invoke("clips:rename-folder", id, newName),

  deleteFolder: (id) => ipcRenderer.invoke("clips:delete-folder", id),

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
});
