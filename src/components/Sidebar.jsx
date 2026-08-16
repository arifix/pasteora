import { FILTER_META, FILTER_ORDER } from "../lib/typeMeta";
import { MOCK_COUNTS, MOCK_TOTAL } from "../lib/mockData";
import { Trash2, Plus } from "lucide-react";
import logo from "../../assets/logo.png";

export function Sidebar({
  filter,
  onFilterChange,
  onClearAll,
  onPaste,
  count,
}) {
  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-zinc-200/80 bg-white/60">
      <div className="px-3 pt-5 pb-3">
        <div className="flex items-center pb-2">
          <img
            src={logo}
            alt="Pasteora"
            style={{
              height: 35,
            }}
          />
          <h2 className="px-2 text-xl font-semibold tracking-tight text-zinc-900">
            Pasteora
          </h2>
        </div>

        <button
          onClick={onPaste}
          className="group flex w-full items-center justify-center gap-2 rounded-lg bg-zinc-900 py-2 text-[13px] font-medium text-white transition hover:bg-zinc-800 active:scale-[0.98] hover:cursor-pointer"
        >
          <Plus className="h-4 w-4 transition group-hover:rotate-90" />
          Paste Item
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-1">
        <p className="px-2 pt-2 pb-1.5 text-[10px] font-medium uppercase tracking-wider text-zinc-400">
          Library
        </p>
        <ul className="space-y-0.5">
          {FILTER_ORDER.map((key) => {
            const meta = FILTER_META[key];
            const Icon = meta.icon;
            const active = filter === key;
            const count = MOCK_COUNTS[key] ?? 0;
            return (
              <li key={key}>
                <button
                  onClick={() => onFilterChange(key)}
                  className={`group flex w-full items-center gap-2.5 rounded-md px-2.5 py-[7px] text-[13px] transition ${
                    active
                      ? "bg-zinc-900/[0.06] text-zinc-900"
                      : "text-zinc-500 hover:bg-zinc-900/[0.04] hover:text-zinc-800"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active
                        ? "text-zinc-900"
                        : "text-zinc-400 group-hover:text-zinc-600"
                    }`}
                  />
                  <span className="flex-1 text-left">{meta.label}</span>
                  {count > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium tabular-nums transition ${
                        active
                          ? "bg-zinc-900/10 text-zinc-700"
                          : "bg-zinc-900/[0.05] text-zinc-400"
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-zinc-200/80 p-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-[10px] font-medium uppercase tracking-wider text-zinc-400">
            Total
          </span>
          <span className="text-[11px] font-medium tabular-nums text-zinc-500">
            {count}
          </span>
        </div>
        <button
          onClick={onClearAll}
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] text-zinc-500 transition hover:bg-rose-50 hover:text-rose-600"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear History
        </button>
      </div>
    </aside>
  );
}
