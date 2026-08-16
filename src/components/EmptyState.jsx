import { ClipboardList } from "lucide-react";

const EmptyState = ({ title, subtitle }) => {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      <div className="relative mb-5">
        <div className="relative flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <ClipboardList className="h-6 w-6 text-zinc-400" />
        </div>
      </div>
      <h3 className="text-[15px] font-semibold text-zinc-800">{title}</h3>
      <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-zinc-400">
        {subtitle}
      </p>
    </div>
  );
};

export default EmptyState;
