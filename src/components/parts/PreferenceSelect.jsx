const PreferenceSelect = ({ value, onChange, label, children }) => (
  <select
    value={value}
    aria-label={label}
    onChange={(event) => onChange(event.target.value)}
    className="rounded-md border border-slate-200 bg-surface px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-blue-400"
  >
    {children}
  </select>
);

export default PreferenceSelect;
