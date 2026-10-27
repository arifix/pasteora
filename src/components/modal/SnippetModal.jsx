import { useState } from "react";
import { X } from "lucide-react";
import Modal from "./Modal";
import { modKey } from "../../utils/helper";

// Create or edit a snippet. `onSave` receives { title, content, folderId } and
// should throw to keep the dialog open.
const SnippetModal = ({
  snippet = null,
  folders,
  defaultFolderId,
  initialContent = "",
  initialTitle = "",
  heading,
  onSave,
  onCancel,
  onCreateFolder,
}) => {
  const [title, setTitle] = useState(snippet?.title ?? initialTitle);
  const [content, setContent] = useState(snippet?.content ?? initialContent);
  const [folderId, setFolderId] = useState(
    snippet?.folder_id ?? defaultFolderId ?? folders[0]?.id ?? "",
  );
  const [saving, setSaving] = useState(false);
  // Fall back to the first (newest) folder, e.g. one created from this dialog.
  const selectedFolderId = folders.some((folder) => folder.id === folderId)
    ? folderId
    : (folders[0]?.id ?? "");
  const canSave =
    Boolean(title.trim() && content.trim() && selectedFolderId) && !saving;

  const submit = async (event) => {
    event.preventDefault();
    if (!canSave) return;
    setSaving(true);
    try {
      await onSave({ title: title.trim(), content, folderId: selectedFolderId });
    } catch {
      /* The caller reports the error; keep the dialog open. */
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal onClose={onCancel}>
      {(titleId) => (
        <form
          onSubmit={submit}
          onKeyDown={(event) => {
            if (event.key === "Enter" && (event.metaKey || event.ctrlKey))
              submit(event);
          }}
        >
          <div className="flex items-start justify-between">
            <div>
              <h2 id={titleId} className="text-base font-semibold text-slate-900">
                {heading ?? (snippet ? "Edit snippet" : "New snippet")}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Save reusable text or code in your local library.
              </p>
            </div>
            <button
              type="button"
              onClick={onCancel}
              aria-label="Close"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_180px]">
            <label className="block text-xs font-medium text-slate-600">
              Title
              <input
                autoFocus
                required
                maxLength={120}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-surface px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                placeholder="e.g. API request template"
              />
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Folder
              {folders.length ? (
                <select
                  value={selectedFolderId}
                  onChange={(event) => setFolderId(event.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-surface px-3 py-2.5 text-sm font-normal text-slate-800 outline-none focus:border-blue-400"
                >
                  {folders.map((folder) => (
                    <option key={folder.id} value={folder.id}>
                      {folder.name}
                    </option>
                  ))}
                </select>
              ) : (
                <button
                  type="button"
                  onClick={onCreateFolder}
                  className="mt-1.5 w-full rounded-lg border border-dashed border-blue-200 px-3 py-2.5 text-sm font-medium text-blue-600 hover:bg-blue-50"
                >
                  Create a folder
                </button>
              )}
            </label>
          </div>
          <label className="mt-4 block text-xs font-medium text-slate-600">
            Content
            <textarea
              required
              rows={10}
              value={content}
              onChange={(event) => setContent(event.target.value)}
              spellCheck={false}
              className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 bg-surface px-3 py-2.5 font-mono text-xs font-normal leading-5 text-slate-800 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              placeholder="Paste your reusable text or code here"
            />
          </label>
          <div className="mt-5 flex items-center justify-end gap-2">
            <span className="mr-auto text-[11px] text-slate-400">
              <kbd>{modKey()}Enter</kbd> to save
            </span>
            <button
              type="button"
              onClick={onCancel}
              className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSave}
              className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40"
            >
              {snippet ? "Save changes" : "Save snippet"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default SnippetModal;
