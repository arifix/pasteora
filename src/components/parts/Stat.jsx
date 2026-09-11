const Stat = ({ icon: Icon, label, value }) => {
  return (
    <div className="flex flex-col gap-1">
      <dt className="flex items-center gap-1.5 text-slate-400">
        <Icon className="h-3 w-3" />
        {label}
      </dt>
      <dd className="truncate font-medium text-slate-700" title={value}>
        {value}
      </dd>
    </div>
  );
};

export default Stat;
