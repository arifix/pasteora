import React, { useMemo, useState } from "react";
import Dashboard from "./pages/Dashboard";
import Settings from "./pages/Settings";
import { appContext } from "./contexts/appContext";
import Account from "./pages/Account";

const App = () => {
  const [currentPage, setCurrentPage] = useState("dashboard");

  const appValues = useMemo(() => {
    return {
      currentPage,
      setCurrentPage,
    };
  }, [currentPage]);

  return (
    <appContext.Provider value={appValues}>
      {currentPage == "dashboard" && <Dashboard />}
      {currentPage == "account" && <Account />}
      {currentPage == "settings" && <Settings />}
    </appContext.Provider>
  );
};

export default App;
