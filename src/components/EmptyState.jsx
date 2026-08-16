import { ClipboardList } from "lucide-react";

const EmptyState = ({ title, subtitle }) => {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      <div className="relative mb-5">
        <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-sm">
          <ClipboardList className="h-6 w-6 text-slate-400" />
        </div>
      </div>
      <h3 className="text-xl text-slate-800">{title}</h3>
      <p className="mt-1 leading-relaxed text-slate-400">{subtitle}</p>
    </div>
  );
};

export default EmptyState;
