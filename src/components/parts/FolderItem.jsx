const FolderItem = ({ icon: Icon, label, count, active, onClick }) => {
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm transition ${
          active
            ? "bg-blue-50 text-blue-600"
            : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
        }`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span className="min-w-0 flex-1 truncate text-left">{label}</span>
        {count > 0 && (
          <span className="text-xs tabular-nums text-slate-400">{count}</span>
        )}
      </button>
    </li>
  );
};

export default FolderItem;
