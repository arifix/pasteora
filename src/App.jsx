import React, { useMemo, useState } from "react";
import History from "./pages/History";
import Snippets from "./pages/Snippets";
import Preferences from "./pages/Preferences";
import Account from "./pages/Account";
import { appContext } from "./contexts/appContext";

const App = () => {
  const [currentPage, setCurrentPage] = useState("history");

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
    </appContext.Provider>
  );
};

export default App;
