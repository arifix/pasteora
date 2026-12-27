import {
  useCallback,
  useContext,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { motion, AnimatePresence } from "motion/react";
import { Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { FILTER_META, FILTER_ORDER } from "../lib/typeMeta";
import { appContext } from "../contexts/appContext";
import Sidebar from "../components/Sidebar";
import SearchBar from "../components/parts/SearchBar";
import NoResult from "../components/parts/NoResult";
import ClipboardCard from "../components/parts/ClipboardCard";
import ClipboardDetails from "../components/parts/ClipboardDetails";
import ConfirmModal from "../components/modal/ConfirmModal";
import FolderModal from "../components/modal/FolderModal";
import SnippetModal from "../components/modal/SnippetModal";
import { ipcErrorMessage, modKey } from "../utils/helper";

const PAGE_SIZE = 100;

const toItem = (clip) => ({
  id: clip.id,
  preview: clip.preview,
  type: clip.type,
  pinned: Boolean(clip.is_pinned),
  copy_count: clip.copy_count,
  view_count: clip.view_count,
  lineCount: clip.line_count,
  sizeBytes: clip.size_bytes,
  timestamp: new Date(clip.created_at).getTime(),
  lastUsed: new Date(clip.last_used_at).getTime(),
});

const isTyping = (target) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

const History = () => {
  const { settings, searchFocusToken } = useContext(appContext);
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const [items, setItems] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [clipCount, setClipCount] = useState({});
  const [selectedClipId, setSelectedClipId] = useState(null);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [confirmClear, setConfirmClear] = useState(false);
  const [snippetDraft, setSnippetDraft] = useState(null);
  const [folders, setFolders] = useState([]);
  const [folderModalOpen, setFolderModalOpen] = useState(false);
  const searchRef = useRef(null);
  const queryRef = useRef("");
  queryRef.current = deferredQuery;

  // Search runs in the main process against full clip content; list rows only
  // carry a preview.
  const refresh = useCallback(async () => {
    try {
      const search = queryRef.current.trim();
      const [clips, counts] = await Promise.all([
        search
          ? window.pasteora.searchClips(search)
          : window.pasteora.getClips(),
        window.pasteora.getClipCountByType(),
      ]);
      if (search !== queryRef.current.trim()) return;
      setItems(clips.map(toItem));
      setClipCount(counts);
    } catch (error) {
      console.error("Failed to load clips:", error);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(refresh, deferredQuery ? 120 : 0);
    return () => clearTimeout(timer);
  }, [deferredQuery, refresh]);

  useEffect(() => window.pasteora.onClipsChanged(refresh), [refresh]);

  const notifications = settings?.notifications ?? true;
  useEffect(
    () =>
      window.pasteora.onClipboardNew(() => {
        if (notifications && document.visibilityState === "visible")
          toast("Clipboard item saved");
      }),
    [notifications],
  );

  useEffect(() => {
    if (searchFocusToken) {
      searchRef.current?.focus();
      searchRef.current?.select();
    }
  }, [searchFocusToken]);

  const filtered = useMemo(() => {
    if (filter === "pinned") return items.filter((i) => i.pinned);
    if (filter !== "all") return items.filter((i) => i.type === filter);
    return items;
  }, [items, filter]);

  useEffect(() => setVisibleLimit(PAGE_SIZE), [filter, query]);

  const visibleItems = useMemo(
    () => filtered.slice(0, visibleLimit),
    [filtered, visibleLimit],
  );

  const clipboardSelected = useMemo(
    () => items.find((i) => i.id === selectedClipId) ?? null,
    [items, selectedClipId],
  );

  // Close the details pane when its clip is deleted or expires.
  useEffect(() => {
    if (selectedClipId && loaded && !clipboardSelected) setSelectedClipId(null);
  }, [selectedClipId, clipboardSelected, loaded]);

  // Count a view once the user has looked at a clip for a moment, so arrowing
  // through the list does not inflate view counts.
  useEffect(() => {
    if (!selectedClipId) return undefined;
    const timer = setTimeout(
      () => window.pasteora.incrementViewCount(selectedClipId).catch(() => {}),
      800,
    );
    return () => clearTimeout(timer);
  }, [selectedClipId]);

  const copyOnClick = settings?.copyOnClick ?? false;
  const selectClip = useCallback(
    (id) => {
      setSelectedClipId((prev) => (prev === id && !copyOnClick ? null : id));
      if (copyOnClick)
        window.pasteora
          .copyClip(id)
          .then(() => toast.success("Copied to clipboard"))
          .catch(() => toast.error("Could not copy item"));
    },
    [copyOnClick],
  );

  // Copy, hide Pasteora and paste into the app that was active before it
  // (macOS); elsewhere the item is copied and the window hidden.
  const pasteClip = useCallback(
    (id) =>
      window.pasteora
        .pasteClip(id)
        .catch(() => toast.error("Could not paste item")),
    [],
  );

  const moveSelection = useCallback(
    (delta) => {
      if (!visibleItems.length) return;
      const index = visibleItems.findIndex((i) => i.id === selectedClipId);
      const next =
        index === -1
          ? delta > 0
            ? 0
            : visibleItems.length - 1
          : Math.max(0, Math.min(visibleItems.length - 1, index + delta));
      const id = visibleItems[next].id;
      setSelectedClipId(id);
      document
        .getElementById(`clip-${id}`)
        ?.scrollIntoView({ block: "nearest" });
    },
    [visibleItems, selectedClipId],
  );

  // Keyboard: ↑/↓ select, Enter copies, ⌘⌫ deletes, ⌘F searches, Esc closes.
  useEffect(() => {
    const onKeyDown = (event) => {
      if (document.querySelector("[aria-modal='true']")) return;
      const mod = event.metaKey || event.ctrlKey;
      const inSearch = event.target === searchRef.current;

      if (mod && event.key.toLowerCase() === "f") {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
        return;
      }
      if (isTyping(event.target) && !inSearch) return;

      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        moveSelection(event.key === "ArrowDown" ? 1 : -1);
      } else if (event.key === "Enter" && event.shiftKey && selectedClipId) {
        event.preventDefault();
        pasteClip(selectedClipId);
      } else if (event.key === "Enter" && selectedClipId) {
        event.preventDefault();
        window.pasteora
          .copyClip(selectedClipId)
          .then(() => toast.success("Copied to clipboard"))
          .catch(() => toast.error("Could not copy item"));
      } else if (
        mod &&
        (event.key === "Backspace" || event.key === "Delete") &&
        selectedClipId &&
        !(inSearch && query)
      ) {
        event.preventDefault();
        const index = visibleItems.findIndex((i) => i.id === selectedClipId);
        const neighbour = visibleItems[index + 1] ?? visibleItems[index - 1];
        window.pasteora
          .deleteClip(selectedClipId)
          .then(() => setSelectedClipId(neighbour?.id ?? null))
          .catch(() => toast.error("Could not delete item"));
      } else if (event.key === "Escape") {
        if (inSearch && query) setQuery("");
        else if (selectedClipId) setSelectedClipId(null);
        else searchRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [moveSelection, pasteClip, selectedClipId, visibleItems, query]);

  const openSaveSnippet = async (content) => {
    try {
      setFolders(await window.pasteora.getFolders());
      setSnippetDraft({
        content,
        title: content.trim().split("\n")[0].slice(0, 80),
      });
    } catch {
      toast.error("Could not load snippet folders");
    }
  };

  const saveSnippet = async ({ title, content, folderId }) => {
    try {
      await window.pasteora.addSnippet(folderId, title, content);
      setSnippetDraft(null);
      toast.success("Saved to snippets");
    } catch (error) {
      toast.error(ipcErrorMessage(error, "Could not save snippet"));
      throw error;
    }
  };

  const createFolder = async (name, description) => {
    try {
      const folder = await window.pasteora.addFolder(name, description);
      setFolders(await window.pasteora.getFolders());
      setFolderModalOpen(false);
      return folder;
    } catch (error) {
      toast.error(ipcErrorMessage(error, "Could not create folder"));
    }
  };

  const clearHistory = async () => {
    try {
      const removed = await window.pasteora.clearClips();
      toast.success(
        `Removed ${removed} ${removed === 1 ? "item" : "items"}. Pinned items were kept.`,
      );
    } catch {
      toast.error("Could not clear clipboard history");
    }
    setConfirmClear(false);
  };

  const totalCount = clipCount.all ?? 0;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-canvas text-slate-800">
      <Sidebar />

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="drag flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200/70 bg-surface px-5">
          <h1 className="whitespace-nowrap text-[22px] font-bold text-slate-900">Clipboard History</h1>
          <div className="flex items-center gap-2">
            <SearchBar
              inputRef={searchRef}
              value={query}
              onChange={setQuery}
              resultCount={filtered.length}
            />
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={totalCount === (clipCount.pinned ?? 0)}
              title="Clear unpinned history"
              aria-label="Clear unpinned history"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-slate-400"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="flex min-h-0 flex-1">
          <aside className="w-48 shrink-0 overflow-y-auto border-r border-slate-200/70 bg-surface p-3">
            <div className="mb-2 mt-1 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
              Types
            </div>

            <ul className="space-y-0.5">
              {FILTER_ORDER.map((key) => {
                const meta = FILTER_META[key];
                const Icon = meta.icon;
                const active = filter === key;
                const count = clipCount[key] ?? 0;
                // Hide empty type filters to keep the list short, but always
                // show All, Pinned and the active filter.
                if (!count && !active && !["all", "pinned"].includes(key))
                  return null;

                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => setFilter(key)}
                      aria-pressed={active}
                      className={`group flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                        active
                          ? "bg-blue-50 text-blue-700"
                          : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <Icon
                          className={`h-4 w-4 shrink-0 transition-colors ${
                            active
                              ? "text-blue-600"
                              : "text-slate-400 group-hover:text-slate-600"
                          }`}
                        />
                        <span>{meta.label}</span>
                      </span>

                      {count > 0 && (
                        <span
                          className={`rounded-full px-1.5 py-px text-[10px] font-medium tabular-nums ${
                            active
                              ? "bg-blue-100 text-blue-700"
                              : "bg-slate-100 text-slate-500"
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

          <section className="min-w-0 flex-1 overflow-y-auto px-6 py-5">
            <div className="mx-auto max-w-3xl">
              {!loaded ? null : filtered.length === 0 ? (
                totalCount === 0 && !query ? (
                  <NoResult
                    title="No clipboard history yet"
                    subtitle={
                      settings?.clipboardMonitoring === false
                        ? "Clipboard monitoring is paused. Resume it from the sidebar to start capturing."
                        : "Copy some text in any app and it will appear here."
                    }
                  />
                ) : (
                  <NoResult
                    title="No matches found"
                    subtitle="Try a different search term or type filter."
                  />
                )
              ) : (
                <>
                  <motion.div
                    role="listbox"
                    aria-label="Clipboard history"
                    aria-activedescendant={
                      selectedClipId ? `clip-${selectedClipId}` : undefined
                    }
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.15 }}
                  >
                    {visibleItems.map((item) => (
                      <ClipboardCard
                        key={item.id}
                        item={item}
                        active={item.id === selectedClipId}
                        onSelect={selectClip}
                      />
                    ))}
                  </motion.div>
                  {visibleItems.length < filtered.length && (
                    <button
                      type="button"
                      onClick={() =>
                        setVisibleLimit((limit) => limit + PAGE_SIZE)
                      }
                      className="my-3 w-full rounded-xl border border-slate-200/80 bg-surface px-4 py-2.5 text-sm font-medium text-slate-600 shadow-card transition hover:text-slate-900 hover:shadow-lift"
                    >
                      Load older items (
                      {filtered.length - visibleItems.length} remaining)
                    </button>
                  )}
                  <p className="py-3 text-center text-[11px] text-slate-400">
                    <kbd>↑</kbd> <kbd>↓</kbd> select · <kbd>Enter</kbd> copy ·{" "}
                    <kbd>⇧Enter</kbd> paste · <kbd>{modKey()}⌫</kbd> delete ·{" "}
                    <kbd>Esc</kbd> close
                  </p>
                </>
              )}
            </div>
          </section>
        </div>
      </main>

      <AnimatePresence>
        {clipboardSelected && (
          <motion.div
            key="details"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 380, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="h-full shrink-0 overflow-hidden"
          >
            <div className="h-full w-[380px]">
              <ClipboardDetails
                item={clipboardSelected}
                onClose={() => setSelectedClipId(null)}
                onSaveSnippet={openSaveSnippet}
                onPaste={pasteClip}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmModal
        open={confirmClear}
        title="Clear clipboard history?"
        message="All unpinned items will be permanently removed. Pinned items are kept."
        confirmLabel="Clear history"
        onConfirm={clearHistory}
        onCancel={() => setConfirmClear(false)}
      />
      {snippetDraft && (
        <SnippetModal
          heading="Save as snippet"
          folders={folders}
          initialTitle={snippetDraft.title}
          initialContent={snippetDraft.content}
          onSave={saveSnippet}
          onCancel={() => setSnippetDraft(null)}
          onCreateFolder={() => setFolderModalOpen(true)}
        />
      )}
      {folderModalOpen && (
        <FolderModal
          onCancel={() => setFolderModalOpen(false)}
          onCreate={createFolder}
        />
      )}
    </div>
  );
};

export default History;
