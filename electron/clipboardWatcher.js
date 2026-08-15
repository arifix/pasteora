const { clipboard } = require("electron");
const { addClip } = require("./database");

let lastClipboard = "";
let interval = null;

function detectType(text) {
  if (/^https?:\/\//i.test(text.trim())) {
    return "url";
  }

  try {
    JSON.parse(text);
    return "json";
  } catch {}

  if (
    /^(const|let|var|function|import|export|class)\b/m.test(text) ||
    /[{};]\s*$/m.test(text)
  ) {
    return "code";
  }

  return "text";
}

function checkClipboard() {
  try {
    const text = clipboard.readText();

    if (!text || !text.trim()) {
      return;
    }

    // Nothing changed
    if (text === lastClipboard) {
      return;
    }

    lastClipboard = text;

    const type = detectType(text);

    const result = addClip(text, type);

    console.log("New clipboard item:", result);
  } catch (error) {
    console.error("Clipboard watcher error:", error);
  }
}

function startClipboardWatcher() {
  if (interval) {
    return;
  }

  // Get current clipboard content first.
  // This prevents Pasteora from saving existing clipboard
  // content immediately when the app starts.
  try {
    lastClipboard = clipboard.readText();
  } catch (error) {
    console.error("Failed to read clipboard:", error);
  }

  interval = setInterval(checkClipboard, 500);

  console.log("Pasteora clipboard watcher started");
}

function stopClipboardWatcher() {
  if (interval) {
    clearInterval(interval);
    interval = null;
  }

  console.log("Pasteora clipboard watcher stopped");
}

module.exports = {
  startClipboardWatcher,
  stopClipboardWatcher,
};
