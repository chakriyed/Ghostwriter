# Ghostwriter

Ghostwriter is a privacy-first writing assistant that learns a user's voice from their own writing samples and suggests revisions that better match that style.

This repository currently contains an MVP foundation with:

- A local web app for importing writing samples and generating style-aware suggestions
- A browser extension scaffold that can run on editable pages
- Shared style-analysis logic used by both the site and the extension
- Notes about source integrations such as Gmail and WhatsApp
- Minimal project scripts for local serving and syntax checks
- A source-ingestion strategy in `docs/automatic-style-ingestion.md`
- A browser-based Google OAuth starter for Gmail and Google Docs imports

## Vision

The long-term project has two surfaces:

1. A web app where a user can import text they have written, inspect the extracted style profile, and test suggestions.
2. A browser extension that watches text the user is typing and offers rewrites aligned with their own writing habits.

## Important product constraints

- Gmail access is feasible through OAuth and the Gmail API, but it requires a backend or secure token flow.
- WhatsApp does not offer a general public API for pulling a person's private chat history for this use case. In practice, the product should support export/import flows instead of scraping or bypassing platform rules.
- For privacy and trust, style extraction should default to local processing when possible.

## Current structure

```text
.
├── index.html
├── styles.css
├── src
│   ├── app.js
│   └── style-profile.js
└── extension
    ├── manifest.json
    ├── popup.html
    ├── popup.js
    └── content.js
```

## How to run the app

1. Run `npm run start`.
2. Open `http://localhost:8000`.
3. Use the app in the browser.

## Google source setup

To enable Gmail and Google Docs connectors:

1. Create a Google `Web application` OAuth client in Google Cloud.
2. Add `http://localhost` and `http://localhost:8000` as `Authorized JavaScript origins`.
3. Run `npm run start`.
4. Paste the Google Web Client ID into the `Sources` section once, or embed it in the `ghostwriter-google-client-id` meta tag for a production build.
5. Use `Connect Gmail` or `Connect Docs` to authorize directly in the browser popup.

Detailed setup steps live in `docs/google-oauth-setup.md`.

## How to use the style profile MVP

1. Connect a source in the `Sources` section or paste writing samples manually.
2. Paste a draft into the "Current draft" field.
3. Click `Build profile`.
4. Review the detected style and rewrite suggestions.

## Useful scripts

- `npm run start` starts the local app server on port `8000`
- `npm run check` runs JavaScript syntax checks across the MVP files

## How to load the extension

1. Open Chrome and go to `chrome://extensions`.
2. Enable `Developer mode`.
3. Click `Load unpacked`.
4. Select the `extension` folder from this repository.
5. Open any site with a text area or editable field.
6. Use the extension popup to review the current page support status.

The extension scaffold currently detects editable fields and prepares the ground for injecting style-aware assistance. The same style engine used by the web app can later be connected to synced profile storage and live overlays.

## Recommended next steps

1. Add a real persistence layer for style profiles.
2. Replace local browser config with a deployed frontend config so end users never see setup fields.
3. Add Google Picker for Docs instead of URL-based imports.
4. Support manual uploads of exported text bundles from messaging apps.
5. Add an LLM-backed rewrite step that is constrained by the extracted profile.
