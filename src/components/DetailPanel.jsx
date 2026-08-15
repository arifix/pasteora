import { useState } from "react";
import { TYPE_META } from "../lib/typeMeta";
import {
  Copy,
  Check,
  Pin,
  PinOff,
  Trash2,
  X,
  Clock,
  Hash,
  Repeat,
  Type as TypeIcon,
} from "lucide-react";

function formatFullDate(ts) {
  return new Date(ts).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function formatBytes(str) {
  const bytes = new Blob([str]).size;
  if (bytes < 1024) return `${bytes} B`;
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const units = ["B", "KB", "MB", "GB"];
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

function lineCount(str) {
  if (!str) return 0;
  return str.split(/\r\n|\r|\n/).length;
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="flex items-center gap-1.5 text-zinc-400">
        <Icon className="h-3 w-3" />
        {label}
      </dt>
      <dd className="truncate font-medium text-zinc-700" title={value}>
        {value}
      </dd>
    </div>
  );
}

export function DetailPanel({ item, onClose }) {
  const [copied, setCopied] = useState(false);
  const meta = TYPE_META[item.type];
  const Icon = meta.icon;

  const handleCopy = () => {
    setCopied(true);
    setTimeout(() => setCopied(false), 1400);
  };

  const pinUnpin = async () => {
    await window.pasteora.togglePin(1);
    alert("Ok");
  };

  return (
    <aside className="flex w-[400px] shrink-0 flex-col border-l border-zinc-200/80 bg-white/60">
      <div className="flex items-center justify-between border-b border-zinc-200/80 px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-lg border ${meta.badge}`}
          >
            <Icon className={`h-4 w-4 ${meta.accent}`} />
          </span>
          <span
            className={`rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${meta.badge}`}
          >
            {meta.label}
          </span>
        </div>
        <button
          onClick={onClose}
          className="rounded-md p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 overflow-auto p-4">
        <pre className="whitespace-pre-wrap break-words rounded-lg border border-zinc-200 bg-zinc-50 p-3.5 font-mono text-[12px] leading-relaxed text-zinc-700">
          {item.content}
        </pre>
      </div>

      <div className="border-t border-zinc-200/80 px-4 py-3">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-[11px]">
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
            value={`${item.copiedCount} times`}
          />
          <Stat icon={Hash} label="Size" value={formatBytes(item.content)} />
          <Stat icon={Pin} label="Pinned" value={item.pinned ? "Yes" : "No"} />
        </dl>

        <div className="mt-4 flex items-center gap-2">
          <button
            onClick={handleCopy}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-[13px] font-medium transition ${
              copied
                ? "bg-emerald-50 text-emerald-600"
                : "bg-zinc-900 text-white hover:bg-zinc-800"
            }`}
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
            className="flex items-center justify-center rounded-lg border border-zinc-200 bg-white px-3 py-2 text-zinc-500 transition hover:bg-amber-50 hover:text-amber-600"
            onClick={pinUnpin}
          >
            {item.pinned ? (
              <PinOff className="h-4 w-4" />
            ) : (
              <Pin className="h-4 w-4" />
            )}
          </button>
          <button
            title="Delete"
            className="flex items-center justify-center rounded-lg border border-zinc-200 bg-white px-3 py-2 text-zinc-500 transition hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
