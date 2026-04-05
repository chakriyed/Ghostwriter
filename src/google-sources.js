import {
  clearGoogleClientId,
  connectGoogleSource,
  disconnectGoogle,
  getGoogleStatus,
  importGmailPreview,
  importGoogleDoc,
  saveGoogleClientId,
} from "./google-browser-auth.js";

const sourceBanner = document.querySelector("#sourceBanner");
const googleConfigPill = document.querySelector("#googleConfigPill");
const googleConfigText = document.querySelector("#googleConfigText");
const googleClientIdInput = document.querySelector("#googleClientIdInput");
const saveGoogleClientIdBtn = document.querySelector("#saveGoogleClientIdBtn");
const clearGoogleClientIdBtn = document.querySelector("#clearGoogleClientIdBtn");
const googleUserMeta = document.querySelector("#googleUserMeta");
const googleScopeList = document.querySelector("#googleScopeList");
const disconnectGoogleBtn = document.querySelector("#disconnectGoogleBtn");
const gmailStatus = document.querySelector("#gmailStatus");
const gmailConnectBtn = document.querySelector("#gmailConnectBtn");
const gmailSyncBtn = document.querySelector("#gmailSyncBtn");
const gmailPreviewList = document.querySelector("#gmailPreviewList");
const docsStatus = document.querySelector("#docsStatus");
const docsConnectBtn = document.querySelector("#docsConnectBtn");
const docsImportBtn = document.querySelector("#docsImportBtn");
const docsInput = document.querySelector("#docsInput");
const docsPreview = document.querySelector("#docsPreview");

const scopeLabels = {
  openid: "Basic Google identity",
  email: "Email address",
  profile: "Basic profile",
  "https://www.googleapis.com/auth/gmail.readonly": "Read Gmail sent mail",
  "https://www.googleapis.com/auth/documents.readonly": "Read Google Docs",
};

const state = {
  status: getGoogleStatus(),
  gmailPreview: null,
  docsImport: null,
};

