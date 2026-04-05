import { buildStyleProfile, summarizeProfile } from "./style-profile.js";

const GOOGLE_CLIENT_ID_KEY = "ghostwriter.googleClientId";
const GOOGLE_CONNECTION_KEY = "ghostwriter.googleConnection";

const SOURCE_SCOPES = {
  gmail: [
    "openid",
    "email",
    "profile",
    "https://www.googleapis.com/auth/gmail.readonly",
  ],
  docs: [
    "openid",
    "email",
    "profile",
    "https://www.googleapis.com/auth/documents.readonly",
  ],
};

let gisLoadPromise = null;
let activeTokenResponse = null;

function getEmbeddedClientId() {
  const metaTag = document.querySelector('meta[name="ghostwriter-google-client-id"]');
  return metaTag?.content?.trim() || "";
}

function readStoredClientId() {
  return localStorage.getItem(GOOGLE_CLIENT_ID_KEY) || "";
}

function readClientId() {
  return readStoredClientId() || getEmbeddedClientId();
}

function readConnection() {
  try {
    return JSON.parse(localStorage.getItem(GOOGLE_CONNECTION_KEY) || "null");
  } catch (error) {
    return null;
  }
}

function writeConnection(connection) {
  localStorage.setItem(GOOGLE_CONNECTION_KEY, JSON.stringify(connection));
}

function clearConnection() {
  localStorage.removeItem(GOOGLE_CONNECTION_KEY);
  activeTokenResponse = null;
}

function mergeScopes(...scopeGroups) {
  return Array.from(
    new Set(scopeGroups.flatMap((group) => group).filter(Boolean)),
  );
}

function getSourceScopes(source) {
  const scopes = SOURCE_SCOPES[source];

  if (!scopes) {
    throw new Error(`Unknown Google source: ${source}`);
  }

  return scopes;
}

function getStoredGrantedScopes() {
  return readConnection()?.grantedScopes || [];
}

function getLastSync() {
  return readConnection()?.lastSync || {};
}

function buildStatus() {
  const clientId = readClientId();
  const connection = readConnection();
  const grantedScopes = connection?.grantedScopes || [];

  return {
    configured: Boolean(clientId),
    clientId,
    origin: window.location.origin,
    connected: Boolean(connection?.user || grantedScopes.length),
    user: connection?.user || null,
    grantedScopes,
    sources: {
      gmail: {
        connected: SOURCE_SCOPES.gmail.every((scope) => grantedScopes.includes(scope)),
        requiredScopes: SOURCE_SCOPES.gmail,
      },
      docs: {
        connected: SOURCE_SCOPES.docs.every((scope) => grantedScopes.includes(scope)),
        requiredScopes: SOURCE_SCOPES.docs,
      },
    },
    lastSync: connection?.lastSync || {},
    usesEmbeddedClientId: Boolean(getEmbeddedClientId()),
  };
}

