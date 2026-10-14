const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { app } = require("electron");

// Database
const userDataPath = app.getPath("userData");
const dbPath = path.join(userDataPath, "pasteora.db");

if (process.platform !== "win32") {
  try {
    fs.mkdirSync(userDataPath, { recursive: true, mode: 0o700 });
    fs.chmodSync(userDataPath, 0o700);
  } catch (error) {
    console.warn("Could not restrict Pasteora data directory permissions:", error.message);
  }
}

const db = new Database(dbPath);

// Clipboard history is sensitive. Restrict the local database to the current
// OS user where POSIX permissions are available.
if (process.platform !== "win32") {
  try {
    fs.chmodSync(dbPath, 0o600);
  } catch (error) {
    console.warn("Could not restrict local database permissions:", error.message);
  }
}

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

// Helpers
function generateId() {
  return crypto.randomUUID();
}

function generateContentHash(content) {
  return crypto.createHash("sha256").update(content).digest("hex");
}

// Tables
db.exec(`
  CREATE TABLE IF NOT EXISTS clips (
    id TEXT PRIMARY KEY,
    content TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'text',
    is_pinned INTEGER NOT NULL DEFAULT 0,
    copy_count INTEGER NOT NULL DEFAULT 0,
    view_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    last_copied_at TEXT,
    last_viewed_at TEXT,
    deleted_at TEXT
  );

  CREATE INDEX IF NOT EXISTS idx_clips_content_hash ON clips(content_hash);
  CREATE INDEX IF NOT EXISTS idx_clips_created_at ON clips(created_at);
  CREATE INDEX IF NOT EXISTS idx_clips_updated_at ON clips(updated_at);
  CREATE INDEX IF NOT EXISTS idx_clips_last_copied_at ON clips(last_copied_at);
  CREATE INDEX IF NOT EXISTS idx_clips_pinned ON clips(is_pinned);
  CREATE INDEX IF NOT EXISTS idx_clips_type ON clips(type);
  CREATE INDEX IF NOT EXISTS idx_clips_deleted_at  ON clips(deleted_at);

  CREATE TABLE IF NOT EXISTS snippet_folders (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_snippet_folders_name ON snippet_folders(name) WHERE deleted_at IS NULL;
  CREATE INDEX IF NOT EXISTS idx_snippet_folders_sort_order ON snippet_folders(sort_order);
  CREATE INDEX IF NOT EXISTS idx_snippet_folders_created_at ON snippet_folders(created_at);
  CREATE INDEX IF NOT EXISTS idx_snippet_folders_updated_at ON snippet_folders(updated_at);

  CREATE TABLE IF NOT EXISTS snippets_items (
    id TEXT PRIMARY KEY,
    folder_id TEXT NOT NULL,
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'text',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    last_copied_at TEXT,
    copy_count INTEGER NOT NULL DEFAULT 0,
    last_viewed_at TEXT,
    view_count INTEGER NOT NULL DEFAULT 0,
    deleted_at TEXT,

    FOREIGN KEY (folder_id) REFERENCES snippet_folders(id) ON DELETE CASCADE
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_snippets_items_folder_hash ON snippets_items(folder_id, content_hash) WHERE deleted_at IS NULL;
  CREATE INDEX IF NOT EXISTS idx_snippets_items_folder_id ON snippets_items(folder_id);
  CREATE INDEX IF NOT EXISTS idx_snippets_items_created_at ON snippets_items(created_at);
  CREATE INDEX IF NOT EXISTS idx_snippets_items_updated_at ON snippets_items(updated_at);
  CREATE INDEX IF NOT EXISTS idx_snippets_items_last_copied_at ON snippets_items(last_copied_at);
  CREATE INDEX IF NOT EXISTS idx_snippets_items_last_viewed_at ON snippets_items(last_viewed_at);
  CREATE INDEX IF NOT EXISTS idx_snippets_items_type ON snippets_items(type);
  CREATE INDEX IF NOT EXISTS idx_snippets_items_deleted_at ON snippets_items(deleted_at);
  CREATE INDEX IF NOT EXISTS idx_snippets_items_sort_order ON snippets_items(folder_id, sort_order);
`);

// Older releases used a unique content hash, which prevented disabling duplicate grouping.
db.exec(
  "DROP INDEX IF EXISTS idx_clips_content_hash; CREATE INDEX idx_clips_content_hash ON clips(content_hash);",
);

