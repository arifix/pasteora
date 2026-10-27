import { Copy, Pin, PinOff, Trash2, Check } from "lucide-react";
import { memo, useState } from "react";
import toast from "react-hot-toast";
import { getTypeMeta } from "../../lib/typeMeta";
import {
  truncate,
  formatRelativeTime,
  formatByteCount,
  cssColor,
} from "../../utils/helper";

const ClipboardCard = ({ item, active, onSelect }) => {
  const [copied, setCopied] = useState(false);
  const meta = getTypeMeta(item.type);
  const Icon = meta.icon;
  const lines = item.lineCount;
  const swatch = item.type === "color" ? cssColor(item.preview) : null;

  const handleCopy = (e) => {
    e.stopPropagation();
    window.pasteora
      .copyClip(item.id)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1400);
      })
      .catch(() => toast.error("Could not copy item"));
  };

  const handlePin = (e) => {
    e.stopPropagation();
    window.pasteora
      .togglePin(item.id)
      .catch(() => toast.error("Could not update item"));
  };

  const handleDelete = (e) => {
    e.stopPropagation();
    window.pasteora
      .deleteClip(item.id)
      .catch(() => toast.error("Could not delete item"));
  };

  return (
    <div
      id={`clip-${item.id}`}
      role="option"
      aria-selected={active}
      onClick={() => onSelect(item.id)}
      className={`group relative mb-2 cursor-pointer rounded-xl border px-4 py-3 transition-all duration-150 ${
        active
          ? "border-blue-300 bg-surface shadow-sm ring-2 ring-blue-100"
          : "border-slate-200/80 bg-surface hover:border-slate-300"
      }`}
    >
      <div className="flex items-center gap-2">
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${meta.badge}`}
        >
          <Icon className={`h-3.5 w-3.5 ${meta.accent}`} />
        </span>
        <span
          className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${meta.badge}`}
        >
          {meta.label}
        </span>
        {swatch && (
          <span
            className="h-4 w-4 rounded border border-slate-200"
            style={{ backgroundColor: swatch }}
          />
        )}
        {item.pinned && (
          <Pin
            aria-label="Pinned"
            className="h-3.5 w-3.5 fill-amber-500 text-amber-500"
          />
        )}
        <span
          className="ml-auto text-xs tabular-nums text-slate-400"
          title={new Date(item.lastUsed).toLocaleString()}
        >
          {formatRelativeTime(item.lastUsed)}
        </span>
      </div>

      <p
        className={`mt-2.5 line-clamp-3 whitespace-pre-wrap break-all font-mono text-xs leading-relaxed ${
          active ? "text-slate-700" : "text-slate-500"
        }`}
      >
        {truncate(item.preview, 180)}
      </p>

      <div className="mt-2 flex h-7 items-center justify-between">
        <span className="text-[11px] tabular-nums text-slate-400">
          {lines} {lines === 1 ? "line" : "lines"} · {formatByteCount(item.sizeBytes)}
          {item.copy_count > 1 && <> · copied {item.copy_count}×</>}
        </span>
        <div className="flex items-center gap-1 opacity-0 transition group-hover:opacity-100 group-aria-selected:opacity-100">
          <button
            type="button"
            onClick={handlePin}
            title={item.pinned ? "Unpin" : "Pin"}
            aria-label={item.pinned ? "Unpin" : "Pin"}
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-amber-50 hover:text-amber-600"
          >
            {item.pinned ? (
              <PinOff className="h-3.5 w-3.5" />
            ) : (
              <Pin className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={handleDelete}
            title="Delete"
            aria-label="Delete"
            className="rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition ${
              copied
                ? "bg-emerald-50 text-emerald-600"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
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

export default memo(ClipboardCard);
