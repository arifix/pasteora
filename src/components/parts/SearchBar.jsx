import { Search, X } from "lucide-react";
import { modKey } from "../../utils/helper";

const SearchBar = ({ value, onChange, resultCount, inputRef, onKeyDown }) => {
  return (
    <div className="flex items-center gap-3">
      <div className="relative w-80">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          ref={inputRef}
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search clipboard history…"
          aria-label="Search clipboard history"
          spellCheck={false}
          className="w-full rounded-xl border border-slate-200/80 bg-canvas py-2 pl-9 pr-14 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-surface focus:ring-2 focus:ring-blue-100 [&::-webkit-search-cancel-button]:hidden"
        />
        {value ? (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => onChange("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 transition hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-slate-200 bg-surface px-1.5 py-px text-[10px] font-medium text-slate-400">
            {modKey()}F
          </kbd>
        )}
      </div>
      <span
        aria-live="polite"
        className="min-w-16 shrink-0 text-xs tabular-nums text-slate-400"
      >
        {resultCount} {resultCount === 1 ? "item" : "items"}
      </span>
    </div>
  );
};

export default SearchBar;
