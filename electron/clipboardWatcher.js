const { clipboard } = require("electron");
const { addClip } = require("./database");

let lastClipboard = "";
let interval = null;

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

  // Hex color
  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)) {
    return "color";
  }

  // RGB / RGBA
  if (
    /^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*,\s*(0|1|0?\.\d+))?\s*\)$/i.test(
      value,
    )
  ) {
    return "color";
  }

  // HSL / HSLA
  if (/^hsla?\(/i.test(value)) {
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
    /\b(SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM|CREATE\s+TABLE|ALTER\s+TABLE|DROP\s+TABLE)\b/i.test(
      value,
    )
  ) {
    return "sql";
  }

  // YAML
  if (/^(---\s*)?\n?(?:[A-Za-z_][\w-]*:\s+.+\n?)+$/m.test(value)) {
    return "yaml";
  }

  // CSV
  const lines = value.split("\n");

  if (lines.length >= 2 && lines.every((line) => line.split(",").length >= 2)) {
    return "csv";
  }

  // JavaScript / TypeScript
  if (
    /\b(const|let|var|function|class|import|export|interface|type)\b/.test(
      value,
    ) ||
    /\b(async|await)\b/.test(value) ||
    /=>/.test(value)
  ) {
    return "code";
  }

  // PHP
  if (/<\?php\b/i.test(value) || /\$\w+\s*=/.test(value)) {
    return "code";
  }

  // Python
  if (
    /\b(def|class|import|from|print)\b/.test(value) &&
    /(^|\n)\s*(def|class|import|from)\b/.test(value)
  ) {
    return "code";
  }

  // Java / C / C++ / C#
  if (
    /\b(public|private|protected|static|void|int|float|double|boolean)\b/.test(
      value,
    ) &&
    /[{};]/.test(value)
  ) {
    return "code";
  }

  // Bash / Shell
  if (
    /^#!\/bin\/(bash|sh)/.test(value) ||
    /^(sudo|npm|npx|yarn|pnpm|git|cd|mkdir|rm|cp|mv|curl|wget)\s+/m.test(value)
  ) {
    return "code";
  }

  // Regex
  if (/^\/(?:\\.|[^\/\n])+\/[gimsuy]*$/.test(value)) {
    return "regex";
  }

  // Phone number
  if (/^\+?[0-9][0-9\s().-]{7,20}$/.test(value)) {
    return "phone";
  }

  // UUID
  if (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    )
  ) {
    return "uuid";
  }

  // IPv4
  if (
    /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/.test(
      value,
    )
  ) {
    return "ip";
  }

  // Base64
  if (
    value.length >= 20 &&
    value.length % 4 === 0 &&
    /^[A-Za-z0-9+/]+={0,2}$/.test(value)
  ) {
    return "base64";
  }

  // Number
  if (/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(value)) {
    return "number";
  }

  // Date
  if (
    /^\d{4}-\d{2}-\d{2}(?:[T\s]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/.test(
      value,
    )
  ) {
    return "date";
  }

  // Multiline text
  if (value.includes("\n")) {
    return "text";
  }

  // Default
  return "text";
};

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
