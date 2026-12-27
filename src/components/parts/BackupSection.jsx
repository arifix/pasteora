import { useEffect, useState } from "react";
import {
  CloudUpload,
  FolderOpen,
  FolderSearch,
  HardDrive,
  History,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import PreferenceSection from "./PreferenceSection";
import PreferenceRow from "./PreferenceRow";
import PreferenceToggle from "./PreferenceToggle";
import {
  formatRelativeTime,
  formatByteCount,
  ipcErrorMessage,
} from "../../utils/helper";

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

const buttonClass =
  "inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-surface px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-40";

// A YYYY-MM-DD stamp shown as a friendly local date.
const formatDate = (stamp) =>
  new Date(`${stamp}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

// Daily backups into a folder that Google Drive, Dropbox, OneDrive or iCloud
// Drive keeps in sync. Pasteora writes the file; the provider's own app
// uploads it, so there is no sign-in, token or API key.
const BackupSection = ({ settings, update, onSettings }) => {
  const [detected, setDetected] = useState([]);
  const [busy, setBusy] = useState(false);
  const [backups, setBackups] = useState(null);
  const folder = settings.backupFolder;

  useEffect(() => {
    window.pasteora
      .detectSyncFolders()
      .then(setDetected)
      .catch(() => setDetected([]));
  }, []);

  useEffect(() => setBackups(null), [folder]);

  const run = async (action, fallback) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      toast.error(ipcErrorMessage(error, fallback));
    } finally {
      setBusy(false);
    }
  };

  const choose = (startIndex = null) =>
    run(async () => {
      const result = await window.pasteora.chooseBackupFolder(startIndex);
      onSettings(result.settings);
      if (result.canceled) return;
      if (result.backup)
        toast.success(
          `Backed up ${plural(result.backup.clips, "clip")} and ${plural(result.backup.snippets, "snippet")}`,
        );
      else if (result.settings.backupError) toast.error(result.settings.backupError);
    }, "Could not use that folder");

  const forget = () =>
    run(async () => {
      onSettings(await window.pasteora.forgetBackupFolder());
      toast("Daily backup turned off. Existing backup files were kept.");
    }, "Could not change the backup folder");

  const openFolder = () =>
    run(() => window.pasteora.openBackupFolder(), "Could not open the folder");

  const backupNow = () =>
    run(async () => {
      const result = await window.pasteora.runBackup();
      toast.success(
        `Backed up ${plural(result.clips, "clip")} and ${plural(result.snippets, "snippet")}`,
      );
      if (backups) setBackups(await window.pasteora.listBackups());
    }, "Could not back up");

  const showBackups = () =>
    run(
      async () => setBackups(await window.pasteora.listBackups()),
      "Could not read the backup folder",
    );

  const restore = (backup) =>
    run(async () => {
      const result = await window.pasteora.restoreBackup(backup.file);
      toast.success(
        `Restored ${plural(result.clips, "clip")} and ${plural(result.snippets, "snippet")}` +
          (result.skipped ? ` (${result.skipped} already present)` : ""),
        { duration: 4000 },
      );
    }, "Could not restore backup");

  if (!folder) {
    return (
      <PreferenceSection title="Daily Backup">
        <PreferenceRow
          title="Back up to Google Drive or Dropbox"
          description="Pick a folder that Google Drive, Dropbox, OneDrive or iCloud Drive syncs. Pasteora saves a snapshot there once a day and the sync app uploads it. No sign-in or API key needed."
        >
          <button
            type="button"
            disabled={busy}
            onClick={() => choose()}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-40"
          >
            <FolderSearch className="h-3.5 w-3.5" />
            Choose folder…
          </button>
        </PreferenceRow>
        <div className="px-4 py-3">
          {detected.length ? (
            <>
              <p className="mb-2 text-xs text-slate-500">
                Found on this computer. Choose one to pick (or create) a folder inside it:
              </p>
              <div className="flex flex-wrap gap-2">
                {detected.map((entry, index) => (
                  <button
                    key={entry.path}
                    type="button"
                    disabled={busy}
                    onClick={() => choose(index)}
                    title={entry.path}
                    className={buttonClass}
                  >
                    <HardDrive className="h-3.5 w-3.5" />
                    {entry.provider}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="text-xs leading-5 text-slate-500">
              No Google Drive or Dropbox folder found. Install Google Drive for
              desktop or the Dropbox app and sign in there, or pick any folder
              that is synced.
            </p>
          )}
        </div>
      </PreferenceSection>
    );
  }

  return (
    <PreferenceSection title="Daily Backup">
      <PreferenceRow
        title={settings.backupProvider ? `${settings.backupProvider} folder` : "Backup folder"}
        description={
          <span className="block max-w-md truncate font-mono text-[11px]" title={folder}>
            {folder}
          </span>
        }
      >
        <div className="flex gap-1.5">
          <button type="button" disabled={busy} onClick={openFolder} className={buttonClass}>
            <FolderOpen className="h-3.5 w-3.5" />
            Open
          </button>
          <button type="button" disabled={busy} onClick={() => choose()} className={buttonClass}>
            Change…
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={forget}
            title="Stop backing up to this folder"
            aria-label="Stop backing up to this folder"
            className={buttonClass}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </PreferenceRow>

      <PreferenceRow
        title="Daily backup"
        description="Save a snapshot once a day while Pasteora is running; the last 7 days are kept for each computer"
      >
        <PreferenceToggle
          label="Daily backup"
          enabled={settings.folderBackup}
          onChange={(value) => update("folderBackup", value)}
        />
      </PreferenceRow>

      <PreferenceRow
        title="Last backup"
        description={
          settings.backupError ? (
            <span className="text-rose-600">{settings.backupError}</span>
          ) : settings.backupLastAt ? (
            `${formatRelativeTime(Date.parse(settings.backupLastAt))} · this computer is "${settings.deviceName}"`
          ) : (
            `Not backed up yet · this computer is "${settings.deviceName}"`
          )
        }
      >
        <button type="button" disabled={busy} onClick={backupNow} className={buttonClass}>
          <CloudUpload className="h-3.5 w-3.5" />
          Back up now
        </button>
      </PreferenceRow>

      <PreferenceRow
        title="Restore from a backup"
        description="Pick a day from this or another computer that uses the same shared folder. Items you already have are skipped."
      >
        <button type="button" disabled={busy} onClick={showBackups} className={buttonClass}>
          <History className="h-3.5 w-3.5" />
          {backups ? "Refresh" : "Show backups"}
        </button>
      </PreferenceRow>

      {backups && (
        <div className="bg-canvas px-4 py-3">
          {backups.length === 0 ? (
            <p className="text-xs text-slate-500">
              No backups in this folder yet. Use “Back up now”, or if you backed
              up from another computer, wait for the sync app to download them.
            </p>
          ) : (
            <ul className="space-y-2">
              {backups.map((backup) => (
                <li
                  key={backup.file}
                  className="flex items-center gap-3 rounded-lg border border-slate-200/80 bg-surface px-3 py-2.5"
                >
                  <HardDrive className="h-4 w-4 shrink-0 text-slate-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-800">
                      {formatDate(backup.date)}
                      <span className="ml-2 font-normal text-slate-500">
                        {backup.deviceName}
                      </span>
                      {backup.isThisDevice && (
                        <span className="ml-2 rounded-full bg-blue-50 px-1.5 py-px text-[10px] font-medium text-blue-700">
                          This computer
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatByteCount(backup.sizeBytes)}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => restore(backup)}
                    className={buttonClass}
                  >
                    Restore
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <p className="border-t border-slate-100 px-4 py-3 text-[11px] leading-5 text-slate-500">
        To use your backups on another computer, share this folder from Google
        Drive or Dropbox (or sign in to the same account there), then choose the
        same folder in Pasteora on that computer. Backups are plain JSON with
        your clipboard text; images are not included.
      </p>
    </PreferenceSection>
  );
};

export default BackupSection;
