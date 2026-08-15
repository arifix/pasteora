import { useMemo, useState } from "react";
import { Sidebar } from "./components/Sidebar";
import { SearchBar } from "./components/SearchBar";
import { ClipboardCard } from "./components/ClipboardCard";
import { EmptyState } from "./components/EmptyState";
import { DetailPanel } from "./components/DetailPanel";
import { ConfirmDialog } from "./components/ConfirmDialog";
import { PasteModal } from "./components/PasteModal";
import { MOCK_ITEMS } from "./lib/mockData";

export default function App() {
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteValue, setPasteValue] = useState("");

  const filtered = useMemo(() => {
    let list = MOCK_ITEMS;
    if (filter === "pinned") list = list.filter((i) => i.pinned);
    else if (filter !== "all") list = list.filter((i) => i.type === filter);

    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter((i) => i.content.toLowerCase().includes(q));
    }

    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.timestamp - a.timestamp;
    });
  }, [filter, query]);

  const selected = useMemo(
    () => MOCK_ITEMS.find((i) => i.id === selectedId) ?? null,
    [selectedId],
  );

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#fafafa] text-zinc-800">
      <Sidebar
        filter={filter}
        onFilterChange={setFilter}
        onClearAll={() => setConfirmOpen(true)}
        onPaste={() => setPasteOpen(true)}
      />

      <main className="flex flex-1 flex-col overflow-hidden">
        <SearchBar
          value={query}
          onChange={setQuery}
          resultCount={filtered.length}
        />

        {filtered.length === 0 ? (
          MOCK_ITEMS.length === 0 ? (
            <EmptyState
              title="No clipboard history yet"
              subtitle="Copy anything and it will appear here automatically. Or paste an item manually to get started."
            />
          ) : (
            <EmptyState
              title="No matches found"
              subtitle="Try a different search term or filter from the sidebar."
            />
          )
        ) : (
          <div className="flex-1 overflow-y-auto p-5">
            <div className="mx-auto max-w-2xl space-y-2.5">
              {filtered.map((item) => (
                <ClipboardCard
                  key={item.id}
                  item={item}
                  active={item.id === selectedId}
                  onSelect={() =>
                    setSelectedId((prev) => (prev === item.id ? null : item.id))
                  }
                />
              ))}
            </div>
          </div>
        )}
      </main>

      {selected && (
        <DetailPanel item={selected} onClose={() => setSelectedId(null)} />
      )}

      <ConfirmDialog
        open={confirmOpen}
        title="Clear clipboard history?"
        message="This will permanently remove all non-pinned items from your history. Pinned items will be kept."
        confirmLabel="Clear all"
        onConfirm={() => setConfirmOpen(false)}
        onCancel={() => setConfirmOpen(false)}
      />

      <PasteModal
        open={pasteOpen}
        value={pasteValue}
        onChange={setPasteValue}
        onSubmit={() => {
          setPasteValue("");
          setPasteOpen(false);
        }}
        onCancel={() => {
          setPasteOpen(false);
          setPasteValue("");
        }}
      />
    </div>
  );
}
