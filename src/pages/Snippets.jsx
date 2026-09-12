import { useEffect, useMemo, useState } from "react";
import {
  Folder,
  FolderPlus,
  MoreHorizontal,
  Plus,
  Search,
  Star,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import FolderItem from "../components/parts/FolderItem";
import FolderModal from "../components/modal/FolderModal";

const INITIAL_SNIPPETS = [
  {
    id: "1",
    title: "useDebounce",
    content:
      "function useDebounce(value, delay) {\\n  const [debounced, setDebounced] = useState(value);\\n  // ...\\n}",
    type: "code",
    folderId: "react",
    favorite: true,
    updatedAt: "2 days ago",
  },
  {
    id: "2",
    title: "API Response",
    content: '{\\n  "status": "success",\\n  "data": {}\\n}',
    type: "json",
    folderId: "api",
    favorite: false,
    updatedAt: "3 days ago",
  },
  {
    id: "3",
    title: "Tailwind Card",
    content: "rounded-xl border border-slate-200 bg-white p-4 shadow-sm",
    type: "code",
    folderId: "css",
    favorite: true,
    updatedAt: "5 days ago",
  },
];

const Snippets = () => {
  const [folders, setFolders] = useState([]);
  const [snippets, setSnippets] = useState(INITIAL_SNIPPETS);
  const [selectedFolder, setSelectedFolder] = useState("all");
  const [folderModalOpen, setFolderModalOpen] = useState(false);

  const loadFolders = async () => {
    try {
      const folders = await window.pasteora.getFolders();
      setFolders(folders);
    } catch (error) {
      console.error("Failed to load folders:", error);
    }
  };

  useEffect(() => {
    loadFolders();
  }, []);

  const handleAddFolder = () => {};

  const handleRenameFolder = () => {};

  const handleDeleteFolder = () => {};

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#fafafa] text-slate-800">
      <Sidebar />

      <main className="flex flex-1 flex-col overflow-hidden">
        <header className="shrink-0 border-b border-slate-200 bg-white p-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="font-semibold text-slate-900">Saved Snippets</h1>
            </div>

            <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-blue-700"
              onClick={() => setFolderModalOpen(true)}
            >
              <FolderPlus className="h-3.5 w-3.5" />
              New Folder
            </button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          <aside className="w-52 shrink-0 overflow-y-auto border-r border-slate-200 bg-white p-3">
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Library
              </span>
              <button
                type="button"
                onClick={() => setFolderModalOpen(true)}
                className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                title="New folder"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>

            <ul className="space-y-0.5">
              <FolderItem
                icon={Folder}
                label="All Snippets"
                count={snippets.length}
                active={selectedFolder === "all"}
                onClick={() => setSelectedFolder("all")}
              />

              <FolderItem
                icon={Star}
                label="Favorites"
                count={snippets.filter((s) => s.favorite).length}
                active={selectedFolder === "favorites"}
                onClick={() => setSelectedFolder("favorites")}
              />
            </ul>

            <div className="mb-2 mt-6 px-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Folders
            </div>

            <ul className="space-y-0.5">
              {folders.map((folder) => (
                <FolderItem
                  key={folder.id}
                  icon={Folder}
                  label={folder.name}
                  count={
                    snippets.filter((s) => s.folderId === folder.id).length
                  }
                  active={selectedFolder === folder.id}
                  onClick={() => setSelectedFolder(folder.id)}
                />
              ))}
            </ul>
          </aside>
        </div>
      </main>

      {folderModalOpen && (
        <FolderModal
          onCancel={() => {
            setFolderModalOpen(false);
          }}
        />
      )}
    </div>
  );
};

export default Snippets;