// CLIPS
function addClip(content, type = "text", ignoreDuplicates = true) {
  if (!content || !content.trim()) {
    return null;
  }

  const cleanContent = content;
  const contentHash = generateContentHash(cleanContent);
  const now = new Date().toISOString();

  const existing =
    ignoreDuplicates &&
    db
      .prepare(
        `
      SELECT *
      FROM clips
      WHERE content_hash = ?
        AND deleted_at IS NULL
      LIMIT 1
    `,
      )
      .get(contentHash);

  if (existing) {
    db.prepare(
      `
      UPDATE clips
      SET
        copy_count = copy_count + 1,
        last_copied_at = ?,
        updated_at = ?,
        type = ?
      WHERE id = ?
    `,
    ).run(now, now, type, existing.id);

    return getClip(existing.id);
  }

  const id = generateId();

  db.prepare(
    `
    INSERT INTO clips (
      id,
      content,
      content_hash,
      type,
      is_pinned,
      copy_count,
      view_count,
      created_at,
      updated_at,
      last_copied_at,
      last_viewed_at,
      deleted_at
    )
    VALUES (
      ?, ?, ?, ?, 0, 1, 0, ?, ?, ?, NULL, NULL
    )
  `,
  ).run(id, cleanContent, contentHash, type, now, now, now);

  return getClip(id);
}

function getClips() {
  return db
    .prepare(
      `
      SELECT
        id,
        content,
        type,
        is_pinned,
        copy_count,
        view_count,
        created_at,
        updated_at,
        last_copied_at,
        last_viewed_at
      FROM clips
      WHERE deleted_at IS NULL
      ORDER BY
        is_pinned DESC,
        created_at DESC
    `,
    )
    .all();
}

function getRecentClips(limit = 100) {
  const safeLimit = Math.max(1, Math.min(100, Math.floor(Number(limit) || 100)));
  return db
    .prepare(
      `SELECT id, content, type, is_pinned, copy_count, created_at
       FROM clips
       WHERE deleted_at IS NULL
       ORDER BY is_pinned DESC, created_at DESC
       LIMIT ?`,
    )
    .all(safeLimit);
}

function getClip(id) {
  return db
    .prepare(
      `
      SELECT *
      FROM clips
      WHERE id = ?
        AND deleted_at IS NULL
    `,
    )
    .get(id);
}

function deleteClip(id) {
  const now = new Date().toISOString();

  return db
    .prepare(
      `
      UPDATE clips
      SET
        deleted_at = ?,
        updated_at = ?
      WHERE id = ?
        AND deleted_at IS NULL
    `,
    )
    .run(now, now, id);
}

function deleteAllClips() {
  const now = new Date().toISOString();

  return db
    .prepare(
      `
      UPDATE clips
      SET
        deleted_at = ?,
        updated_at = ?
      WHERE deleted_at IS NULL
    `,
    )
    .run(now, now);
}

function clearClips() {
  const now = new Date().toISOString();

  return db
    .prepare(
      `
      UPDATE clips
      SET
        deleted_at = ?,
        updated_at = ?
      WHERE is_pinned = 0
        AND deleted_at IS NULL
    `,
    )
    .run(now, now);
}

function enforceClipLimit(limit) {
  const max = Math.max(1, Number(limit) || 500);
  const excess =
    db
      .prepare("SELECT COUNT(*) AS count FROM clips WHERE deleted_at IS NULL")
      .get().count - max;
  if (excess <= 0) return 0;
  const now = new Date().toISOString();
  return db
    .prepare(
      `UPDATE clips SET deleted_at = ?, updated_at = ? WHERE id IN (
    SELECT id FROM clips WHERE deleted_at IS NULL AND is_pinned = 0 ORDER BY created_at ASC, rowid ASC LIMIT ?
  )`,
    )
    .run(now, now, excess).changes;
}

// Keep the configured limits enforced and permanently remove rows that were
// already soft-deleted by the history limit enforcement above.
function cleanupDatabase(maxHistory) {
  const cleanup = db.transaction(() => {
    enforceClipLimit(maxHistory);
    db.prepare("DELETE FROM clips WHERE deleted_at IS NOT NULL").run();
  });

  return cleanup();
}

