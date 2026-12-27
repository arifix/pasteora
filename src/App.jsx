import React, { useCallback, useEffect, useMemo, useState } from "react";
import History from "./pages/History";
import Snippets from "./pages/Snippets";
import Preferences from "./pages/Preferences";
import Account from "./pages/Account";
import { appContext } from "./contexts/appContext";
import { Toaster } from "react-hot-toast";
import { menuItems } from "./utils/const";

const PAGES = menuItems.map((item) => item.id);

// Releases before 1.1 kept these preferences in localStorage. Move them to
// the main-process preferences file once, then drop the local copies.
const migrateLocalPreferences = async () => {
  let legacy = null;
  try {
    legacy = JSON.parse(localStorage.getItem("pasteora-ui-settings") || "null");
  } catch {
    /* Ignore invalid legacy data. */
  }
  try {
    localStorage.removeItem("pasteora-ui-settings");
    localStorage.removeItem("pasteora-runtime-settings");
  } catch {
    /* Storage can be unavailable; nothing to migrate then. */
  }
  if (!legacy || typeof legacy !== "object") return null;
  let latest = null;
  for (const key of ["copyOnClick", "notifications", "appearance"]) {
    if (legacy[key] === undefined) continue;
    try {
      latest = await window.pasteora.setSetting(key, legacy[key]);
    } catch {
      /* Skip values the main process rejects. */
    }
  }
  return latest;
};

const App = () => {
  const [currentPage, setCurrentPage] = useState("history");
  const [settings, setSettings] = useState(null);
  const [searchFocusToken, setSearchFocusToken] = useState(0);

  useEffect(() => {
    let active = true;
    window.pasteora
      .getSettings()
      .then(async (loaded) => {
        const migrated = await migrateLocalPreferences();
        if (active) setSettings(migrated ?? loaded);
      })
      .catch((error) => console.error("Could not load preferences:", error));
    const offSettings = window.pasteora.onSettingsChanged((next) =>
      setSettings(next),
    );
    const offNavigate = window.pasteora.onNavigate((page) => {
      if (PAGES.includes(page)) setCurrentPage(page);
    });
    const offFocusSearch = window.pasteora.onFocusSearch(() => {
      setCurrentPage("history");
      setSearchFocusToken((token) => token + 1);
    });
    return () => {
      active = false;
      offSettings();
      offNavigate();
      offFocusSearch();
    };
  }, []);

  // The main process applies the Appearance preference to nativeTheme, so the
  // media query reflects it; mirror the result to data-theme for the CSS.
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      document.documentElement.dataset.theme = media.matches ? "dark" : "light";
    };
    applyTheme();
    media.addEventListener("change", applyTheme);
    return () => media.removeEventListener("change", applyTheme);
  }, []);

  // ⌘1–⌘4 switch between pages.
  useEffect(() => {
    const onKeyDown = (event) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey)
        return;
      const page = PAGES[Number(event.key) - 1];
      if (page) {
        event.preventDefault();
        setCurrentPage(page);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const updateSetting = useCallback(async (key, value) => {
    const next = await window.pasteora.setSetting(key, value);
    setSettings(next);
    return next;
  }, []);

  const appValues = useMemo(() => {
    return {
      currentPage,
      setCurrentPage,
      settings,
      setSettings,
      updateSetting,
      searchFocusToken,
    };
  }, [currentPage, settings, updateSetting, searchFocusToken]);

  return (
    <appContext.Provider value={appValues}>
      {currentPage == "history" && <History />}
      {currentPage == "snippets" && <Snippets />}
      {currentPage == "account" && <Account />}
      {currentPage == "preferences" && <Preferences />}
      <Toaster
        position="bottom-center"
        reverseOrder={false}
        toastOptions={{
          duration: 2200,
          className:
            "rounded-lg! border! border-slate-200! bg-surface! px-3! py-2! text-sm! text-slate-800! shadow-lg!",
        }}
      />
    </appContext.Provider>
  );
};

export default App;
