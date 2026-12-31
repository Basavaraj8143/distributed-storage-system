const BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8080").replace(/\/$/, "");
const USE_MOCK_API = String(import.meta.env.VITE_USE_MOCK_API || "false").toLowerCase() === "true";

const ENDPOINTS = {
  upload: import.meta.env.VITE_API_UPLOAD_PATH || "/upload",
  download: import.meta.env.VITE_API_DOWNLOAD_PATH || "/download",
  files: import.meta.env.VITE_API_FILES_PATH || "/files",
  nodeStatus: import.meta.env.VITE_API_NODE_STATUS_PATH || "/nodes/status",
  systemHealth: import.meta.env.VITE_API_SYSTEM_HEALTH_PATH || "/system/health",
  logs: import.meta.env.VITE_API_LOGS_PATH || "/logs",
  masterLogs: import.meta.env.VITE_API_MASTER_LOGS_PATH || "/logs/master"
};

const MOCK_DELAY_MS = Number(import.meta.env.VITE_MOCK_DELAY_MS || 250);

// ---- Authentication ----
// The master uses HTTP Basic. The login header is kept in sessionStorage, so a page refresh keeps
// you signed in but closing the tab signs you out. It is not in localStorage, so it does not
// outlive the tab. Trade-off: any script running on the page could read it (XSS); a short-lived
// token (phase 3) is the proper fix.
const SESSION_ENDED_MESSAGE = "Your sign-in is no longer valid. Please sign in again.";
const AUTH_STORAGE_KEY = "byteharvest.auth";

function loadStoredAuth() {
  try {
    return sessionStorage.getItem(AUTH_STORAGE_KEY);
  } catch {
    return null; // storage blocked (private mode, browser settings): just stay signed out after a refresh
  }
}

function storeAuth(header) {
  try {
    if (header) sessionStorage.setItem(AUTH_STORAGE_KEY, header);
    else sessionStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // Ignore: the in-memory copy below still works for this page load.
  }
}

let authHeader = loadStoredAuth();
let unauthorizedHandler = null;

function toBase64(text) {
  // btoa only accepts Latin-1, so encode as UTF-8 bytes first (a password may contain any character).
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary);
}

function basicHeader(username, password) {
  return `Basic ${toBase64(`${username}:${password}`)}`;
}

export function isAuthenticated() {
  return authHeader !== null;
}

export function clearCredentials() {
  authHeader = null;
  storeAuth(null);
}

// The app registers a function here that shows the login page again.
export function setUnauthorizedHandler(handler) {
  unauthorizedHandler = handler;
}

function handleUnauthorized() {
  clearCredentials();
  unauthorizedHandler?.();
}

// Checks the credentials against the master and keeps them (for this tab) only if they are accepted.
export async function login(username, password) {
  if (!username || !password) throw createError("Username and password are required.", 400);

  if (USE_MOCK_API) {
    authHeader = basicHeader(username, password);
    storeAuth(authHeader);
    return;
  }

  let response;
  try {
    response = await fetch(`${BASE_URL}${ENDPOINTS.systemHealth}`, {
      headers: { Authorization: basicHeader(username, password) }
    });
  } catch {
    throw createError("Could not reach the master service. Check that it is running.", 0);
  }

  if (response.status === 401) throw createError("Wrong username or password.", 401);
  if (!response.ok) throw await parseError(response);
  authHeader = basicHeader(username, password);
  storeAuth(authHeader);
}

// Every request to the master goes through here so the login header is never forgotten.
async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (authHeader) headers.set("Authorization", authHeader);

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, { ...options, headers });
  } catch {
    throw createError("Could not reach the master service. Check that it is running.", 0);
  }
  if (response.status === 401) {
    handleUnauthorized();
    throw createError(SESSION_ENDED_MESSAGE, 401);
  }
  return response;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

// The master returns JSON errors like { status, error, message, path }; show just the message.
function extractErrorMessage(text) {
  let message = text;
  try {
    const parsed = JSON.parse(text);
    if (parsed && typeof parsed.message === "string" && parsed.message) {
      message = parsed.message;
    }
  } catch {
    // Not JSON (plain text or empty): keep the raw text.
  }
  return message;
}

