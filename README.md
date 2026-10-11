# Pasteora

> A fast desktop clipboard manager built with Electron, React, Tailwind CSS, and SQLite.

Pasteora automatically monitors your system clipboard and keeps a searchable history of copied content. It is designed primarily for developers and power users who frequently reuse text, URLs, code snippets, JSON, commands, emails, colors, and other clipboard content.

---

## 🚧 Status

**Early development / MVP**

Pasteora currently runs as a native desktop application and stores clipboard history locally using SQLite.

---

## ✨ Current Features

- 📋 Automatic clipboard monitoring
- 💾 Local SQLite storage
- 🔄 Duplicate clipboard detection
- 📊 Copy count tracking
- 👁️ View count tracking
- 📌 Pin clipboard items
- 🔍 Search clipboard history
- 🗂️ Filter clipboard items by type
- 📝 Manual clipboard entry
- 🔎 Detail view for clipboard items
- 🖥️ Electron desktop application
- 🛎️ System tray support
- ⌨️ Paste clipboard history and snippets into the previously active app from the macOS tray menu
- ⚡ Real-time UI updates when new clips are detected
- 🔌 Electron IPC communication
- 🎨 React + Tailwind CSS interface
- 🌍 Unicode support
- 🧠 Automatic clipboard type detection

---

## 🧠 Clipboard Type Detection

Pasteora automatically analyzes copied content and assigns a type.

Supported types include:

```text
text
url
email
color
json
xml
html
markdown
sql
yaml
csv
code
regex
phone
uuid
ip
base64
number
date
```

Examples:

```text
https://example.com
→ URL
```

```text
user@example.com
→ Email
```

```text
#FF5733
→ Color
```

```json
{
  "name": "Pasteora"
}
```

→ JSON

```js
const app = "Pasteora";
```

→ Code

Pasteora also supports content written in different languages, including:

```text
English
বাংলা
العربية
日本語
中文
한국어
```

The original clipboard content is always preserved.

---

## 🗄️ Database

Pasteora uses SQLite for local clipboard storage.

The database is stored in Electron's application data directory:

```js
const dbPath = path.join(
  app.getPath("userData"),
  "pasteora.db"
);
```

The clipboard model tracks information such as:

```text
id
content
content_hash
type
language
is_pinned
copy_count
view_count
created_at
updated_at
last_copied_at
last_viewed_at
deleted_at
```

In future cloud synchronization can be added later without replacing the local storage system.

---

## 🔄 Duplicate Detection

Pasteora uses a content hash to identify previously copied content.

For example:

```text
Copy "Hello Pasteora"
        ↓
copy_count = 1

Copy "Hello Pasteora"
        ↓
copy_count = 2

Copy "Hello Pasteora"
        ↓
copy_count = 3
```

Instead of creating multiple identical rows, Pasteora updates the existing clipboard item's statistics.

---

## 🖥️ Architecture

```text
┌─────────────────────────────┐
│        Pasteora App         │
│                             │
│  ┌───────────────────────┐  │
│  │ React + Tailwind UI   │  │
│  └───────────┬───────────┘  │
│              │ IPC           │
│  ┌───────────▼───────────┐  │
│  │ Electron Main Process │  │
│  └───────┬─────────┬─────┘  │
│          │         │        │
│     Clipboard    SQLite     │
│      Watcher     Database   │
│                             │
└─────────────────────────────┘
```

Communication:

```text
React
  ↓
preload.js
  ↓
Electron IPC
  ↓
Main Process
  ↓
SQLite / Clipboard
```

---

## 📁 Project Structure

