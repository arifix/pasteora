import { Copy, Pin, PinOff, Trash2, Check } from "lucide-react";
import { useState } from "react";
import { TYPE_META } from "../lib/typeMeta";

function truncate(str, n) {
  const single = str.replace(/\s+/g, " ").trim();
  if (single.length <= n) return single;
  return single.slice(0, n) + "…";
}

function lineCount(str) {
  if (!str) return 0;
  return str.split(/\r\n|\r|\n/).length;
}

function formatRelativeTime(ts) {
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
}

export function ClipboardCard({ item, active, onSelect }) {
  const [copied, setCopied] = useState(false);
  const meta = TYPE_META[item.type];
  const Icon = meta.icon;
  const lines = lineCount(item.content);

  const handleCopy = (e) => {
    e.stopPropagation();
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const handlePin = (e) => {
    e.stopPropagation();
  };

  const handleDelete = (e) => {
    e.stopPropagation();
  };

  return (
    <div
      onClick={onSelect}
      className={`group relative cursor-pointer rounded-xl border p-3.5 transition-all duration-150 ${
        active
          ? "border-zinc-300 bg-white shadow-sm"
          : "border-zinc-200/70 bg-white/60 hover:border-zinc-300 hover:bg-white"
      }`}
    >
      {item.pinned && (
        <Pin className="absolute right-2.5 top-2.5 h-3.5 w-3.5 fill-amber-500 text-amber-500" />
      )}

      <div className="flex items-center gap-2.5 pr-6">
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${meta.badge}`}
        >
          <Icon className={`h-3.5 w-3.5 ${meta.accent}`} />
        </span>
        <span
          className={`rounded-md border px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider ${meta.badge}`}
        >
          {meta.label}
        </span>
        <span className="ml-auto text-[10px] font-medium tabular-nums text-zinc-400">
          {formatRelativeTime(item.timestamp)}
        </span>
      </div>

      <p
        className={`mt-2.5 whitespace-pre-wrap break-all font-mono text-[12px] leading-relaxed ${
          active ? "text-zinc-700" : "text-zinc-500"
        } line-clamp-3`}
      >
        {truncate(item.content, 180)}
      </p>

      <div className="mt-2.5 flex items-center justify-between">
        <span className="text-[10px] tabular-nums text-zinc-400">
          {lines} {lines === 1 ? "line" : "lines"}
          {item.copiedCount > 0 && (
            <span className="ml-2 text-zinc-300">
              · copied {item.copiedCount}×
            </span>
          )}
        </span>
        <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
          <button
            onClick={handlePin}
            title={item.pinned ? "Unpin" : "Pin"}
            className="rounded-md p-1.5 text-zinc-400 transition hover:bg-amber-50 hover:text-amber-600"
          >
            {item.pinned ? (
              <PinOff className="h-3.5 w-3.5" />
            ) : (
              <Pin className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            onClick={handleDelete}
            title="Delete"
            className="rounded-md p-1.5 text-zinc-400 transition hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={handleCopy}
            className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium transition ${
              copied
                ? "bg-emerald-50 text-emerald-600"
                : "bg-zinc-900/[0.06] text-zinc-600 hover:bg-zinc-900/[0.1]"
            }`}
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" /> Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> Copy
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
