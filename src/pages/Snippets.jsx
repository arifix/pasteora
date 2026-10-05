import { useEffect, useState } from "react";
import {
  Folder,
  FolderPlus,
  Plus,
} from "lucide-react";
import Sidebar from "../components/Sidebar";
import FolderItem from "../components/parts/FolderItem";
import FolderModal from "../components/modal/FolderModal";
import toast from "react-hot-toast";

const Snippets = () => {
  const [folders, setFolders] = useState([]);
  const [snippets, setSnippets] = useState([]);
  const [selectedFolder, setSelectedFolder] = useState("all");
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const [snippetModalOpen, setSnippetModalOpen] = useState(false);
  const [snippetTitle, setSnippetTitle] = useState("");
  const [snippetContent, setSnippetContent] = useState("");
  const [createSnippetAfterFolder, setCreateSnippetAfterFolder] = useState(false);

  const loadFolders = async () => {
    try {
      const folders = await window.pasteora.getFolders();
      setFolders(folders);
      const all = await window.pasteora.getAllSnippets();
      setSnippets(all);
    } catch (error) {
      console.error("Failed to load folders:", error);
    }
  };

  useEffect(() => {
    loadFolders();
  }, []);

  const handleAddFolder = async (name, description) => {
    try {
      const folder = await window.pasteora.addFolder(name, description);
      if (folder) {
        await loadFolders(); setSelectedFolder(folder.id); setFolderModalOpen(false);
        if (createSnippetAfterFolder) { setCreateSnippetAfterFolder(false); setSnippetModalOpen(true); }
      }
    } catch (error) { toast.error("Could not create folder. It may already exist."); console.error(error); }
  };

  const handleAddSnippet = async (event) => {
    event.preventDefault();
    const folderId = selectedFolder !== "all" ? selectedFolder : folders[0]?.id;
    if (!folderId) { setFolderModalOpen(true); return; }
    try {
      await window.pasteora.addSnippet(folderId, snippetTitle.trim(), snippetContent, "text");
      await loadFolders();
      setSnippetModalOpen(false);
      setSnippetTitle("");
      setSnippetContent("");
    } catch (error) { toast.error("Could not save snippet"); console.error("Failed to save snippet:", error); }
  };

  const visibleSnippets = snippets.filter((item) => selectedFolder === "all" || item.folder_id === selectedFolder);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#fafafa] text-slate-800">
      <Sidebar />

      <main className="flex flex-1 flex-col overflow-hidden">
        <header className="shrink-0 border-b border-slate-200 bg-white p-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="font-semibold text-slate-900">Saved Snippets</h1>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={() => setSnippetModalOpen(true)} className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-blue-700">
                <Plus className="h-3.5 w-3.5" /> New Snippet
              </button>
              <button
              type="button"
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-blue-700"
              onClick={() => setFolderModalOpen(true)}
            >
              <FolderPlus className="h-3.5 w-3.5" />
              New Folder
            </button>
            </div>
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
                    snippets.filter((s) => s.folder_id === folder.id).length
                  }
                  active={selectedFolder === folder.id}
                  onClick={() => setSelectedFolder(folder.id)}
                />
              ))}
            </ul>
          </aside>
          <section className="min-w-0 flex-1 overflow-y-auto p-5">
            {visibleSnippets.length ? <div className="mx-auto max-w-3xl space-y-3">{visibleSnippets.map((snippet) => <article key={snippet.id} className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="text-sm font-semibold text-slate-800">{snippet.title}</h2><p className="mt-2 whitespace-pre-wrap break-words font-mono text-xs text-slate-500">{snippet.content}</p></div><button className="text-xs text-blue-600" onClick={async () => { await window.pasteora.writeClipboard(snippet.content); await window.pasteora.incrementSnippetCopyCount(snippet.id); }}>Copy</button></div></article>)}</div> : <div className="flex h-full flex-col items-center justify-center gap-3 text-sm text-slate-400"><span>No snippets in this folder yet.</span><button onClick={() => setSnippetModalOpen(true)} className="text-blue-600 hover:text-blue-700">Add your first snippet</button></div>}
          </section>
        </div>
      </main>

      {folderModalOpen && (
        <FolderModal
          onCancel={() => {
            setFolderModalOpen(false);
          }}
          onCreate={handleAddFolder}
        />
      )}
      {snippetModalOpen && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/30 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setSnippetModalOpen(false); }}><form onSubmit={handleAddSnippet} className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl"><h2 className="text-base font-semibold text-slate-900">New snippet</h2><p className="mt-1 text-xs text-slate-500">Save reusable text or code in your local library.</p><label className="mt-5 block text-xs font-medium text-slate-600">Title<input autoFocus required maxLength={120} value={snippetTitle} onChange={(event) => setSnippetTitle(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-blue-400" placeholder="e.g. API request template" /></label><label className="mt-4 block text-xs font-medium text-slate-600">Folder<select value={selectedFolder !== "all" ? selectedFolder : folders[0]?.id ?? ""} onChange={(event) => setSelectedFolder(event.target.value)} className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"><option value="" disabled>Select a folder</option>{folders.map((folder) => <option key={folder.id} value={folder.id}>{folder.name}</option>)}</select></label><label className="mt-4 block text-xs font-medium text-slate-600">Content<textarea required rows={8} value={snippetContent} onChange={(event) => setSnippetContent(event.target.value)} className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs outline-none focus:border-blue-400" placeholder="Paste your reusable text or code here" /></label><div className="mt-5 flex justify-end gap-2">{!folders.length && <button type="button" onClick={() => { setCreateSnippetAfterFolder(true); setSnippetModalOpen(false); setFolderModalOpen(true); }} className="mr-auto text-xs text-blue-600">Create a folder</button>}<button type="button" onClick={() => setSnippetModalOpen(false)} className="rounded-md px-3 py-2 text-xs text-slate-600 hover:bg-slate-100">Cancel</button><button type="submit" disabled={!folders.length} className="rounded-md bg-blue-600 px-3 py-2 text-xs font-medium text-white disabled:opacity-40">Save snippet</button></div></form></div>}
    </div>
  );
};

export default Snippets;
