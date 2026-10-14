const { clipboard } = require("electron");
const { addClip } = require("./database");

let lastClipboard = "";
let interval = null;
let ignoreDuplicates = true;
let maxHistory = 500;
const MAX_CLIP_BYTES = 2 * 1024 * 1024;

// Detect Clipboard Content Type
const detectType = (text) => {
  const value = text.trim();

  if (!value) {
    return "text";
  }

  // URL
  if (/^(https?:\/\/|ftp:\/\/|www\.)/i.test(value)) {
    return "url";
  }

  // Email
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return "email";
  }

  // Color
  if (
    /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value) ||
    /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i.test(
      value,
    ) ||
    /^hsla?\(\s*\d+(?:\.\d+)?\s*,\s*\d+%\s*,\s*\d+%(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/i.test(
      value,
    )
  ) {
    return "color";
  }

  // JSON
  try {
    const parsed = JSON.parse(value);

    if (typeof parsed === "object" && parsed !== null) {
      return "json";
    }
  } catch {}

  // XML
  if (
    /^<\?xml\b/i.test(value) ||
    /^<[a-z][\s\S]*>[\s\S]*<\/[a-z][^>]*>$/i.test(value)
  ) {
    return "xml";
  }

  // HTML
  if (
    /<!doctype\s+html>/i.test(value) ||
    /<(html|head|body|div|span|p|section|article|header|footer|main|form|input|button|table|script|style)\b/i.test(
      value,
    )
  ) {
    return "html";
  }

  // Markdown
  if (
    /^#{1,6}\s+/m.test(value) ||
    /^\s*[-*+]\s+/m.test(value) ||
    /^\s*\d+\.\s+/m.test(value) ||
    /\[.+\]\(.+\)/.test(value) ||
    /```[\s\S]*```/.test(value)
  ) {
    return "markdown";
  }

  // SQL
  if (
    /\b(SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM|CREATE\s+TABLE|ALTER\s+TABLE|DROP\s+TABLE|CREATE\s+DATABASE|CREATE\s+INDEX)\b/i.test(
      value,
    )
  ) {
    return "sql";
  }

  // YAML
  if (/^(---\s*)?\n?(?:[A-Za-z_][\w-]*:\s*.+\n?)+$/m.test(value)) {
    return "yaml";
  }

  // CSV
  const lines = value.split(/\r?\n/);

  if (lines.length >= 2 && lines.every((line) => line.split(",").length >= 2)) {
    return "csv";
  }

  // Code
  if (
    /\b(const|let|var|function|class|import|export|interface|type)\b/.test(
      value,
    ) ||
    /\b(async|await|return|require)\b/.test(value) ||
    /=>/.test(value) ||
    /[{};]\s*$/.test(value) ||
    /^#!\/bin\/(bash|sh)/.test(value) ||
    /^(sudo|npm|npx|yarn|pnpm|git|cd|mkdir|rm|cp|mv|curl|wget)\s+/m.test(
      value,
    ) ||
    /<\?php\b/i.test(value) ||
    /\$\w+\s*=/.test(value) ||
    /\b(def|elif|lambda|from)\b/.test(value) ||
    /\b(public|private|protected|static|void|int|float|double|boolean)\b/.test(
      value,
    )
  ) {
    return "code";
  }

  // Text
  return "text";
};

// Clipboard Check
function checkClipboard(mainWindow, onChange) {
  try {
    const text = clipboard.readText();

    // Empty clipboard
    if (!text || !text.trim()) {
      return;
    }

    // Same clipboard content
    if (text === lastClipboard) {
      return;
    }

    lastClipboard = text;

    if (Buffer.byteLength(text, "utf8") > MAX_CLIP_BYTES) {
      return;
    }

    const type = detectType(text);

    const result = addClip(text, type, ignoreDuplicates);
    try {
      require("./database").enforceClipLimit(maxHistory);
    } catch (error) {
      console.error("Could not enforce clipboard history limit:", error);
    }

    if (!result) {
      return;
    }

    if (result.copy_count === 1) onChange?.();

    if (!mainWindow || mainWindow.isDestroyed()) {
      return;
    }

    /*
     * addClip() returns the complete
     * database record.
     *
     * We determine whether it was
     * newly inserted by checking
     * copy_count.
     *
     * New clip:
     * copy_count === 1
     *
     * Existing clip:
     * copy_count > 1
     */

    if (result.copy_count === 1) {
      mainWindow.webContents.send("clipboard:new");
    } else {
      mainWindow.webContents.send("clipboard:updated");
    }

    // Also emit a generic event
    // if your React app uses it.
    mainWindow.webContents.send("clips:changed");
  } catch (error) {
    console.error("Clipboard watcher error:", error.message);
  }
}

// Start Clipboard Watcher
function startClipboardWatcher(mainWindow, onChange) {
  if (interval) {
    return;
  }

  try {
    lastClipboard = clipboard.readText();
  } catch (error) {
    console.error("Failed to read initial clipboard:", error);

    lastClipboard = "";
  }

  interval = setInterval(() => {
    checkClipboard(mainWindow, onChange);
  }, 500);

  console.log("Pasteora clipboard watcher started");
}

// Stop Clipboard Watcher
function stopClipboardWatcher() {
  if (!interval) {
    return;
  }

  clearInterval(interval);

  interval = null;

  console.log("Pasteora clipboard watcher stopped");
}

function setIgnoreDuplicates(value) {
  ignoreDuplicates = Boolean(value);
}
function setMaxHistory(value) {
  maxHistory = Math.max(100, Number(value) || 500);
}
function setClipboardSnapshot(value) {
  lastClipboard = String(value ?? "");
}

module.exports = {
  startClipboardWatcher,
  stopClipboardWatcher,
  detectType,
  setIgnoreDuplicates,
  setMaxHistory,
  setClipboardSnapshot,
};
