const PreferenceToggle = ({ enabled, onChange, label }) => {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={Boolean(enabled)}
      aria-label={label}
      onClick={() => onChange(!enabled)}
      className={`relative h-5 w-9 rounded-full transition ${
        enabled ? "bg-blue-600" : "bg-slate-300"
      }`}
    >
      <span
        className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-all ${
          enabled ? "left-4.5" : "left-0.5"
        }`}
      />
    </button>
  );
};

export default PreferenceToggle;