function togglePin(id) {
  const now = new Date().toISOString();

  db.prepare(
    `
    UPDATE clips
    SET
      is_pinned = CASE
        WHEN is_pinned = 1 THEN 0
        ELSE 1
      END,
      updated_at = ?
    WHERE id = ?
      AND deleted_at IS NULL
  `,
  ).run(now, id);

  return getClip(id);
}

function incrementCopyCount(id) {
  const now = new Date().toISOString();

  db.prepare(
    `
    UPDATE clips
    SET
      copy_count = copy_count + 1,
      last_copied_at = ?,
      updated_at = ?
    WHERE id = ?
      AND deleted_at IS NULL
  `,
  ).run(now, now, id);

  return getClip(id);
}

function incrementViewCount(id) {
  const now = new Date().toISOString();

  db.prepare(
    `
    UPDATE clips
    SET
      view_count = view_count + 1,
      last_viewed_at = ?,
      updated_at = ?
    WHERE id = ?
      AND deleted_at IS NULL
  `,
  ).run(now, now, id);

  return getClip(id);
}

function searchClips(searchTerm) {
  if (!searchTerm || !searchTerm.trim()) {
    return getClips();
  }

  const term = `%${searchTerm.trim()}%`;

  return db
    .prepare(
      `
      SELECT
        id,
        content,
        type,
        is_pinned,
        copy_count,
        view_count,
        created_at,
        updated_at,
        last_copied_at,
        last_viewed_at
      FROM clips
      WHERE deleted_at IS NULL
        AND content LIKE ?
      ORDER BY
        is_pinned DESC,
        created_at DESC
    `,
    )
    .all(term);
}

function getClipCountByType() {
  const rows = db
    .prepare(
      `
      SELECT
        type,
        COUNT(*) AS count
      FROM clips
      WHERE deleted_at IS NULL
        AND is_pinned = 0
      GROUP BY type
    `,
    )
    .all();

  const pinned = db
    .prepare(
      `
      SELECT COUNT(*) AS count
      FROM clips
      WHERE deleted_at IS NULL
        AND is_pinned = 1
    `,
    )
    .get();

  const total = db
    .prepare(
      `
      SELECT COUNT(*) AS count
      FROM clips
      WHERE deleted_at IS NULL
    `,
    )
    .get();

  const counts = {
    all: total.count,
    pinned: pinned.count,
  };

  for (const row of rows) {
    counts[row.type] = row.count;
  }

  return counts;
}

// FOLDERS
function addFolder(name, description = null) {
  const cleanName = name?.trim();

  if (!cleanName) {
    return null;
  }

  const id = generateId();
  const now = new Date().toISOString();

  db.prepare(
    `
    INSERT INTO snippet_folders (
      id,
      name,
      description,
      sort_order,
      created_at,
      updated_at,
      deleted_at
    )
    VALUES (?, ?, ?, 0, ?, ?, NULL)
  `,
  ).run(id, cleanName, description, now, now);

  return getFolder(id);
}

function getFolders() {
  return db
    .prepare(
      `
      SELECT
        f.id,
        f.name,
        f.description,
        f.sort_order,
        f.created_at,
        f.updated_at,
        COUNT(s.id) AS snippet_count
      FROM snippet_folders f
      LEFT JOIN snippets_items s
        ON s.folder_id = f.id
        AND s.deleted_at IS NULL
      WHERE f.deleted_at IS NULL
      GROUP BY f.id
      ORDER BY
        f.sort_order ASC,
        f.created_at DESC
    `,
    )
    .all();
}

function getFolder(id) {
  return db
    .prepare(
      `
      SELECT
        f.id,
        f.name,
        f.description,
        f.sort_order,
        f.created_at,
        f.updated_at,
        COUNT(s.id) AS snippet_count
      FROM snippet_folders f
      LEFT JOIN snippets_items s
        ON s.folder_id = f.id
        AND s.deleted_at IS NULL
      WHERE f.id = ?
        AND f.deleted_at IS NULL
      GROUP BY f.id
    `,
    )
    .get(id);
}

function renameFolder(id, newName) {
  const cleanName = newName?.trim();

  if (!cleanName) {
    return null;
  }

  const now = new Date().toISOString();

  db.prepare(
    `
    UPDATE snippet_folders
    SET
      name = ?,
      updated_at = ?
    WHERE id = ?
      AND deleted_at IS NULL
  `,
  ).run(cleanName, now, id);

  return getFolder(id);
}

