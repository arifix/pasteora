import { useState } from "react";
import { FolderPlus, X } from "lucide-react";
import Modal from "./Modal";

const FolderModal = ({ onCancel, onCreate, folder = null }) => {
  const [name, setName] = useState(folder?.name ?? "");
  const [description, setDescription] = useState(folder?.description ?? "");
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await onCreate(name.trim(), description.trim());
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal onClose={onCancel}>
      {(titleId) => (
        <form onSubmit={submit}>
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
              <FolderPlus className="h-4 w-4" />
            </div>

            <div className="min-w-0 flex-1">
              <h2 id={titleId} className="text-sm font-semibold text-slate-900">
                {folder ? "Edit folder" : "Create folder"}
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {folder
                  ? "Update the folder name or description."
                  : "Organize your saved snippets into a folder."}
              </p>
            </div>

            <button
              type="button"
              aria-label="Close"
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              onClick={onCancel}
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <label className="mt-5 block text-xs font-medium text-slate-600">
            Folder name
            <input
              autoFocus
              required
              maxLength={80}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. React Hooks"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-surface px-3 py-2 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </label>

          <label className="mt-4 block text-xs font-medium text-slate-600">
            Description <span className="font-normal text-slate-400">(optional)</span>
            <textarea
              rows={3}
              maxLength={500}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="What belongs in this folder?"
              className="mt-1.5 w-full resize-none rounded-lg border border-slate-200 bg-surface px-3 py-2 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
            />
          </label>

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              className="rounded-lg px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100"
              onClick={onCancel}
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={!name.trim() || saving}
              className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-blue-700 disabled:opacity-40"
            >
              {folder ? "Save changes" : "Create folder"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};

export default FolderModal;
