import { useContext } from "react";
import { appContext } from "../contexts/appContext";
import icon from "../../assets/icon_big.png";
import { menuItems } from "../utils/const";

const Sidebar = () => {
  const { currentPage, setCurrentPage } = useContext(appContext);

  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-slate-200/80 bg-white">
      <div className="px-5 py-5">
        <div className="flex items-center gap-3">
          <img src={icon} alt="Pasteora" className="h-10 w-10 shadow-sm" />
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

      <nav className="flex flex-col gap-2 border-t border-slate-100 px-3 py-4">
        <p className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
          Workspace
        </p>
        <ul className="flex flex-col gap-1">
          {menuItems.map(({ id, label, icon: Icon }) => {
            const active = currentPage === id;

            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => setCurrentPage(id)}
                  className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors ${
                    active
                      ? "bg-blue-50 text-blue-700"
                      : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${active ? "text-blue-600" : "text-slate-400"}`}
                  />
                  <span>{label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-auto border-t border-slate-100 px-5 py-4">
        <p className="text-sm text-slate-400 text-center">
          Crafted by{" "}
          <span className="font-medium text-slate-600">Arif Khan</span>
        </p>
      </div>
    </aside>
  );
};

export default Sidebar;
