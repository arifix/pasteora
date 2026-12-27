import { useEffect, useState } from "react";
import { Download, Upload, Cloud, UserRound, Trash2, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import Sidebar from "../components/Sidebar";
import AccountSettingRow from "../components/parts/AccountSettingRow";
import ConfirmModal from "../components/modal/ConfirmModal";
import { ipcErrorMessage } from "../utils/helper";

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

const DEFAULT_PROFILE = { name: "Local user", email: "" };

const Account = () => {
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [draft, setDraft] = useState(DEFAULT_PROFILE);
  const [busy, setBusy] = useState(false);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("pasteora-profile") || "null",
      );
      if (saved) {
        setProfile({ ...DEFAULT_PROFILE, ...saved });
        setDraft({ ...DEFAULT_PROFILE, ...saved });
      }
    } catch {
      /* Keep the local defaults if stored profile data is invalid. */
    }
  }, []);

  const saveProfile = (event) => {
    event.preventDefault();
    const next = {
      name: draft.name.trim() || DEFAULT_PROFILE.name,
      email: draft.email.trim(),
    };
    try {
      localStorage.setItem("pasteora-profile", JSON.stringify(next));
    } catch {
      toast.error("Could not save profile");
      return;
    }
    setProfile(next);
    setDraft(next);
    toast.success("Local profile saved");
  };

  // Backups are written and read by the main process through native file
  // dialogs; the exported file is readable only by the current OS user.
  const exportData = async () => {
    setBusy(true);
    try {
      const result = await window.pasteora.exportData();
      if (!result.canceled)
        toast.success(
          `Exported ${plural(result.clips, "clip")} and ${plural(result.snippets, "snippet")}`,
        );
    } catch (error) {
      toast.error(ipcErrorMessage(error, "Could not export Pasteora data"));
    } finally {
      setBusy(false);
    }
  };

  const importData = async () => {
    setBusy(true);
    try {
      const result = await window.pasteora.importData();
      if (!result.canceled)
        toast.success(
          `Imported ${plural(result.clips, "clip")}, ${plural(result.folders, "folder")} and ${plural(result.snippets, "snippet")}` +
            (result.skipped ? ` (${result.skipped} already present)` : ""),
          { duration: 4000 },
        );
    } catch (error) {
      toast.error(ipcErrorMessage(error, "Could not import backup"));
    } finally {
      setBusy(false);
    }
  };

  const deleteAll = async () => {
    try {
      const removed = await window.pasteora.deleteAllClips();
      toast.success(`Deleted ${plural(removed, "clipboard item")}`);
    } catch {
      toast.error("Could not delete clipboard history");
    }
    setConfirmDeleteAll(false);
  };

  const initials = profile.name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas text-slate-800">
      <Sidebar />
      <main className="flex flex-1 flex-col overflow-auto">
        <div className="drag h-8 shrink-0" />
        <div className="mx-auto w-full max-w-3xl px-6 pb-7">
          <div className="mb-7">
            <h1 className="text-[22px] font-bold text-slate-900">Account</h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage your local profile and data backup.
            </p>
          </div>
          <section className="mb-7 rounded-xl border border-slate-200 bg-surface p-4">
            <div className="mb-4 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-blue-50 text-sm font-semibold text-blue-600">
                {initials || "LU"}
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {profile.name}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {profile.email || "No email added"}
                </p>
              </div>
              <span className="ml-auto rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                Stored on this device
              </span>
            </div>
            <form
              onSubmit={saveProfile}
              className="grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2"
            >
              <label className="text-xs font-medium text-slate-600">
                Display name
                <input
                  value={draft.name}
                  onChange={(event) =>
                    setDraft({ ...draft, name: event.target.value })
                  }
                  maxLength={80}
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-surface px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                />
              </label>
              <label className="text-xs font-medium text-slate-600">
                Email (optional)
                <input
                  type="email"
                  value={draft.email}
                  onChange={(event) =>
                    setDraft({ ...draft, email: event.target.value })
                  }
                  maxLength={254}
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-surface px-3 py-2 text-sm font-normal text-slate-800 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                />
              </label>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={
                    draft.name === profile.name && draft.email === profile.email
                  }
                  className="rounded-md bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-40"
                >
                  Save profile
                </button>
              </div>
            </form>
          </section>
          <section className="mb-7">
            <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Account services
            </h2>
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-surface">
              <AccountSettingRow
                icon={UserRound}
                title="Local profile"
                description="Your profile is saved on this device and is not an online account."
              />
              <AccountSettingRow
                icon={Cloud}
                title="Daily backup to Google Drive or Dropbox"
                description="Set up in Preferences → Daily Backup by choosing a synced folder. There is no Pasteora online account and no live sync between devices."
              />
            </div>
          </section>
          <section>
            <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Data
            </h2>
            <div className="mb-3 flex gap-2.5 rounded-lg border border-slate-200 bg-surface px-3 py-2.5 text-xs leading-5 text-slate-500">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <p>
                Clipboard history stays in a local SQLite database readable
                only by your OS account. Deleted items are overwritten on
                disk. The database is not encrypted by Pasteora; use your
                system&apos;s disk encryption (FileVault, BitLocker) to protect it
                at rest.
              </p>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-surface">
              <DataRow
                title="Export a backup"
                description="Save history, folders and snippets as JSON. The file contains readable clipboard text; store it carefully."
              >
                <button
                  type="button"
                  disabled={busy}
                  onClick={exportData}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export
                </button>
              </DataRow>
              <DataRow
                title="Import a backup"
                description="Merge a Pasteora backup into this library. Items you already have are skipped."
              >
                <button
                  type="button"
                  disabled={busy}
                  onClick={importData}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import
                </button>
              </DataRow>
              <DataRow
                title="Delete all clipboard history"
                description="Permanently remove every clipboard item, including pinned ones. Snippets are kept."
              >
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAll(true)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-rose-200 px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete all
                </button>
              </DataRow>
            </div>
          </section>
        </div>
      </main>
      <ConfirmModal
        open={confirmDeleteAll}
        title="Delete all clipboard history?"
        message="Every clipboard item, including pinned items, will be permanently deleted. This cannot be undone."
        confirmLabel="Delete everything"
        onConfirm={deleteAll}
        onCancel={() => setConfirmDeleteAll(false)}
      />
    </div>
  );
};

const DataRow = ({ title, description, children }) => (
  <div className="flex items-center justify-between gap-4 border-b border-slate-100 p-4 last:border-0">
    <div>
      <h3 className="text-sm font-medium text-slate-900">{title}</h3>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </div>
    {children}
  </div>
);

export default Account;
