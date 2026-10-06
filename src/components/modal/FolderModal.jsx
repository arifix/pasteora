import { useState } from "react";
import { FolderPlus, X } from "lucide-react";

const FolderModal = ({ onCancel, onCreate, folder = null }) => {
  const [name, setName] = useState(folder?.name ?? "");
  const [description, setDescription] = useState(folder?.description ?? "");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/20 backdrop-blur-[2px]">
      <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
            <FolderPlus className="h-4 w-4" />
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-semibold text-slate-900">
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
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            onClick={onCancel}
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
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. React Hooks"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="mt-5">
          <label className="mb-1.5 block text-xs font-medium text-slate-600">
            Folder Description
          </label>

          <textarea
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="e.g. React Hooks"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            className="rounded-md px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100"
            onClick={onCancel}
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={!name.trim()}
            onClick={() => onCreate(name.trim(), description.trim())}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {folder ? "Save changes" : "Create folder"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default FolderModal;
