const Database = require("better-sqlite3");
const path = require("path");
const fs = require("fs");
const { app } = require("electron");

// Get Electron's user data directory
const userDataPath = app.getPath("userData");

// Make sure the directory exists
if (!fs.existsSync(userDataPath)) {
  fs.mkdirSync(userDataPath, { recursive: true });
}

// SQLite database path
const dbPath = path.join(userDataPath, "pasteora.db");

// Open/create database
const db = new Database(dbPath);

// Enable WAL mode
db.pragma("journal_mode = WAL");

// Create clips table
db.exec(`
  CREATE TABLE IF NOT EXISTS clips (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    content TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'text',
    is_pinned INTEGER NOT NULL DEFAULT 0,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

// Create indexes for faster searching
db.exec(`
  CREATE INDEX IF NOT EXISTS idx_clips_created_at
  ON clips(created_at);

  CREATE INDEX IF NOT EXISTS idx_clips_pinned
  ON clips(is_pinned);
`);

// Check database
console.log("Database exists:", fs.existsSync(dbPath));

console.log(
  "Database size:",
  fs.existsSync(dbPath) ? `${fs.statSync(dbPath).size} bytes` : "Not found",
);

// Show tables
const tables = db
  .prepare(
    `
    SELECT name
    FROM sqlite_master
    WHERE type = 'table'
    ORDER BY name
  `,
  )
  .all();

console.log("Tables:", tables);

// Add clipboard item
function addClip(content, type = "text") {
  if (!content || !content.trim()) {
    return null;
  }

  const stmt = db.prepare(`
    INSERT INTO clips (content, type)
    VALUES (?, ?)
  `);

  const result = stmt.run(content, type);

  return {
    id: result.lastInsertRowid,
    content,
    type,
  };
}

// Get all clips
function getClips() {
  return db
    .prepare(
      `
      SELECT
        id,
        content,
        type,
        is_pinned,
        created_at
      FROM clips
      ORDER BY is_pinned DESC, created_at DESC
    `,
    )
    .all();
}

// Get one clip
function getClip(id) {
  return db
    .prepare(
      `
      SELECT *
      FROM clips
      WHERE id = ?
    `,
    )
    .get(id);
}

// Delete clip
function deleteClip(id) {
  return db
    .prepare(
      `
      DELETE FROM clips
      WHERE id = ?
    `,
    )
    .run(id);
}

// Pin / unpin clip
function togglePin(id) {
  return db
    .prepare(
      `
      UPDATE clips
      SET is_pinned = CASE
        WHEN is_pinned = 1 THEN 0
        ELSE 1
      END
      WHERE id = ?
    `,
    )
    .run(id);
}

// Delete all unpinned clips
function clearClips() {
  return db
    .prepare(
      `
      DELETE FROM clips
      WHERE is_pinned = 0
    `,
    )
    .run();
}

// Delete everything
function deleteAllClips() {
  return db
    .prepare(
      `
      DELETE FROM clips
    `,
    )
    .run();
}

// Search clips
function searchClips(searchTerm) {
  return db
    .prepare(
      `
      SELECT
        id,
        content,
        type,
        is_pinned,
        created_at
      FROM clips
      WHERE content LIKE ?
      ORDER BY is_pinned DESC, created_at DESC
    `,
    )
    .all(`%${searchTerm}%`);
}

// Count clips
function getClipCount() {
  return db
    .prepare(
      `
      SELECT COUNT(*) AS count
      FROM clips
    `,
    )
    .get().count;
}

// Export everything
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
  getClipCount,
};