async function parseError(response) {
  let text = "";
  try {
    text = await response.text();
  } catch {
    text = "";
  }

  return createError(extractErrorMessage(text) || `Request failed (${response.status})`, response.status);
}

async function requestJson(path, options = {}) {
  const response = await apiFetch(path, options);
  if (!response.ok) throw await parseError(response);
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    return response.json();
  }

  const text = await response.text();
  return text;
}

async function requestBlob(path, options = {}) {
  const response = await apiFetch(path, options);
  if (!response.ok) throw await parseError(response);
  const blob = await response.blob();
  const contentDisposition = response.headers.get("content-disposition") || "";
  const contentType = response.headers.get("content-type") || "";
  return {
    blob,
    contentDisposition,
    contentType
  };
}

async function requestText(path, options = {}) {
  const response = await apiFetch(path, options);
  if (!response.ok) throw await parseError(response);
  return response.text();
}

function normalizeUploadResponse(raw) {
  if (!raw) throw createError("Upload response is empty");

  if (typeof raw === "string") return { fileId: raw };

  if (typeof raw.fileId === "string" && raw.fileId) return { fileId: raw.fileId };

  throw createError("Upload response does not contain fileId");
}

const mockData = {
  upload: { fileId: "mock-file-001" },
  files: [
    { fileId: "123e4567-e89b-12d3-a456-426614174000", filename: "report.pdf", chunkCount: 3, minReplicas: 2, targetReplicas: 2 },
    { fileId: "123e4567-e89b-12d3-a456-426614174001", filename: "notes.txt", chunkCount: 1, minReplicas: 1, targetReplicas: 2 }
  ],
  nodeStatus: [
    { nodeId: "node-1", status: "ACTIVE", lastHeartbeat: Date.now(), nodeUrl: "http://localhost:5001" },
    { nodeId: "node-2", status: "ACTIVE", lastHeartbeat: Date.now(), nodeUrl: "http://localhost:5002" },
    { nodeId: "node-3", status: "FAILED", lastHeartbeat: Date.now() - 30000, nodeUrl: "http://localhost:5003" },
    { nodeId: "node-4", status: "ACTIVE", lastHeartbeat: Date.now(), nodeUrl: "http://localhost:5004" },
    { nodeId: "node-5", status: "STALE", lastHeartbeat: Date.now() - 20000, nodeUrl: "http://localhost:5005" }
  ],
  systemHealth: {
    status: "DEGRADED",
    activeNodes: 2,
    staleNodes: 1,
    failedNodes: 1
  }
};

