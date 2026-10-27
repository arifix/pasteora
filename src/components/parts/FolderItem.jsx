import { Pencil, Trash2 } from "lucide-react";

const FolderItem = ({
  icon: Icon,
  label,
  count,
  active,
  onClick,
  onEdit,
  onDelete,
}) => {
  return (
    <li>
      <div
        className={`group flex w-full items-center gap-1 rounded-md px-2 py-1.5 text-sm transition ${
          active
            ? "bg-blue-50 text-blue-600"
            : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
        }`}
      >
        <button
          type="button"
          onClick={onClick}
          aria-current={active ? "true" : undefined}
          className="flex min-w-0 flex-1 items-center gap-2 py-0.5 text-left"
        >
          <Icon className="h-3.5 w-3.5 shrink-0" />
          <span className="min-w-0 flex-1 truncate">{label}</span>
        </button>
        {count > 0 && (
          <span className="text-xs tabular-nums text-slate-400 group-hover:hidden group-focus-within:hidden">
            {count}
          </span>
        )}
        {onEdit && (
          <button
            type="button"
            title={`Edit ${label}`}
            aria-label={`Edit ${label}`}
            onClick={onEdit}
            className="hidden rounded p-1 text-slate-400 group-hover:block group-focus-within:block hover:bg-surface hover:text-blue-600"
          >
            <Pencil className="h-3 w-3" />
          </button>
        )}
        {onDelete && (
          <button
            type="button"
            title={`Delete ${label}`}
            aria-label={`Delete ${label}`}
            onClick={onDelete}
            className="hidden rounded p-1 text-slate-400 group-hover:block group-focus-within:block hover:bg-surface hover:text-rose-600"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        )}
      </div>
    </li>
  );
};

export default FolderItem;
