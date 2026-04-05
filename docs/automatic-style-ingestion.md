# Automatic Style Ingestion Plan

This document explains how Ghostwriter should automatically learn a user's writing style with the least-friction sources first.

## Product rule

Use sources in this order:

1. Browser-observed writing on user-approved sites
2. Official account connectors with OAuth
3. Explicit file or export upload only as fallback

This order keeps the product useful even when a platform does not expose a personal-history API.

## Best source strategy

### 1. Browser extension capture

This is the best "automatic" source for a consumer product.

Why:

- It works across many web apps without needing a separate API for each one.
- It captures what the user actually writes now, not only historical data.
- It avoids some of the hardest restricted-scope reviews for message history access.

How:

- The extension asks for runtime host permission only for sites the user enables.
- The content script watches editable fields on supported domains.
- Capture only user-authored text after a strong signal such as send, submit, blur, or explicit save.
- Ignore pasted third-party content when possible.
- Keep raw text local by default and send only normalized profile features unless the user explicitly enables cloud sync.

Good domains for extension-based capture:

- `mail.google.com`
- `web.whatsapp.com`
- `app.slack.com`
- `teams.microsoft.com`
- `docs.google.com`
- `notion.so`
- `discord.com`
- Any standard site with `textarea` or `contenteditable`

### 2. Official connectors

Use official APIs where they clearly exist and provide enough value to justify OAuth and compliance work.

Recommended initial connectors:

- Gmail sent mail
- Google Docs / Drive documents the user selects
- Outlook mail
- Microsoft Teams chats for work/school users
- Google Chat for Workspace users

### 3. Manual upload

Keep this only for:

- Platforms without a practical official consumer API
- Historical backfill from exported archives
- Recovery when OAuth is unavailable

## Source-by-source reality

### Gmail

This is feasible and strong for historical style backfill.

What to build:

- OAuth 2.0 Google sign-in
- Gmail API connector for sent mail
- Initial sync of recent user-authored messages
- Incremental sync using stored `historyId`

Important details:

- `gmail.readonly`, `gmail.modify`, and `gmail.metadata` are restricted scopes.
- If you store or transmit restricted-scope data on servers, Google requires verification and may require annual security assessment.
- Gmail push notifications are backend-oriented and use Cloud Pub/Sub. For browser and installed-app scenarios, Google still recommends poll-based sync.

Recommended approach:

- Prefer `gmail.readonly` only if you truly need message bodies.
- Import only mail from the user's `SENT` mailbox or messages where the user is the sender.
- Strip quoted replies, signatures, and forwarded content before profiling.
- Store `historyId` and run periodic partial sync.
- Add backend Pub/Sub later if you want near-real-time server sync.

### Google Docs / Drive

This is feasible and lower risk than broad inbox access if you keep it user-selected.

What to build:

- OAuth 2.0 Google sign-in
- Google Picker-based document selection
- Docs API `documents.get`
- Optional Drive change notifications if you run a backend

Recommended approach:

- Prefer `drive.file` with Google Picker so the user chooses specific files.
- Use Docs API to pull text from selected documents.
- Re-sync only chosen files.

This is ideal for essays, notes, and long-form writing samples.

### Google Chat

This is feasible for Workspace users, but it is more compliance-heavy.

What to build:

- OAuth 2.0 Google sign-in
- List spaces the user belongs to
- Read messages from approved spaces only

Important detail:

- Reading Chat message content is treated as a restricted scope area.

Recommendation:

- Do not make this a launch blocker.
- Add it after Gmail and Drive if your users are strongly Google Workspace-heavy.

### Outlook mail

This is feasible and should be a first-wave connector if you want cross-ecosystem support.

What to build:

- Microsoft identity OAuth
- Graph mail read permissions
- Initial fetch of sent mail
- Delta sync for updates

Recommended approach:

- Start with least-privileged delegated permissions and fetch only the fields you need.
- Prefer sent-mail backfill plus delta sync over repeated full scans.

