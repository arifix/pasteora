const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const { app } = require("electron");

function generateContentHash(content) {
  return crypto.createHash("sha256").update(content, "utf8").digest("hex");
}

const userDataPath = app.getPath("userData");

if (!fs.existsSync(userDataPath)) {
  fs.mkdirSync(userDataPath, { recursive: true });
}

const dbPath = path.join(userDataPath, "pasteora.db");
const db = new Database(dbPath);

db.pragma("journal_mode = WAL");

// Create clips table & saved snippets/custom folders with indexing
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

  CREATE UNIQUE INDEX IF NOT EXISTS idx_clips_content_hash ON clips(content_hash);
  CREATE INDEX IF NOT EXISTS idx_clips_created_at ON clips(created_at);
  CREATE INDEX IF NOT EXISTS idx_clips_updated_at ON clips(updated_at);
  CREATE INDEX IF NOT EXISTS idx_clips_last_copied_at ON clips(last_copied_at);
  CREATE INDEX IF NOT EXISTS idx_clips_pinned ON clips(is_pinned);
  CREATE INDEX IF NOT EXISTS idx_clips_type ON clips(type);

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

  CREATE TABLE IF NOT EXISTS saved_snippets (
    id TEXT PRIMARY KEY,
    clip_id TEXT NOT NULL,
    folder_id TEXT NOT NULL,
    title TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    saved_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT,

    FOREIGN KEY (clip_id) REFERENCES clips(id) ON DELETE CASCADE,
    FOREIGN KEY (folder_id) REFERENCES snippet_folders(id) ON DELETE CASCADE
  );


  CREATE UNIQUE INDEX IF NOT EXISTS idx_saved_snippets_clip_folder ON saved_snippets(clip_id, folder_id) WHERE deleted_at IS NULL;
  CREATE INDEX IF NOT EXISTS idx_saved_snippets_clip_id ON saved_snippets(clip_id);
  CREATE INDEX IF NOT EXISTS idx_saved_snippets_folder_id  ON saved_snippets(folder_id);
  CREATE INDEX IF NOT EXISTS idx_saved_snippets_saved_at ON saved_snippets(saved_at);
  CREATE INDEX IF NOT EXISTS idx_saved_snippets_updated_at ON saved_snippets(updated_at);
  CREATE INDEX IF NOT EXISTS idx_saved_snippets_deleted_at ON saved_snippets(deleted_at);
`);

// Debug Database
// console.log("Database exists:", fs.existsSync(dbPath));

// console.log(
//   "Database size:",
//   fs.existsSync(dbPath) ? `${fs.statSync(dbPath).size} bytes` : "Not found",
// );

// const tables = db
//   .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name`)
//   .all();

// console.log("Tables:", tables);

// Add clip (if existing increase copy count)
function addClip(content, type = "text") {
  if (!content || !content.trim()) {
    return null;
  }

  const cleanContent = content;
  const contentHash = generateContentHash(cleanContent);

  // Check if this exact clipboard content already exists
  const existing = db
    .prepare(`SELECT * FROM clips WHERE content_hash = ?`)
    .get(contentHash);

  if (existing) {
    const now = new Date().toISOString();

    db.prepare(
      `UPDATE clips SET copy_count = copy_count + 1, last_copied_at = ?, updated_at = ? WHERE id = ?`,
    ).run(now, now, existing.id);

    return {
      ...existing,
      copy_count: existing.copy_count + 1,
      last_copied_at: now,
      updated_at: now,
      isNew: false,
    };
  }

  // New clipboard item
  const now = new Date().toISOString();
  const id = crypto.randomUUID();

  const stmt =
    db.prepare(`INSERT INTO clips (id, content, content_hash, type, is_pinned, copy_count, view_count, created_at, updated_at, last_copied_at, last_viewed_at, deleted_at)
    VALUES (?, ?, ?, ?, 0, 1, 0, ?, ?, ?, NULL, NULL)`);
  stmt.run(id, cleanContent, contentHash, type, now, now, now);

  return {
    id,
    content: cleanContent,
    content_hash: contentHash,
    type,
    is_pinned: 0,
    copy_count: 0,
    view_count: 0,
    created_at: now,
    updated_at: now,
    last_copied_at: now,
    last_viewed_at: null,
    deleted_at: null,
    isNew: true,
  };
}

