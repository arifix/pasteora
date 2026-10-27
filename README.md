# Pasteora

Pasteora is a local-first desktop clipboard manager built with Electron, React,
Tailwind CSS, and SQLite. It captures text copied to the system clipboard,
organizes saved snippets, and lets you search and reuse recent content.

## Status

Pasteora is an early-stage MVP. It has no online account, cloud backup, or
multi-device sync. The profile shown on the Account page is local to this
installation.

## Features

- Automatic text clipboard monitoring, which can be paused from the sidebar,
  the tray menu, or Preferences.
- Skips content that password managers mark as concealed or transient, and
  (optionally, on by default) text that looks like a private key, API token,
  or payment card number.
- Local SQLite history with duplicate grouping, copy/view counts, and pinning.
  Recently used items move to the top.
- Search across full clip content, type filters, and keyboard navigation
  (↑/↓ select, Enter copy, ⌘⌫ delete, ⌘F search, Esc close, ⌘1–⌘4 pages).
- A global quick-open shortcut (⌘⇧V by default; configurable or off).
- Saved snippets organized into folders; any history item can be saved as a
  snippet, and snippets can be moved between folders.
- Clipboard type detection for text, URLs, email, colors, JSON, XML, HTML,
  Markdown, SQL, YAML, CSV, and code. URLs can be opened in the browser and
  colors show a swatch.
- System tray menus for recent history and snippets.
- On macOS, selecting an item from the tray copies it and attempts Command+V in
  the previously active app.
- JSON backup export and import (import merges and skips existing items).
- Optional automatic expiry of unused history (1 day to 3 months).
- Light, dark, and system appearance settings.

Pasteora stores text as copied. Type detection only labels content; it does not
rewrite it. Images and files are not currently captured as history items.

## Clipboard capture and retention

When monitoring is enabled, Pasteora checks the text clipboard about twice per
second. It skips empty text, unchanged clipboard contents, newly captured text
larger than 2 MiB, pasteboard items marked with the `org.nspasteboard`
concealed/transient/auto-generated types (used by 1Password, Bitwarden and other
password managers), and, while **Skip passwords and secrets** is on, text that
matches common credential formats. The watcher stores content locally and updates the UI
when history changes. It does not send clipboard contents to a network service.

Duplicate grouping is enabled by default. Copying matching text updates the
existing record's counters and moves it to the top instead of adding another
row. History is limited by
the **Maximum history** preference (500 items by default; options are 100, 500,
1,000, and 5,000). Pinned items are retained when the app enforces the limit.
Unpinned items beyond the limit are removed. If pinned items alone exceed the
limit, the total can remain above it. Clearing history leaves pinned items in
place; **Delete all clipboard history** on the Account page also removes pinned
items. **Keep history for** removes unpinned items that have not been used
within the chosen period.

Deletion is permanent: rows are removed rather than flagged, SQLite
`secure_delete` overwrites their content on disk, and the write-ahead log is
checkpointed after bulk deletes.

The history list receives a short preview of each item; the full text is loaded
only for the details pane or when copying. The screen renders 100 items at a
time and offers a **Load older items** button for the rest. Search runs in the
main process over full clip content. Clipboard history is not currently
encrypted by Pasteora.

## Privacy and local data

Clipboard data can contain passwords, private messages, or work information.
Enable monitoring only if you want Pasteora to retain copied text. Pause it in
Preferences when needed. Pasteora has no cloud service configured and makes no
network requests. The UI uses the operating system's own fonts, so no font
service is contacted at runtime.

The SQLite database is stored in Electron's app-specific `userData` directory.
On macOS and Linux, Pasteora restricts that directory to the current OS user and
sets the database file permissions to owner-only where the OS supports POSIX
permissions. Windows uses the permissions of Electron's user data directory.
These controls limit access by other OS accounts; they do not encrypt the
database. Anyone who can read the current user's files or an unencrypted disk
may be able to read clipboard history. Use operating-system disk encryption to
protect data at rest.

The Account page's optional display name and email are stored locally in the
Electron renderer's local storage. They are not credentials and do not create
an online account.

### Exported backups

Export creates a versioned JSON file containing readable clipboard text, saved
snippets, and folders. The main process writes it through a native save dialog
with owner-only permissions. The file is not encrypted. Keep it somewhere
private and delete it when it is no longer needed.