function updateFolderDescription(id, description) {
  const now = new Date().toISOString();

  db.prepare(
    `
    UPDATE snippet_folders
    SET
      description = ?,
      updated_at = ?
    WHERE id = ?
      AND deleted_at IS NULL
  `,
  ).run(description || null, now, id);

  return getFolder(id);
}

function updateFolderOrder(id, sortOrder) {
  const now = new Date().toISOString();

  db.prepare(
    `
    UPDATE snippet_folders
    SET
      sort_order = ?,
      updated_at = ?
    WHERE id = ?
      AND deleted_at IS NULL
  `,
  ).run(sortOrder, now, id);

  return getFolder(id);
}

function deleteFolder(id) {
  const now = new Date().toISOString();

  const transaction = db.transaction(() => {
    db.prepare(
      `
      UPDATE snippets_items
      SET
        deleted_at = ?,
        updated_at = ?
      WHERE folder_id = ?
        AND deleted_at IS NULL
    `,
    ).run(now, now, id);

    db.prepare(
      `
      UPDATE snippet_folders
      SET
        deleted_at = ?,
        updated_at = ?
      WHERE id = ?
        AND deleted_at IS NULL
    `,
    ).run(now, now, id);
  });

  transaction();

  return true;
}

// SNIPPETS
function addSnippet(folderId, title, content, type = "text") {
  if (!folderId) {
    return null;
  }

  const cleanTitle = title?.trim();
  const cleanContent = content;

  if (!cleanTitle || !cleanContent?.trim()) {
    return null;
  }

  const folder = getFolder(folderId);

  if (!folder) {
    throw new Error("Folder not found");
  }

  const contentHash = generateContentHash(cleanContent);
  const id = generateId();
  const now = new Date().toISOString();

  db.prepare(
    `
    INSERT INTO snippets_items (
      id,
      folder_id,
      title,
      content,
      content_hash,
      type,
      sort_order,
      created_at,
      updated_at,
      last_copied_at,
      copy_count,
      last_viewed_at,
      view_count,
      deleted_at
    )
    VALUES (
      ?, ?, ?, ?, ?, ?, 0, ?, ?, NULL, 0, NULL, 0, NULL
    )
  `,
  ).run(id, folderId, cleanTitle, cleanContent, contentHash, type, now, now);

  return getSnippet(id);
}

function getSnippet(id) {
  return db
    .prepare(
      `
      SELECT
        s.*,
        f.name AS folder_name
      FROM snippets_items s
      INNER JOIN snippet_folders f
        ON f.id = s.folder_id
      WHERE s.id = ?
        AND s.deleted_at IS NULL
        AND f.deleted_at IS NULL
    `,
    )
    .get(id);
}

function getSnippetsByFolder(folderId, limit = null) {
  if (Number.isFinite(Number(limit)) && limit !== null) {
    const safeLimit = Math.max(1, Math.min(100, Math.floor(Number(limit))));
    return db
      .prepare(
        `SELECT id, folder_id, title, content, type, sort_order, created_at,
                updated_at, last_copied_at, copy_count, last_viewed_at, view_count
         FROM snippets_items
         WHERE folder_id = ? AND deleted_at IS NULL
         ORDER BY sort_order ASC, created_at DESC
         LIMIT ?`,
      )
      .all(folderId, safeLimit);
  }
  return db
    .prepare(
      `
      SELECT
        id,
        folder_id,
        title,
        content,
        content_hash,
        type,
        sort_order,
        created_at,
        updated_at,
        last_copied_at,
        copy_count,
        last_viewed_at,
        view_count
      FROM snippets_items
      WHERE folder_id = ?
        AND deleted_at IS NULL
      ORDER BY
        sort_order ASC,
        created_at DESC
    `,
    )
    .all(folderId);
}

function getAllSnippets() {
  return db
    .prepare(
      `
      SELECT
        s.*,
        f.name AS folder_name
      FROM snippets_items s
      INNER JOIN snippet_folders f
        ON f.id = s.folder_id
      WHERE s.deleted_at IS NULL
        AND f.deleted_at IS NULL
      ORDER BY
        s.sort_order ASC,
        s.created_at DESC
    `,
    )
    .all();
}

