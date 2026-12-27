import { Copy, Pin, PinOff, Trash2, Check } from "lucide-react";
import { memo, useState } from "react";
import toast from "react-hot-toast";
import { getTypeMeta } from "../../lib/typeMeta";
import { useClipThumbnail } from "../../hooks/useClipImage";
import {
  truncate,
  formatRelativeTime,
  formatByteCount,
  cssColor,
} from "../../utils/helper";

// Types that read as prose are shown in the UI font; everything else is
// shown in a monospace block.
const PROSE_TYPES = new Set(["text", "email", "markdown"]);

const ClipboardCard = ({ item, active, onSelect }) => {
  const [copied, setCopied] = useState(false);
  const meta = getTypeMeta(item.type);
  const Icon = meta.icon;
  const lines = item.lineCount;
  const swatch = item.type === "color" ? cssColor(item.preview) : null;
  const prose = PROSE_TYPES.has(item.type);
  const isImage = item.type === "image";
  const thumbnail = useClipThumbnail(item.id, isImage);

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
      className={`group relative mb-2.5 cursor-pointer rounded-2xl border bg-surface px-4 py-3.5 transition-all duration-150 ${
        active
          ? "border-blue-300 shadow-lift ring-4 ring-blue-100"
          : "border-slate-200/70 shadow-card hover:border-slate-300/80 hover:shadow-lift"
      }`}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${meta.badge}`}
        >
          <Icon className={`h-3.5 w-3.5 ${meta.accent}`} />
        </span>
        <span className={`text-xs font-semibold ${meta.accent}`}>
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

      {isImage ? (
        <div className="mt-3 flex h-28 items-center justify-center overflow-hidden rounded-lg border border-slate-100 bg-slate-50">
          {thumbnail && (
            <img
              src={thumbnail}
              alt={item.preview}
              draggable={false}
              className="max-h-full max-w-full object-contain"
            />
          )}
        </div>
      ) : (
        <p
          className={`mt-3 line-clamp-3 whitespace-pre-wrap leading-relaxed ${
            prose
              ? "break-words text-[13.5px] text-slate-800"
              : "break-all rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700"
          }`}
        >
          {truncate(item.preview, 180)}
        </p>
      )}

      <div className="mt-2.5 flex h-7 items-center justify-between">
        <span className="text-[11px] tabular-nums text-slate-400">
          {isImage
            ? item.preview.replace(/^Image\s*/, "")
            : `${lines} ${lines === 1 ? "line" : "lines"}`}{" "}
          · {formatByteCount(item.sizeBytes)}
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
                : "bg-blue-600 text-white shadow-sm hover:bg-blue-700"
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
