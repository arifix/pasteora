import { useState } from "react";
import { TYPE_META } from "../../lib/typeMeta";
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
  Type as TypeIcon,
} from "lucide-react";
import Stat from "../parts/Stat";
import { lineCount, formatFullDate, formatBytes } from "../../utils/helper";
import toast from "react-hot-toast";

const ClipboardDetails = ({ item, onClose }) => {
  const [copied, setCopied] = useState(false);
  const meta = TYPE_META[item.type];
  const Icon = meta.icon;

  const handleCopy = async () => {
    await window.pasteora.writeClipboard(item.content);
    await window.pasteora.incrementCopyCount(item.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
    window.dispatchEvent(new Event("pasteora:clips-changed"));
    toast.success("Copied to clipboard");
  };

  const handlePinToggle = async () => {
    await window.pasteora.togglePin(item.id);
    window.dispatchEvent(new Event("pasteora:clips-changed"));
  };

  const handleDelete = async () => {
    await window.pasteora.deleteClip(item.id);
    window.dispatchEvent(new Event("pasteora:clips-changed"));
    onClose();
  };

  return (
    <aside className="flex w-sm shrink-0 flex-col border-l border-slate-200/80 bg-white/60 h-full min-h-0">
      <div className="flex items-center justify-between border-b border-slate-200/80 px-4 py-3">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-lg border ${meta.badge}`}
          >
            <Icon className={`h-4 w-4 ${meta.accent}`} />
          </span>
          <span
            className={`rounded-md border px-1.5 py-0.5 text-xs uppercase tracking-wider ${meta.badge}`}
          >
            {meta.label}
          </span>
        </div>
        <button
          onClick={onClose}
          className="rounded-md p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 hover:cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto p-3 pr-4">
        <pre className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 font-mono text-sm leading-relaxed">
          {item.content.split("\n").map((line, index) => (
            <div key={index} className="flex min-w-0">
              <span className="mr-4 w-4 shrink-0 select-none text-right text-slate-400">
                {index + 1}
              </span>

              <span className="min-w-0 whitespace-pre-wrap break-words text-slate-500">
                {line}
              </span>
            </div>
          ))}
        </pre>
      </div>

      <div className="border-t border-slate-200/80 px-4 py-3">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-sm">
          <Stat
            icon={Clock}
            label="Copied at"
            value={formatFullDate(item.timestamp)}
          />
          <Stat icon={TypeIcon} label="Type" value={meta.label} />
          <Stat
            icon={Hash}
            label="Lines"
            value={String(lineCount(item.content))}
          />
          <Stat
            icon={Repeat}
            label="Re-copied"
            value={`${item.copy_count || 0} times`}
          />
          <Stat
            icon={Eye}
            label="Viewed"
            value={`${item.view_count || 0} times`}
          />
          <Stat icon={Hash} label="Size" value={formatBytes(item.content)} />
          <Stat icon={Pin} label="Pinned" value={item.pinned ? "Yes" : "No"} />
        </dl>

        <div className="mt-4 flex items-center gap-2">
          <button
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium transition hover:cursor-pointer ${
              copied
                ? "bg-emerald-50 text-emerald-600"
                : "bg-slate-800 text-white hover:bg-slate-700"
            }`}
            onClick={handleCopy}
          >
            {copied ? (
              <>
                <Check className="h-4 w-4" /> Copied to clipboard
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" /> Copy
              </>
            )}
          </button>
          <button
            title={item.pinned ? "Unpin" : "Pin"}
            className="flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-500 transition hover:cursor-pointer hover:bg-amber-50 hover:text-amber-600"
            onClick={handlePinToggle}
          >
            {item.pinned ? (
              <PinOff className="h-4 w-4" />
            ) : (
              <Pin className="h-4 w-4" />
            )}
          </button>
          <button
            title="Delete"
            className="flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-500 transition hover:cursor-pointer hover:bg-rose-50 hover:text-rose-600"
            onClick={handleDelete}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};

export default ClipboardDetails;
