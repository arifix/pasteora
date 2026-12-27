import { useContext, useState } from "react";
import { AppWindow, Plus, Trash2, X } from "lucide-react";
import toast from "react-hot-toast";
import Sidebar from "../components/Sidebar";
import PreferenceSection from "../components/parts/PreferenceSection";
import PreferenceRow from "../components/parts/PreferenceRow";
import PreferenceToggle from "../components/parts/PreferenceToggle";
import Select from "../components/parts/PreferenceSelect";
import BackupSection from "../components/parts/BackupSection";
import ConfirmModal from "../components/modal/ConfirmModal";
import { appContext } from "../contexts/appContext";
import { formatShortcut, ipcErrorMessage, isMac } from "../utils/helper";

const HOTKEYS = [
  {
    key: "globalShortcut",
    title: "Open Pasteora",
    description: "Show the Pasteora window from any app with the search box ready",
  },
  {
    key: "historyMenuShortcut",
    title: "History menu",
    description: "Pop up recent clipboard history as a menu and paste the item you pick",
  },
  {
    key: "snippetsMenuShortcut",
    title: "Snippets menu",
    description: "Pop up your snippet folders as a menu and paste the snippet you pick",
  },
];

const Preferences = () => {
  const { settings, setSettings, updateSetting } = useContext(appContext);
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

  const addExcludedApps = async () => {
    try {
      setSettings(await window.pasteora.addExcludedApps());
    } catch (error) {
      toast.error(ipcErrorMessage(error, "Could not add the app"));
    }
  };

  const removeExcludedApp = async (bundleId) => {
    try {
      setSettings(await window.pasteora.removeExcludedApp(bundleId));
    } catch (error) {
      toast.error(ipcErrorMessage(error, "Could not remove the app"));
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

  const shortcutOptions = settings.shortcutOptions ?? [""];

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas text-slate-800">
      <Sidebar />
      <main className="flex flex-1 flex-col overflow-auto">
        <div className="drag h-8 shrink-0" />
        <div className="mx-auto w-full max-w-3xl px-6 pb-7">
          <div className="mb-7">
            <h1 className="text-[22px] font-bold text-slate-900">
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

          <PreferenceSection title="Shortcuts">
            {HOTKEYS.map(({ key, title, description }) => (
              <PreferenceRow
                key={key}
                title={title}
                description={
                  settings[key] && settings.shortcutActive?.[key] === false
                    ? "This shortcut is used by another app (Clipy?). Choose a different one."
                    : description
                }
              >
                <Select
                  label={title}
                  value={settings[key]}
                  onChange={(value) => update(key, value)}
                >
                  {shortcutOptions.map((shortcut) => (
                    <option key={shortcut} value={shortcut}>
                      {formatShortcut(shortcut)}
                    </option>
                  ))}
                </Select>
              </PreferenceRow>
            ))}
          </PreferenceSection>

          <PreferenceSection title="Menu">
            <PreferenceRow
              title="Paste after selecting"
              description={`Picking an item from the menu pastes it into the active app${isMac() ? " (needs Accessibility permission)" : ""}. Hold Shift to only copy; hold ${isMac() ? "Option" : "Alt"} to delete the item from history.`}
            >
              <PreferenceToggle
                label="Paste after selecting"
                enabled={settings.pasteAfterSelect}
                onChange={(value) => update("pasteAfterSelect", value)}
              />
            </PreferenceRow>
            <PreferenceRow
              title="Items in the menu"
              description="How many recent clipboard items the menu lists"
            >
              <Select
                label="Items in the menu"
                value={String(settings.menuHistorySize)}
                onChange={(value) => update("menuHistorySize", Number(value))}
              >
                {[20, 50, 100, 200, 300].map((count) => (
                  <option key={count} value={count}>
                    {count} items
                  </option>
                ))}
              </Select>
            </PreferenceRow>
            <PreferenceRow
              title="Items shown inline"
              description="Most recent items placed directly in the menu, before the numbered groups"
            >
              <Select
                label="Items shown inline"
                value={String(settings.menuInlineItems)}
                onChange={(value) => update("menuInlineItems", Number(value))}
              >
                {[0, 5, 10, 15, 20].map((count) => (
                  <option key={count} value={count}>
                    {count === 0 ? "None" : `${count} items`}
                  </option>
                ))}
              </Select>
            </PreferenceRow>
            <PreferenceRow
              title="Items per group"
              description="How many items each numbered submenu (1 – 10, 11 – 20 …) holds"
            >
              <Select
                label="Items per group"
                value={String(settings.menuFolderSize)}
                onChange={(value) => update("menuFolderSize", Number(value))}
              >
                {[5, 10, 15, 20, 25, 30].map((count) => (
                  <option key={count} value={count}>
                    {count} items
                  </option>
                ))}
              </Select>
            </PreferenceRow>
            <PreferenceRow
              title="Title length"
              description="Characters of each item shown in the menu"
            >
              <Select
                label="Title length"
                value={String(settings.menuTitleLength)}
                onChange={(value) => update("menuTitleLength", Number(value))}
              >
                {[20, 30, 40, 50, 60, 80].map((count) => (
                  <option key={count} value={count}>
                    {count} characters
                  </option>
                ))}
              </Select>
            </PreferenceRow>
            <PreferenceRow
              title="Number menu items"
              description="Show 1, 2, 3 … beside items and pick one by pressing its number key"
            >
              <PreferenceToggle
                label="Number menu items"
                enabled={settings.menuNumbered}
                onChange={(value) => update("menuNumbered", value)}
              />
            </PreferenceRow>
            <PreferenceRow
              title="Show previews in the menu"
              description="Color swatches for color codes and thumbnails for images"
            >
              <PreferenceToggle
                label="Show previews in the menu"
                enabled={settings.menuShowIcons}
                onChange={(value) => update("menuShowIcons", value)}
              />
            </PreferenceRow>
          </PreferenceSection>

          <PreferenceSection title="Clipboard">
            <PreferenceRow
              title="Clipboard monitoring"
              description="Automatically save copied text and images to local history"
            >
              <PreferenceToggle
                label="Clipboard monitoring"
                enabled={settings.clipboardMonitoring}
                onChange={(value) => update("clipboardMonitoring", value)}
              />
            </PreferenceRow>
            <PreferenceRow
              title="Save images"
              description="Keep copied images and screenshots (up to 20 MB each) in history"
            >
              <PreferenceToggle
                label="Save images"
                enabled={settings.captureImages}
                onChange={(value) => update("captureImages", value)}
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

          {isMac() && (
            <PreferenceSection title="Excluded Apps">
              <PreferenceRow
                title="Don't save from these apps"
                description="Anything copied while one of these apps is in front is not saved to history"
              >
                <button
                  type="button"
                  onClick={addExcludedApps}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-surface px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add app…
                </button>
              </PreferenceRow>
              {settings.excludedApps?.length ? (
                <ul>
                  {settings.excludedApps.map((entry) => (
                    <li
                      key={entry.bundleId}
                      className="flex items-center gap-3 border-b border-slate-100 px-4 py-2.5 last:border-0"
                    >
                      <AppWindow className="h-4 w-4 shrink-0 text-slate-400" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-slate-800">{entry.name}</p>
                        <p className="truncate font-mono text-[11px] text-slate-400">
                          {entry.bundleId}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeExcludedApp(entry.bundleId)}
                        title={`Stop excluding ${entry.name}`}
                        aria-label={`Stop excluding ${entry.name}`}
                        className="rounded-md p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-4 py-3 text-xs text-slate-500">
                  No apps excluded. Password managers that mark copied
                  passwords as concealed are skipped automatically.
                </p>
              )}
            </PreferenceSection>
          )}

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

          <BackupSection settings={settings} update={update} onSettings={setSettings} />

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
