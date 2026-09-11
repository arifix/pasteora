import { useState } from "react";
import { Trash2 } from "lucide-react";
import Sidebar from "../components/Sidebar";
import PreferenceSection from "../components/parts/PreferenceSection";
import PreferenceRow from "../components/parts/PreferenceRow";
import PreferenceToggle from "../components/parts/PreferenceToggle";
import ConfirmModal from "../components/modal/ConfirmModal";

const Preferences = ({ onClearHistory }) => {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [launchAtStartup, setLaunchAtStartup] = useState(true);
  const [showTray, setShowTray] = useState(true);
  const [clipboardMonitoring, setClipboardMonitoring] = useState(true);
  const [ignoreDuplicates, setIgnoreDuplicates] = useState(true);
  const [copyOnClick, setCopyOnClick] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [appearance, setAppearance] = useState("System");
  const [maxHistory, setMaxHistory] = useState("500");

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#fafafa] text-slate-800">
      <Sidebar />

      <main className="flex flex-1 flex-col overflow-auto">
        <div className="mx-auto w-full max-w-3xl px-6 py-7">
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
              description="Choose how Pasteora looks"
            >
              <select
                value={appearance}
                onChange={(e) => setAppearance(e.target.value)}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              >
                <option>System</option>
                <option>Light</option>
                <option>Dark</option>
              </select>
            </PreferenceRow>

            <PreferenceRow
              title="Launch at startup"
              description="Start Pasteora automatically with your computer"
            >
              <PreferenceToggle
                enabled={launchAtStartup}
                onChange={setLaunchAtStartup}
              />
            </PreferenceRow>

            <PreferenceRow
              title="Show in tray"
              description="Keep Pasteora accessible from the system tray"
            >
              <PreferenceToggle enabled={showTray} onChange={setShowTray} />
            </PreferenceRow>
          </PreferenceSection>

          <PreferenceSection title="Clipboard">
            <PreferenceRow
              title="Clipboard monitoring"
              description="Automatically save copied content"
            >
              <PreferenceToggle
                enabled={clipboardMonitoring}
                onChange={setClipboardMonitoring}
              />
            </PreferenceRow>

            <PreferenceRow
              title="Maximum history"
              description="Number of clipboard items to keep"
            >
              <select
                value={maxHistory}
                onChange={(e) => setMaxHistory(e.target.value)}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
              >
                <option value="100">100</option>
                <option value="500">500</option>
                <option value="1000">1,000</option>
                <option value="5000">5,000</option>
              </select>
            </PreferenceRow>

            <PreferenceRow
              title="Ignore duplicate copies"
              description="Increase copy count instead of creating duplicates"
            >
              <PreferenceToggle
                enabled={ignoreDuplicates}
                onChange={setIgnoreDuplicates}
              />
            </PreferenceRow>
          </PreferenceSection>

          <PreferenceSection title="Behavior">
            <PreferenceRow
              title="Copy on click"
              description="Copy a snippet when selecting it"
            >
              <PreferenceToggle
                enabled={copyOnClick}
                onChange={setCopyOnClick}
              />
            </PreferenceRow>

            <PreferenceRow
              title="Notifications"
              description="Show notifications for clipboard activity"
            >
              <PreferenceToggle
                enabled={notifications}
                onChange={setNotifications}
              />
            </PreferenceRow>
          </PreferenceSection>

          <section>
            <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Data
            </h2>

            <div className="rounded-xl border border-rose-200 bg-rose-50/40 p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-medium text-slate-900">
                    Clear clipboard history
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Remove all unpinned clipboard items.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 transition hover:bg-rose-50"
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
        message="This will permanently remove all non-pinned items from your history. Pinned items will be kept."
        confirmLabel="Clear all"
        onConfirm={() => setConfirmOpen(false)}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
};

export default Preferences;
