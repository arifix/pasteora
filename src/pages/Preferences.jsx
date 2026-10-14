import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import Sidebar from "../components/Sidebar";
import PreferenceSection from "../components/parts/PreferenceSection";
import PreferenceRow from "../components/parts/PreferenceRow";
import PreferenceToggle from "../components/parts/PreferenceToggle";
import ConfirmModal from "../components/modal/ConfirmModal";

const DEFAULTS = {
  launchAtStartup: false,
  showTray: true,
  clipboardMonitoring: true,
  ignoreDuplicates: true,
  maxHistory: "500",
  copyOnClick: false,
  notifications: true,
  appearance: "System",
};
const RUNTIME_KEYS = [
  "launchAtStartup",
  "showTray",
  "clipboardMonitoring",
  "ignoreDuplicates",
  "maxHistory",
];

const Preferences = () => {
  const [settings, setSettings] = useState(DEFAULTS);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      window.pasteora.getSettings().catch(() => {
        try {
          return JSON.parse(
            localStorage.getItem("pasteora-runtime-settings") || "{}",
          );
        } catch {
          return {};
        }
      }),
      Promise.resolve(localStorage.getItem("pasteora-ui-settings")),
    ])
      .then(([runtime, ui]) => {
        if (!active) return;
        let savedUi = {};
        try {
          savedUi = JSON.parse(ui || "{}");
        } catch {
          /* Ignore invalid UI preference data. */
        }
        const merged = {
          ...DEFAULTS,
          ...runtime,
          ...savedUi,
          maxHistory: String(runtime.maxHistory ?? DEFAULTS.maxHistory),
        };
        setSettings(merged);
        applyAppearance(merged.appearance);
      })
      .catch((error) => console.error("Could not load preferences:", error));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (settings.appearance !== "System") return undefined;
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!media) return undefined;
    const updateSystemTheme = () => applyAppearance("System");
    media.addEventListener?.("change", updateSystemTheme);
    return () => media.removeEventListener?.("change", updateSystemTheme);
  }, [settings.appearance]);

  const update = async (key, value) => {
    setSettings((current) => {
      const next = { ...current, [key]: value };
      localStorage.setItem(
        "pasteora-ui-settings",
        JSON.stringify({
          copyOnClick: next.copyOnClick,
          notifications: next.notifications,
          appearance: next.appearance,
        }),
      );
      return next;
    });
    if (key === "appearance") {
      applyAppearance(value);
      window.dispatchEvent(
        new CustomEvent("pasteora:appearance-changed", { detail: value }),
      );
    }
    if (RUNTIME_KEYS.includes(key)) {
      let runtime = {};
      try {
        runtime = JSON.parse(
          localStorage.getItem("pasteora-runtime-settings") || "{}",
        );
      } catch {
        /* Start from defaults if the cache is invalid. */
      }
      runtime[key] = value;
      localStorage.setItem(
        "pasteora-runtime-settings",
        JSON.stringify(runtime),
      );
      try {
        const result = await window.pasteora.setSetting(key, value);
        if (
          key === "launchAtStartup" &&
          value &&
          result.loginItemStatus === "requires-approval"
        ) {
          toast("Allow Pasteora in System Settings → General → Login Items");
        } else if (key === "launchAtStartup" && value && !result.loginAtLogin) {
          toast.error(
            "macOS did not enable Pasteora at login. Check Login Items.",
          );
        }
      } catch (error) {
        setSettings((current) => ({ ...current, [key]: settings[key] }));
        runtime[key] = settings[key];
        localStorage.setItem(
          "pasteora-runtime-settings",
          JSON.stringify(runtime),
        );
        console.error(
          "Could not apply native preference. Restart Pasteora after updating the app:",
          error,
        );
        toast.error("Could not apply preference");
      }
    }
  };

  const clearHistory = async () => {
    try {
      await window.pasteora.clearClips();
      window.dispatchEvent(new Event("pasteora:clips-changed"));
      toast.success("Unpinned clipboard history cleared");
    } catch {
      toast.error("Could not clear clipboard history");
    }
    setConfirmOpen(false);
  };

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
              description="Choose light, dark, or follow macOS appearance"
            >
              <select
                value={settings.appearance}
                onChange={(event) => update("appearance", event.target.value)}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option>System</option>
                <option>Light</option>
                <option>Dark</option>
              </select>
            </PreferenceRow>
            <PreferenceRow
              title="Launch at startup"
              description="Add Pasteora to macOS Login Items; macOS may require approval"
            >
              <PreferenceToggle
                enabled={settings.launchAtStartup}
                onChange={(value) => update("launchAtStartup", value)}
              />
            </PreferenceRow>
            <PreferenceRow
              title="Show in tray"
              description="Keep Pasteora available from the macOS menu bar"
            >
              <PreferenceToggle
                enabled={settings.showTray}
                onChange={(value) => update("showTray", value)}
              />
            </PreferenceRow>
          </PreferenceSection>
          <PreferenceSection title="Clipboard">
            <PreferenceRow
              title="Clipboard monitoring"
              description="Automatically save copied text to local history. Avoid copying sensitive data you do not want retained."
            >
              <PreferenceToggle
                enabled={settings.clipboardMonitoring}
                onChange={(value) => update("clipboardMonitoring", value)}
              />
            </PreferenceRow>
            <PreferenceRow
              title="Maximum history"
              description="Maximum number of clipboard records to retain"
            >
              <select
                value={settings.maxHistory}
                onChange={(event) => update("maxHistory", event.target.value)}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700"
              >
                <option value="100">100</option>
                <option value="500">500</option>
                <option value="1000">1,000</option>
                <option value="5000">5,000</option>
              </select>
            </PreferenceRow>
            <PreferenceRow
              title="Group duplicate copies"
              description="Update the existing item's copy count when content repeats"
            >
              <PreferenceToggle
                enabled={settings.ignoreDuplicates}
                onChange={(value) => update("ignoreDuplicates", value)}
              />
            </PreferenceRow>
          </PreferenceSection>
          <PreferenceSection title="Behavior">
            <PreferenceRow
              title="Copy on click"
              description="Copy a history item when you select its card"
            >
              <PreferenceToggle
                enabled={settings.copyOnClick}
                onChange={(value) => update("copyOnClick", value)}
              />
            </PreferenceRow>
            <PreferenceRow
              title="Notifications"
              description="Show a small in-app message when clipboard content is captured"
            >
              <PreferenceToggle
                enabled={settings.notifications}
                onChange={(value) => update("notifications", value)}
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
                    Remove all unpinned clipboard items. Pinned items stay.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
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
        message="This removes all non-pinned items from your history. Pinned items will be kept."
        confirmLabel="Clear all"
        onConfirm={clearHistory}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
};

function applyAppearance(appearance) {
  const dark =
    appearance === "Dark" ||
    (appearance === "System" &&
      window.matchMedia?.("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
}

export default Preferences;