// Uses XMLHttpRequest instead of fetch because fetch cannot report upload progress.
// onProgress(percent) is called with 0-100 as the bytes are sent to the master.
export async function uploadFile(file, onProgress) {
  if (!file) throw createError("File is required for upload");

  if (USE_MOCK_API) {
    onProgress?.(0);
    await sleep(MOCK_DELAY_MS);
    onProgress?.(100);
    return mockData.upload;
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${BASE_URL}${ENDPOINTS.upload}`);
    if (authHeader) xhr.setRequestHeader("Authorization", authHeader);

    xhr.upload.onprogress = (event) => {
      if (onProgress && event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      const text = xhr.responseText || "";
      if (xhr.status === 401) {
        handleUnauthorized();
        reject(createError(SESSION_ENDED_MESSAGE, 401));
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(createError(extractErrorMessage(text) || `Request failed (${xhr.status})`, xhr.status));
        return;
      }

      let raw = text;
      try {
        raw = JSON.parse(text);
      } catch {
        // Plain-text response: normalizeUploadResponse accepts a bare fileId string.
      }

      try {
        resolve(normalizeUploadResponse(raw));
      } catch (err) {
        reject(err);
      }
    };

    xhr.onerror = () => reject(createError("Could not reach the master service. Check that it is running.", 0));
    xhr.onabort = () => reject(createError("Upload was cancelled.", 0));

    const formData = new FormData();
    formData.append("file", file);
    xhr.send(formData);
  });
}

export async function downloadFile(fileId) {
  if (!fileId) throw createError("fileId is required for download");

  if (USE_MOCK_API) {
    await sleep(MOCK_DELAY_MS);
    return {
      blob: new Blob([`Mock file content for ${fileId}`], { type: "text/plain" }),
      contentDisposition: `attachment; filename="${fileId}.txt"`,
      contentType: "text/plain"
    };
  }

  return requestBlob(`${ENDPOINTS.download}/${encodeURIComponent(fileId)}`);
}

export async function listFiles() {
  if (USE_MOCK_API) {
    await sleep(MOCK_DELAY_MS);
    return mockData.files;
  }

  const raw = await requestJson(ENDPOINTS.files);
  return Array.isArray(raw) ? raw : [];
}

export async function getFileDetails(fileId) {
  if (!fileId) throw createError("fileId is required");

  if (USE_MOCK_API) {
    await sleep(MOCK_DELAY_MS);
    const summary = mockData.files.find((item) => item.fileId === fileId) || mockData.files[0];
    return {
      ...summary,
      chunks: Array.from({ length: summary.chunkCount }, (_, index) => ({
        chunkId: `mock-chunk-${index}`,
        chunkIndex: index,
        checksum: "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
        nodeUrls: ["http://localhost:5001", "http://localhost:5002"].slice(0, summary.minReplicas)
      }))
    };
  }

  return requestJson(`${ENDPOINTS.files}/${encodeURIComponent(fileId)}`);
}

export async function deleteFile(fileId) {
  if (!fileId) throw createError("fileId is required for delete");

  if (USE_MOCK_API) {
    await sleep(MOCK_DELAY_MS);
    mockData.files = mockData.files.filter((item) => item.fileId !== fileId);
    return;
  }

  await requestText(`${ENDPOINTS.files}/${encodeURIComponent(fileId)}`, { method: "DELETE" });
}

export async function getNodeStatus() {
  if (USE_MOCK_API) {
    await sleep(MOCK_DELAY_MS);
    return mockData.nodeStatus;
  }

  return requestJson(ENDPOINTS.nodeStatus);
}

export async function getSystemHealth() {
  if (USE_MOCK_API) {
    await sleep(MOCK_DELAY_MS);
    return mockData.systemHealth;
  }

  return requestJson(ENDPOINTS.systemHealth);
}

export async function getLogs(level = "ALL", limit = 100) {
  if (USE_MOCK_API) {
    await sleep(MOCK_DELAY_MS);
    return [
      { timestamp: new Date().toISOString(), level: "INFO", component: "UPLOAD", message: "Upload complete fileId=mock-file-001 chunks=1" },
      { timestamp: new Date().toISOString(), level: "WARN", component: "HEARTBEAT", message: "Node FAILED: node-3" }
    ];
  }

  const params = new URLSearchParams({
    level,
    limit: String(limit)
  });
  return requestJson(`${ENDPOINTS.logs}?${params.toString()}`);
}

export async function getMasterLogs(lines = 500) {
  if (USE_MOCK_API) {
    await sleep(MOCK_DELAY_MS);
    return [
      "2026-07-28T09:00:00.000+05:30  INFO 12345 --- [master-service] Started MasterServiceApplication",
      "2026-07-28T09:00:05.000+05:30  INFO 12345 --- [master-service] Heartbeat received from node-1 (http://localhost:5001)",
      "2026-07-28T09:00:10.000+05:30  WARN 12345 --- [master-service] Node FAILED: node-3"
    ].join("\n");
  }

  const params = new URLSearchParams({
    lines: String(lines)
  });
  return requestText(`${ENDPOINTS.masterLogs}?${params.toString()}`);
}

export async function simulateNodeOffline(nodeId) {
  if (USE_MOCK_API) {
    await sleep(MOCK_DELAY_MS);
    return;
  }
  const path = BASE_URL.endsWith("/api")
    ? `/simulation/nodes/${encodeURIComponent(nodeId)}/offline`
    : `/api/simulation/nodes/${encodeURIComponent(nodeId)}/offline`;
  return requestText(path, { method: "POST" });
}

export async function simulateNodeOnline(nodeId) {
  if (USE_MOCK_API) {
    await sleep(MOCK_DELAY_MS);
    return;
  }
  const path = BASE_URL.endsWith("/api")
    ? `/simulation/nodes/${encodeURIComponent(nodeId)}/online`
    : `/api/simulation/nodes/${encodeURIComponent(nodeId)}/online`;
  return requestText(path, { method: "POST" });
}

export const apiConfig = {
  baseUrl: BASE_URL,
  useMockApi: USE_MOCK_API,
  endpoints: ENDPOINTS
};
