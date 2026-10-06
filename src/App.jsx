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
