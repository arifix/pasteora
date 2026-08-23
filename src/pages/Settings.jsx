import React, { useContext } from "react";
import { appContext } from "../contexts/appContext";

const Settings = () => {
  const { setCurrentPage } = useContext(appContext);

  return (
    <div className="p-4">
      <h4>Settings Page</h4>
      <button
        className="bg-blue-500 text-white p-1.5 cursor-pointer text-sm mt-5"
        onClick={() => setCurrentPage("dashboard")}
      >
        Go to Dashboard
      </button>
    </div>
  );
};

export default Settings;
