import { ChevronRight } from "lucide-react";

const AccountSettingRow = ({ icon: Icon, title, description }) => {
  return (
    <button
      type="button"
      className="group flex w-full items-center gap-3 border-b border-slate-100 px-4 py-3.5 text-left last:border-0 hover:bg-slate-50"
    >
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 text-slate-500">
        <Icon className="h-4 w-4" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium text-slate-800">{title}</div>

        <div className="mt-0.5 text-xs text-slate-500">{description}</div>
      </div>

      <ChevronRight className="h-4 w-4 text-slate-300 transition group-hover:text-slate-500" />
    </button>
  );
};

export default AccountSettingRow;
