import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 8000);
const STATIC_ROOT = __dirname;

const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

function getHeaders(contentType) {
  return {
    "Content-Type": contentType,
    "Cache-Control": "no-store",
    "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
    "Referrer-Policy": "no-referrer-when-downgrade",
  };
}

function resolvePath(requestPath) {
  return path.resolve(STATIC_ROOT, `.${requestPath}`);
}

async function sendFile(filePath, response) {
  const content = await readFile(filePath);
  const contentType = MIME_TYPES[path.extname(filePath)] || "application/octet-stream";

  response.writeHead(200, getHeaders(contentType));
  response.end(content);
}

async function serveRequest(url, response) {
  const pathname = url.pathname === "/" ? "/index.html" : url.pathname;
  let filePath = resolvePath(pathname);

  if (!filePath.startsWith(STATIC_ROOT)) {
    response.writeHead(403, getHeaders("text/plain; charset=utf-8"));
    response.end("Forbidden");
    return;
  }

  try {
    const fileStats = await stat(filePath);

    if (!fileStats.isFile()) {
      throw new Error("Not a regular file");
    }

    await sendFile(filePath, response);
    return;
  } catch (error) {
    if (path.extname(filePath) !== "") {
      response.writeHead(404, getHeaders("text/plain; charset=utf-8"));
      response.end("Not found");
      return;
    }
  }

  filePath = path.join(STATIC_ROOT, "index.html");
  await sendFile(filePath, response);
}

const server = http.createServer(async (request, response) => {
  const method = request.method || "GET";

  if (method !== "GET" && method !== "HEAD") {
    response.writeHead(405, getHeaders("text/plain; charset=utf-8"));
    response.end("Method not allowed");
    return;
  }

  try {
    const url = new URL(request.url || "/", `http://localhost:${PORT}`);
    await serveRequest(url, response);
  } catch (error) {
    response.writeHead(500, getHeaders("text/plain; charset=utf-8"));
    response.end("Unexpected server error");
  }
});

server.listen(PORT, () => {
  console.log(`Ghostwriter is running at http://localhost:${PORT}`);
});