### Microsoft Teams

This is feasible mainly for work and school accounts.

What to build:

- Microsoft identity OAuth
- Graph chat message read permissions for organizational users
- Chat selection UI so users choose which chats or teams to include

Recommendation:

- Treat this as a workspace/enterprise connector, not a universal consumer source.

### WhatsApp

This is not a good official connector target for general personal-history ingestion.

Practical approach:

- Use the browser extension on `web.whatsapp.com` to learn from new user-authored messages.
- Support export/import as a fallback for historical backfill.

Reason:

- The official WhatsApp Business Platform is aimed at business messaging on business-owned accounts, not arbitrary access to a user's personal chat history.

### Slack and Discord

These can be added later, but they are usually workspace-scoped and permission-sensitive.

Recommendation:

- For consumer MVP: prefer browser extension capture on the web apps.
- For B2B: add official workspace connectors later with admin-approved installs.

## Permissions and consent you need

### In-product user consent

Before any source is connected, show a source-specific consent screen that explains:

- What data will be read
- Whether only sent/user-authored text is used
- Whether data stays local or is stored in cloud
- Whether raw text is retained or transformed into style features
- How the user disconnects the source
- How the user deletes their data

### OAuth requirements

For Google and Microsoft connectors, you need:

- Production OAuth app registration
- Verified redirect URIs
- Privacy policy URL
- Terms of service URL
- App name and support email
- Logo and domain verification where required

For Google restricted scopes, also plan for:

- OAuth app verification
- Possible restricted-scope security assessment
- Clear in-product disclosure before consent

### Extension permissions

Keep extension permissions narrow:

- `storage`
- `activeTab`
- `optional_host_permissions` for user-enabled sites

Do not request blanket always-on access up front unless absolutely necessary.

## Recommended system design

### Client layers

- Web app: source connection, profile review, account settings
- Extension: live capture and in-page suggestions
- Shared style engine: normalization, feature extraction, scoring

### Backend layers

- Auth service for Google and Microsoft OAuth
- Connector workers for Gmail, Docs, Drive, Outlook, Teams, and later Google Chat
- Secure token store
- Ingestion pipeline
- Profile store
- Suggestion API

### Ingestion pipeline

1. User connects a source.
2. App requests only the scopes needed for that source.
3. Connector fetches only user-authored text.
4. Normalizer removes quoted text, signatures, salutations, URLs, and copied content where possible.
5. Profile builder extracts features such as sentence length, punctuation, common phrases, tone markers, and lexical preferences.
6. Store profile features and optionally a limited rolling text cache if the user consents.
7. Extension and web app use the profile to score and suggest rewrites.

## What to build first

### Phase 1

- Extension capture on Gmail web and WhatsApp Web
- Local profile storage
- Consent UI
- Per-site on/off toggles

### Phase 2

- Gmail OAuth connector for sent mail backfill
- Background sync using `messages.list`, `messages.get`, and `history.list`
- Better normalization for replies and forwarded mail

### Phase 3

- Google Docs / Drive connector with Picker and `drive.file`
- Outlook mail connector with delta sync

### Phase 4

- Teams connector
- Google Chat connector
- Optional backend push notifications where the connector supports them

## Non-negotiable privacy rules

- Default to opt-in, not silent collection
- Let the user approve each source separately
- Let the user pause collection per source and per domain
- Provide delete-all-data and disconnect actions
- Encrypt tokens and stored data at rest
- Use HTTPS everywhere
- Do not use connected-source data to train a global model
- Use connected-source data only for that user's personalized profile

## MVP recommendation

If the goal is to ship the fastest real product:

1. Build the extension-first ingestion flow.
2. Add Gmail sent-mail OAuth backfill.
3. Add Google Docs / Drive with user-selected files.
4. Add Outlook next.
5. Treat WhatsApp history import as fallback, but use WhatsApp Web extension capture for ongoing automatic learning.

This gives you the widest real-world coverage with the smallest compliance burden that still supports "automatic" style learning.
