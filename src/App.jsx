import React, { useMemo, useState } from "react";
import Snippets from "./pages/Snippets";
import SavedSnippets from "./pages/SavedSnippets";
import Preferences from "./pages/Preferences";
import Account from "./pages/Account";
import { appContext } from "./contexts/appContext";

const App = () => {
  const [currentPage, setCurrentPage] = useState("snippets");

  const appValues = useMemo(() => {
    return {
      currentPage,
      setCurrentPage,
    };
  }, [currentPage]);

  return (
    <appContext.Provider value={appValues}>
      {currentPage == "snippets" && <Snippets />}
      {currentPage == "saved-snippets" && <SavedSnippets />}
      {currentPage == "account" && <Account />}
      {currentPage == "preferences" && <Preferences />}
    </appContext.Provider>
  );
};

export default App;
