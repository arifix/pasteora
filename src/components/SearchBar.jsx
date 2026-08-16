import { Search, X } from "lucide-react";

const SearchBar = ({ value, onChange, resultCount }) => {
  return (
    <div className="flex items-center gap-3 border-b border-zinc-200/80 bg-white/40 px-5 py-3">
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Search clipboard history…"
          className="w-full rounded-lg border border-zinc-200 bg-white py-2 pl-9 pr-9 text-[13px] text-zinc-800 placeholder:text-zinc-400 outline-none transition focus:border-zinc-400 focus:ring-2 focus:ring-zinc-900/[0.06]"
        />
        {value && (
          <button
            onClick={() => onChange("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-400 transition hover:text-zinc-700"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
      <span className="shrink-0 text-[11px] font-medium tabular-nums text-zinc-400">
        {resultCount} {resultCount === 1 ? "result" : "results"}
      </span>
    </div>
  );
};

export default SearchBar;
