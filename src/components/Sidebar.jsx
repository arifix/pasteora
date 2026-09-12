import { useContext, useState } from "react";
import { appContext } from "../contexts/appContext";
import { Settings, User, LayoutDashboard, Folder } from "lucide-react";
import icon from "../../assets/icon.png";

const menuItems = [
  {
    id: "history",
    label: "History",
    icon: LayoutDashboard,
  },
  {
    id: "snippets",
    label: "Snippets",
    icon: Folder,
  },
  {
    id: "account",
    label: "Account",
    icon: User,
  },
  {
    id: "preferences",
    label: "Preferences",
    icon: Settings,
  },
];

const Sidebar = () => {
  const { currentPage, setCurrentPage } = useContext(appContext);

  return (
    <aside className="flex w-52 shrink-0 flex-col border-r border-slate-200/80 bg-white/60">
      <div className="px-3 pt-5 pb-4">
        <div className="flex items-center">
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
      </div>

      <nav className="flex flex-col gap-2 border-t border-slate-200 p-3 pt-2">
        <ul className="flex flex-col gap-2">
          {menuItems.map(({ id, label, icon: Icon }) => {
            const active = currentPage === id;

            return (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => setCurrentPage(id)}
                  className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-sm transition hover:cusr ${
                    active
                      ? "bg-blue-50 text-blue-600"
                      : "text-slate-500 hover:bg-blue-50 hover:text-blue-600"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-auto p-3 text-center">
        <div className="mx-auto h-px w-24 bg-gray-200 mb-3" />

        <p className="text-sm text-gray-400 tracking-wide">
          Crafted by{" "}
          <span className="font-semibold text-gray-600">Arif Khan</span>
        </p>
      </div>
    </aside>
  );
};

export default Sidebar;
