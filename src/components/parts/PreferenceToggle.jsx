const PreferenceToggle = ({ enabled, onChange }) => {
  return (
    <button
      type="button"
      onClick={() => onChange(!enabled)}
      aria-pressed={enabled}
      className={`relative h-5 w-9 rounded-full transition ${
        enabled ? "bg-blue-600" : "bg-slate-200"
      }`}
    >
      <span
        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition ${
          enabled ? "left-4.5" : "left-0.5"
        }`}
      />
    </button>
  );
};

export default PreferenceToggle;