Import merges a backup into the current library: clips whose content already
exists are skipped, folders are matched by name, and duplicate snippets in a
folder are skipped. Every imported field is validated and size-limited.

Local database files and standard Pasteora backup filenames are ignored by
Git. Do not commit clipboard data or exported backups to source control.

## Security model

- The renderer runs with Node integration disabled, context isolation enabled,
  and Electron sandboxing enabled.
- A restrictive Content Security Policy is applied to the UI. Production pages
  can connect only to their own origin; the development server's HMR socket is
  allowed only during development.
- New windows, webviews, and navigation away from the app page are blocked, and
  all web permission requests (camera, notifications, etc.) are denied.
- IPC calls are accepted only from the app's main frame. Record IDs, settings,
  and text inputs are type-checked and size-bounded before they reach
  clipboard or database operations. Copying is done by ID in the main process,
  so the renderer never sends clipboard text back.
- Only `http:` and `https:` links can be opened externally.
- Preferences are stored in an owner-only file and re-validated when loaded.
- Packaged builds disable the `RunAsNode`, `NODE_OPTIONS`, and inspector fuses
  and only load app code from the ASAR archive.
- Clipboard text is not written to application logs or included in clipboard
  change event payloads.

These controls reduce exposure but do not replace keeping Pasteora and the OS
up to date. The local database remains readable plaintext to processes that can
access the user's files.

## Data model

Pasteora uses SQLite through `better-sqlite3`. The database lives at
`app.getPath("userData")/pasteora.db` and stores:

### Clipboard items

`id`, `content`, `content_hash`, `type`, `is_pinned`, `copy_count`, `view_count`,
`created_at`, `updated_at`, `last_copied_at`, `last_viewed_at`, and `deleted_at`
(kept for compatibility; earlier releases soft-deleted rows, and those rows are
purged on startup).

### Snippet folders

`id`, `name`, `description`, `sort_order`, `created_at`, `updated_at`, and
`deleted_at`.

### Snippets

`id`, `folder_id`, `title`, `content`, `content_hash`, `type`, `sort_order`,
creation/update/copy/view timestamps and counts, and `deleted_at`.

Search uses SQLite `LIKE` queries with wildcards escaped. The default history is
bounded, while the maximum can be raised to 5,000 items.

## Architecture

```text
React renderer
    │ narrow contextBridge API
    ▼
preload.js ── IPC ── Electron main process
                         ├── clipboard watcher / system tray
                         └── SQLite database
```

The renderer does not access Node.js or the database directly. The Electron main
process owns clipboard access, persistence, and native application behavior.

## Project layout

```text
pasteora/
├── electron/
│   ├── main.js
│   ├── preload.js
│   ├── database.js
│   └── clipboardWatcher.js
├── src/
│   ├── components/
│   ├── contexts/
│   ├── lib/
│   ├── pages/
│   └── utils/
├── assets/
├── index.html
├── vite.config.mjs
└── package.json
```

## Tech stack

| Technology | Use |
|---|---|
| Electron | Desktop runtime and native integrations |
| React | User interface |
| Tailwind CSS | Styling |
| Vite | Development server and production build |
| SQLite / `better-sqlite3` | Local persistence |
| Lucide React | Interface icons |
| Motion | UI transitions |

## Development

Install dependencies:

```bash
npm install
```

Run the Vite development server with Electron:

```bash
npm run dev
```

Create a production UI build:

```bash
npm run build
```

Package a macOS DMG:

```bash
npm run package:mac
```

Pasteora is an Electron desktop application, not a regular browser app. In
development, the renderer is served from `http://127.0.0.1:5173`; packaged builds
load the local `dist/index.html` file.

## macOS tray paste permission

When an item is selected from the tray, Pasteora copies its text and uses
`osascript` to send Command+V to the previously active app. macOS may require
Accessibility permission for Pasteora or `osascript` under **System Settings →
Privacy & Security → Accessibility**. Without that permission, the text is still
copied to the clipboard and can be pasted manually.

## Current limitations

- No online sign-in, cloud backup, or multi-device sync.
- No encryption of the SQLite database or exported JSON files.
- Clipboard monitoring captures text only; images and files are not supported.
- Search uses substring matching and is not backed by a full-text index.
- A formal SQLite migration framework is not yet in place.
- Clipboard history cannot yet exclude specific source apps.

## License

TBD.
