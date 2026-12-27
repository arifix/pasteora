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
// Overwrite deleted content on disk so removed clips cannot be recovered from
// free pages of the database file.
db.pragma("secure_delete = ON");

// Helpers
const CLIP_TYPES = new Set([
  "text",
  "url",
  "code",
  "json",
  "email",
  "color",
  "xml",
  "html",
  "markdown",
  "sql",
  "yaml",
  "csv",
  "image",
]);
const PREVIEW_CHARS = 400;
const MAX_IMPORT_CONTENT_BYTES = 2 * 1024 * 1024;

function generateId() {
  return crypto.randomUUID();
}

function generateContentHash(content) {
  return crypto.createHash("sha256").update(content).digest("hex");
}

function normalizeType(type) {
  return CLIP_TYPES.has(type) ? type : "text";
}

// Escape LIKE wildcards so a search for "50%" or "a_b" matches literally.
function likeTerm(searchTerm) {
  return `%${searchTerm.trim().replace(/[\\%_]/g, "\\$&")}%`;
}

function isUniqueViolation(error) {
  return error?.code === "SQLITE_CONSTRAINT_UNIQUE";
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

  CREATE INDEX IF NOT EXISTS idx_clips_created_at ON clips(created_at);
  CREATE INDEX IF NOT EXISTS idx_clips_updated_at ON clips(updated_at);
  CREATE INDEX IF NOT EXISTS idx_clips_last_copied_at ON clips(last_copied_at);
  CREATE INDEX IF NOT EXISTS idx_clips_pinned ON clips(is_pinned);
  CREATE INDEX IF NOT EXISTS idx_clips_type ON clips(type);
  CREATE INDEX IF NOT EXISTS idx_clips_deleted_at  ON clips(deleted_at);
  CREATE INDEX IF NOT EXISTS idx_clips_last_used ON clips(is_pinned, COALESCE(last_copied_at, created_at));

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

// Image clips (added in 1.2): the PNG and a small preview live beside the row.
// Their `content` is a searchable label such as "Image 1280×720".
{
  const columns = new Set(db.prepare("PRAGMA table_info(clips)").all().map((c) => c.name));
  if (!columns.has("image")) db.exec("ALTER TABLE clips ADD COLUMN image BLOB");
  if (!columns.has("thumbnail")) db.exec("ALTER TABLE clips ADD COLUMN thumbnail BLOB");
}

// Older releases used a unique content hash, which prevented disabling duplicate grouping.
db.exec(
  "DROP INDEX IF EXISTS idx_clips_content_hash; CREATE INDEX idx_clips_content_hash ON clips(content_hash);",
);

// History rows carry a bounded preview instead of the full content, so large
// histories do not push megabytes of text over IPC on every refresh. The full
// content is fetched on demand with getClip().
const CLIP_LIST_COLUMNS = `
  id,
  substr(content, 1, ${PREVIEW_CHARS}) AS preview,
  length(content) > ${PREVIEW_CHARS} AS is_truncated,
  CASE WHEN image IS NOT NULL THEN length(image) ELSE length(CAST(content AS BLOB)) END AS size_bytes,
  length(content) - length(replace(content, char(10), '')) + 1 AS line_count,
  type,
  is_pinned,
  copy_count,
  view_count,
  created_at,
  updated_at,
  last_copied_at,
  last_viewed_at,
  COALESCE(last_copied_at, created_at) AS last_used_at
`;
const CLIP_LIST_ORDER = "is_pinned DESC, COALESCE(last_copied_at, created_at) DESC";

// CLIPS
function addClip(content, type = "text", ignoreDuplicates = true) {
  if (!content || !content.trim()) {
    return null;
  }

  const contentHash = generateContentHash(content);
  const now = new Date().toISOString();
  const clipType = normalizeType(type);

  const existing =
    ignoreDuplicates &&
    db
      .prepare(
        `
      SELECT id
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
    ).run(now, now, clipType, existing.id);

    return { ...getClip(existing.id), isNew: false };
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
  ).run(id, content, contentHash, clipType, now, now, now);

  return { ...getClip(id), isNew: true };
}

// Store a copied image. `png` and `thumbnail` are PNG buffers; duplicates are
// matched on the image bytes.
function addImageClip(png, thumbnail, width, height, ignoreDuplicates = true) {
  if (!Buffer.isBuffer(png) || !png.length) return null;
  const contentHash = generateContentHash(png);
  const now = new Date().toISOString();

  const existing =
    ignoreDuplicates &&
    db
      .prepare("SELECT id FROM clips WHERE content_hash = ? AND type = 'image' LIMIT 1")
      .get(contentHash);
  if (existing) {
    db.prepare(
      `UPDATE clips SET copy_count = copy_count + 1, last_copied_at = ?, updated_at = ?
       WHERE id = ?`,
    ).run(now, now, existing.id);
    return { ...getClip(existing.id), isNew: false };
  }

  const id = generateId();
  db.prepare(
    `INSERT INTO clips (id, content, content_hash, type, is_pinned, copy_count, view_count,
       created_at, updated_at, last_copied_at, last_viewed_at, deleted_at, image, thumbnail)
     VALUES (?, ?, ?, 'image', 0, 1, 0, ?, ?, ?, NULL, NULL, ?, ?)`,
  ).run(id, `Image ${width}×${height}`, contentHash, now, now, now, png, thumbnail);
  return { ...getClip(id), isNew: true };
}

function getClipImage(id) {
  return db.prepare("SELECT image FROM clips WHERE id = ? AND type = 'image'").get(id)?.image;
}

function getClipThumbnail(id) {
  return db
    .prepare("SELECT thumbnail FROM clips WHERE id = ? AND type = 'image'")
    .get(id)?.thumbnail;
}

// What copying a clip needs: its text, or its image bytes.
function getClipForCopy(id) {
  return db
    .prepare("SELECT type, content, image FROM clips WHERE id = ? AND deleted_at IS NULL")
    .get(id);
}

function getClips() {
  return db
    .prepare(
      `SELECT ${CLIP_LIST_COLUMNS}
       FROM clips
       WHERE deleted_at IS NULL
       ORDER BY ${CLIP_LIST_ORDER}`,
    )
    .all();
}

function getRecentClips(limit = 100) {
  const safeLimit = Math.max(1, Math.min(500, Math.floor(Number(limit) || 100)));
  return db
    .prepare(
      `SELECT id, substr(content, 1, 300) AS content, type, is_pinned,
              CASE WHEN type = 'image' THEN thumbnail END AS thumbnail
       FROM clips
       WHERE deleted_at IS NULL
       ORDER BY ${CLIP_LIST_ORDER}
       LIMIT ?`,
    )
    .all(safeLimit);
}

function getClip(id) {
  return db
    .prepare(
      `
      SELECT id, content, content_hash, type, is_pinned, copy_count, view_count,
             created_at, updated_at, last_copied_at, last_viewed_at,
             COALESCE(last_copied_at, created_at) AS last_used_at,
             CASE WHEN image IS NOT NULL THEN length(image) ELSE length(CAST(content AS BLOB)) END AS size_bytes
      FROM clips
      WHERE id = ?
        AND deleted_at IS NULL
    `,
    )
    .get(id);
}

function getClipContent(id) {
  return db
    .prepare("SELECT content FROM clips WHERE id = ? AND deleted_at IS NULL")
    .get(id)?.content;
}

function deleteClip(id) {
  return db.prepare("DELETE FROM clips WHERE id = ?").run(id);
}

function deleteAllClips() {
  return db.prepare("DELETE FROM clips").run();
}

function clearClips() {
  return db.prepare("DELETE FROM clips WHERE is_pinned = 0").run();
}

function enforceClipLimit(limit) {
  const max = Math.max(1, Number(limit) || 500);
  const excess =
    db
      .prepare("SELECT COUNT(*) AS count FROM clips WHERE deleted_at IS NULL")
      .get().count - max;
  if (excess <= 0) return 0;
  return db
    .prepare(
      `DELETE FROM clips WHERE id IN (
    SELECT id FROM clips
    WHERE deleted_at IS NULL AND is_pinned = 0
    ORDER BY COALESCE(last_copied_at, created_at) ASC, rowid ASC
    LIMIT ?
  )`,
    )
    .run(excess).changes;
}

// Remove unpinned clips that have not been used within the retention window.
// A retention of 0 days keeps history until the item limit removes it.
function pruneExpiredClips(retentionDays) {
  const days = Number(retentionDays);
  if (!Number.isFinite(days) || days <= 0) return 0;
  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
  return db
    .prepare(
      `DELETE FROM clips
       WHERE is_pinned = 0
         AND COALESCE(last_copied_at, created_at) < ?`,
    )
    .run(cutoff).changes;
}

// Keep the configured limits enforced and permanently remove rows that older
// releases soft-deleted instead of removing.
function cleanupDatabase(maxHistory, retentionDays = 0) {
  const cleanup = db.transaction(() => {
    let changes = enforceClipLimit(maxHistory);
    changes += pruneExpiredClips(retentionDays);
    changes += db.prepare("DELETE FROM clips WHERE deleted_at IS NOT NULL").run().changes;
    changes += db
      .prepare(
        `DELETE FROM snippets_items
         WHERE deleted_at IS NOT NULL
           OR folder_id IN (SELECT id FROM snippet_folders WHERE deleted_at IS NOT NULL)`,
      )
      .run().changes;
    changes += db
      .prepare("DELETE FROM snippet_folders WHERE deleted_at IS NOT NULL")
      .run().changes;
    return changes;
  });

  const changes = cleanup();
  if (changes > 0) checkpoint();
  return changes;
}

// Fold the write-ahead log back into the database so deleted clipboard text
// does not linger in the -wal file.
function checkpoint() {
  try {
    db.pragma("wal_checkpoint(TRUNCATE)");
  } catch (error) {
    console.warn("Could not checkpoint database:", error.message);
  }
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

  return db
    .prepare(
      `SELECT ${CLIP_LIST_COLUMNS}
       FROM clips
       WHERE deleted_at IS NULL
         AND content LIKE ? ESCAPE '\\'
       ORDER BY ${CLIP_LIST_ORDER}`,
    )
    .all(likeTerm(searchTerm));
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
      GROUP BY type
    `,
    )
    .all();

  const totals = db
    .prepare(
      `
      SELECT
        COUNT(*) AS total,
        COALESCE(SUM(is_pinned), 0) AS pinned
      FROM clips
      WHERE deleted_at IS NULL
    `,
    )
    .get();

  const counts = {
    all: totals.total,
    pinned: totals.pinned,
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

  try {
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
    ).run(id, cleanName, description?.trim() || null, now, now);
  } catch (error) {
    if (isUniqueViolation(error)) throw new Error("A folder with this name already exists");
    throw error;
  }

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

// Update a folder's name and description together so a failed rename does not
// leave a half-applied edit behind.
function updateFolder(id, name, description) {
  const cleanName = name?.trim();

  if (!cleanName) {
    return null;
  }

  const now = new Date().toISOString();

  try {
    db.prepare(
      `
      UPDATE snippet_folders
      SET
        name = ?,
        description = ?,
        updated_at = ?
      WHERE id = ?
        AND deleted_at IS NULL
    `,
    ).run(cleanName, description?.trim() || null, now, id);
  } catch (error) {
    if (isUniqueViolation(error)) throw new Error("A folder with this name already exists");
    throw error;
  }

  return getFolder(id);
}

function deleteFolder(id) {
  // Snippets inside the folder are removed by the ON DELETE CASCADE.
  db.prepare("DELETE FROM snippet_folders WHERE id = ?").run(id);
  return true;
}

// SNIPPETS
function addSnippet(folderId, title, content, type = "text") {
  if (!folderId) {
    return null;
  }

  const cleanTitle = title?.trim();

  if (!cleanTitle || !content?.trim()) {
    return null;
  }

  const folder = getFolder(folderId);

  if (!folder) {
    throw new Error("Folder not found");
  }

  const contentHash = generateContentHash(content);
  const id = generateId();
  const now = new Date().toISOString();

  try {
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
    ).run(id, folderId, cleanTitle, content, contentHash, normalizeType(type), now, now);
  } catch (error) {
    if (isUniqueViolation(error))
      throw new Error("This folder already has a snippet with the same content");
    throw error;
  }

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
  const safeLimit =
    limit === null ? -1 : Math.max(1, Math.min(100, Math.floor(Number(limit) || 1)));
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

function updateSnippet(id, title, content, type, folderId = null) {
  const existing = getSnippet(id);

  if (!existing) {
    return null;
  }

  const cleanTitle = title?.trim();

  if (!cleanTitle || !content?.trim()) {
    return null;
  }

  const targetFolderId = folderId || existing.folder_id;
  if (targetFolderId !== existing.folder_id && !getFolder(targetFolderId)) {
    throw new Error("Folder not found");
  }

  const contentHash = generateContentHash(content);
  const now = new Date().toISOString();

  try {
    db.prepare(
      `
      UPDATE snippets_items
      SET
        folder_id = ?,
        title = ?,
        content = ?,
        content_hash = ?,
        type = ?,
        updated_at = ?
      WHERE id = ?
        AND deleted_at IS NULL
    `,
    ).run(targetFolderId, cleanTitle, content, contentHash, normalizeType(type), now, id);
  } catch (error) {
    if (isUniqueViolation(error))
      throw new Error("This folder already has a snippet with the same content");
    throw error;
  }

  return getSnippet(id);
}

function deleteSnippet(id) {
  db.prepare("DELETE FROM snippets_items WHERE id = ?").run(id);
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

// Save clipboard item as snippet
function saveClipAsSnippet(clipId, folderId, title = null) {
  const clip = getClip(clipId);

  if (!clip) {
    throw new Error("Clip not found");
  }

  const snippetTitle =
    title?.trim() ||
    clip.content.trim().split("\n")[0].slice(0, 80) ||
    "Untitled snippet";

  return addSnippet(
    folderId,
    snippetTitle,
    clip.content,
    clip.type,
  );
}

// BACKUP
function exportBackup() {
  return {
    app: "pasteora",
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    clips: db
      .prepare(
        `SELECT content, type, is_pinned, copy_count, view_count, created_at,
                last_copied_at, last_viewed_at
         FROM clips
         WHERE deleted_at IS NULL AND image IS NULL
         ORDER BY ${CLIP_LIST_ORDER}`,
      )
      .all(),
    folders: getFolders().map(({ id, name, description, sort_order, created_at }) => ({
      id,
      name,
      description,
      sort_order,
      created_at,
    })),
    snippets: getAllSnippets().map(
      ({ folder_id, title, content, type, sort_order, created_at, copy_count }) => ({
        folder_id,
        title,
        content,
        type,
        sort_order,
        created_at,
        copy_count,
      }),
    ),
  };
}

function importText(value, maxBytes = MAX_IMPORT_CONTENT_BYTES) {
  return typeof value === "string" &&
    value.trim() &&
    Buffer.byteLength(value, "utf8") <= maxBytes
    ? value
    : null;
}

function importDate(value, fallback) {
  return typeof value === "string" && !Number.isNaN(Date.parse(value))
    ? new Date(value).toISOString()
    : fallback;
}

function importCount(value) {
  const count = Math.floor(Number(value));
  return Number.isFinite(count) && count > 0 ? Math.min(count, 1e9) : 0;
}

// Merge a backup produced by exportBackup() (schema 1 or 2) into the local
// database. Existing records win: clips are skipped when the same content is
// already stored, and folders are matched by name.
function importBackup(data) {
  if (!data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error("This file is not a Pasteora backup");
  }
  const clips = Array.isArray(data.clips) ? data.clips : [];
  const folders = Array.isArray(data.folders) ? data.folders : [];
  const snippets = Array.isArray(data.snippets) ? data.snippets : [];
  if (!clips.length && !folders.length && !snippets.length) {
    throw new Error("The backup does not contain any clips or snippets");
  }

  const result = { clips: 0, folders: 0, snippets: 0, skipped: 0 };
  const now = new Date().toISOString();

  const findClip = db.prepare(
    "SELECT id FROM clips WHERE content_hash = ? AND deleted_at IS NULL LIMIT 1",
  );
  const insertClip = db.prepare(
    `INSERT INTO clips (id, content, content_hash, type, is_pinned, copy_count,
       view_count, created_at, updated_at, last_copied_at, last_viewed_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
  );
  const findFolder = db.prepare(
    "SELECT id FROM snippet_folders WHERE name = ? AND deleted_at IS NULL",
  );
  const insertFolder = db.prepare(
    `INSERT INTO snippet_folders (id, name, description, sort_order, created_at, updated_at, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, NULL)`,
  );
  const findSnippet = db.prepare(
    "SELECT id FROM snippets_items WHERE folder_id = ? AND content_hash = ? AND deleted_at IS NULL",
  );
  const insertSnippet = db.prepare(
    `INSERT INTO snippets_items (id, folder_id, title, content, content_hash, type,
       sort_order, created_at, updated_at, last_copied_at, copy_count, last_viewed_at,
       view_count, deleted_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL, 0, NULL)`,
  );

  db.transaction(() => {
    for (const clip of clips) {
      const content = importText(clip?.content);
      // Backups carry text only; an "image" row without its picture is skipped.
      if (!content || clip.type === "image") {
        result.skipped += 1;
        continue;
      }
      const hash = generateContentHash(content);
      if (findClip.get(hash)) {
        result.skipped += 1;
        continue;
      }
      const createdAt = importDate(clip.created_at, now);
      insertClip.run(
        generateId(),
        content,
        hash,
        normalizeType(clip.type),
        clip.is_pinned ? 1 : 0,
        importCount(clip.copy_count),
        importCount(clip.view_count),
        createdAt,
        now,
        importDate(clip.last_copied_at, null),
        importDate(clip.last_viewed_at, null),
      );
      result.clips += 1;
    }

    const folderIds = new Map();
    for (const folder of folders) {
      const name = importText(folder?.name, 512)?.trim();
      if (!name) continue;
      const existing = findFolder.get(name);
      if (existing) {
        folderIds.set(folder.id, existing.id);
        continue;
      }
      const id = generateId();
      insertFolder.run(
        id,
        name,
        importText(folder.description, 4096)?.trim() || null,
        Math.floor(Number(folder.sort_order)) || 0,
        importDate(folder.created_at, now),
        now,
      );
      folderIds.set(folder.id, id);
      result.folders += 1;
    }

    for (const snippet of snippets) {
      const folderId = folderIds.get(snippet?.folder_id);
      const title = importText(snippet?.title, 512)?.trim();
      const content = importText(snippet?.content);
      if (!folderId || !title || !content) {
        result.skipped += 1;
        continue;
      }
      const hash = generateContentHash(content);
      if (findSnippet.get(folderId, hash)) {
        result.skipped += 1;
        continue;
      }
      insertSnippet.run(
        generateId(),
        folderId,
        title,
        content,
        hash,
        normalizeType(snippet.type),
        Math.floor(Number(snippet.sort_order)) || 0,
        importDate(snippet.created_at, now),
        now,
        importCount(snippet.copy_count),
      );
      result.snippets += 1;
    }
  })();

  return result;
}

module.exports = {
  db,
  CLIP_TYPES,

  addClip,
  addImageClip,
  getClipImage,
  getClipThumbnail,
  getClipForCopy,
  getClips,
  getRecentClips,
  getClip,
  getClipContent,
  deleteClip,
  deleteAllClips,
  clearClips,
  enforceClipLimit,
  cleanupDatabase,
  checkpoint,
  togglePin,
  incrementCopyCount,
  incrementViewCount,
  searchClips,
  getClipCountByType,

  addFolder,
  getFolders,
  getFolder,
  updateFolder,
  deleteFolder,

  addSnippet,
  getSnippet,
  getSnippetsByFolder,
  getAllSnippets,
  updateSnippet,
  deleteSnippet,
  incrementSnippetCopyCount,
  saveClipAsSnippet,

  exportBackup,
  importBackup,
};
