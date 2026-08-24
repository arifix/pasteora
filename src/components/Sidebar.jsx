import { FILTER_META, FILTER_ORDER } from "../lib/typeMeta";
import { Trash2, Plus, Settings, User } from "lucide-react";
import icon from "../../assets/icon.png";
import { useContext, useEffect, useState } from "react";
import { appContext } from "../contexts/appContext";

const Sidebar = ({ filter, onFilterChange, onClearAll, onPaste, count }) => {
  const [clipCount, setClipCount] = useState([]);

  const { currentPage, setCurrentPage } = useContext(appContext);

  // counts clips from SQLite
  const countClips = async () => {
    try {
      const clipsCount = await window.pasteora.getClipCountByType();
      setClipCount(clipsCount);
    } catch (error) {
      console.error("Failed to load clips:", error);
    }
  };

  // Load database when app starts
  useEffect(() => {
    countClips();
  }, []);

  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-slate-200/80 bg-white/60">
      <div className="px-3 pt-5 pb-3">
        <div className="flex items-center pb-2 mb-1">
          <img
            src={icon}
            alt="Pasteora"
            style={{
              height: 35,
            }}
          />
          <h2 className="text-xl text-slate-900 tracking-tight ml-2">
            Pasteora
          </h2>
        </div>

        <button
          onClick={onPaste}
          className="group flex w-full items-center justify-center gap-2 rounded-lg bg-slate-800 py-2 text-sm font-medium text-white transition hover:bg-slate-700 active:scale-[0.98] hover:cursor-pointer"
        >
          <Plus className="h-4 w-4 transition group-hover:rotate-90" />
          Paste Item
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2 py-1">
        <p className="px-2 pt-2 pb-1.5 text-xs font-medium uppercase tracking-wider text-slate-400">
          Library
        </p>
        <ul className="space-y-0.5">
          {FILTER_ORDER.map((key) => {
            const meta = FILTER_META[key];
            const Icon = meta.icon;
            const active = filter === key;
            const count = clipCount[key];
            return (
              <li key={key}>
                <button
                  onClick={() => onFilterChange(key)}
                  className={`group flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.75 text-sm transition hover:cursor-pointer ${
                    active
                      ? "bg-slate-900/6 text-slate-900"
                      : "text-slate-500 hover:bg-slate-900/4 hover:text-slate-800"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      active
                        ? "text-slate-900"
                        : "text-slate-400 group-hover:text-slate-600"
                    }`}
                  />
                  <span className="flex-1 text-left">{meta.label}</span>
                  {count > 0 && (
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-medium tabular-nums transition ${
                        active
                          ? "bg-slate-900/10 text-slate-700"
                          : "bg-slate-900/5 text-slate-500"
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

      <div className="px-3 mb-3 flex items-center justify-between">
        <span className="text-xs uppercase tracking-wider text-slate-400">
          Total Snippet
        </span>
        <span className="text-xs tabular-nums text-slate-500">{count}</span>
      </div>
      <div className="border-t border-slate-200/80 p-3">
        <button
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-slate-500 transition hover:bg-blue-50 hover:text-blue-600 hover:cursor-pointer"
          onClick={() => setCurrentPage("account")}
        >
          <User className="h-3.5 w-3.5" />
          Account
        </button>
        <button
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-slate-500 transition hover:bg-blue-50 hover:text-blue-600 hover:cursor-pointer"
          onClick={() => setCurrentPage("settings")}
        >
          <Settings className="h-3.5 w-3.5" />
          Settings
        </button>
        {/* <button
          onClick={onClearAll}
          className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-slate-500 transition hover:bg-rose-50 hover:text-rose-600 hover:cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Clear History
        </button> */}
      </div>
    </aside>
  );
};

export default Sidebar;
