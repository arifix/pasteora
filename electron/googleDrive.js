const crypto = require("crypto");
const fs = require("fs");
const http = require("http");
const path = require("path");
const { app, safeStorage, shell } = require("electron");

const { loadGoogleConfig } = require("./googleConfig");
const {
  getDeviceName,
  snapshotName,
  parseSnapshotName,
  selectExpired,
} = require("./cloudBackup");

// Backs up to the user's own Google Drive. The user signs in to their own
// Google account with OAuth (PKCE + a loopback redirect, the flow Google
// recommends for desktop apps). All network calls happen here in the main
// process; the renderer only talks to this over IPC, so its sandbox and CSP
// are unchanged.
//
// Scope is drive.file, which grants access only to files this app creates —
// never the user's other Drive files. Backups land in a visible
// "Pasteora Backups" folder as one dated JSON per device per day.
const AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const SCOPE = "https://www.googleapis.com/auth/drive.file openid email";
const FOLDER_NAME = "Pasteora Backups";
const FOLDER_MIME = "application/vnd.google-apps.folder";
const APP_TAG = "pasteora";
const AUTH_TIMEOUT_MS = 5 * 60 * 1000;

let tokens = null; // { refresh_token, access_token, expiry, email }
let cachedFolderId = null;

// ------------------------------------------------------------
// Token storage (encrypted at rest with the OS keychain)
// ------------------------------------------------------------

function tokenPath() {
  return path.join(app.getPath("userData"), "google-tokens.bin");
}

function persistTokens() {
  if (!tokens) {
    try {
      fs.unlinkSync(tokenPath());
    } catch {
      /* Nothing stored yet. */
    }
    return;
  }
  const json = JSON.stringify(tokens);
  const data = safeStorage.isEncryptionAvailable()
    ? safeStorage.encryptString(json)
    : Buffer.from(json, "utf8");
  fs.writeFileSync(tokenPath(), data, { mode: 0o600 });
}

function loadTokens() {
  try {
    const data = fs.readFileSync(tokenPath());
    const json = safeStorage.isEncryptionAvailable()
      ? safeStorage.decryptString(data)
      : data.toString("utf8");
    tokens = JSON.parse(json);
  } catch {
    tokens = null;
  }
}

// ------------------------------------------------------------
// OAuth
// ------------------------------------------------------------

function base64url(buffer) {
  return buffer
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

// The email claim from the id_token, for showing which account is connected.
// Only read for display; its signature is not verified.
function emailFromIdToken(idToken) {
  try {
    const payload = JSON.parse(
      Buffer.from(idToken.split(".")[1], "base64").toString("utf8"),
    );
    return typeof payload.email === "string" ? payload.email : "";
  } catch {
    return "";
  }
}

async function postForm(url, params) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(params).toString(),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error_description || data.error || "Google sign-in failed");
  }
  return data;
}

