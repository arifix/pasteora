import { useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  FileCode2,
  FileDown,
  FileUp,
  Folder,
  FolderPlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import Sidebar from "../components/Sidebar";
import FolderItem from "../components/parts/FolderItem";
import FolderModal from "../components/modal/FolderModal";
import ConfirmModal from "../components/modal/ConfirmModal";
import SnippetModal from "../components/modal/SnippetModal";
import { ipcErrorMessage } from "../utils/helper";
import { getTypeMeta } from "../lib/typeMeta";

const Snippets = () => {
  const [folders, setFolders] = useState([]);
  const [snippets, setSnippets] = useState([]);
  const [selectedFolder, setSelectedFolder] = useState("all");
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [editingFolder, setEditingFolder] = useState(null);
  const [deletingFolder, setDeletingFolder] = useState(null);
  const [snippetModalOpen, setSnippetModalOpen] = useState(false);
  const [editingSnippet, setEditingSnippet] = useState(null);
  const [deletingSnippet, setDeletingSnippet] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const loadFolders = async () => {
    try {
      const [nextFolders, all] = await Promise.all([
        window.pasteora.getFolders(),
        window.pasteora.getAllSnippets(),
      ]);
      setFolders(nextFolders);
      setSnippets(all);
    } catch (error) {
      console.error("Failed to load snippets:", error);
    }
  };

  useEffect(() => {
    loadFolders();
    // Imports and restores from other pages or the main process.
    return window.pasteora.onSnippetsChanged(loadFolders);
  }, []);

  const importClipy = async () => {
    try {
      const result = await window.pasteora.importClipySnippets();
      if (result.canceled) return;
      await loadFolders();
      toast.success(
        `Imported ${result.folders} ${result.folders === 1 ? "folder" : "folders"} and ${result.snippets} ${result.snippets === 1 ? "snippet" : "snippets"}` +
          (result.skipped ? ` (${result.skipped} already present)` : ""),
        { duration: 4000 },
      );
    } catch (error) {
      toast.error(ipcErrorMessage(error, "Could not import Clipy snippets"));
    }
  };

  const exportClipy = async () => {
    try {
      const result = await window.pasteora.exportClipySnippets();
      if (!result.canceled)
        toast.success(`Exported ${result.snippets} snippets in Clipy format`);
    } catch (error) {
      toast.error(ipcErrorMessage(error, "Could not export snippets"));
    }
  };

  const handleSaveFolder = async (name, description) => {
    try {
      if (editingFolder) {
        await window.pasteora.updateFolder(editingFolder.id, name, description);
        toast.success("Folder updated");
      } else {
        const folder = await window.pasteora.addFolder(name, description);
        // Opened from the snippet dialog: stay there with the new folder.
        if (!snippetModalOpen && folder) setSelectedFolder(folder.id);
      }
      await loadFolders();
      setFolderModalOpen(false);
      setEditingFolder(null);
    } catch (error) {
      toast.error(ipcErrorMessage(error, "Could not save folder"));
    }
  };

  const deleteFolder = async () => {
    if (!deletingFolder) return;
    try {
      await window.pasteora.deleteFolder(deletingFolder.id);
      if (selectedFolder === deletingFolder.id) setSelectedFolder("all");
      await loadFolders();
      toast.success("Folder deleted");
    } catch (error) {
      toast.error("Could not delete folder");
      console.error(error);
    }
    setDeletingFolder(null);
  };

  const openCreate = () => {
    setEditingSnippet(null);
    setSnippetModalOpen(true);
  };

  const openEdit = (snippet) => {
    setEditingSnippet(snippet);
    setSnippetModalOpen(true);
  };

  const closeSnippetModal = () => {
    setSnippetModalOpen(false);
    setEditingSnippet(null);
  };

  const saveSnippet = async ({ title, content, folderId }) => {
    try {
      if (editingSnippet)
        await window.pasteora.updateSnippet(
          editingSnippet.id,
          title,
          content,
          folderId,
        );
      else await window.pasteora.addSnippet(folderId, title, content);
      await loadFolders();
      toast.success(editingSnippet ? "Snippet updated" : "Snippet saved");
      closeSnippetModal();
    } catch (error) {
      toast.error(ipcErrorMessage(error, "Could not save snippet"));
      throw error;
    }
  };

  const copySnippet = async (snippet) => {
    try {
      await window.pasteora.copySnippet(snippet.id);
      setCopiedId(snippet.id);
      setTimeout(
        () => setCopiedId((current) => (current === snippet.id ? null : current)),
        1400,
      );
    } catch {
      toast.error("Could not copy snippet");
    }
  };

  const deleteSnippet = async () => {
    if (!deletingSnippet) return;
    try {
      await window.pasteora.deleteSnippet(deletingSnippet.id);
      await loadFolders();
      toast.success("Snippet deleted");
    } catch (error) {
      toast.error("Could not delete snippet");
      console.error(error);
    }
    setDeletingSnippet(null);
  };

  const visibleSnippets = useMemo(
    () =>
      snippets.filter(
        (item) =>
          (selectedFolder === "all" || item.folder_id === selectedFolder) &&
          (!deferredQuery.trim() ||
            `${item.title} ${item.content}`
              .toLowerCase()
              .includes(deferredQuery.trim().toLowerCase())),
      ),
    [snippets, selectedFolder, deferredQuery],
  );
  const currentFolder = folders.find((folder) => folder.id === selectedFolder);
  const folderNames = useMemo(
    () => new Map(folders.map((folder) => [folder.id, folder.name])),
    [folders],
  );
  const snippetCounts = useMemo(() => {
    const counts = new Map();
    for (const snippet of snippets)
      counts.set(snippet.folder_id, (counts.get(snippet.folder_id) || 0) + 1);
    return counts;
  }, [snippets]);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas text-slate-800">
      <Sidebar />
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="drag shrink-0 border-b border-slate-200 bg-surface px-7 py-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-600">
                Your library
              </p>
              <h1 className="mt-1 text-[22px] font-bold text-slate-900">
                Saved snippets
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Keep reusable text and code close at hand.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={importClipy}
                title="Import a snippets.xml file exported from Clipy"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-surface px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <FileDown className="h-4 w-4" />
                Import from Clipy
              </button>
              <button
                type="button"
                onClick={exportClipy}
                disabled={!snippets.length}
                title="Save snippets as XML that Clipy can import"
                aria-label="Export snippets for Clipy"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-surface px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <FileUp className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingFolder(null);
                  setFolderModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-surface px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <FolderPlus className="h-4 w-4" />
                New folder
              </button>
              <button
                type="button"
                onClick={openCreate}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2.5 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
              >
                <Plus className="h-4 w-4" />
                New snippet
              </button>
            </div>
          </div>
        </header>
        <div className="flex min-h-0 flex-1">
          <aside className="w-60 shrink-0 overflow-y-auto border-r border-slate-200 bg-surface p-4">
            <div className="mb-2 flex items-center justify-between px-2">
              <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                Library
              </span>
              <button
                type="button"
                onClick={() => {
                  setEditingFolder(null);
                  setFolderModalOpen(true);
                }}
                title="New folder"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <ul className="space-y-1">
              <FolderItem
                icon={Folder}
                label="All snippets"
                count={snippets.length}
                active={selectedFolder === "all"}
                onClick={() => setSelectedFolder("all")}
              />
            </ul>
            <div className="mb-2 mt-7 px-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              Folders
            </div>
            <ul className="space-y-1">
              {folders.map((folder) => (
                <FolderItem
                  key={folder.id}
                  icon={Folder}
                  label={folder.name}
                  count={snippetCounts.get(folder.id) || 0}
                  active={selectedFolder === folder.id}
                  onClick={() => setSelectedFolder(folder.id)}
                  onEdit={() => {
                    setEditingFolder(folder);
                    setFolderModalOpen(true);
                  }}
                  onDelete={() => setDeletingFolder(folder)}
                />
              ))}
            </ul>
            {!folders.length && (
              <p className="px-2 py-2 text-xs leading-5 text-slate-400">
                Create a folder to organize your snippets.
              </p>
            )}
          </aside>
          <section className="min-w-0 flex-1 overflow-y-auto p-6">
            <div className="mx-auto max-w-5xl">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-[17px] font-bold text-slate-900">
                    {currentFolder?.name ?? "All snippets"}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {visibleSnippets.length}{" "}
                    {visibleSnippets.length === 1 ? "snippet" : "snippets"}
                    {currentFolder?.description && (
                      <> · {currentFolder.description}</>
                    )}
                  </p>
                </div>
                <label className="flex w-full max-w-xs items-center gap-2 rounded-lg border border-slate-200 bg-surface px-3 py-2 text-sm text-slate-400 focus-within:border-blue-400">
                  <Search className="h-4 w-4 shrink-0" />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    type="search"
                    aria-label="Find a snippet"
                    onKeyDown={(event) => {
                      if (event.key === "Escape") setQuery("");
                    }}
                    placeholder="Find a snippet"
                    className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400 [&::-webkit-search-cancel-button]:hidden"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      aria-label="Clear search"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </label>
              </div>
              {visibleSnippets.length ? (
                <div className="grid gap-3 xl:grid-cols-2">
                  {visibleSnippets.map((snippet) => {
                    const meta = getTypeMeta(snippet.type);
                    const TypeIcon = meta.icon;
                    return (
                    <article
                      key={snippet.id}
                      className="group overflow-hidden rounded-xl border border-slate-200 bg-surface transition hover:border-slate-300 hover:shadow-sm"
                    >
                      <div className="flex items-start gap-3 px-4 pb-3 pt-4">
                        <span
                          title={meta.label}
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${meta.badge}`}
                        >
                          <TypeIcon className={`h-4 w-4 ${meta.accent}`} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <h3 className="truncate text-sm font-semibold text-slate-900">
                            {snippet.title}
                          </h3>
                          <p className="mt-1 text-[11px] text-slate-400">
                            {folderNames.get(snippet.folder_id) ?? "Unfiled"}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => copySnippet(snippet)}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
                            copiedId === snippet.id
                              ? "border-emerald-200 bg-emerald-50 text-emerald-600"
                              : "border-slate-200 text-slate-600 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                          }`}
                        >
                          {copiedId === snippet.id ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          {copiedId === snippet.id ? "Copied" : "Copy"}
                        </button>
                      </div>
                      <pre className="mx-4 mb-3 max-h-36 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3 font-mono text-[11px] leading-5 text-slate-600">
                        {snippet.content}
                      </pre>
                      <div className="flex items-center justify-end gap-1 border-t border-slate-100 px-3 py-2">
                        <button
                          type="button"
                          onClick={() => openEdit(snippet)}
                          className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingSnippet(snippet)}
                          className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </article>
                    );
                  })}
                </div>
              ) : (
                <div className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-surface px-6 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                    <FileCode2 className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 text-sm font-semibold text-slate-800">
                    {query ? "No snippets found" : "Nothing saved here yet"}
                  </h3>
                  <p className="mt-1 max-w-xs text-xs leading-5 text-slate-500">
                    {query
                      ? "Try another title or phrase."
                      : "Add a reusable response, code block, or text template to get started."}
                  </p>
                  {!query && (
                    <button
                      type="button"
                      onClick={openCreate}
                      className="mt-4 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700"
                    >
                      Create a snippet
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {folderModalOpen && (
        <FolderModal
          folder={editingFolder}
          onCancel={() => {
            setFolderModalOpen(false);
            setEditingFolder(null);
          }}
          onCreate={handleSaveFolder}
        />
      )}
      {snippetModalOpen && (
        <SnippetModal
          snippet={editingSnippet}
          folders={folders}
          defaultFolderId={selectedFolder !== "all" ? selectedFolder : undefined}
          onSave={saveSnippet}
          onCancel={closeSnippetModal}
          onCreateFolder={() => {
            setEditingFolder(null);
            setFolderModalOpen(true);
          }}
        />
      )}
      <ConfirmModal
        open={Boolean(deletingSnippet)}
        title="Delete this snippet?"
        message={`“${deletingSnippet?.title ?? "Snippet"}” will be removed from your library.`}
        confirmLabel="Delete snippet"
        onConfirm={deleteSnippet}
        onCancel={() => setDeletingSnippet(null)}
      />
      <ConfirmModal
        open={Boolean(deletingFolder)}
        title="Delete this folder?"
        message={`“${deletingFolder?.name ?? "Folder"}” and all ${deletingFolder?.snippet_count ?? 0} saved snippets inside it will be removed from your library.`}
        confirmLabel="Delete folder"
        onConfirm={deleteFolder}
        onCancel={() => setDeletingFolder(null)}
      />
    </div>
  );
};

export default Snippets;
