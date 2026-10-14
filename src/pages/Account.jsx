import { useEffect, useState } from "react";
import { Download, Cloud, UserRound } from "lucide-react";
import toast from "react-hot-toast";
import Sidebar from "../components/Sidebar";
import AccountSettingRow from "../components/parts/AccountSettingRow";

const DEFAULT_PROFILE = { name: "Local user", email: "" };

const Account = () => {
  const [profile, setProfile] = useState(DEFAULT_PROFILE);
  const [draft, setDraft] = useState(DEFAULT_PROFILE);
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
    localStorage.setItem("pasteora-profile", JSON.stringify(next));
    setProfile(next);
    toast.success("Local profile saved");
  };

  const exportData = async () => {
    try {
      const [clips, folders, snippets] = await Promise.all([
        window.pasteora.getClips(),
        window.pasteora.getFolders(),
        window.pasteora.getAllSnippets(),
      ]);
      const blob = new Blob(
        [
          JSON.stringify(
            {
              schemaVersion: 1,
              exportedAt: new Date().toISOString(),
              clips,
              folders,
              snippets,
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `pasteora-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("Backup exported");
    } catch {
      toast.error("Could not export Pasteora data");
    }
  };

  const initials = profile.name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#fafafa] text-slate-800">
      <Sidebar />
      <main className="flex flex-1 flex-col overflow-auto">
        <div className="mx-auto w-full max-w-3xl px-6 py-7">
          <div className="mb-7">
            <h1 className="text-lg font-semibold text-slate-900">Account</h1>
            <p className="mt-1 text-sm text-slate-500">
              Manage your local profile and data backup.
            </p>
          </div>
          <section className="mb-7 rounded-xl border border-slate-200 bg-white p-4">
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
                Stored on this Mac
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
                  className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-blue-400"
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
                  className="mt-1.5 w-full rounded-md border border-slate-200 px-3 py-2 text-sm font-normal outline-none focus:border-blue-400"
                />
              </label>
              <div className="sm:col-span-2">
                <button className="rounded-md bg-blue-600 px-3 py-2 text-xs font-medium text-white hover:bg-blue-700">
                  Save profile
                </button>
              </div>
            </form>
          </section>
          <section className="mb-7">
            <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Account services
            </h2>
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <AccountSettingRow
                icon={UserRound}
                title="Local profile"
                description="Your profile is saved on this Mac and is not an online account."
              />
              <AccountSettingRow
                icon={Cloud}
                title="Cloud sync unavailable"
                description="Pasteora does not have a sync service configured yet. Your clips remain local."
              />
            </div>
          </section>
          <section>
            <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Data
            </h2>
            <p className="mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-900">
              Clipboard history is stored in a local SQLite database. Pasteora
              restricts access to your OS account, but does not encrypt the
              database itself. Disk encryption is controlled by your operating
              system.
            </p>
            <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
              <div>
                <h3 className="text-sm font-medium text-slate-900">
                  Export a backup
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Download clipboard history, folders, and saved snippets as
                  JSON. The file contains readable clipboard text; store it
                  carefully.
                </p>
              </div>
              <button
                onClick={exportData}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export
              </button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default Account;