function searchSnippets(searchTerm, folderId = null) {
  if (!searchTerm || !searchTerm.trim()) {
    return folderId ? getSnippetsByFolder(folderId) : getAllSnippets();
  }

  const term = `%${searchTerm.trim()}%`;

  if (folderId) {
    return db
      .prepare(
        `
        SELECT
          id,
          folder_id,
          title,
          content,
          content_hash,
          type,
          sort_order,
          created_at,
          updated_at,
          last_copied_at,
          copy_count,
          last_viewed_at,
          view_count
        FROM snippets_items
        WHERE folder_id = ?
          AND deleted_at IS NULL
          AND (
            title LIKE ?
            OR content LIKE ?
          )
        ORDER BY
          sort_order ASC,
          created_at DESC
      `,
      )
      .all(folderId, term, term);
  }

  return db
    .prepare(
      `
      SELECT
        s.*,
        f.name AS folder_name
      FROM snippets_items s
      INNER JOIN snippet_folders f
        ON f.id = s.folder_id
      WHERE s.deleted_at IS NULL
        AND f.deleted_at IS NULL
        AND (
          s.title LIKE ?
          OR s.content LIKE ?
        )
      ORDER BY
        s.sort_order ASC,
        s.created_at DESC
    `,
    )
    .all(term, term);
}

function updateSnippet(id, title, content, type) {
  const existing = getSnippet(id);

  if (!existing) {
    return null;
  }

  const cleanTitle = title?.trim();

  if (!cleanTitle || !content?.trim()) {
    return null;
  }

  const contentHash = generateContentHash(content);
  const now = new Date().toISOString();

  db.prepare(
    `
    UPDATE snippets_items
    SET
      title = ?,
      content = ?,
      content_hash = ?,
      type = ?,
      updated_at = ?
    WHERE id = ?
      AND deleted_at IS NULL
  `,
  ).run(cleanTitle, content, contentHash, type || "text", now, id);

  return getSnippet(id);
}

function deleteSnippet(id) {
  const now = new Date().toISOString();

  db.prepare(
    `
    UPDATE snippets_items
    SET
      deleted_at = ?,
      updated_at = ?
    WHERE id = ?
      AND deleted_at IS NULL
  `,
  ).run(now, now, id);

  return true;
}

function incrementSnippetCopyCount(id) {
  const now = new Date().toISOString();

  db.prepare(
    `
    UPDATE snippets_items
    SET
      copy_count = copy_count + 1,
      last_copied_at = ?,
      updated_at = ?
    WHERE id = ?
      AND deleted_at IS NULL
  `,
  ).run(now, now, id);

  return getSnippet(id);
}

function incrementSnippetViewCount(id) {
  const now = new Date().toISOString();

  db.prepare(
    `
    UPDATE snippets_items
    SET
      view_count = view_count + 1,
      last_viewed_at = ?,
      updated_at = ?
    WHERE id = ?
      AND deleted_at IS NULL
  `,
  ).run(now, now, id);

  return getSnippet(id);
}

function updateSnippetOrder(id, sortOrder) {
  const now = new Date().toISOString();

  db.prepare(
    `
    UPDATE snippets_items
    SET
      sort_order = ?,
      updated_at = ?
    WHERE id = ?
      AND deleted_at IS NULL
  `,
  ).run(sortOrder, now, id);

  return getSnippet(id);
}

// Save clipboard item as snippet
function saveClipAsSnippet(clipId, folderId, title = null) {
  const clip = getClip(clipId);

  if (!clip) {
    throw new Error("Clip not found");
  }

  const snippetTitle =
    title?.trim() ||
    clip.content.split("\n")[0].slice(0, 80) ||
    "Untitled snippet";

  return addSnippet(
    folderId,
    snippetTitle,
    clip.content,
    clip.type,
  );
}

module.exports = {
  db,

  addClip,
  getClips,
  getRecentClips,
  getClip,
  deleteClip,
  deleteAllClips,
  clearClips,
  enforceClipLimit,
  cleanupDatabase,
  togglePin,
  incrementCopyCount,
  incrementViewCount,
  searchClips,
  getClipCountByType,

  addFolder,
  getFolders,
  getFolder,
  renameFolder,
  updateFolderDescription,
  updateFolderOrder,
  deleteFolder,

  addSnippet,
  getSnippet,
  getSnippetsByFolder,
  getAllSnippets,
  searchSnippets,
  updateSnippet,
  deleteSnippet,
  incrementSnippetCopyCount,
  incrementSnippetViewCount,
  updateSnippetOrder,
  saveClipAsSnippet,
};
