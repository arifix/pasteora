const { clipboard } = require("electron");
const { addClip } = require("./database");

let lastClipboard = "";
let interval = null;

function detectType(text) {
  const value = text.trim();

  if (/^https?:\/\//i.test(value)) {
    return "url";
  }

  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return "email";
  }

  if (/^#[0-9A-Fa-f]{3,8}$/.test(value)) {
    return "color";
  }

  try {
    JSON.parse(value);
    return "json";
  } catch {}

  if (
    /^(const|let|var|function|import|export|class|return)\b/m.test(value) ||
    /[{};]\s*$/m.test(value)
  ) {
    return "code";
  }

  return "text";
}

function checkClipboard(mainWindow) {
  try {
    const text = clipboard.readText();

    if (!text || !text.trim()) {
      return;
    }

    if (text === lastClipboard) {
      return;
    }

    lastClipboard = text;

    const type = detectType(text);

    const result = addClip(text, type);

    console.log("Clipboard result:", result);

    if (!mainWindow || mainWindow.isDestroyed()) {
      return;
    }

    if (result.isNew) {
      mainWindow.webContents.send("clipboard:new", result);
    } else {
      mainWindow.webContents.send("clipboard:updated", result);
    }
  } catch (error) {
    console.error("Clipboard watcher error:", error);
  }
}

function startClipboardWatcher(mainWindow) {
  if (interval) {
    return;
  }

  try {
    lastClipboard = clipboard.readText();
  } catch (error) {
    console.error("Failed to read initial clipboard:", error);
  }

  interval = setInterval(() => {
    checkClipboard(mainWindow);
  }, 500);

  console.log("Pasteora clipboard watcher started");
}

function stopClipboardWatcher() {
  if (interval) {
    clearInterval(interval);
    interval = null;
  }
}

module.exports = {
  startClipboardWatcher,
  stopClipboardWatcher,
};
