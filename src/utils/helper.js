export const truncate = (str, n) => {
  const single = str.replace(/\s+/g, " ").trim();
  if (single.length <= n) return single;
  return single.slice(0, n) + "…";
};

export const formatRelativeTime = (ts) => {
  const diff = Date.now() - ts;
  const s = Math.floor(diff / 1000);
  if (s < 5) return "just now";
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  const w = Math.floor(d / 7);
  if (w < 5) return `${w}w ago`;
  return new Date(ts).toLocaleDateString();
};

export const formatFullDate = (ts) => {
  return new Date(ts).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
};

export const formatByteCount = (bytes) => {
  if (!bytes || bytes < 1024) return `${bytes || 0} B`;
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
};

// Errors thrown in the main process reach the renderer wrapped as
// "Error invoking remote method '<channel>': Error: <message>".
export const ipcErrorMessage = (error, fallback) => {
  const message = String(error?.message ?? "")
    .replace(/^Error invoking remote method '[^']+':\s*/, "")
    .replace(/^(?:Type)?Error:\s*/, "");
  return message || fallback;
};

export const isMac = () => window.pasteora?.platform === "darwin";

export const modKey = () => (isMac() ? "⌘" : "Ctrl+");

const MAC_ORDER = ["⌃", "⌥", "⇧", "⌘"];
// Modifiers in macOS order; the key itself (and Windows names) keep their place last.
const macRank = (part) => {
  const index = MAC_ORDER.indexOf(part);
  return index === -1 ? MAC_ORDER.length : index;
};

export const formatShortcut = (accelerator) => {
  if (!accelerator) return "Off";
  return accelerator
    .split("+")
    .map((part) => {
      if (part === "CommandOrControl") return isMac() ? "⌘" : "Ctrl";
      if (part === "Command") return "⌘";
      if (part === "Control") return isMac() ? "⌃" : "Ctrl";
      if (part === "Shift") return isMac() ? "⇧" : "Shift";
      if (part === "Alt") return isMac() ? "⌥" : "Alt";
      return part;
    })
    // macOS lists modifiers as ⌃⌥⇧⌘.
    .sort((a, b) => macRank(a) - macRank(b))
    .join(isMac() ? "" : "+");
};

// Returns the value when the browser accepts it as a plain CSS color.
export const cssColor = (value) => {
  const color = String(value ?? "").trim();
  return color.length <= 64 && CSS.supports("color", color) ? color : null;
};
