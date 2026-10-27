import { useContext } from "react";
import toast from "react-hot-toast";
import { appContext } from "../contexts/appContext";
import icon from "../../assets/icon_big.png";
import { menuItems } from "../utils/const";
import { isMac, modKey } from "../utils/helper";

const Sidebar = () => {
  const { currentPage, setCurrentPage, settings, updateSetting } =
    useContext(appContext);
  const monitoring = settings?.clipboardMonitoring ?? true;

  const toggleMonitoring = () =>
    updateSetting("clipboardMonitoring", !monitoring)
      .then(() =>
        toast(monitoring ? "Clipboard monitoring paused" : "Monitoring resumed"),
      )
      .catch(() => toast.error("Could not change clipboard monitoring"));

  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-slate-200/80 bg-surface">
      {/* Leaves room for the macOS traffic lights and drags the window. */}
      <div className={`drag px-5 pb-5 ${isMac() ? "pt-12" : "pt-5"}`}>
        <div className="flex items-center gap-3">
          <img src={icon} alt="" className="h-9 w-9" draggable={false} />
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold tracking-tight text-slate-900">
              Pasteora
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Clipboard manager
            </p>
          </div>
        </div>
      </div>

      <nav
        aria-label="Main"
        className="flex flex-col gap-2 border-t border-slate-100 px-3 py-4"
      >
        <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          Workspace
        </p>
        <ul className="flex flex-col gap-1">
          {menuItems.map(({ id, label, icon: Icon }, index) => {
            const active = currentPage === id;

            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => setCurrentPage(id)}
                  aria-current={active ? "page" : undefined}
                  className={`group flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                    active
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${active ? "text-blue-600" : "text-slate-400"}`}
                  />
                  <span className="flex-1 text-left">{label}</span>
                  <kbd className="text-[10px] text-slate-400 opacity-0 transition group-hover:opacity-100">
                    {modKey()}
                    {index + 1}
                  </kbd>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-auto space-y-3 border-t border-slate-100 px-4 py-4">
        <button
          type="button"
          onClick={toggleMonitoring}
          disabled={!settings}
          title={monitoring ? "Pause clipboard monitoring" : "Resume clipboard monitoring"}
          className="flex w-full items-center gap-2.5 rounded-lg border border-slate-200 px-3 py-2 text-left transition hover:bg-slate-50"
        >
          <span className="relative flex h-2 w-2">
            {monitoring && (
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
            )}
            <span
              className={`relative inline-flex h-2 w-2 rounded-full ${
                monitoring ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-medium text-slate-700">
              {monitoring ? "Monitoring" : "Paused"}
            </span>
            <span className="block text-[11px] text-slate-400">
              {monitoring ? "Click to pause" : "Click to resume"}
            </span>
          </span>
        </button>
        <p className="text-center text-[11px] text-slate-400">
          Crafted by{" "}
          <span className="font-medium text-slate-600">Arif Khan</span>
        </p>
      </div>
    </aside>
  );
};

export default Sidebar;
