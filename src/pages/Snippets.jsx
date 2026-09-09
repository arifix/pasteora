import { useEffect, useMemo, useState } from "react";
import { FILTER_META, FILTER_ORDER } from "../lib/typeMeta";
import Sidebar from "../components/Sidebar";
import SearchBar from "../components/parts/SearchBar";
import ClipboardCard from "../components/ClipboardCard";
import NoResult from "../components/parts/NoResult";
import ClipboardDetails from "../components/ClipboardDetails";

const normalizeClip = (clip) => ({
  id: clip.id,
  content: clip.content,
  type: clip.type,
  pinned: Boolean(clip.is_pinned),
  timestamp: new Date(clip.last_copied_at || clip.created_at).getTime(),
  copyCount: clip.copy_count ?? 0,
  viewCount: clip.view_count ?? 0,
});

const Snippets = () => {
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [items, setItems] = useState([]);
  const [clipCount, setClipCount] = useState([]);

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

  // counts clips from SQLite
  const countClips = async () => {
    try {
      const clipsCount = await window.pasteora.getClipCountByType();
      setClipCount(clipsCount);
    } catch (error) {
      console.error("Failed to load clips:", error);
    }
  };

  // Load database when app starts
  useEffect(() => {
    countClips();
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

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#fafafa] text-slate-800">
      <Sidebar />

      <main className="flex flex-1 flex-col overflow-hidden">
        <header className="shrink-0 border-b border-slate-200 bg-white p-3">
          <div className="flex items-center justify-between gap-4">
            <h1 className="text-lg font-semibold text-slate-900">
              Clipboard History
            </h1>
            <SearchBar
              value={query}
              onChange={setQuery}
              resultCount={filtered.length}
            />
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          <aside className="w-52 shrink-0 overflow-y-auto border-r border-slate-200 bg-white p-3">
            <div className="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Types
            </div>

            <ul className="space-y-0.5">
              {FILTER_ORDER.map((key) => {
                const meta = FILTER_META[key];
                const Icon = meta.icon;
                const active = filter === key;
                const count =
                  key === "all" ? items.length : (clipCount[key] ?? 0);

                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => setFilter(key)}
                      className={`group flex justify-between w-full gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "bg-slate-100 text-slate-900"
                          : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <Icon
                          className={`h-4 w-4 shrink-0 transition-colors ${
                            active
                              ? "text-slate-800"
                              : "text-slate-400 group-hover:text-slate-600"
                          }`}
                        />
                        <span>{meta.label}</span>
                      </div>

                      {count > 0 && (
                        <span
                          className={`min-w-6 rounded-full px-1.5 py-0.5 text-center text-[11px] font-semibold tabular-nums ${
                            active
                              ? "bg-white text-slate-700 shadow-sm ring-1 ring-slate-200"
                              : "bg-slate-100 text-slate-500 group-hover:bg-slate-200"
                          }`}
                        >
                          {count}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          <section className="min-w-0 flex-1 overflow-y-auto p-2">
            <div className="mx-auto max-w-4xl">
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
                  <div className="mx-auto max-w-3xl space-y-2.5">
                    {filtered.map((item) => (
                      <ClipboardCard
                        key={item.id}
                        item={item}
                        active={item.id === selectedId}
                        onSelect={() =>
                          setSelectedId((prev) =>
                            prev === item.id ? null : item.id,
                          )
                        }
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>

      {selected && (
        <ClipboardDetails item={selected} onClose={() => setSelectedId(null)} />
      )}
    </div>
  );
};

export default Snippets;
