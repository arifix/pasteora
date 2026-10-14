import { useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  Copy,
  FileCode2,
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
  const [snippetTitle, setSnippetTitle] = useState("");
  const [snippetContent, setSnippetContent] = useState("");
  const [createSnippetAfterFolder, setCreateSnippetAfterFolder] =
    useState(false);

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
  }, []);

  const handleAddFolder = async (name, description) => {
    try {
      const folder = await window.pasteora.addFolder(name, description);
      if (!folder) return;
      await loadFolders();
      setSelectedFolder(folder.id);
      setFolderModalOpen(false);
      if (createSnippetAfterFolder) {
        setCreateSnippetAfterFolder(false);
        openCreate();
      }
    } catch (error) {
      toast.error("Could not create folder. It may already exist.");
      console.error(error);
    }
  };

  const handleSaveFolder = async (name, description) => {
    if (!editingFolder) return handleAddFolder(name, description);
    try {
      const renamed = await window.pasteora.renameFolder(
        editingFolder.id,
        name,
      );
      if (!renamed) throw new Error("Folder name is already in use");
      await window.pasteora.updateFolderDescription(
        editingFolder.id,
        description,
      );
      await loadFolders();
      setFolderModalOpen(false);
      setEditingFolder(null);
      toast.success("Folder updated");
    } catch (error) {
      toast.error("Could not update folder. The name may already be in use.");
      console.error(error);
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
    setSnippetTitle("");
    setSnippetContent("");
    setSnippetModalOpen(true);
  };

  const openEdit = (snippet) => {
    setEditingSnippet(snippet);
    setSnippetTitle(snippet.title);
    setSnippetContent(snippet.content);
    setSnippetModalOpen(true);
  };

  const saveSnippet = async (event) => {
    event.preventDefault();
    const folderId =
      editingSnippet?.folder_id ??
      (selectedFolder !== "all" ? selectedFolder : folders[0]?.id);
    if (!folderId) {
      setFolderModalOpen(true);
      return;
    }
    try {
      if (editingSnippet)
        await window.pasteora.updateSnippet(
          editingSnippet.id,
          snippetTitle.trim(),
          snippetContent,
          editingSnippet.type || "text",
        );
      else
        await window.pasteora.addSnippet(
          folderId,
          snippetTitle.trim(),
          snippetContent,
          "text",
        );
      await loadFolders();
      setSnippetModalOpen(false);
      setEditingSnippet(null);
      toast.success(editingSnippet ? "Snippet updated" : "Snippet saved");
    } catch (error) {
      toast.error("Could not save snippet");
      console.error("Failed to save snippet:", error);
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
    <div className="flex h-screen w-screen overflow-hidden bg-[#fafafa] text-slate-800">
      <Sidebar />
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="shrink-0 border-b border-slate-200 bg-white px-7 py-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-600">
                Your library
              </p>
              <h1 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">
                Saved snippets
              </h1>
              <p className="mt-1 text-sm text-slate-500">
                Keep reusable text and code close at hand.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingFolder(null);
                  setFolderModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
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
          <aside className="w-60 shrink-0 overflow-y-auto border-r border-slate-200 bg-white p-4">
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
                  <h2 className="text-base font-semibold text-slate-900">
                    {currentFolder?.name ?? "All snippets"}
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    {visibleSnippets.length}{" "}
                    {visibleSnippets.length === 1 ? "snippet" : "snippets"}
                  </p>
                </div>
                <label className="flex w-full max-w-xs items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-400 focus-within:border-blue-400">
                  <Search className="h-4 w-4 shrink-0" />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Find a snippet"
                    className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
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
                  {visibleSnippets.map((snippet) => (
                    <article
                      key={snippet.id}
                      className="group overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-slate-300 hover:shadow-sm"
                    >
                      <div className="flex items-start gap-3 px-4 pb-3 pt-4">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                          <FileCode2 className="h-4 w-4" />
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
                          onClick={async () => {
                            try {
                              await window.pasteora.writeClipboard(
                                snippet.content,
                              );
                              await window.pasteora.incrementSnippetCopyCount(
                                snippet.id,
                              );
                              toast.success("Copied to clipboard");
                            } catch {
                              toast.error("Could not copy snippet");
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Copy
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
                  ))}
                </div>
              ) : (
                <div className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/60 px-6 text-center">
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget)
              setSnippetModalOpen(false);
          }}
        >
          <form
            onSubmit={saveSnippet}
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {editingSnippet ? "Edit snippet" : "New snippet"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Save reusable text or code in your local library.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSnippetModalOpen(false)}
                aria-label="Close"
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <label className="mt-5 block text-xs font-medium text-slate-600">
              Title
              <input
                autoFocus
                required
                maxLength={120}
                value={snippetTitle}
                onChange={(event) => setSnippetTitle(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-400"
                placeholder="e.g. API request template"
              />
            </label>
            {!editingSnippet && (
              <label className="mt-4 block text-xs font-medium text-slate-600">
                Folder
                <select
                  value={
                    selectedFolder !== "all"
                      ? selectedFolder
                      : (folders[0]?.id ?? "")
                  }
                  onChange={(event) => setSelectedFolder(event.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm"
                >
                  <option value="" disabled>
                    Select a folder
                  </option>
                  {folders.map((folder) => (
                    <option key={folder.id} value={folder.id}>
                      {folder.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="mt-4 block text-xs font-medium text-slate-600">
              Content
              <textarea
                required
                rows={9}
                value={snippetContent}
                onChange={(event) => setSnippetContent(event.target.value)}
                className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 font-mono text-xs leading-5 outline-none focus:border-blue-400"
                placeholder="Paste your reusable text or code here"
              />
            </label>
            <div className="mt-5 flex justify-end gap-2">
              {!editingSnippet && !folders.length && (
                <button
                  type="button"
                  onClick={() => {
                    setCreateSnippetAfterFolder(true);
                    setSnippetModalOpen(false);
                    setFolderModalOpen(true);
                  }}
                  className="mr-auto text-xs font-medium text-blue-600"
                >
                  Create a folder first
                </button>
              )}
              <button
                type="button"
                onClick={() => setSnippetModalOpen(false)}
                className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!folders.length && !editingSnippet}
                className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40"
              >
                {editingSnippet ? "Save changes" : "Save snippet"}
              </button>
            </div>
          </form>
        </div>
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
