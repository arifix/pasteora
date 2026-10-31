const crypto = require("crypto");
const os = require("os");

// Storage-agnostic helpers shared by the backup backends. These have no I/O so
// they can be unit tested: naming a daily snapshot, identifying this device,
// and choosing which snapshots fall outside the 7-day window.
const DEVICE_ID_PATTERN = /^[a-f0-9]{16}$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SNAPSHOT_NAME_PATTERN = /^pasteora-([a-f0-9]{16})-(\d{4}-\d{2}-\d{2})\.json$/;
const KEEP_DAYS = 7;

// A stable ID for this computer, derived from its hardware (MAC) address so a
// reinstall maps to the same backups. Only a hash is used: the MAC itself is
// never stored or uploaded. Falls back to a random ID when no network
// interface has a usable address.
function createDeviceId() {
  const interfaces = os.networkInterfaces();
  const names = Object.keys(interfaces).sort((a, b) => {
    // Prefer the built-in interface (en0 on macOS) over adapters and VPNs.
    if (a === "en0") return -1;
    if (b === "en0") return 1;
    return a.localeCompare(b);
  });
  for (const name of names) {
    for (const entry of interfaces[name] ?? []) {
      if (!entry.internal && entry.mac && entry.mac !== "00:00:00:00:00:00") {
        return crypto
          .createHash("sha256")
          .update(`pasteora-device:${entry.mac}`)
          .digest("hex")
          .slice(0, 16);
      }
    }
  }
  return crypto.randomBytes(8).toString("hex");
}

function getDeviceName() {
  return os.hostname().replace(/\.local$/i, "") || "This computer";
}

function isDeviceId(value) {
  return typeof value === "string" && DEVICE_ID_PATTERN.test(value);
}

function isDateStamp(value) {
  return typeof value === "string" && DATE_PATTERN.test(value);
}

// Local calendar day, so "today's" snapshot matches the user's date.
function dateStamp(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// One file name per device per day, so a second backup on the same day
// overwrites the first instead of piling up.
function snapshotName(deviceId, stamp = dateStamp()) {
  if (!isDeviceId(deviceId)) throw new Error("Invalid device");
  if (!isDateStamp(stamp)) throw new Error("Invalid backup date");
  return `pasteora-${deviceId}-${stamp}.json`;
}

function parseSnapshotName(name) {
  const match = SNAPSHOT_NAME_PATTERN.exec(name ?? "");
  return match ? { deviceId: match[1], date: match[2] } : null;
}

// Given this device's snapshot dates, return the ones to delete so only the
// most recent KEEP_DAYS remain.
function selectExpired(dates, keep = KEEP_DAYS) {
  const sorted = [...new Set(dates)].filter(isDateStamp).sort();
  return sorted.slice(0, Math.max(0, sorted.length - keep));
}

module.exports = {
  KEEP_DAYS,
  createDeviceId,
  getDeviceName,
  isDeviceId,
  isDateStamp,
  dateStamp,
  snapshotName,
  parseSnapshotName,
  selectExpired,
};