```text
pasteora/
│
├── electron/
│   ├── main.js
│   ├── preload.js
│   ├── database.js
│   └── clipboardWatcher.js
│
├── src/
│   ├── components/
│   │   ├── Sidebar.jsx
│   │   ├── SearchBar.jsx
│   │   ├── ClipboardCard.jsx
│   │   ├── ClipboardDetails.jsx
│   │   ├── NoResult.jsx
│   │   ├── ConfirmModal.jsx
│   │   └── PasteModal.jsx
│   │
│   ├── lib/
│   ├── utils/
│   ├── App.jsx
│   ├── index.css
│   └── main.jsx
│
├── assets/
│   ├── icon_big.png
│   ├── icon.icns
│   ├── icon.ico
│   └── icon_tray.png
│
├── package.json
└── README.md
```

---

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| Electron | Desktop application |
| React | User interface |
| Tailwind CSS | Styling |
| Vite | Frontend development/build |
| SQLite | Local database |
| better-sqlite3 | SQLite integration |
| Lucide React | Icons |
| Ubuntu | UI font |

---

## 🚀 Development

Install dependencies:

```bash
npm install
```

Start the development application:

```bash
npm run dev
```

Pasteora runs as an **Electron desktop application**, not as a normal browser application.

---

## 🐛 Debugging

During development, Electron DevTools can be opened using:

### macOS

```text
⌘ + Option + I
```

### Windows / Linux

```text
Ctrl + Shift + I
```

Main-process logs appear in the terminal:

```js
console.log("Clipboard watcher started");
```

React logs appear in Electron DevTools:

```js
console.log("New clipboard received:", clip);
```

---

## 🗃️ Local Database

The SQLite database is created automatically when Pasteora starts.

Typical location:

```text
Electron userData/
└── pasteora.db
```

SQLite temporary files should not be committed:

```gitignore
*.db
*.db-wal
*.db-shm
```

---

## ☁️ Planned Sync

Cloud synchronization is **not implemented yet**.

The current architecture keeps SQLite as the local database so that a future sync service can upload/download clipboard data without changing the core application.

On macOS, selecting a history item or snippet from Pasteora's tray menu copies it and sends the standard Command+V shortcut to the previously active app. macOS may require granting Pasteora or `osascript` access in **System Settings → Privacy & Security → Accessibility**. If that permission is unavailable, the selected content is still copied to the clipboard.

A possible future backend is:

```text
Pasteora
   ↓
Local SQLite
   ↓
Sync Engine
   ↓
Cloud API
   ↓
Remote Database
```

---

# 📝 Future TODO

### Clipboard

- [ ] Global keyboard shortcut
- [ ] Quick clipboard popup
- [ ] Paste directly into active application
- [ ] Better clipboard type detection
- [ ] Language detection for code
- [ ] Syntax highlighting
- [ ] Image clipboard support
- [ ] File clipboard support

### Search

- [ ] Full-text search
- [ ] Advanced search
- [ ] Search by type
- [ ] Search by language
- [ ] Search by date
- [ ] Search by usage count

### UI

- [ ] Dark mode
- [ ] Compact mode
- [ ] Better keyboard navigation
- [ ] Custom keyboard shortcuts
- [ ] Improved tray menu
- [ ] Custom themes

### Database

- [ ] Database migration system
- [ ] Better indexing
- [ ] Clipboard retention settings
- [ ] Automatic cleanup
- [ ] Soft delete / restore

### Sync

- [ ] User authentication
- [ ] Cloud database
- [ ] Upload clips
- [ ] Download clips
- [ ] Offline sync queue
- [ ] Conflict resolution
- [ ] Multi-device synchronization

### Developer Features

- [ ] JSON formatter
- [ ] JSON minifier
- [ ] Base64 encoder/decoder
- [ ] URL encoder/decoder
- [ ] Markdown preview
- [ ] Color preview
- [ ] QR code generation
- [ ] Code formatting
- [ ] Developer utility tools

---

## 📄 License

License: TBD

---

## 📌 Project

**Pasteora** is currently under active development.

The goal is to build a fast, lightweight clipboard manager that makes frequently copied information easy to find, reuse, and eventually synchronize across devices.