// Opens the system browser, waits for Google to redirect back to a short-lived
// loopback server, and exchanges the code for tokens using PKCE.
function connect() {
  const { clientId, clientSecret, configured } = loadGoogleConfig();
  if (!configured) throw new Error("Google Drive backup is not configured in this build");

  const verifier = base64url(crypto.randomBytes(32));
  const challenge = base64url(
    crypto.createHash("sha256").update(verifier).digest(),
  );
  const state = base64url(crypto.randomBytes(16));

  return new Promise((resolve, reject) => {
    const server = http.createServer();
    let settled = false;

    const finish = (fn, arg) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      server.close();
      fn(arg);
    };

    const timer = setTimeout(
      () => finish(reject, new Error("Sign-in timed out")),
      AUTH_TIMEOUT_MS,
    );

    server.on("error", (error) => finish(reject, error));

    server.listen(0, "127.0.0.1", async () => {
      const redirectUri = `http://127.0.0.1:${server.address().port}`;
      const authUrl =
        `${AUTH_ENDPOINT}?` +
        new URLSearchParams({
          client_id: clientId,
          redirect_uri: redirectUri,
          response_type: "code",
          scope: SCOPE,
          code_challenge: challenge,
          code_challenge_method: "S256",
          state,
          access_type: "offline",
          prompt: "consent",
        }).toString();

      server.on("request", async (req, res) => {
        const url = new URL(req.url, redirectUri);
        if (url.pathname !== "/") {
          res.writeHead(404).end();
          return;
        }
        const respond = (message) => {
          res.writeHead(200, { "Content-Type": "text/html" });
          res.end(
            `<!doctype html><meta charset="utf-8"><title>Pasteora</title>` +
              `<body style="font-family:system-ui;text-align:center;padding:3rem;color:#334155">` +
              `<h2>${message}</h2><p>You can close this window and return to Pasteora.</p>`,
          );
        };

        const error = url.searchParams.get("error");
        if (error) {
          respond("Sign-in cancelled");
          finish(reject, new Error("Sign-in was cancelled"));
          return;
        }
        if (url.searchParams.get("state") !== state) {
          respond("Sign-in failed");
          finish(reject, new Error("Sign-in could not be verified"));
          return;
        }

        try {
          const data = await postForm(TOKEN_ENDPOINT, {
            code: url.searchParams.get("code"),
            client_id: clientId,
            ...(clientSecret ? { client_secret: clientSecret } : {}),
            redirect_uri: redirectUri,
            grant_type: "authorization_code",
            code_verifier: verifier,
          });
          if (!data.refresh_token) {
            throw new Error("Google did not return a refresh token");
          }
          tokens = {
            refresh_token: data.refresh_token,
            access_token: data.access_token,
            expiry: Date.now() + (data.expires_in ?? 3600) * 1000,
            email: emailFromIdToken(data.id_token || ""),
          };
          persistTokens();
          cachedFolderId = null;
          respond("Pasteora is connected");
          finish(resolve, { email: tokens.email });
        } catch (exchangeError) {
          respond("Sign-in failed");
          finish(reject, exchangeError);
        }
      });

      try {
        await shell.openExternal(authUrl);
      } catch (openError) {
        finish(reject, openError);
      }
    });
  });
}

function disconnect() {
  tokens = null;
  cachedFolderId = null;
  persistTokens();
}

function getStatus() {
  return { connected: Boolean(tokens?.refresh_token), email: tokens?.email || "" };
}

// A valid access token, refreshed if the stored one has expired. On a revoked
// grant the tokens are cleared so the UI drops back to a disconnected state.
async function getAccessToken() {
  if (!tokens?.refresh_token) throw new Error("Not connected to Google Drive");
  if (tokens.access_token && tokens.expiry - 60_000 > Date.now()) {
    return tokens.access_token;
  }
  const { clientId, clientSecret } = loadGoogleConfig();
  let data;
  try {
    data = await postForm(TOKEN_ENDPOINT, {
      client_id: clientId,
      ...(clientSecret ? { client_secret: clientSecret } : {}),
      grant_type: "refresh_token",
      refresh_token: tokens.refresh_token,
    });
  } catch (error) {
    if (String(error.message).includes("invalid_grant")) {
      disconnect();
      throw new Error("Google Drive access expired. Please connect again.");
    }
    throw error;
  }
  tokens.access_token = data.access_token;
  tokens.expiry = Date.now() + (data.expires_in ?? 3600) * 1000;
  persistTokens();
  return tokens.access_token;
}

// ------------------------------------------------------------
// Drive REST
// ------------------------------------------------------------

async function driveFetch(url, options = {}) {
  const token = await getAccessToken();
  const response = await fetch(url, {
    ...options,
    headers: { Authorization: `Bearer ${token}`, ...(options.headers || {}) },
  });
  if (!response.ok) {
    const detail = await response.json().catch(() => ({}));
    throw new Error(detail.error?.message || `Google Drive request failed (${response.status})`);
  }
  return response;
}

