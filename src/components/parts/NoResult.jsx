import { ClipboardList } from "lucide-react";

const NoResult = ({ title, subtitle }) => {
  return (
    <div className="mt-16 flex flex-1 flex-col items-center justify-center px-6 text-center">
      <div className="relative mb-3">
        <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-surface shadow-sm">
          <ClipboardList className="h-6 w-6 text-slate-400" />
        </div>
      </div>
      <h3 className="text-base font-semibold text-slate-800">{title}</h3>
      <p className="mt-1 max-w-sm leading-relaxed text-slate-500 text-sm">
        {subtitle}
      </p>
    </div>
  );
};

export default NoResult;
