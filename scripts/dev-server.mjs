/**
 * Local preview with a working form:   npm run dev   →   http://localhost:8888
 *
 * Serves the site from /public, routes POST /api/inquire to the real Netlify
 * function, and — unless you set FORMSPREE_ENDPOINT — sends inquiries to a
 * pretend Formspree that just prints them here, so nothing is emailed.
 *
 *   FORMSPREE_ENDPOINT=https://formspree.io/f/xxxx npm run dev   send real test emails
 *   MOCK_FORMSPREE=fail npm run dev                               practise the "not sent" state
 */
import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize as normPath, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("../public", import.meta.url)));
const PORT = Number(process.env.PORT || 8888);
const TYPES = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".json": "application/json", ".xml": "application/xml",
};

if (!process.env.FORMSPREE_ENDPOINT) {
  process.env.FORMSPREE_ENDPOINT = `http://localhost:${PORT}/__mock-formspree/f/devform`;
}
const { default: inquire } = await import("../netlify/functions/inquire.mjs");

async function readBody(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return Buffer.concat(chunks);
}

async function serveStatic(req, res) {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  let path = decodeURIComponent(url.pathname);
  let file = normPath(join(root, path));
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  const candidates = [file, join(file, "index.html"), file + ".html"];
  for (const f of candidates) {
    try {
      const s = await stat(f);
      if (s.isFile()) {
        res.writeHead(200, { "Content-Type": TYPES[extname(f).toLowerCase()] || "application/octet-stream", "Cache-Control": "no-store" });
        res.end(await readFile(f));
        return;
      }
    } catch { /* try next */ }
  }
  try {
    res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    res.end(await readFile(join(root, "404.html")));
  } catch { res.end("Not found"); }
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${PORT}`);

    if (url.pathname.startsWith("/__mock-formspree/")) {
      const body = (await readBody(req)).toString("utf8");
      if (process.env.MOCK_FORMSPREE === "fail") {
        console.log("\n[pretend Formspree] refusing this one (MOCK_FORMSPREE=fail)");
        res.writeHead(500, { "Content-Type": "application/json" }).end(JSON.stringify({ error: "Simulated failure" }));
        return;
      }
      console.log("\n[pretend Formspree] inquiry received — in production this is saved and emailed:\n", JSON.parse(body));
      res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ ok: true, next: "/thanks" }));
      return;
    }

    if (url.pathname === "/api/inquire") {
      const body = req.method === "GET" || req.method === "HEAD" ? undefined : await readBody(req);
      const headers = {};
      for (const h of ["content-type", "accept", "user-agent", "origin", "referer"]) if (req.headers[h]) headers[h] = req.headers[h];
      const request = new Request(url, { method: req.method, headers, body });
      const response = await inquire(request);
      res.writeHead(response.status, Object.fromEntries(response.headers));
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }

    await serveStatic(req, res);
  } catch (err) {
    console.error(err);
    res.writeHead(500).end("Server error");
  }
});

server.listen(PORT, () => {
  console.log(`Silken Hour preview: http://localhost:${PORT}`);
  console.log(process.env.FORMSPREE_ENDPOINT.includes("__mock-formspree")
    ? "Inquiries go to a pretend Formspree and are printed here (nothing is emailed)."
    : `Inquiries go to ${process.env.FORMSPREE_ENDPOINT}`);
});