function setBanner(kind, text) {
  if (!text) {
    sourceBanner.hidden = true;
    sourceBanner.textContent = "";
    sourceBanner.className = "source-banner";
    return;
  }

  sourceBanner.hidden = false;
  sourceBanner.textContent = text;
  sourceBanner.className = `source-banner ${kind}`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function applyImportText(currentText, importedText) {
  const nextChunk = importedText.trim();

  if (!nextChunk) {
    return currentText;
  }

  if (!currentText.trim()) {
    return nextChunk;
  }

  return `${currentText.trim()}\n\n${nextChunk}`;
}

function renderScopes(scopes) {
  if (!scopes.length) {
    googleScopeList.innerHTML =
      '<p class="empty-state">No Google scopes are connected yet.</p>';
    return;
  }

  googleScopeList.innerHTML = scopes
    .map(
      (scope) =>
        `<span class="scope-chip">${escapeHtml(scopeLabels[scope] || scope)}</span>`,
    )
    .join("");
}

function renderGmailPreview() {
  if (!state.gmailPreview) {
    gmailPreviewList.innerHTML = `
      <div class="empty-state">
        Import sent mail to preview the writing samples that will be added to the style profile.
      </div>
    `;
    return;
  }

  const summary = `
    <article class="source-preview-card source-preview-summary">
      <h4>${state.gmailPreview.importedCount} messages imported</h4>
      <p>${state.gmailPreview.wordCount} words were added from recent sent mail.</p>
    </article>
  `;

  const messagesMarkup = state.gmailPreview.messages
    .map(
      (message) => `
        <article class="source-preview-card">
          <h4>${escapeHtml(message.subject)}</h4>
          <p class="source-preview-meta">${escapeHtml(message.date || "No date")}</p>
          <p>${escapeHtml(message.preview || "No preview text available.")}</p>
        </article>
      `,
    )
    .join("");

  gmailPreviewList.innerHTML = summary + messagesMarkup;
}

function renderDocsPreview() {
  if (!state.docsImport) {
    docsPreview.innerHTML = `
      <div class="empty-state">
        Connect Google Docs, then paste a document URL or ID to import writing samples.
      </div>
    `;
    return;
  }

  docsPreview.innerHTML = `
    <article class="source-preview-card">
      <h4>${escapeHtml(state.docsImport.title)}</h4>
      <p class="source-preview-meta">${state.docsImport.wordCount} words imported</p>
      <p>${escapeHtml(state.docsImport.preview || "No preview text available.")}</p>
    </article>
  `;
}

function renderStatus() {
  const status = state.status;

  googleClientIdInput.value = status.usesEmbeddedClientId
    ? ""
    : status.clientId || googleClientIdInput.value;
  googleClientIdInput.disabled = status.usesEmbeddedClientId;

  googleConfigPill.textContent = status.configured ? "Browser ready" : "Needs client ID";
  googleConfigPill.className = `status-pill ${status.configured ? "live" : "muted"}`;

  if (status.usesEmbeddedClientId) {
    googleConfigText.textContent =
      "This build already includes a Google Web Client ID. Users can authorize directly in the browser popup.";
  } else if (status.configured) {
    googleConfigText.textContent =
      "Google browser authorization is ready. Users will authorize directly in a popup and no client secret is used.";
  } else {
    googleConfigText.textContent =
      "Paste your Google Web Client ID once. After that, users authorize directly in the browser. A client secret is not used here.";
  }

  const metaRows = [
    `
      <div class="meta-row">
        <span class="meta-label">Origin</span>
        <span>${escapeHtml(status.origin)}</span>
      </div>
    `,
    `
      <div class="meta-row">
        <span class="meta-label">Flow</span>
        <span>Google Identity Services popup</span>
      </div>
    `,
  ];

  if (status.connected && status.user) {
    metaRows.unshift(`
      <div class="meta-row">
        <span class="meta-label">Account</span>
        <span>${escapeHtml(status.user.name || status.user.email || "Connected user")}</span>
      </div>
    `);
    metaRows.splice(
      1,
      0,
      `
        <div class="meta-row">
          <span class="meta-label">Email</span>
          <span>${escapeHtml(status.user.email || "Unknown email")}</span>
        </div>
      `,
    );
  }

  googleUserMeta.innerHTML = metaRows.join("");

  saveGoogleClientIdBtn.disabled = status.usesEmbeddedClientId || !googleClientIdInput.value.trim();
  clearGoogleClientIdBtn.disabled = status.usesEmbeddedClientId || !status.clientId;
  disconnectGoogleBtn.disabled = !status.connected;
  gmailConnectBtn.disabled = !status.configured;
  docsConnectBtn.disabled = !status.configured;
  gmailSyncBtn.disabled = !status.sources.gmail.connected;
  docsImportBtn.disabled = !status.sources.docs.connected;

  gmailStatus.textContent = status.sources.gmail.connected
    ? `Connected. Last Gmail sync: ${status.lastSync.gmailAt || "not yet run"}.`
    : "Not connected. Clicking Connect Gmail opens Google's browser authorization popup.";

  docsStatus.textContent = status.sources.docs.connected
    ? `Connected. Last Docs import: ${status.lastSync.docsAt || "not yet run"}.`
    : "Not connected. Clicking Connect Docs opens Google's browser authorization popup.";

  gmailConnectBtn.textContent = status.sources.gmail.connected ? "Reconnect Gmail" : "Connect Gmail";
  docsConnectBtn.textContent = status.sources.docs.connected ? "Reconnect Docs" : "Connect Docs";

  renderScopes(status.grantedScopes || []);
}

function updateSaveButtonState() {
  saveGoogleClientIdBtn.disabled =
    state.status.usesEmbeddedClientId || !googleClientIdInput.value.trim();
}

export function initGoogleSources({ getCurrentSamples, onImportSamples }) {
  renderStatus();
  renderGmailPreview();
  renderDocsPreview();

  googleClientIdInput.addEventListener("input", updateSaveButtonState);

  saveGoogleClientIdBtn.addEventListener("click", () => {
    try {
      state.status = saveGoogleClientId(googleClientIdInput.value);
      state.gmailPreview = null;
      state.docsImport = null;
      renderStatus();
      renderGmailPreview();
      renderDocsPreview();
      setBanner(
        "success",
        "Google Web Client ID saved. The next source connection will authorize directly in the browser popup.",
      );
    } catch (error) {
      setBanner("error", error.message);
    }
  });

  clearGoogleClientIdBtn.addEventListener("click", () => {
    state.status = clearGoogleClientId();
    state.gmailPreview = null;
    state.docsImport = null;
    renderStatus();
    renderGmailPreview();
    renderDocsPreview();
    setBanner("success", "Google Web Client ID and local connection state were cleared.");
  });

  gmailConnectBtn.addEventListener("click", async () => {
    gmailConnectBtn.disabled = true;

    try {
      const result = await connectGoogleSource("gmail");
      state.status = result.status;
      renderStatus();
      setBanner(
        "success",
        `Gmail authorized for ${result.user.email || "the selected Google account"}.`,
      );
    } catch (error) {
      setBanner("error", error.message);
    } finally {
      gmailConnectBtn.disabled = false;
    }
  });

  docsConnectBtn.addEventListener("click", async () => {
    docsConnectBtn.disabled = true;

    try {
      const result = await connectGoogleSource("docs");
      state.status = result.status;
      renderStatus();
      setBanner(
        "success",
        `Google Docs authorized for ${result.user.email || "the selected Google account"}.`,
      );
    } catch (error) {
      setBanner("error", error.message);
    } finally {
      docsConnectBtn.disabled = false;
    }
  });

  disconnectGoogleBtn.addEventListener("click", async () => {
    disconnectGoogleBtn.disabled = true;

    try {
      const result = await disconnectGoogle();
      state.status = result.status;
      state.gmailPreview = null;
      state.docsImport = null;
      renderStatus();
      renderGmailPreview();
      renderDocsPreview();

      if (result.revoked) {
        setBanner("success", "Google access was revoked and the local session was cleared.");
      } else if (result.revokeError) {
        setBanner(
          "error",
          `Local session cleared, but Google revoke did not fully complete: ${result.revokeError}`,
        );
      } else {
        setBanner("success", "Local Google session cleared.");
      }
    } catch (error) {
      setBanner("error", error.message);
    } finally {
      disconnectGoogleBtn.disabled = false;
    }
  });

  gmailSyncBtn.addEventListener("click", async () => {
    gmailSyncBtn.disabled = true;

    try {
      const preview = await importGmailPreview(8);
      state.gmailPreview = preview;
      state.status = getGoogleStatus();
      renderStatus();
      renderGmailPreview();

      const nextSamples = applyImportText(getCurrentSamples(), preview.combinedText || "");
      onImportSamples(nextSamples);
      setBanner(
        "success",
        `Imported ${preview.importedCount} sent Gmail messages into the writing sample buffer.`,
      );
    } catch (error) {
      setBanner("error", error.message);
    } finally {
      gmailSyncBtn.disabled = false;
    }
  });

  docsImportBtn.addEventListener("click", async () => {
    docsImportBtn.disabled = true;

    try {
      const result = await importGoogleDoc(docsInput.value);
      state.docsImport = result;
      state.status = getGoogleStatus();
      renderStatus();
      renderDocsPreview();

      const nextSamples = applyImportText(getCurrentSamples(), result.text || "");
      onImportSamples(nextSamples);
      setBanner("success", `Imported Google Doc "${result.title}" into the sample buffer.`);
    } catch (error) {
      setBanner("error", error.message);
    } finally {
      docsImportBtn.disabled = false;
    }
  });
}
