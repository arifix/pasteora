import { Copy, Pin, PinOff, Trash2, Check } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { TYPE_META } from "../../lib/typeMeta";
import { truncate, lineCount, formatRelativeTime } from "../../utils/helper";

const ClipboardCard = ({ item, active, onSelect }) => {
  const [copied, setCopied] = useState(false);
  const meta = TYPE_META[item.type];
  const Icon = meta.icon;
  const lines = lineCount(item.content);

  const handleCopy = (e) => {
    e.stopPropagation();
    window.pasteora.writeClipboard(item.content).then(() => {
      window.pasteora.incrementCopyCount(item.id);
      window.dispatchEvent(new Event("pasteora:clips-changed"));
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    }).catch(() => toast.error("Could not copy item"));
  };

  const handlePin = (e) => {
    e.stopPropagation();
    window.pasteora.togglePin(item.id).then(() => window.dispatchEvent(new Event("pasteora:clips-changed")));
  };

  const handleDelete = (e) => {
    e.stopPropagation();
    window.pasteora.deleteClip(item.id).then(() => window.dispatchEvent(new Event("pasteora:clips-changed")));
  };

  return (
    <div
      onClick={onSelect}
      className={`group relative cursor-pointer rounded-xl border p-4 transition-all duration-150 mb-3 ${
        active
          ? "border-slate-300 bg-white shadow-sm"
          : "border-slate-200/70 bg-white/60 hover:border-slate-300 hover:bg-white"
      }`}
    >
      {item.pinned && (
        <Pin className="absolute right-2.5 top-2.5 h-3.5 w-3.5 fill-amber-500 text-amber-500" />
      )}

      <div className="flex items-center gap-2 pr-2">
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${meta.badge}`}
        >
          <Icon className={`h-3.5 w-3.5 ${meta.accent}`} />
        </span>
        <span
          className={`rounded-md border px-1.5 py-0.5 text-xs uppercase tracking-wider ${meta.badge}`}
        >
          {meta.label}
        </span>
        <span className="ml-auto text-xs font-medium tabular-nums text-slate-400">
          {formatRelativeTime(item.timestamp)}
        </span>
      </div>

      <p
        className={`mt-3 whitespace-pre-wrap break-all font-mono text-xs leading-relaxed ${
          active ? "text-slate-700" : "text-slate-500"
        } line-clamp-3`}
      >
        {truncate(item.content, 180)}
      </p>

      <div className="mt-1 flex items-center justify-between">
        <span className="text-xs tabular-nums text-slate-400">
          {lines} {lines === 1 ? "line" : "lines"}
          {item.copy_count > 0 && (
            <span className="ml-2 text-slate-300">
              · copied {item.copy_count}×
            </span>
          )}
        </span>
        <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100">
          <button
            onClick={handlePin}
            title={item.pinned ? "Unpin" : "Pin"}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-amber-50 hover:text-amber-600 hover:cursor-pointer"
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
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 hover:cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={handleCopy}
            className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition hover:cursor-pointer ${
              copied
                ? "bg-emerald-50 text-emerald-600"
                : "bg-slate-900/6 text-slate-600 hover:bg-slate-900/10"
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
};

export default ClipboardCard;
