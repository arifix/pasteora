import { ClipboardList } from "lucide-react";

const NoResult = ({ title, subtitle }) => {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 text-center mt-4">
      <div className="relative mb-3">
        <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-white shadow-sm">
          <ClipboardList className="h-6 w-6 text-slate-400" />
        </div>
      </div>
      <h3 className="text-lg text-slate-800">{title}</h3>
      <p className="mt-1 leading-relaxed text-slate-400 text-sm font-light">
        {subtitle}
      </p>
    </div>
  );
};

export default NoResult;