// Get all clips
function getClips() {
  return db
    .prepare(
      `SELECT id, content, type, is_pinned, copy_count, view_count, created_at FROM clips ORDER BY is_pinned DESC, created_at DESC`,
    )
    .all();
}

// Get one clip
function getClip(id) {
  return db.prepare(`SELECT * FROM clips WHERE id = ?`).get(id);
}

// Delete clip
function deleteClip(id) {
  return db.prepare(`DELETE FROM clips WHERE id = ?`).run(id);
}

// Pin / Unpin clip
function togglePin(id) {
  return db
    .prepare(
      `UPDATE clips SET is_pinned = CASE WHEN is_pinned = 1 THEN 0 ELSE 1 END WHERE id = ?`,
    )
    .run(id);
}

// Delete all unpinned clips
function clearClips() {
  return db.prepare(`DELETE FROM clips WHERE is_pinned = 0`).run();
}

// Delete all clips
function deleteAllClips() {
  return db.prepare(` DELETE FROM clips`).run();
}

// Search clips
function searchClips(searchTerm) {
  return db
    .prepare(
      `SELECT id, content, type, is_pinned, created_at FROM clips WHERE content LIKE ? ORDER BY is_pinned DESC, created_at DESC`,
    )
    .all(`%${searchTerm}%`);
}

// Count clips
function getClipCountByType() {
  const rows = db
    .prepare(
      `
      SELECT type, is_pinned, COUNT(*) AS count
      FROM clips
      WHERE deleted_at IS NULL
      GROUP BY type, is_pinned
    `,
    )
    .all();

  const counts = {};

  for (const row of rows) {
    if (row.is_pinned === 1) {
      counts.pinned = (counts.pinned || 0) + row.count;
    } else {
      counts[row.type] = (counts[row.type] || 0) + row.count;
    }
  }

  return counts;
}

function incrementCopyCount(id) {
  const now = new Date().toISOString();

  return db
    .prepare(
      `
      UPDATE clips
      SET
        copy_count = copy_count + 1,
        last_copied_at = ?,
        updated_at = ?
      WHERE id = ?
        AND deleted_at IS NULL
    `,
    )
    .run(now, now, id);
}

// Add snippet folder
function addFolder(name, description = null) {
  console.log({ name, description });

  const cleanName = name.trim();

  if (!cleanName) {
    return null;
  }

  const id = crypto.randomUUID();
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
        f.*,
        COUNT(s.id) AS snippet_count
      FROM snippet_folders f

      LEFT JOIN saved_snippets s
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
        f.*,
        COUNT(s.id) AS snippet_count
      FROM snippet_folders f

      LEFT JOIN saved_snippets s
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
  const cleanName = newName.trim();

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

function deleteFolder(id) {
  const now = new Date().toISOString();

  const transaction = db.transaction(() => {
    // Soft delete folder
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

    // Soft delete snippets saved inside this folder
    db.prepare(
      `
      UPDATE saved_snippets
      SET
        deleted_at = ?,
        updated_at = ?
      WHERE folder_id = ?
        AND deleted_at IS NULL
    `,
    ).run(now, now, id);
  });

  transaction();

  return getFolder(id);
}

module.exports = {
  db,
  dbPath,
  userDataPath,
  addClip,
  getClips,
  getClip,
  deleteClip,
  togglePin,
  clearClips,
  deleteAllClips,
  searchClips,
  getClipCountByType,
  incrementCopyCount,
  addFolder,
  getFolders,
  getFolder,
  deleteFolder,
  renameFolder,
};