function countWords(text) {
  const matches = text.match(/[a-z0-9']+/gi);
  return matches ? matches.length : 0;
}

function decodeBase64Url(data) {
  const normalized = data.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized.padEnd(normalized.length + ((4 - (normalized.length % 4)) % 4), "=");
  return atob(padded);
}

function stripHtmlTags(html) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  return (doc.body.textContent || "")
    .replace(/\r/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function normalizeImportedText(text) {
  if (!text) {
    return "";
  }

  const lines = text.replace(/\r/g, "").split("\n");
  const cleanedLines = [];

  for (const line of lines) {
    const trimmed = line.trim();

    if (
      /^on .+wrote:$/i.test(trimmed) ||
      /^from:\s/i.test(trimmed) ||
      /^sent:\s/i.test(trimmed) ||
      /^to:\s/i.test(trimmed) ||
      /^subject:\s/i.test(trimmed)
    ) {
      break;
    }

    if (trimmed.startsWith(">")) {
      continue;
    }

    cleanedLines.push(line);
  }

  return cleanedLines
    .join("\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function getHeaderValue(headers, name) {
  const match = headers?.find((header) => header.name?.toLowerCase() === name.toLowerCase());
  return match?.value || "";
}

function collectTextParts(part, plainTextParts, htmlParts) {
  if (!part) {
    return;
  }

  for (const nestedPart of part.parts || []) {
    collectTextParts(nestedPart, plainTextParts, htmlParts);
  }

  if (!part.body?.data) {
    return;
  }

  const decoded = decodeBase64Url(part.body.data);

  if (part.mimeType === "text/plain") {
    plainTextParts.push(decoded);
    return;
  }

  if (part.mimeType === "text/html") {
    htmlParts.push(stripHtmlTags(decoded));
  }
}

function extractTextFromGmailPayload(payload, snippet) {
  const plainTextParts = [];
  const htmlParts = [];

  collectTextParts(payload, plainTextParts, htmlParts);

  let text = plainTextParts.join("\n\n").trim();

  if (!text) {
    text = htmlParts.join("\n\n").trim();
  }

  if (!text && payload?.body?.data) {
    text = decodeBase64Url(payload.body.data);
  }

  if (!text) {
    text = snippet || "";
  }

  return normalizeImportedText(text);
}

function extractTextFromDocsElements(elements) {
  const parts = [];

  for (const element of elements || []) {
    if (element.paragraph?.elements) {
      for (const paragraphElement of element.paragraph.elements) {
        const text = paragraphElement.textRun?.content;

        if (text) {
          parts.push(text);
        }
      }

      parts.push("\n");
    }

    if (element.table?.tableRows) {
      for (const row of element.table.tableRows) {
        for (const cell of row.tableCells || []) {
          parts.push(extractTextFromDocsElements(cell.content || []));
        }

        parts.push("\n");
      }
    }

    if (element.tableOfContents?.content) {
      parts.push(extractTextFromDocsElements(element.tableOfContents.content));
    }
  }

  return parts.join("");
}

function parseGoogleDocId(input) {
  const trimmed = String(input || "").trim();

  if (!trimmed) {
    return "";
  }

  const match = trimmed.match(/\/document\/d\/([a-zA-Z0-9-_]+)/);

  if (match) {
    return match[1];
  }

  return /^[a-zA-Z0-9-_]{20,}$/.test(trimmed) ? trimmed : "";
}

function loadGoogleIdentityServices() {
  if (window.google?.accounts?.oauth2) {
    return Promise.resolve(window.google);
  }

  if (gisLoadPromise) {
    return gisLoadPromise;
  }

  gisLoadPromise = new Promise((resolve, reject) => {
    const existingScript = document.querySelector("script[data-ghostwriter-gis]");

    if (existingScript) {
      existingScript.addEventListener("load", () => resolve(window.google), { once: true });
      existingScript.addEventListener(
        "error",
        () => reject(new Error("Unable to load Google Identity Services.")),
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.dataset.ghostwriterGis = "true";
    script.onload = () => resolve(window.google);
    script.onerror = () => reject(new Error("Unable to load Google Identity Services."));
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

function buildConnectionPatch(tokenResponse, userPatch = {}) {
  const existing = readConnection() || {};
  const tokenScopes = (tokenResponse.scope || "").split(" ").filter(Boolean);

  return {
    user: userPatch.user || existing.user || null,
    grantedScopes: mergeScopes(existing.grantedScopes || [], tokenScopes),
    lastSync: {
      ...(existing.lastSync || {}),
      ...(userPatch.lastSync || {}),
    },
    updatedAt: new Date().toISOString(),
  };
}

async function requestGoogleToken(scopeList, prompt) {
  const clientId = readClientId();

  if (!clientId) {
    throw new Error("Save a Google Web Client ID first.");
  }

  await loadGoogleIdentityServices();

  const connection = readConnection();
  const hasMissingScopes = scopeList.some(
    (scope) => !(connection?.grantedScopes || []).includes(scope),
  );
  const inferredPrompt =
    prompt ?? (!connection?.user ? "select_account" : hasMissingScopes ? "consent" : "");

  return new Promise((resolve, reject) => {
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: scopeList.join(" "),
      include_granted_scopes: true,
      callback: (tokenResponse) => {
        if (tokenResponse.error) {
          reject(
            new Error(tokenResponse.error_description || tokenResponse.error || "Google auth failed."),
          );
          return;
        }

        activeTokenResponse = tokenResponse;
        resolve(tokenResponse);
      },
      error_callback: (error) => {
        if (error?.type === "popup_closed") {
          reject(new Error("Google authorization popup was closed."));
          return;
        }

        reject(new Error("Google authorization popup could not be opened."));
      },
    });

    tokenClient.requestAccessToken({
      prompt: inferredPrompt,
      login_hint: connection?.user?.email || undefined,
      scope: scopeList.join(" "),
    });
  });
}

async function fetchGoogleUser(accessToken) {
  const response = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error("Unable to load Google account details.");
  }

  return response.json();
}

async function fetchWithAccessToken(url, accessToken, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(errorText || `Google request failed with status ${response.status}.`);
  }

  return response;
}

function setLastSync(sourceKey) {
  const existing = readConnection() || {};
  const nextConnection = {
    ...existing,
    lastSync: {
      ...(existing.lastSync || {}),
      [sourceKey]: new Date().toISOString(),
    },
    updatedAt: new Date().toISOString(),
  };

  writeConnection(nextConnection);
}

function ensureConnectedSource(source) {
  const status = buildStatus();

  if (!status.sources[source]?.connected) {
    throw new Error(`Connect Google ${source === "gmail" ? "Gmail" : "Docs"} first.`);
  }
}

export function getGoogleStatus() {
  return buildStatus();
}

export function saveGoogleClientId(clientId) {
  const normalized = String(clientId || "").trim();

  if (!normalized) {
    throw new Error("Enter a Google Web Client ID before saving.");
  }

  if (!normalized.endsWith(".apps.googleusercontent.com")) {
    throw new Error("That does not look like a Google Web Client ID.");
  }

  const previousClientId = readStoredClientId();

  if (previousClientId && previousClientId !== normalized) {
    clearConnection();
  }

  localStorage.setItem(GOOGLE_CLIENT_ID_KEY, normalized);
  return buildStatus();
}

export function clearGoogleClientId() {
  localStorage.removeItem(GOOGLE_CLIENT_ID_KEY);
  clearConnection();
  return buildStatus();
}

export async function connectGoogleSource(source) {
  const scopeList = getSourceScopes(source);
  const tokenResponse = await requestGoogleToken(scopeList);
  const user = await fetchGoogleUser(tokenResponse.access_token);
  const nextConnection = buildConnectionPatch(tokenResponse, {
    user: {
      email: user.email || "",
      name: user.name || "",
      picture: user.picture || "",
      sub: user.sub || "",
    },
  });

  writeConnection(nextConnection);

  return {
    status: buildStatus(),
    source,
    user: nextConnection.user,
  };
}

export async function disconnectGoogle() {
  const connection = readConnection();

  if (!connection) {
    return {
      status: buildStatus(),
      revoked: false,
    };
  }

  let revoked = false;
  let revokeError = "";

  try {
    const scopeList = connection.grantedScopes?.length
      ? connection.grantedScopes
      : ["openid", "email", "profile"];
    const tokenResponse =
      activeTokenResponse?.access_token
        ? activeTokenResponse
        : await requestGoogleToken(scopeList, "");

    await loadGoogleIdentityServices();

    await new Promise((resolve, reject) => {
      window.google.accounts.oauth2.revoke(tokenResponse.access_token, (response) => {
        if (response?.successful === false && response.error !== "invalid_token") {
          reject(new Error(response.error_description || response.error || "Revocation failed."));
          return;
        }

        resolve();
      });
    });

    revoked = true;
  } catch (error) {
    revokeError = error.message;
  }

  clearConnection();

  return {
    status: buildStatus(),
    revoked,
    revokeError,
  };
}

export async function importGmailPreview(maxResults = 8) {
  ensureConnectedSource("gmail");

  const tokenResponse = await requestGoogleToken(getSourceScopes("gmail"), "");
  const accessToken = tokenResponse.access_token;
  const listParams = new URLSearchParams({
    labelIds: "SENT",
    maxResults: String(Math.min(Math.max(maxResults, 1), 12)),
  });

  const listResponse = await fetchWithAccessToken(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?${listParams.toString()}`,
    accessToken,
  );
  const listPayload = await listResponse.json();
  const messages = listPayload.messages || [];

  const detailPayloads = await Promise.all(
    messages.map(async (message) => {
      const response = await fetchWithAccessToken(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${message.id}?format=full`,
        accessToken,
      );

      return response.json();
    }),
  );

  const previewMessages = detailPayloads
    .map((message) => {
      const text = extractTextFromGmailPayload(message.payload, message.snippet);

      return {
        id: message.id,
        subject: getHeaderValue(message.payload?.headers, "Subject") || "Untitled email",
        date: getHeaderValue(message.payload?.headers, "Date") || "",
        preview: text.slice(0, 220),
        wordCount: countWords(text),
        text,
      };
    })
    .filter((message) => message.wordCount >= 10);

  const combinedText = previewMessages.map((message) => message.text).join("\n\n");
  const wordCount = countWords(combinedText);

  setLastSync("gmailAt");

  return {
    importedCount: previewMessages.length,
    combinedText,
    wordCount,
    profileCards: combinedText ? summarizeProfile(buildStyleProfile(combinedText)) : [],
    messages: previewMessages.map(({ text, ...message }) => message),
  };
}

export async function importGoogleDoc(documentIdOrUrl) {
  ensureConnectedSource("docs");

  const documentId = parseGoogleDocId(documentIdOrUrl);

  if (!documentId) {
    throw new Error("Enter a valid Google Docs URL or document ID.");
  }

  const tokenResponse = await requestGoogleToken(getSourceScopes("docs"), "");
  const accessToken = tokenResponse.access_token;
  const response = await fetchWithAccessToken(
    `https://docs.googleapis.com/v1/documents/${documentId}`,
    accessToken,
  );
  const documentPayload = await response.json();
  const text = normalizeImportedText(extractTextFromDocsElements(documentPayload.body?.content));

  setLastSync("docsAt");

  return {
    documentId,
    title: documentPayload.title || "Untitled document",
    text,
    wordCount: countWords(text),
    preview: text.slice(0, 320),
    profileCards: text ? summarizeProfile(buildStyleProfile(text)) : [],
  };
}