async function ensureFolder() {
  if (cachedFolderId) return cachedFolderId;
  const query = encodeURIComponent(
    `name='${FOLDER_NAME}' and mimeType='${FOLDER_MIME}' and trashed=false`,
  );
  const found = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&spaces=drive&fields=files(id)`,
  ).then((r) => r.json());
  if (found.files?.length) {
    cachedFolderId = found.files[0].id;
    return cachedFolderId;
  }
  const created = await driveFetch("https://www.googleapis.com/drive/v3/files?fields=id", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: FOLDER_NAME, mimeType: FOLDER_MIME }),
  }).then((r) => r.json());
  cachedFolderId = created.id;
  return cachedFolderId;
}

// Every Pasteora snapshot across every device in this account's folder.
async function listFiles() {
  const folderId = await ensureFolder();
  const query = encodeURIComponent(
    `'${folderId}' in parents and trashed=false and appProperties has { key='app' and value='${APP_TAG}' }`,
  );
  const files = [];
  let pageToken = "";
  do {
    const page = await driveFetch(
      `https://www.googleapis.com/drive/v3/files?q=${query}&spaces=drive&pageSize=200` +
        `&fields=nextPageToken,files(id,name,size,appProperties)` +
        (pageToken ? `&pageToken=${pageToken}` : ""),
    ).then((r) => r.json());
    files.push(...(page.files || []));
    pageToken = page.nextPageToken || "";
  } while (pageToken);
  return files;
}

// Upload (or overwrite) today's snapshot for this device, then trim this
// device's snapshots to the 7-day window.
async function uploadSnapshot(deviceId, deviceName, backup) {
  const folderId = await ensureFolder();
  const name = snapshotName(deviceId);
  const files = await listFiles();
  const mine = files.filter((f) => parseSnapshotName(f.name)?.deviceId === deviceId);
  const existing = mine.find((f) => f.name === name);

  const metadata = {
    name,
    appProperties: {
      app: APP_TAG,
      device: deviceId,
      deviceName,
      date: parseSnapshotName(name).date,
    },
    ...(existing ? {} : { parents: [folderId] }),
  };
  const boundary = `pasteora-${crypto.randomBytes(8).toString("hex")}`;
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n` +
    `${JSON.stringify(backup)}\r\n--${boundary}--`;

  const base = "https://www.googleapis.com/upload/drive/v3/files";
  const url = existing
    ? `${base}/${existing.id}?uploadType=multipart&fields=id`
    : `${base}?uploadType=multipart&fields=id`;
  await driveFetch(url, {
    method: existing ? "PATCH" : "POST",
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
    body,
  });

  // Prune older days for this device.
  const byDate = new Map();
  for (const file of mine) {
    const date = parseSnapshotName(file.name)?.date;
    if (date && date !== parseSnapshotName(name).date) byDate.set(date, file.id);
  }
  for (const date of selectExpired([...byDate.keys(), parseSnapshotName(name).date])) {
    const id = byDate.get(date);
    if (id) {
      try {
        await driveFetch(`https://www.googleapis.com/drive/v3/files/${id}`, {
          method: "DELETE",
        });
      } catch {
        /* Leave a file that won't delete; it is pruned on a later run. */
      }
    }
  }

  return {
    date: parseSnapshotName(name).date,
    clips: backup.clips.length,
    folders: backup.folders.length,
    snippets: backup.snippets.length,
  };
}

// One row per daily snapshot for the restore list, newest first.
async function listSnapshots(currentDeviceId) {
  const files = await listFiles();
  const rows = [];
  for (const file of files) {
    const parsed = parseSnapshotName(file.name);
    if (!parsed) continue;
    rows.push({
      fileId: file.id,
      deviceId: parsed.deviceId,
      deviceName: file.appProperties?.deviceName || "Unknown device",
      date: parsed.date,
      sizeBytes: Number(file.size) || 0,
      isThisDevice: parsed.deviceId === currentDeviceId,
    });
  }
  return rows.sort(
    (a, b) => b.date.localeCompare(a.date) || a.deviceName.localeCompare(b.deviceName),
  );
}

async function downloadSnapshot(fileId) {
  if (typeof fileId !== "string" || !/^[\w-]{1,256}$/.test(fileId)) {
    throw new Error("Invalid backup");
  }
  const data = await driveFetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
  ).then((r) => r.json());
  if (data?.app !== APP_TAG) throw new Error("This file is not a Pasteora backup");
  return data;
}

module.exports = {
  isConfigured: () => loadGoogleConfig().configured,
  loadTokens,
  connect,
  disconnect,
  getStatus,
  uploadSnapshot,
  listSnapshots,
  downloadSnapshot,
  getDeviceName,
};
