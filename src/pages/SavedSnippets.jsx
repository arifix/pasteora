import { useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  Folder,
  FolderPlus,
  MoreHorizontal,
  Plus,
  Search,
  Star,
  X,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import PasteModal from "../components/PasteModal";

// const INITIAL_FOLDERS = [
//   { id: "frontend", name: "Frontend", count: 8 },
//   { id: "react", name: "React", count: 6 },
//   { id: "css", name: "CSS", count: 4 },
//   { id: "backend", name: "Backend", count: 5 },
//   { id: "api", name: "API", count: 3 },
// ];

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

const SavedSnippets = () => {
  const [folders, setFolders] = useState([]);
  const [snippets, setSnippets] = useState(INITIAL_SNIPPETS);
  const [selectedFolder, setSelectedFolder] = useState("all");
  const [query, setQuery] = useState("");
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [folderDes, setFolderDes] = useState("");
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteValue, setPasteValue] = useState("");

  // Load clips from SQLite
  const loadFolders = async () => {
    try {
      const folders = await window.pasteora.getFolders();
      setFolders(folders);
    } catch (error) {
      console.error("Failed to load folders:", error);
    }
  };

  // Load database when app starts
  useEffect(() => {
    loadFolders();
  }, []);

  const addFolder = async () => {
    const name = folderName.trim();
    if (!name) return;

    const des = folderDes.trim();
    if (!des) return;

    const folder = {
      id: crypto.randomUUID(),
      name,
      des,
      count: 0,
    };

    await window.pasteora.addFolder(name, des);

    setFolders((current) => [...current, folder]);
    setSelectedFolder(folder.id);
    setFolderName("");
    setFolderDes("");
    setFolderModalOpen(false);
  };

  const selectedFolderData = folders.find((f) => f.id === selectedFolder);

  const visibleSnippets = useMemo(() => {
    let result = snippets;

    if (selectedFolder === "favorites") {
      result = result.filter((snippet) => snippet.favorite);
    } else if (selectedFolder !== "all") {
      result = result.filter((snippet) => snippet.folderId === selectedFolder);
    }

    if (query.trim()) {
      const q = query.toLowerCase();
      result = result.filter(
        (snippet) =>
          snippet.title.toLowerCase().includes(q) ||
          snippet.content.toLowerCase().includes(q),
      );
    }

    return result;
  }, [snippets, selectedFolder, query]);

  function createFolder() {}

  function deleteFolder() {
    if (selectedFolder === "all" || selectedFolder === "favorites") return;

    setFolders((current) =>
      current.filter((folder) => folder.id !== selectedFolder),
    );

    setSnippets((current) =>
      current.map((snippet) =>
        snippet.folderId === selectedFolder
          ? { ...snippet, folderId: null }
          : snippet,
      ),
    );

    setSelectedFolder("all");
  }

  const saveNote = async () => {
    await window.pasteora.addClip("Hello Pasteora", "text");
    setPasteValue("");
    setPasteOpen(false);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#fafafa] text-slate-800">
      <Sidebar />

      <main className="flex flex-1 flex-col overflow-hidden">
        <header className="shrink-0 border-b border-slate-200 bg-white p-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-lg font-semibold text-slate-900">
                Saved Snippets
              </h1>
            </div>

            <button
              type="button"
              onClick={() => setFolderModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-blue-700"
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

          <section className="min-w-0 flex-1 overflow-y-auto p-5">
            <div className="mx-auto max-w-4xl">
              <div className="mb-5 flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    {selectedFolder === "all"
                      ? "All Snippets"
                      : selectedFolder === "favorites"
                        ? "Favorites"
                        : selectedFolderData?.name}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {visibleSnippets.length}{" "}
                    {visibleSnippets.length === 1 ? "snippet" : "snippets"}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {selectedFolder !== "all" &&
                    selectedFolder !== "favorites" && (
                      <button
                        type="button"
                        onClick={deleteFolder}
                        className="rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        Delete folder
                      </button>
                    )}

                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700"
                    onClick={() => setPasteOpen(true)}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Snippet
                  </button>
                </div>
              </div>

              <div className="mb-4 flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                <Search className="h-4 w-4 text-slate-400" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search saved snippets..."
                  className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
                />
              </div>

              {visibleSnippets.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center">
                  <Folder className="mx-auto h-7 w-7 text-slate-300" />
                  <h3 className="mt-3 text-sm font-medium text-slate-700">
                    No snippets found
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">
                    Save a clipboard item to build your snippet library.
                  </p>
                </div>
              ) : (
                <div className="grid gap-3 xl:grid-cols-2">
                  {visibleSnippets.map((snippet) => (
                    <SavedSnippetCard
                      key={snippet.id}
                      snippet={snippet}
                      onToggleFavorite={() =>
                        setSnippets((current) =>
                          current.map((item) =>
                            item.id === snippet.id
                              ? { ...item, favorite: !item.favorite }
                              : item,
                          ),
                        )
                      }
                    />
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>

        {folderModalOpen && (
          <CreateFolderModal
            name={folderName}
            des={folderDes}
            onChange={setFolderName}
            onCreate={addFolder}
            onCancel={() => {
              setFolderName("");
              setFolderDes("");
              setFolderModalOpen(false);
            }}
          />
        )}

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
      </main>
    </div>
  );
};

export default SavedSnippets;

function FolderItem({ icon: Icon, label, count, active, onClick }) {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition ${
          active
            ? "bg-blue-50 text-blue-600"
            : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
        }`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span className="min-w-0 flex-1 truncate text-left">{label}</span>
        {count > 0 && (
          <span className="text-xs tabular-nums text-slate-400">{count}</span>
        )}
      </button>
    </li>
  );
}

function SavedSnippetCard({ snippet, onToggleFavorite }) {
  return (
    <article className="group rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 hover:shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">
          {snippet.title}
        </h3>

        <button
          type="button"
          onClick={onToggleFavorite}
          className={`shrink-0 rounded-md p-1.5 transition ${
            snippet.favorite
              ? "text-amber-500 hover:bg-amber-50"
              : "text-slate-300 hover:bg-slate-50 hover:text-slate-500"
          }`}
          title="Toggle favorite"
        >
          <Star
            className="h-3.5 w-3.5"
            fill={snippet.favorite ? "currentColor" : "none"}
          />
        </button>

        <button
          type="button"
          className="shrink-0 rounded-md p-1.5 text-slate-300 hover:bg-slate-50 hover:text-slate-600"
          title="More"
        >
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </div>

      <pre className="mb-4 max-h-28 overflow-hidden whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 font-mono text-xs leading-5 text-slate-600">
        {snippet.content}
      </pre>

      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="rounded-md bg-violet-50 px-2 py-1 text-[11px] font-medium text-violet-600">
            {snippet.type}
          </span>
        </div>

        <span className="text-[11px] text-slate-400">{snippet.updatedAt}</span>
      </div>
    </article>
  );
}

function CreateFolderModal({ name, des, onChange, onCreate, onCancel }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/20 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onCancel();
      }}
    >
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <FolderPlus className="h-4 w-4" />
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-slate-900">
              Create folder
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Organize your saved snippets into a folder.
            </p>
          </div>

          <button
            type="button"
            onClick={onCancel}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5">
          <label className="mb-1.5 block text-xs font-medium text-slate-600">
            Folder name
          </label>

          <input
            autoFocus
            value={name}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") onCreate();
            }}
            placeholder="e.g. React Hooks"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="mt-5">
          <label className="mb-1.5 block text-xs font-medium text-slate-600">
            Folder Description
          </label>

          <input
            autoFocus
            value={des}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") onCreate();
            }}
            placeholder="e.g. React Hooks"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onCreate}
            disabled={!name.trim()}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Create folder
          </button>
        </div>
      </div>
    </div>
  );
}
