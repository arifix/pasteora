const PreferenceRow = ({ title, description, children }) => {
  return (
    <div className="flex items-center justify-between gap-6 border-b border-slate-100 px-4 py-3.5 last:border-0">
      <div className="min-w-0">
        <h3 className="text-sm font-medium text-slate-800">{title}</h3>
        <p className="mt-0.5 text-xs leading-5 text-slate-500">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
};

export default PreferenceRow;
