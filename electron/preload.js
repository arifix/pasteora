const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("pasteora", {
  getClips: () => ipcRenderer.invoke("clips:get"),

  addClip: (content, type) => ipcRenderer.invoke("clips:add", content, type),

  deleteClip: (id) => ipcRenderer.invoke("clips:delete", id),

  togglePin: (id) => ipcRenderer.invoke("clips:toggle-pin", id),

  clearClips: () => ipcRenderer.invoke("clips:clear"),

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
