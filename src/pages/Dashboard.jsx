import { useEffect, useMemo, useState } from "react";
import Sidebar from "../components/Sidebar";
import SearchBar from "../components/SearchBar";
import ClipboardCard from "../components/ClipboardCard";
import NoResult from "../components/NoResult";
import ClipboardDetails from "../components/ClipboardDetails";
import ConfirmModal from "../components/ConfirmModal";
import PasteModal from "../components/PasteModal";

const normalizeClip = (clip) => ({
  id: clip.id,
  content: clip.content,
  type: clip.type,
  pinned: Boolean(clip.is_pinned),
  timestamp: new Date(clip.last_copied_at || clip.created_at).getTime(),
  copyCount: clip.copy_count ?? 0,
  viewCount: clip.view_count ?? 0,
});

const Dashboard = () => {
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteValue, setPasteValue] = useState("");
  const [items, setItems] = useState([]);

  // Load clips from SQLite
  const loadClips = async () => {
    try {
      const clips = await window.pasteora.getClips();

      setItems(
        clips.map((clip) => ({
          id: clip.id,
          content: clip.content,
          type: clip.type,
          pinned: Boolean(clip.is_pinned),
          copy_count: clip.copy_count,
          view_count: clip.view_count,
          timestamp: new Date(clip.created_at).getTime(),
        })),
      );
    } catch (error) {
      console.error("Failed to load clips:", error);
    }
  };

  // Load database when app starts
  useEffect(() => {
    loadClips();
  }, []);

  useEffect(() => {
    const unsubscribeNew = window.pasteora.onClipboardNew((clip) => {
      const item = normalizeClip(clip);

      setItems((current) => {
        // Safety check
        if (current.some((existing) => existing.id === item.id)) {
          return current;
        }

        return [item, ...current];
      });
    });

    const unsubscribeUpdated = window.pasteora.onClipboardUpdated((clip) => {
      const item = normalizeClip(clip);

      setItems((current) =>
        current.map((existing) =>
          existing.id === item.id
            ? {
                ...existing,
                ...item,
              }
            : existing,
        ),
      );
    });

    return () => {
      unsubscribeNew?.();
      unsubscribeUpdated?.();
    };
  }, []);

  const filtered = useMemo(() => {
    let list = [...items];

    if (filter === "pinned") {
      list = list.filter((i) => i.pinned);
    } else if (filter !== "all") {
      list = list.filter((i) => i.type === filter);
    }

    if (query.trim()) {
      const q = query.toLowerCase();

      list = list.filter((i) => i.content.toLowerCase().includes(q));
    }

    return list.sort((a, b) => {
      if (a.pinned !== b.pinned) {
        return a.pinned ? -1 : 1;
      }

      return b.timestamp - a.timestamp;
    });
  }, [items, filter, query]);

  const selected = useMemo(
    () => items.find((i) => i.id === selectedId) ?? null,
    [items, selectedId],
  );

  const saveNote = async () => {
    await window.pasteora.addClip("Hello Pasteora", "text");
    setPasteValue("");
    setPasteOpen(false);
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#fafafa] text-slate-800">
      <Sidebar
        filter={filter}
        onFilterChange={setFilter}
        onClearAll={() => setConfirmOpen(true)}
        onPaste={() => setPasteOpen(true)}
        count={items.length}
      />

      <main className="flex flex-1 flex-col overflow-hidden">
        <SearchBar
          value={query}
          onChange={setQuery}
          resultCount={filtered.length}
        />

        {filtered.length === 0 ? (
          items.length === 0 ? (
            <NoResult
              title="No clipboard history yet"
              subtitle="Copy anything and it will appear here automatically. Or paste an item manually to get started."
            />
          ) : (
            <NoResult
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
        <ClipboardDetails item={selected} onClose={() => setSelectedId(null)} />
      )}

      <ConfirmModal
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
        onSubmit={saveNote}
        onCancel={() => {
          setPasteOpen(false);
          setPasteValue("");
        }}
      />
    </div>
  );
};

export default Dashboard;
