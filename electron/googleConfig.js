const fs = require("fs");
const path = require("path");

// The Google OAuth client that lets users sign in to their own Google Drive.
// It identifies the app to Google; it is NOT a user secret. Each user still
// signs in to their own account, and backups go to their own Drive.
//
// To enable Drive backup, create an OAuth client of type "Desktop app" in the
// Google Cloud console (see docs/google-drive-backup.md) and provide it either
// as the PASTEORA_GOOGLE_CLIENT_ID / PASTEORA_GOOGLE_CLIENT_SECRET environment
// variables at build time, or by saving the downloaded JSON next to this file
// as electron/google-oauth.json (which is git-ignored).
//
// For an installed/desktop app the client secret is not treated as
// confidential by Google — the PKCE exchange is what protects the sign-in — so
// shipping it in the app is the documented, expected setup.
function loadGoogleConfig() {
  let clientId = process.env.PASTEORA_GOOGLE_CLIENT_ID || "";
  let clientSecret = process.env.PASTEORA_GOOGLE_CLIENT_SECRET || "";

  if (!clientId) {
    try {
      const raw = JSON.parse(
        fs.readFileSync(path.join(__dirname, "google-oauth.json"), "utf8"),
      );
      // Google's downloaded JSON nests everything under "installed".
      const creds = raw.installed || raw.web || raw;
      clientId = creds.client_id || "";
      clientSecret = creds.client_secret || "";
    } catch {
      /* No config file: Drive backup stays unavailable until one is provided. */
    }
  }

  return { clientId, clientSecret, configured: Boolean(clientId) };
}

module.exports = { loadGoogleConfig };
