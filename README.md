# Ghostwriter

Ghostwriter is a privacy-first writing assistant that learns a user's voice from their own writing samples and suggests revisions that better match that style.

This repository currently contains an MVP foundation with:

- A static web app for importing writing samples and generating style-aware suggestions
- A browser extension scaffold that can run on editable pages
- Shared style-analysis logic used by both the site and the extension
- Notes about source integrations such as Gmail and WhatsApp
- Minimal project scripts for local serving and syntax checks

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

## How to use the web MVP

1. Run `npm run start`.
2. Open `http://localhost:8000`.
3. Use the app in the browser.
4. Paste existing writing samples into the "Writing samples" field.
5. Paste a draft into the "Current draft" field.
6. Click `Build profile`.
7. Review the detected style and rewrite suggestions.

## Useful scripts

- `npm run start` starts a simple local static server on port `8000`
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
2. Add Gmail OAuth import with explicit consent and selective ingestion.
3. Support manual uploads of exported text bundles from messaging apps.
4. Add an LLM-backed rewrite step that is constrained by the extracted profile.
5. Add side-by-side suggestion acceptance in the extension content script.
