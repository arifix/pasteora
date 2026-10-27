import { useContext, useState } from "react";
import { Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import Sidebar from "../components/Sidebar";
import PreferenceSection from "../components/parts/PreferenceSection";
import PreferenceRow from "../components/parts/PreferenceRow";
import PreferenceToggle from "../components/parts/PreferenceToggle";
import ConfirmModal from "../components/modal/ConfirmModal";
import { appContext } from "../contexts/appContext";
import { formatShortcut, ipcErrorMessage, isMac } from "../utils/helper";

const SHORTCUTS = [
  "CommandOrControl+Shift+V",
  "CommandOrControl+Alt+V",
  "CommandOrControl+Shift+Space",
  "",
];

const Select = ({ value, onChange, label, children }) => (
  <select
    value={value}
    aria-label={label}
    onChange={(event) => onChange(event.target.value)}
    className="rounded-md border border-slate-200 bg-surface px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-blue-400"
  >
    {children}
  </select>
);

const Preferences = () => {
  const { settings, updateSetting } = useContext(appContext);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const os = isMac() ? "macOS" : "your system";

  const update = async (key, value) => {
    try {
      const result = await updateSetting(key, value);
      if (
        key === "launchAtStartup" &&
        value &&
        result.loginItemStatus === "requires-approval"
      ) {
        toast("Allow Pasteora in System Settings → General → Login Items");
      } else if (key === "launchAtStartup" && value && !result.loginAtLogin) {
        toast.error("Pasteora was not added to Login Items");
      }
    } catch (error) {
      toast.error(ipcErrorMessage(error, "Could not apply preference"));
    }
  };

  const clearHistory = async () => {
    try {
      await window.pasteora.clearClips();
      toast.success("Unpinned clipboard history cleared");
    } catch {
      toast.error("Could not clear clipboard history");
    }
    setConfirmOpen(false);
  };

  if (!settings) {
    return (
      <div className="flex h-screen w-screen overflow-hidden bg-canvas">
        <Sidebar />
      </div>
    );
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas text-slate-800">
      <Sidebar />
      <main className="flex flex-1 flex-col overflow-auto">
        <div className="drag h-8 shrink-0" />
        <div className="mx-auto w-full max-w-3xl px-6 pb-7">
          <div className="mb-7">
            <h1 className="text-lg font-semibold text-slate-900">
              Preferences
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Configure how Pasteora behaves on your desktop.
            </p>
          </div>
          <PreferenceSection title="General">
            <PreferenceRow
              title="Appearance"
              description={`Choose light, dark, or follow ${os}`}
            >
              <Select
                label="Appearance"
                value={settings.appearance}
                onChange={(value) => update("appearance", value)}
              >
                <option value="system">System</option>
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </Select>
            </PreferenceRow>
            <PreferenceRow
              title="Quick open shortcut"
              description={
                settings.globalShortcut && !settings.globalShortcutActive
                  ? "This shortcut is used by another app. Choose a different one."
                  : "Show Pasteora from any app with the search box ready"
              }
            >
              <Select
                label="Quick open shortcut"
                value={settings.globalShortcut}
                onChange={(value) => update("globalShortcut", value)}
              >
                {SHORTCUTS.map((shortcut) => (
                  <option key={shortcut} value={shortcut}>
                    {formatShortcut(shortcut)}
                  </option>
                ))}
              </Select>
            </PreferenceRow>
            <PreferenceRow
              title="Launch at startup"
              description={`Start Pasteora in the background when you log in${isMac() ? "; macOS may require approval" : ""}`}
            >
              <PreferenceToggle
                label="Launch at startup"
                enabled={settings.launchAtStartup}
                onChange={(value) => update("launchAtStartup", value)}
              />
            </PreferenceRow>
            <PreferenceRow
              title={isMac() ? "Show in menu bar" : "Show in tray"}
              description="Paste recent items and snippets from the menu bar icon"
            >
              <PreferenceToggle
                label="Show in tray"
                enabled={settings.showTray}
                onChange={(value) => update("showTray", value)}
              />
            </PreferenceRow>
          </PreferenceSection>
          <PreferenceSection title="Clipboard">
            <PreferenceRow
              title="Clipboard monitoring"
              description="Automatically save copied text to local history"
            >
              <PreferenceToggle
                label="Clipboard monitoring"
                enabled={settings.clipboardMonitoring}
                onChange={(value) => update("clipboardMonitoring", value)}
              />
            </PreferenceRow>
            <PreferenceRow
              title="Skip passwords and secrets"
              description="Ignore private keys, API tokens and card numbers. Items password managers mark as concealed are always skipped."
            >
              <PreferenceToggle
                label="Skip passwords and secrets"
                enabled={settings.skipSensitive}
                onChange={(value) => update("skipSensitive", value)}
              />
            </PreferenceRow>
            <PreferenceRow
              title="Group duplicate copies"
              description="Move a repeated copy to the top instead of adding it again"
            >
              <PreferenceToggle
                label="Group duplicate copies"
                enabled={settings.ignoreDuplicates}
                onChange={(value) => update("ignoreDuplicates", value)}
              />
            </PreferenceRow>
            <PreferenceRow
              title="Maximum history"
              description="Oldest unpinned items are removed beyond this limit"
            >
              <Select
                label="Maximum history"
                value={String(settings.maxHistory)}
                onChange={(value) => update("maxHistory", Number(value))}
              >
                <option value="100">100 items</option>
                <option value="200">200 items</option>
                <option value="300">300 items</option>
                <option value="400">400 items</option>
                <option value="500">500 items</option>
                <option value="1000">1,000 items</option>
                <option value="5000">5,000 items</option>
              </Select>
            </PreferenceRow>
            <PreferenceRow
              title="Keep history for"
              description="Unpinned items not used within this time are deleted"
            >
              <Select
                label="Keep history for"
                value={String(settings.historyRetentionDays)}
                onChange={(value) => update("historyRetentionDays", Number(value))}
              >
                <option value="0">Forever</option>
                <option value="1">1 day</option>
                <option value="7">1 week</option>
                <option value="30">1 month</option>
                <option value="90">3 months</option>
              </Select>
            </PreferenceRow>
          </PreferenceSection>
          <PreferenceSection title="Behavior">
            <PreferenceRow
              title="Copy on click"
              description="Copy a history item as soon as you click its card"
            >
              <PreferenceToggle
                label="Copy on click"
                enabled={settings.copyOnClick}
                onChange={(value) => update("copyOnClick", value)}
              />
            </PreferenceRow>
            <PreferenceRow
              title="Notifications"
              description="Show a small in-app message when clipboard content is captured"
            >
              <PreferenceToggle
                label="Notifications"
                enabled={settings.notifications}
                onChange={(value) => update("notifications", value)}
              />
            </PreferenceRow>
          </PreferenceSection>
          <section>
            <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Data
            </h2>
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-medium text-slate-900">
                    Clear clipboard history
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Permanently remove all unpinned clipboard items. Pinned
                    items stay.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-surface px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>
      <ConfirmModal
        open={confirmOpen}
        title="Clear clipboard history?"
        message="This permanently removes all unpinned items from your history. Pinned items will be kept."
        confirmLabel="Clear all"
        onConfirm={clearHistory}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
};

export default Preferences;
