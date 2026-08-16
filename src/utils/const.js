export const truncate = (str, n) => {
  const single = str.replace(/\s+/g, " ").trim();
  if (single.length <= n) return single;
  return single.slice(0, n) + "…";
};

export const lineCount = (str) => {
  if (!str) return 0;
  return str.split(/\r\n|\r|\n/).length;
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

export const formatBytes = (str) => {
  const bytes = new Blob([str]).size;
  if (bytes < 1024) return `${bytes} B`;
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const units = ["B", "KB", "MB", "GB"];
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
};
