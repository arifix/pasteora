const PreferenceSection = ({ title, children }) => {
  return (
    <section className="mb-7 opacity-60 pointer-events-none">
      <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-400">
        {title}
      </h2>
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {children}
      </div>
    </section>
  );
};

export default PreferenceSection;
