const fs = require("fs");
const os = require("os");
const path = require("path");

const {
  snapshotName,
  parseSnapshotName,
  selectExpired,
} = require("./cloudBackup");

// Daily backups into a folder that a sync app (Google Drive for desktop,
// Dropbox, OneDrive, iCloud Drive) keeps in the cloud. Pasteora only writes
// files; the provider's own app uploads them, so Pasteora needs no account,
// token or API key. Share that folder from Drive or Dropbox like any other.
//
// Layout inside the chosen folder:
//   pasteora-<device>-<YYYY-MM-DD>.json   one snapshot per device per day
//   pasteora-<device>.device.json         that device's display name
const MAX_SNAPSHOT_BYTES = 512 * 1024 * 1024;
const DEVICE_FILE_PATTERN = /^pasteora-([a-f0-9]{16})\.device\.json$/;

function assertFolder(folder) {
  if (typeof folder !== "string" || !folder || !path.isAbsolute(folder)) {
    throw new Error("Choose a backup folder first");
  }
  let stat;
  try {
    stat = fs.statSync(folder);
  } catch {
    // The drive may be unmounted or the sync app signed out; do not recreate
    // the folder somewhere the sync app does not watch.
    throw new Error("The backup folder is not available. Is your Drive or Dropbox app running?");
  }
  if (!stat.isDirectory()) throw new Error("The backup location is not a folder");
}

function writeFileAtomic(file, data) {
  // Write beside the target and rename, so the sync app never uploads a
  // half-written snapshot.
  const temp = path.join(path.dirname(file), `.${path.basename(file)}.${process.pid}.tmp`);
  fs.writeFileSync(temp, data, { mode: 0o600 });
  try {
    fs.renameSync(temp, file);
  } catch (error) {
    try {
      fs.unlinkSync(temp);
    } catch {
      /* Nothing left behind. */
    }
    throw error;
  }
}

function snapshotFiles(folder) {
  return fs
    .readdirSync(folder)
    .map((name) => ({ name, parsed: parseSnapshotName(name) }))
    .filter((entry) => entry.parsed);
}

// Write (or overwrite) today's snapshot for this device, then keep only this
// device's most recent 7 days.
function writeSnapshot(folder, deviceId, deviceName, backup) {
  assertFolder(folder);
  const name = snapshotName(deviceId);
  const { date } = parseSnapshotName(name);
  writeFileAtomic(
    path.join(folder, name),
    JSON.stringify({ ...backup, device: { id: deviceId, name: deviceName } }),
  );

  const deviceFile = path.join(folder, `pasteora-${deviceId}.device.json`);
  const deviceInfo = JSON.stringify({ id: deviceId, name: deviceName });
  let current = null;
  try {
    current = fs.readFileSync(deviceFile, "utf8");
  } catch {
    /* First backup from this device. */
  }
  if (current !== deviceInfo) writeFileAtomic(deviceFile, deviceInfo);

  const mine = snapshotFiles(folder).filter((entry) => entry.parsed.deviceId === deviceId);
  const expired = new Set(selectExpired(mine.map((entry) => entry.parsed.date)));
  for (const entry of mine) {
    if (!expired.has(entry.parsed.date)) continue;
    try {
      fs.unlinkSync(path.join(folder, entry.name));
    } catch {
      /* Pruned on a later run. */
    }
  }

  return {
    date,
    file: name,
    clips: backup.clips.length,
    folders: backup.folders.length,
    snippets: backup.snippets.length,
  };
}

function deviceNames(folder) {
  const names = new Map();
  for (const name of fs.readdirSync(folder)) {
    const match = DEVICE_FILE_PATTERN.exec(name);
    if (!match) continue;
    try {
      const info = JSON.parse(fs.readFileSync(path.join(folder, name), "utf8"));
      if (typeof info?.name === "string") names.set(match[1], info.name.slice(0, 80));
    } catch {
      /* Still syncing or unreadable; fall back to a generic name. */
    }
  }
  return names;
}

