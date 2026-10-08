import React, { useEffect, useMemo, useState } from "react";
import History from "./pages/History";
import Snippets from "./pages/Snippets";
import Preferences from "./pages/Preferences";
import Account from "./pages/Account";
import { appContext } from "./contexts/appContext";
import { Toaster } from "react-hot-toast";

const App = () => {
  const [currentPage, setCurrentPage] = useState("history");

  useEffect(
    () =>
      window.pasteora?.onNavigate((page) => {
        if (["history", "snippets", "account", "preferences"].includes(page))
          setCurrentPage(page);
      }),
    [],
  );

  useEffect(() => {
    let appearance = "System";
    try {
      appearance =
        JSON.parse(localStorage.getItem("pasteora-ui-settings") || "{}")
          .appearance || "System";
    } catch {
      // Use the system appearance when stored preferences are invalid.
    }
    const media = window.matchMedia?.("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      const dark =
        appearance === "Dark" ||
        (appearance === "System" && Boolean(media?.matches));
      document.documentElement.dataset.theme = dark ? "dark" : "light";
    };
    const onAppearanceChange = (event) => {
      appearance = event.detail || "System";
      applyTheme();
    };
    applyTheme();
    media?.addEventListener?.("change", applyTheme);
    window.addEventListener("pasteora:appearance-changed", onAppearanceChange);
    return () => {
      media?.removeEventListener?.("change", applyTheme);
      window.removeEventListener(
        "pasteora:appearance-changed",
        onAppearanceChange,
      );
    };
  }, []);

  const appValues = useMemo(() => {
    return {
      currentPage,
      setCurrentPage,
    };
  }, [currentPage]);

  return (
    <appContext.Provider value={appValues}>
      {currentPage == "history" && <History />}
      {currentPage == "snippets" && <Snippets />}
      {currentPage == "account" && <Account />}
      {currentPage == "preferences" && <Preferences />}
      <Toaster position="top-right" reverseOrder={false} />
    </appContext.Provider>
  );
};

export default App;
