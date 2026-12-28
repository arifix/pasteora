# Pasteora

Pasteora is a local-first desktop clipboard manager built with Electron, React,
Tailwind CSS, and SQLite. It captures text copied to the system clipboard,
organizes saved snippets, and lets you search and reuse recent content.

## Status

Pasteora is an early-stage MVP. It has no Pasteora online account and no live
multi-device sync. Optional daily backups are written to a folder that Google
Drive, Dropbox, OneDrive or iCloud Drive syncs (see
[Daily backup](#daily-backup-to-google-drive-or-dropbox)). The profile shown on
the Account page is local to this installation.

## Download and install

Pasteora currently ships for **macOS**. Download the latest DMG from the
[Releases page](https://github.com/arifix/pasteora/releases/latest):

| Your Mac | File |
|---|---|
| Apple Silicon (M1 and later) | `Pasteora-<version>-arm64.dmg` |
| Intel | `Pasteora-<version>-x64.dmg` |

To check which one you have, open the Apple menu → **About This Mac**: "Chip: Apple M…"
means Apple Silicon, "Processor: Intel…" means Intel.

1. Open the DMG and drag **Pasteora** into **Applications**.
2. Open Pasteora from Applications.

Pasteora is not yet signed with an Apple Developer ID or notarized, so the first
time you open it macOS blocks it with a message such as *"Pasteora" cannot be
opened* or *Apple could not verify "Pasteora"*. To allow it:

- Click **Done** (or **OK**), open **System Settings → Privacy & Security**,
  scroll down to the message about Pasteora and click **Open Anyway**, then
  confirm. You only need to do this once per version.
- Or, in Terminal: `xattr -dr com.apple.quarantine /Applications/Pasteora.app`

If you want Pasteora to paste into other apps for you, grant it Accessibility
permission (see [macOS tray paste permission](#macos-tray-paste-permission)).
Because builds are not Developer ID signed, macOS may ask again after you
install a new version.

Windows and Linux builds are not published yet; you can run Pasteora on those
platforms from source (see [Development](#development)).

## Features

- Automatic text clipboard monitoring, which can be paused from the sidebar,
  the tray menu, or Preferences.
- Skips content that password managers mark as concealed or transient, and
  (optionally, on by default) text that looks like a private key, API token,
  or payment card number.
- Local SQLite history with duplicate grouping, copy/view counts, and pinning.
  Recently used items move to the top.
- Search across full clip content, type filters, and keyboard navigation
  (↑/↓ select, Enter copy, ⇧Enter paste, ⌘⌫ delete, ⌘F search, Esc close,
  ⌘1–⌘4 pages, ⌘, Preferences).
- Paste into the previous app: ⇧Enter (or the paste button in the details
  pane) copies the item, hides Pasteora and, on macOS, sends Command+V to the
  app you were using. On Windows and Linux the item is copied and the window
  hidden so you can paste.
- Three global shortcuts, each configurable or off:
  - **Open Pasteora** (⌘⇧V): the window, with search focused.
  - **History menu** (⌃⌘V on macOS, as in Clipy): pops up recent history as a
    menu from the menu bar icon; pick an item to paste it.
  - **Snippets menu** (⇧⌘B): the same for snippet folders.
- Saved snippets organized into folders; any history item can be saved as a
  snippet, and snippets can be moved between folders.
- Clipboard type detection for text, URLs, email, colors, JSON, XML, HTML,
  Markdown, SQL, YAML, CSV, and code. URLs can be opened in the browser and
  colors show a swatch.
- Clipy-style menus (tray and hotkey pop-ups), configurable in Preferences →
  Menu: how many items the menu lists, how many sit inline before the numbered
  groups, items per group, title length, numbered items with 1–9/0 key
  equivalents, full-text tooltips, and color-swatch / image-thumbnail previews.
- Selecting a menu item copies it and (with **Paste after selecting**, on by
  default) sends Command+V to the active app on macOS. Hold Shift to do the
  opposite for one item; hold Option (Alt) to delete the item from history.
- Image capture: copied images and screenshots (up to 20 MB as PNG) are kept
  in history with thumbnails, and can be copied or pasted back. Can be turned
  off under **Save images**.
- Excluded apps (macOS): nothing copied while a listed app is frontmost is
  saved. The frontmost app is read with `lsappinfo`, which needs no permission.
- Clipy snippet import and export: the Snippets page reads and writes Clipy's
  `snippets.xml` format, so a Clipy library moves over in one step.
- JSON backup export and import (import merges and skips existing items).
- Optional daily backup into a Google Drive or Dropbox folder, keeping the last
  7 days per computer, with restore from any of them.
- Optional automatic expiry of unused history (1 day to 3 months).
- Light, dark, and system appearance settings.

Pasteora stores text as copied. Type detection only labels content; it does not
rewrite it. Copied files are captured as their names (as text), not as files.

## Daily backup to Google Drive or Dropbox

Pasteora does not sign in to Google or Dropbox and holds no tokens or API keys.
Instead, in **Preferences → Daily Backup**, you choose a folder that the Google
Drive for desktop, Dropbox, OneDrive or iCloud Drive app keeps in sync (the
section lists the ones it finds). Once a day Pasteora writes a snapshot there
and the sync app uploads it.

- Files: `pasteora-<device>-<YYYY-MM-DD>.json` (one per computer per day, the
  last 7 kept) and `pasteora-<device>.device.json` (that computer's name).
  Snapshots are written to a temporary file and renamed, so a half-written file
  is never synced.
- A share *link* cannot receive files without the provider's API, so the folder
  itself is what you share. To use backups on another computer, share the
  folder from Drive or Dropbox (or sign in to the same account there), choose
  the same folder in Pasteora, and use **Restore**. Restores merge and skip
  items you already have.
- If the folder is missing (the sync app is signed out or a drive is
  unmounted), the backup is skipped and the error is shown; Pasteora does not
  recreate the folder somewhere the sync app does not watch.
- Snapshots hold clipboard text, folders and snippets as plain JSON. Images are
  not included, to keep daily uploads small.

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
the **Maximum history** preference (500 items by default; options range from
100 to 5,000). Pinned items are retained when the app enforces the limit.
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
Preferences when needed. Pasteora makes no network requests. Daily backups are
ordinary files in a folder you choose; whatever syncs that folder (Google Drive,
Dropbox, ...) uploads them, and they are unencrypted JSON. The UI fonts are
bundled with the app, so no font service is contacted at runtime.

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
│   ├── clipboardWatcher.js
│   ├── cloudBackup.js      # snapshot naming, device ID, 7-day retention
│   ├── folderBackup.js     # daily snapshots in a synced folder
│   ├── clipySnippets.js    # Clipy snippets.xml import/export
│   └── menuIcons.js        # color swatches and thumbnails for menus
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

Package macOS DMGs (Apple Silicon and Intel) into `release/`:

```bash
npm run package:mac
```

Native modules (`better-sqlite3`, `fsevents`) are approved to run their install
scripts through the `allowScripts` field in `package.json`. If you upgrade
either package, approve the new version with
`npm install-scripts approve better-sqlite3 fsevents`.

Pasteora is an Electron desktop application, not a regular browser app. In
development, the renderer is served from `http://127.0.0.1:5173`; packaged builds
load the local `dist/index.html` file.

## macOS tray paste permission

When an item is selected from the tray or a hotkey menu (or with ⇧Enter in the
window), Pasteora copies it and uses `osascript` to send Command+V to the
previously active app. macOS may require
Accessibility permission for Pasteora or `osascript` under **System Settings →
Privacy & Security → Accessibility**. Without that permission, the text is still
copied to the clipboard and can be pasted manually.

## Current limitations

- No Pasteora account or live multi-device sync; folder backups are daily
  snapshots that are merged in on restore, and do not include images.
- No encryption of the SQLite database, exported JSON files, or backups.
- Rich text (RTF), PDF and file copies are stored as plain text, not in their
  original format.
- Search uses substring matching and is not backed by a full-text index.
- A formal SQLite migration framework is not yet in place.
- Excluded apps are macOS only. On Linux, the hotkey menus open the window,
  because Linux trays cannot open a menu programmatically.

## Feedback and contributing

Bug reports and feature requests are welcome in
[GitHub Issues](https://github.com/arifix/pasteora/issues). Pull requests are
welcome too; by contributing you agree that your contribution is licensed under
the same GPL-3.0-or-later license.

## License

Pasteora is free and open-source software, licensed under the
[GNU General Public License v3.0 or later](LICENSE) (GPL-3.0-or-later).

You are free to:

- **Use** it for any purpose, personal or commercial, at no cost.
- **Download and share** copies with anyone.
- **Study and modify** the source code.
- **Build new apps** based on it and distribute them.

The one condition: if you distribute Pasteora or anything built from it, you
must release your source code under the same GPL license, keep the copyright
notices, and say what you changed. This keeps Pasteora and every version built
from it free for everyone.

Copyright (C) 2026 Arif Khan

This program is distributed in the hope that it will be useful, but WITHOUT
ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS
FOR A PARTICULAR PURPOSE. See the [LICENSE](LICENSE) file for details.