// Every snapshot in the folder, from every device, newest first.
function listSnapshots(folder, currentDeviceId) {
  assertFolder(folder);
  const names = deviceNames(folder);
  const rows = [];
  for (const { name, parsed } of snapshotFiles(folder)) {
    let size = 0;
    try {
      size = fs.statSync(path.join(folder, name)).size;
    } catch {
      continue;
    }
    rows.push({
      file: name,
      deviceId: parsed.deviceId,
      deviceName:
        names.get(parsed.deviceId) ||
        (parsed.deviceId === currentDeviceId ? "This computer" : "Another computer"),
      date: parsed.date,
      sizeBytes: size,
      isThisDevice: parsed.deviceId === currentDeviceId,
    });
  }
  return rows.sort(
    (a, b) => b.date.localeCompare(a.date) || a.deviceName.localeCompare(b.deviceName),
  );
}

// `file` comes from the renderer: accept only a snapshot file name, never a
// path, so nothing outside the backup folder can be read.
function readSnapshot(folder, file) {
  assertFolder(folder);
  if (typeof file !== "string" || !parseSnapshotName(file)) {
    throw new Error("Invalid backup");
  }
  const full = path.join(folder, file);
  if (fs.statSync(full).size > MAX_SNAPSHOT_BYTES) throw new Error("The backup file is too large");
  let data;
  try {
    data = JSON.parse(fs.readFileSync(full, "utf8"));
  } catch {
    throw new Error("The backup file is incomplete. Wait for it to finish syncing and try again.");
  }
  if (data?.app !== "pasteora") throw new Error("This file is not a Pasteora backup");
  return data;
}

// Sync folders found on this computer, to start the folder picker in.
function detectSyncFolders() {
  const home = os.homedir();
  const found = [];
  const seen = new Set();
  const add = (provider, folder) => {
    try {
      // ~/Dropbox and similar are often links into ~/Library/CloudStorage.
      const real = fs.realpathSync(folder);
      if (!fs.statSync(real).isDirectory() || seen.has(real)) return;
      seen.add(real);
      found.push({ provider, path: folder });
    } catch {
      /* Not installed. */
    }
  };

  const cloudStorage = path.join(home, "Library", "CloudStorage");
  try {
    for (const name of fs.readdirSync(cloudStorage).sort()) {
      // Folder names carry the account, e.g. GoogleDrive-name@example.com.
      const account = name.includes("-") ? ` (${name.slice(name.indexOf("-") + 1)})` : "";
      if (name.startsWith("GoogleDrive-"))
        add(`Google Drive${account}`, path.join(cloudStorage, name, "My Drive"));
      else if (name.startsWith("Dropbox")) add(`Dropbox${account}`, path.join(cloudStorage, name));
      else if (name.startsWith("OneDrive")) add(`OneDrive${account}`, path.join(cloudStorage, name));
    }
  } catch {
    /* Not macOS 12.3+ or no File Provider apps. */
  }
  add("Google Drive", path.join(home, "Google Drive", "My Drive"));
  add("Google Drive", path.join(home, "My Drive"));
  if (process.platform === "win32") add("Google Drive", "G:\\My Drive");
  add("Dropbox", path.join(home, "Dropbox"));
  add("OneDrive", path.join(home, "OneDrive"));
  add("iCloud Drive", path.join(home, "Library", "Mobile Documents", "com~apple~CloudDocs"));
  return found;
}

// A friendly name for the provider that syncs `folder`, if recognisable.
function providerForFolder(folder) {
  const value = String(folder || "");
  if (/GoogleDrive-|[\\/](?:Google Drive|My Drive)(?:[\\/]|$)/.test(value)) return "Google Drive";
  if (/[\\/]Dropbox/.test(value)) return "Dropbox";
  if (/[\\/]OneDrive/.test(value)) return "OneDrive";
  if (/com~apple~CloudDocs/.test(value)) return "iCloud Drive";
  return "";
}

module.exports = {
  writeSnapshot,
  listSnapshots,
  readSnapshot,
  detectSyncFolders,
  providerForFolder,
  assertFolder,
};
