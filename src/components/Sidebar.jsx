import { useContext, useState } from "react";
import ConfirmModal from "../components/ConfirmModal";
import { appContext } from "../contexts/appContext";
import {
  Trash2,
  Plus,
  Settings,
  User,
  LayoutDashboard,
  Folder,
} from "lucide-react";
import icon from "../../assets/icon.png";
import PasteModal from "./PasteModal";

const menuItems = [
  {
    id: "snippets",
    label: "Snippets",
    icon: LayoutDashboard,
  },
  {
    id: "saved-snippets",
    label: "Saved Snippets",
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

const Sidebar = ({ onPaste }) => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteValue, setPasteValue] = useState("");
  const { currentPage, setCurrentPage } = useContext(appContext);

  const saveNote = async () => {
    await window.pasteora.addClip("Hello Pasteora", "text");
    setPasteValue("");
    setPasteOpen(false);
  };

  return (
    <aside className="flex w-56 shrink-0 flex-col border-r border-slate-200/80 bg-white/60">
      <div className="px-3 pt-5 pb-4">
        <div className="flex items-center pb-1">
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

        {/* <button
          onClick={() => setPasteOpen(true)}
          className="group flex w-full items-center justify-center gap-2 rounded-lg bg-slate-800 py-2 text-sm font-medium text-white transition hover:bg-slate-700 active:scale-[0.98] hover:cursor-pointer"
        >
          <Plus className="h-4 w-4 transition group-hover:rotate-90" />
          Paste Item
        </button> */}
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
          {/* <li className="border-t border-slate-200 mt-3 pt-2">
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-sm text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear History</span>
            </button>
          </li> */}
        </ul>
      </nav>

      <ConfirmModal
        open={confirmOpen}
        title="Clear clipboard history?"
        message="This will permanently remove all non-pinned items from your history. Pinned items will be kept."
        confirmLabel="Clear all"
        onConfirm={() => setConfirmOpen(false)}
        onCancel={() => setConfirmOpen(false)}
      />

      <PasteModal
        open={pasteOpen}
        value={pasteValue}
        onChange={setPasteValue}
        onSubmit={saveNote}
        onCancel={() => {
          setPasteOpen(false);
          setPasteValue("");
        }}
      />
    </aside>
  );
};

export default Sidebar;
