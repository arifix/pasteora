import { useEffect, useState } from "react";
import {
  CloudUpload,
  HardDrive,
  History,
  LogOut,
  ShieldCheck,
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

// Backs up to the user's own Google Drive. They sign in to their own Google
// account; Pasteora writes one dated snapshot per day into a "Pasteora
// Backups" folder and keeps the last 7 days. Only files Pasteora creates are
// ever accessed (the drive.file scope).
const CloudBackupSection = ({ settings, update }) => {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);
  const [backups, setBackups] = useState(null);

  useEffect(() => {
    window.pasteora
      .backupStatus()
      .then(setStatus)
      .catch(() => setStatus({ configured: false, connected: false }));
  }, []);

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

  const connect = () =>
    run(async () => {
      toast("Opening your browser to sign in to Google…");
      await window.pasteora.connectBackup();
      setStatus(await window.pasteora.backupStatus());
      if (!settings.googleDriveBackup) await update("googleDriveBackup", true);
      toast.success("Google Drive connected");
    }, "Could not connect to Google Drive");

  const disconnect = () =>
    run(async () => {
      await window.pasteora.disconnectBackup();
      setStatus(await window.pasteora.backupStatus());
      setBackups(null);
      toast("Google Drive disconnected");
    }, "Could not disconnect");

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
      "Could not read your Google Drive backups",
    );

  const restore = (backup) =>
    run(async () => {
      const result = await window.pasteora.restoreBackup(backup.fileId);
      toast.success(
        `Restored ${plural(result.clips, "clip")} and ${plural(result.snippets, "snippet")}` +
          (result.skipped ? ` (${result.skipped} already present)` : ""),
        { duration: 4000 },
      );
    }, "Could not restore backup");

  if (!status) return null;

  // The build ships without a Google OAuth client, so Drive backup is off.
  if (!status.configured) {
    return (
      <PreferenceSection title="Cloud Backup">
        <div className="px-4 py-3.5">
          <h3 className="text-sm font-medium text-slate-800">
            Google Drive backup
          </h3>
          <p className="mt-0.5 text-xs leading-5 text-slate-500">
            This build has no Google sign-in configured. See
            docs/google-drive-backup.md to add a Google OAuth client, then
            rebuild to enable backing up to your own Google Drive.
          </p>
        </div>
      </PreferenceSection>
    );
  }

  const connected = status.connected;

  return (
    <PreferenceSection title="Cloud Backup">
      <PreferenceRow
        title="Back up to Google Drive"
        description={
          connected
            ? `Signed in${status.email ? ` as ${status.email}` : ""}. A daily snapshot is saved to a "Pasteora Backups" folder in your Drive; the last 7 days are kept.`
            : "Sign in to your own Google account and save a daily snapshot to your Drive. Pasteora only touches the backup files it creates."
        }
      >
        {connected ? (
          <button
            type="button"
            disabled={busy}
            onClick={disconnect}
            className={buttonClass}
          >
            <LogOut className="h-3.5 w-3.5" />
            Disconnect
          </button>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={connect}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-40"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Connect Google
          </button>
        )}
      </PreferenceRow>

      {connected && (
        <>
          <PreferenceRow
            title="Daily backup"
            description="Automatically save a snapshot once a day while Pasteora is running"
          >
            <PreferenceToggle
              label="Daily backup"
              enabled={settings.googleDriveBackup}
              onChange={(value) => update("googleDriveBackup", value)}
            />
          </PreferenceRow>

          <PreferenceRow
            title="Last backup"
            description={
              settings.googleBackupLastAt
                ? `${formatRelativeTime(Date.parse(settings.googleBackupLastAt))} · this computer is "${settings.deviceName}"`
                : `Not backed up yet · this computer is "${settings.deviceName}"`
            }
          >
            <button
              type="button"
              disabled={busy}
              onClick={backupNow}
              className={buttonClass}
            >
              <CloudUpload className="h-3.5 w-3.5" />
              Back up now
            </button>
          </PreferenceRow>

          <PreferenceRow
            title="Restore from a backup"
            description="Pick any of the last 7 days from this or another computer. Items you already have are skipped."
          >
            <button
              type="button"
              disabled={busy}
              onClick={showBackups}
              className={buttonClass}
            >
              <History className="h-3.5 w-3.5" />
              {backups ? "Refresh" : "Show backups"}
            </button>
          </PreferenceRow>

          {backups && (
            <div className="bg-canvas px-4 py-3">
              {backups.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No backups in your Drive yet. Use “Back up now”, or if you
                  backed up from another computer, wait for Drive to finish
                  syncing.
                </p>
              ) : (
                <ul className="space-y-2">
                  {backups.map((backup) => (
                    <li
                      key={backup.fileId}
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
        </>
      )}
    </PreferenceSection>
  );
};

export default CloudBackupSection;
