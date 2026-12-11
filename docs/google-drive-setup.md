# Google Drive setup

CompAI stores one JSON file per target language in the learner's own Google Drive:

```text
compai_memory_<lang_code>.json
```

The app only requests `https://www.googleapis.com/auth/drive.file`, the narrow scope that lets it create and edit files it created itself. It never reads the rest of your Drive. The access token stays in memory and is discarded when you reload the page.

## 1. Create the Google Cloud project

1. Open [Google Cloud Console](https://console.cloud.google.com/).
2. Create a project (for example, `compai`) or select an existing one.
3. In **APIs & Services → Library**, enable **Google Drive API**.

## 2. Configure the OAuth consent screen

1. Open **APIs & Services → OAuth consent screen**.
2. Choose **External** for a personal project, then fill in the app name and support email.
3. Add your own Google account as a test user while the app is in testing mode.
4. Add the scope `https://www.googleapis.com/auth/drive.file`.

## 3. Create a Web OAuth client ID

1. Open **APIs & Services → Credentials → Create credentials → OAuth client ID**.
2. Choose **Web application**.
3. Add the authorized JavaScript origins you use:
   - `http://localhost:5173` for local development.
   - Your production origin, for example `https://compai.pages.dev`.
4. Copy the generated **Client ID** (it ends in `.apps.googleusercontent.com`).

## 4. Configure CompAI

1. Open **Settings** in CompAI.
2. Paste the Client ID into **Google Client ID**.
3. Save the settings.
4. Use **Connect Drive** in the drawer or in **Settings**. The Google consent popup opens directly from your click.

The first connection creates the per-language file if it does not exist. Later turns are saved to the same file. If Drive is unreachable, CompAI falls back to the last local cache for that language.

## Troubleshooting

- **The popup does not open**: allow popups for the CompAI origin. The token request must start from the Connect button.
- **`access_denied`**: the signed-in account is not a test user on the OAuth consent screen.
- **`redirect_uri_mismatch`**: the JavaScript origin in the Google client does not match the address in the browser.
- **The session expired**: click **Connect Drive** again. The local cache keeps the last loaded record until Drive responds.
- **Wrong file language**: each language has its own file. Switch the target language in the header to load the matching file.
