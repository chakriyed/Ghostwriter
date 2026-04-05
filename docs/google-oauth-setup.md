# Google Browser OAuth Setup

This repository now uses a browser-based Google authorization flow for:

- Gmail sent-mail preview import
- Google Docs import by document URL or ID

In this flow, the user authorizes directly in a Google popup from the browser.

## Important change

- A Google client secret is not used in this browser flow.
- You only need a Google `Web application` client ID.
- The local app asks for that client ID in the browser so you do not need `.env` setup for Google auth.

## 1. Create a Google Cloud project

1. Open the Google Cloud console.
2. Create a new project for Ghostwriter.
3. Enable these APIs:
   - Gmail API
   - Google Docs API

## 2. Configure OAuth consent

1. Open `Google Auth Platform` -> `Branding`.
2. Fill in the app name, support email, and developer contact email.
3. Add your privacy policy and terms before moving toward production.
4. Add yourself as a test user while the app is still unverified.

## 3. Create a web client ID

1. Open `Google Auth Platform` -> `Clients`.
2. Create a new `OAuth client ID`.
3. Choose `Web application`.
4. Under `Authorized JavaScript origins`, add:

```text
http://localhost
http://localhost:8000
```

If you deploy elsewhere, also add your production origin.

You do not need a redirect URI for the popup token flow used in this app.

## 4. Run the app

```bash
npm run start
```

Then open:

```text
http://localhost:8000
```

## 5. Connect Google from the browser

1. Paste the Google Web Client ID into the `Google account` card.
2. Click `Save client ID`.
3. Click `Connect Gmail` or `Connect Docs`.
4. Complete the Google popup consent flow.
5. Import Gmail sent mail or a Google Doc.

Imported text is appended into the writing-sample textarea so the style profile updates immediately.

## Current dev-time behavior

- The app stores the Google Web Client ID and connection metadata in browser local storage
- Access tokens are requested from user-driven button clicks
- Gmail import reads recent sent messages and extracts plain text heuristically
- Docs import accepts a document URL or ID instead of using Google Picker

## Production recommendation

For production, do not make end users paste the client ID manually. Instead:

1. Embed your app's Google Web Client ID into the frontend build.
2. Hide the client-ID setup field.
3. Keep the same browser popup authorization flow for end users.

## Before production

- Replace document-ID entry with Google Picker or a proper source browser
- Add explicit consent copy and delete-data controls
- Add real app accounts if you want cross-device persistence
- Prepare Google app verification for any scopes you keep in production
