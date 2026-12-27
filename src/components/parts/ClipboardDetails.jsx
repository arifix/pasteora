import { useEffect, useMemo, useState } from "react";
import { getTypeMeta } from "../../lib/typeMeta";
import {
  Copy,
  Check,
  Pin,
  PinOff,
  Trash2,
  X,
  Clock,
  Eye,
  Hash,
  Repeat,
  ExternalLink,
  BookmarkPlus,
  ClipboardPaste,
  HardDrive,
  History as HistoryIcon,
} from "lucide-react";
import Stat from "../parts/Stat";
import { useClipImage } from "../../hooks/useClipImage";
import {
  formatFullDate,
  formatByteCount,
  cssColor,
  isMac,
  modKey,
} from "../../utils/helper";
import toast from "react-hot-toast";

// Rendering tens of thousands of numbered lines freezes the UI. The full text
// is still copied; only the preview is limited.
const MAX_PREVIEW_LINES = 2000;

const ClipboardDetails = ({ item, onClose, onSaveSnippet, onPaste }) => {
  const [copied, setCopied] = useState(false);
  const [clip, setClip] = useState(null);
  const meta = getTypeMeta(item.type);
  const Icon = meta.icon;
  const isImage = item.type === "image";
  const image = useClipImage(item.id, isImage);

  // List rows only carry a preview, so load the full record for this pane.
  // `item` changes identity whenever history refreshes, which keeps the
  // counters here current.
  useEffect(() => {
    let active = true;
    window.pasteora
      .getClip(item.id)
      .then((full) => active && setClip(full ?? null))
      .catch(() => active && setClip(null));
    return () => {
      active = false;
    };
  }, [item]);

  const content = clip?.id === item.id ? clip.content : null;
  const lines = useMemo(
    () => (content === null ? [] : content.split("\n")),
    [content],
  );
  const shownLines = lines.slice(0, MAX_PREVIEW_LINES);
  const link = item.type === "url" ? toWebUrl(content) : null;
  const swatch = item.type === "color" ? cssColor(content) : null;

  const handleCopy = async () => {
    try {
      await window.pasteora.copyClip(item.id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      toast.error("Could not copy item");
    }
  };

  const handlePinToggle = () =>
    window.pasteora
      .togglePin(item.id)
      .catch(() => toast.error("Could not update item"));

  const handleDelete = async () => {
    try {
      await window.pasteora.deleteClip(item.id);
      onClose();
    } catch {
      toast.error("Could not delete item");
    }
  };

  const openLink = () =>
    window.pasteora
      .openExternal(link)
      .catch(() => toast.error("Could not open link"));

  return (
    <aside
      aria-label="Clip details"
      className="flex h-full min-h-0 w-full flex-col border-l border-slate-200/80 bg-surface"
    >
      <div className="drag flex items-center justify-between border-b border-slate-200/80 px-4 py-3">
        <div className="flex items-center gap-2">
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-md border ${meta.badge}`}
          >
            <Icon className={`h-3.5 w-3.5 ${meta.accent}`} />
          </span>
          <span
            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${meta.badge}`}
          >
            {meta.label}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          title="Close (Esc)"
          className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        {swatch && (
          <div
            className="mb-3 h-20 rounded-lg border border-slate-200"
            style={{ backgroundColor: swatch }}
          />
        )}
        {isImage ? (
          <div className="flex min-h-40 items-center justify-center rounded-lg border border-slate-200 bg-[repeating-conic-gradient(var(--color-slate-100)_0_25%,transparent_0_50%)] bg-[length:16px_16px] p-2">
            {image ? (
              <img
                src={image}
                alt={content ?? item.preview}
                draggable={false}
                className="max-h-[60vh] max-w-full object-contain"
              />
            ) : (
              <div className="h-24 w-full animate-pulse rounded bg-slate-100" />
            )}
          </div>
        ) : content === null ? (
          <div className="space-y-2 p-2" aria-busy="true">
            {[80, 95, 60].map((width) => (
              <div
                key={width}
                className="h-3 animate-pulse rounded bg-slate-100"
                style={{ width: `${width}%` }}
              />
            ))}
          </div>
        ) : (
          <pre className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-xs leading-relaxed">
            {shownLines.map((line, index) => (
              <div key={index} className="flex min-w-0">
                <span className="mr-3 w-7 shrink-0 select-none text-right text-slate-400">
                  {index + 1}
                </span>
                <span className="min-w-0 whitespace-pre-wrap break-all text-slate-600">
                  {line || " "}
                </span>
              </div>
            ))}
            {lines.length > MAX_PREVIEW_LINES && (
              <p className="mt-2 border-t border-slate-200 pt-2 text-center text-[11px] text-slate-400">
                Showing the first {MAX_PREVIEW_LINES.toLocaleString()} of{" "}
                {lines.length.toLocaleString()} lines. Copy to get everything.
              </p>
            )}
          </pre>
        )}
      </div>

      <div className="border-t border-slate-200/80 px-4 py-3">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
          <Stat
            icon={Clock}
            label="First copied"
            value={formatFullDate(item.timestamp)}
          />
          <Stat
            icon={HistoryIcon}
            label="Last used"
            value={formatFullDate(item.lastUsed)}
          />
          <Stat
            icon={Hash}
            label={isImage ? "Dimensions" : "Lines"}
            value={
              isImage
                ? item.preview.replace(/^Image\s*/, "")
                : item.lineCount.toLocaleString()
            }
          />
          <Stat
            icon={HardDrive}
            label="Size"
            value={formatByteCount(item.sizeBytes)}
          />
          <Stat
            icon={Repeat}
            label="Copied"
            value={timesLabel(item.copy_count)}
          />
          <Stat
            icon={Eye}
            label="Viewed"
            value={timesLabel(clip?.view_count ?? item.view_count)}
          />
        </dl>

        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            title={`Copy (Enter)`}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium transition ${
              copied
                ? "bg-emerald-50 text-emerald-600"
                : "bg-blue-600 text-white hover:bg-blue-700"
            }`}
            onClick={handleCopy}
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" /> Copied
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" /> Copy
              </>
            )}
          </button>
          <IconButton
            title={isMac() ? "Paste into previous app (⇧Enter)" : "Copy and hide Pasteora (⇧Enter)"}
            onClick={() => onPaste(item.id)}
          >
            <ClipboardPaste className="h-4 w-4" />
          </IconButton>
          {link && (
            <IconButton title="Open link in browser" onClick={openLink}>
              <ExternalLink className="h-4 w-4" />
            </IconButton>
          )}
          <IconButton
            title={isImage ? "Images cannot be saved as snippets" : "Save as snippet"}
            disabled={content === null || isImage}
            onClick={() => onSaveSnippet(content)}
          >
            <BookmarkPlus className="h-4 w-4" />
          </IconButton>
          <IconButton
            title={item.pinned ? "Unpin" : "Pin"}
            hover="hover:bg-amber-50 hover:text-amber-600"
            onClick={handlePinToggle}
          >
            {item.pinned ? (
              <PinOff className="h-4 w-4" />
            ) : (
              <Pin className="h-4 w-4" />
            )}
          </IconButton>
          <IconButton
            title={`Delete (${modKey()}⌫)`}
            hover="hover:bg-rose-50 hover:text-rose-600"
            onClick={handleDelete}
          >
            <Trash2 className="h-4 w-4" />
          </IconButton>
        </div>
      </div>
    </aside>
  );
};

const IconButton = ({
  title,
  onClick,
  disabled,
  hover = "hover:bg-blue-50 hover:text-blue-600",
  children,
}) => (
  <button
    type="button"
    title={title}
    aria-label={title}
    disabled={disabled}
    onClick={onClick}
    className={`flex items-center justify-center rounded-lg border border-slate-200 px-2.5 py-2 text-slate-500 transition disabled:opacity-40 ${hover}`}
  >
    {children}
  </button>
);

const timesLabel = (count = 0) =>
  count === 1 ? "Once" : `${(count || 0).toLocaleString()} times`;

// Accept only http(s) links (adding https:// to bare www. links).
function toWebUrl(content) {
  const value = content?.trim();
  if (!value || /\s/.test(value)) return null;
  try {
    const url = new URL(/^www\./i.test(value) ? `https://${value}` : value);
    return ["http:", "https:"].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export default ClipboardDetails;
