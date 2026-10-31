# Google Drive backup setup

Pasteora can back up to each user's **own** Google Drive. The user signs in to
their own Google account; Pasteora stores one dated snapshot per day in a
`Pasteora Backups` folder and keeps the last 7 days. Pasteora only ever
accesses the files it creates (the `drive.file` scope), never the user's other
Drive files, and all network calls happen in the Electron main process — the
renderer stays sandboxed.

To enable it, provide a Google OAuth client. This identifies the **app** to
Google; it is not a user secret, and every user still signs in to their own
account.

## 1. Create an OAuth client

1. Go to the [Google Cloud console](https://console.cloud.google.com/) and
   create (or pick) a project.
2. **APIs & Services → Library →** enable the **Google Drive API**.
3. **APIs & Services → OAuth consent screen:** configure it, add the scopes
   `.../auth/drive.file`, `openid` and `email`. While the app is in "Testing",
   add the Google accounts that may sign in as test users.
4. **APIs & Services → Credentials → Create credentials → OAuth client ID →**
   application type **Desktop app**. Download the JSON.

The `drive.file` scope is a non-sensitive scope, so publishing the consent
screen does not require a Google security assessment.

## 2. Give the client to the app

Either:

- Save the downloaded JSON as `electron/google-oauth.json` (git-ignored), **or**
- Set `PASTEORA_GOOGLE_CLIENT_ID` and `PASTEORA_GOOGLE_CLIENT_SECRET` in the
  environment at build time.

Then rebuild. The **Preferences → Cloud Backup** section will show
"Connect Google" instead of the "not configured" note.

## Notes

- For an installed/desktop app the client secret is **not** confidential —
  Google's PKCE flow is what protects the sign-in — so shipping it inside the
  app is the documented, expected setup.
- Tokens are stored encrypted on the user's machine with the OS keychain
  (Electron `safeStorage`). Backups themselves are plain JSON in the user's own
  Drive.
