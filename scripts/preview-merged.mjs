import http from "node:http";
import { createHash, randomBytes } from "node:crypto";
import { mkdir, open, readdir, readFile as fsReadFile, realpath, stat, writeFile as fsWriteFile } from "node:fs/promises";
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { findVariable, replaceModelValue } from "../api/admin.js";

// Local preview server for the merged TakiyuHane blog (/) + Admin Studio (/admin/).
// Seeds its in-memory virtual repository from local shirones/ and public/ files on startup.
// Never reads .env, never sends GitHub requests, and never writes to disk unless --write-local is explicitly passed.
const { values: options } = parseArgs({
  options: {
    port: { type: "string" },
    login: { type: "boolean" },
    "write-local": { type: "boolean" },
    help: { type: "boolean" },
  },
});

if (options.help) {
  console.log(
    "Usage: node scripts/preview-merged.mjs [--port=4321] [--login] [--write-local]\n" +
      "  --port=4321    Port to listen on (default 4321; 0 picks a free port)\n" +
      "  --login        Start unauthenticated (demo password: demo)\n" +
      "  --write-local  Persist allowed file writes to local working copy (off by default)\n",
  );
  process.exit(0);
}

const requestedPort = options.port ?? process.env.PORT ?? "4321";
if (!/^\d+$/.test(requestedPort) || Number(requestedPort) > 65535) {
  throw new Error("PORT / --port must be an integer between 0 and 65535.");
}

const projectRoot = await realpath(fileURLToPath(new URL("../", import.meta.url)));
const distRoot = await realpath(resolve(projectRoot, "dist"));
const repo = { owner: "Takiyu0928", repo: "TakiyuHane", branch: "main" };
const demo = { demo: !options["write-local"], repo, assetBase: "/__preview/" };
const ALLOWED = [
  "shirones/content/",
  "shirones/config/",
  "shirones/settings/",
  "shirones/assets/",
  "public/images/",
  "public/assets/",
  "public/pio/",
];
const files = new Map();
const sessionToken = randomBytes(24).toString("hex");
const maxBody = 6_000_000;
const maxStorage = 128 * 1024 * 1024;
let storageBytes = 0;

const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".flac": "audio/flac",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".pdf": "application/pdf",
  ".wasm": "application/wasm",
  ".moc3": "application/octet-stream",
};

function fail(status, message) {
  const error = new Error(message);
  error.status = status;
  throw error;
}

function putFile(relPath, content) {
  const data = Buffer.isBuffer(content) ? content : Buffer.from(content, "utf8");
  const nextSize = storageBytes - (files.get(relPath)?.data.length || 0) + data.length;
  if (nextSize > maxStorage) fail(413, "演示数据已达内存上限，请重启预览服务器重置。");
  const sha = createHash("sha1").update(`blob ${data.length}\0`).update(data).digest("hex");
  const file = { path: relPath, sha, data };
  files.set(relPath, file);
  storageBytes = nextSize;
  return file;
}

async function seedDirectory(relDir) {
  const absDir = resolve(projectRoot, relDir);
  let entries;
  try {
    entries = await readdir(absDir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entry of entries) {
    if (entry.name.startsWith(".")) continue;
    const nextRel = `${relDir}/${entry.name}`.replace(/\/+/g, "/");
    if (entry.isDirectory()) {
      await seedDirectory(nextRel);
    } else if (entry.isFile()) {
      const absFile = resolve(projectRoot, nextRel);
      const info = await stat(absFile);
      if (info.size > 10 * 1024 * 1024) continue;
      putFile(nextRel, await fsReadFile(absFile));
    }
  }
}

for (const prefix of ALLOWED) {
  await seedDirectory(prefix.replace(/\/$/, ""));
}

function pathSegments(p) {
  if (typeof p !== "string" || !p || p.length > 2048 || /[\\\x00-\x1f\x7f:<>"|?*]/.test(p)) {
    fail(403, "不允许访问该路径。");
  }
  const segments = p.split("/");
  if (segments.some((part) => !part || part.startsWith(".") || /[. ]$/.test(part) || /^(con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(part))) {
    fail(403, "不允许访问该路径。");
  }
  return segments;
}

function repoPath(p) {
  pathSegments(p);
  if (!ALLOWED.some((prefix) => p.startsWith(prefix))) fail(403, "不允许访问该仓库路径。");
  return p;
}

function getFile(p) {
  const file = files.get(repoPath(p));
  if (!file) fail(404, "文件不存在。");
  return file;
}

function describe(file) {
  return { path: file.path, sha: file.sha, size: file.data.length };
}

function readFileEntry(file) {
  return { ...describe(file), content: file.data.toString("utf8") };
}

function checkSha(p, sha, required = true) {
  const current = files.get(p);
  if ((current && (required || sha) && sha !== current.sha) || (!current && sha)) {
    fail(409, "文件已经更新或 SHA 不匹配，请刷新后再保存。");
  }
}

function send(res, status, data, contentType = "application/json; charset=utf-8", head = false) {
  const buffer = Buffer.isBuffer(data) ? data : Buffer.from(typeof data === "string" ? data : JSON.stringify(data));
  res.writeHead(status, { "Content-Type": contentType, "Content-Length": buffer.length });
  res.end(head ? undefined : buffer);
}

async function readBody(req) {
  if (String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase() !== "application/json") {
    fail(415, "请使用 application/json。");
  }
  if (Number(req.headers["content-length"]) > maxBody) {
    req.resume();
    fail(413, "请求内容超过 6 MB。");
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= maxBody) chunks.push(chunk);
  }
  if (size > maxBody) fail(413, "请求内容超过 6 MB。");
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    fail(400, "JSON 请求格式无效。");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) fail(400, "请求体必须是 JSON 对象。");
  return body;
}

function cookieName() {
  return `takiyuhane_preview_${server.address().port}`;
}

function authenticated(req) {
  const value = String(req.headers.cookie || "")
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName()}=`))
    ?.slice(cookieName().length + 1);
  return value === undefined ? !options.login : value === sessionToken;
}

function setSession(res, value) {
  res.setHeader("Set-Cookie", `${cookieName()}=${value}; Path=/; HttpOnly; SameSite=Strict`);
}

async function persistIfEnabled(relPath, content) {
  if (!options["write-local"]) return;
  const absTarget = resolve(projectRoot, relPath);
  const relCheck = relative(projectRoot, absTarget);
  if (!relCheck || relCheck.startsWith("..") || isAbsolute(relCheck)) fail(403, "路径越界。");
  await mkdir(dirname(absTarget), { recursive: true });
  await fsWriteFile(absTarget, content);
}

async function admin(req, res) {
  if (req.method === "OPTIONS") {
    res.writeHead(204, { Allow: "POST, OPTIONS" });
    return res.end();
  }
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    fail(405, "仅支持 POST 请求。");
  }
  const body = await readBody(req);
  if (body.action === "session") {
    const active = authenticated(req);
    return send(res, active ? 200 : 401, {
      ...demo,
      authenticated: active,
      localNoAuth: !options.login,
      ...(active ? {} : { error: "请使用演示密码 demo 登录。" }),
    });
  }
  if (body.action === "login") {
    if (body.password !== "demo") fail(401, "演示密码是 demo。");
    setSession(res, sessionToken);
    return send(res, 200, { ...demo, ok: true });
  }
  if (body.action === "logout") {
    setSession(res, "logged-out");
    return send(res, 200, { ok: true, ...demo });
  }
  if (!authenticated(req)) fail(401, "未登录或演示会话已退出，请先登录。");

  if (body.action === "tree") {
    return send(res, 200, {
      ...demo,
      files: [...files.values()].map(describe).sort((a, b) => a.path.localeCompare(b.path, "zh-CN")),
    });
  }
  if (body.action === "file.read") return send(res, 200, readFileEntry(getFile(body.path)));
  if (body.action === "model.read") {
    const file = getFile(body.path);
    const parsed = findVariable(file.data.toString("utf8"), body.variable);
    return send(res, 200, { ...readFileEntry(file), variable: body.variable, value: parsed.value });
  }
  if (["file.write", "file.upload", "file.delete", "model.write"].includes(body.action)) {
    const p = repoPath(body.path);
    checkSha(p, body.sha, body.action !== "model.write");
    if (body.action === "file.delete") {
      const file = getFile(p);
      if (!body.sha) fail(409, "删除文件缺少 SHA。");
      storageBytes -= file.data.length;
      files.delete(p);
      return send(res, 200, { ok: true, ...demo, result: { content: null } });
    }
    let content;
    if (body.action === "model.write") {
      const file = getFile(p);
      content = replaceModelValue(file.data.toString("utf8"), body.variable, body.value);
    } else if (body.action === "file.upload") {
      if (typeof body.base64 !== "string") fail(400, "上传文件编码无效。");
      const encoded = body.base64.replace(/[\r\n]/g, "");
      if (!encoded || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
        fail(400, "上传文件编码无效。");
      }
      content = Buffer.from(encoded, "base64");
    } else {
      content = body.content ?? "";
      if (typeof content !== "string") fail(400, "文件内容必须是字符串。");
    }
    await persistIfEnabled(p, content);
    return send(res, 200, { ok: true, ...demo, result: { content: describe(putFile(p, content)) } });
  }
  fail(400, "未知操作。");
}

function insideDist(absPath) {
  const local = relative(distRoot, absPath);
  return local && local !== ".." && !local.startsWith(`..${sep}`) && !isAbsolute(local);
}

async function serveStatic(req, res, pathname) {
  if (!["GET", "HEAD"].includes(req.method)) {
    res.setHeader("Allow", "GET, HEAD");
    fail(405, "静态文件仅支持 GET / HEAD。");
  }
  const head = req.method === "HEAD";
  if (pathname.startsWith(demo.assetBase)) {
    const rel = pathname.slice(demo.assetBase.length);
    const file = getFile(rel);
    return send(res, 200, file.data, mime[extname(rel).toLowerCase()] || "application/octet-stream", head);
  }
  let cleanRel = pathname === "/" ? "index.html" : pathname.slice(1);
  if (cleanRel.endsWith("/")) cleanRel += "index.html";
  const parts = pathSegments(cleanRel);
  const candidates = [resolve(distRoot, ...parts), resolve(distRoot, ...parts, "index.html")];
  for (const candidate of candidates) {
    let handle;
    try {
      const real = await realpath(candidate);
      if (!insideDist(real)) fail(403, "不允许访问静态目录以外的文件。");
      handle = await open(real, "r");
      if (!(await handle.stat()).isFile()) continue;
      return send(res, 200, await handle.readFile(), mime[extname(real).toLowerCase()] || "application/octet-stream", head);
    } catch (error) {
      if (["ENOENT", "ENOTDIR", "EISDIR"].includes(error.code)) continue;
      if (["EACCES", "EPERM", "ELOOP"].includes(error.code)) fail(403, "不允许访问该文件。");
      throw error;
    } finally {
      await handle?.close();
    }
  }
  fail(404, "页面或资源不存在。");
}

const server = http.createServer({ requestTimeout: 15_000, headersTimeout: 10_000, keepAliveTimeout: 1_000 }, async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("Referrer-Policy", "no-referrer");
  try {
    const port = server.address().port;
    const hosts = [`127.0.0.1:${port}`, `localhost:${port}`];
    if (!hosts.includes(req.headers.host)) fail(421, "预览服务器仅接受本机 Host。");
    if ((req.headers.origin && !hosts.some((host) => req.headers.origin === `http://${host}`)) || req.headers["sec-fetch-site"] === "cross-site") {
      fail(403, "不允许跨站访问本地预览。");
    }
    const rawPath = (req.url || "/").split("?")[0];
    let pathname;
    try {
      pathname = decodeURIComponent(rawPath);
    } catch {
      fail(400, "URL 编码无效。");
    }
    if (!pathname.startsWith("/") || pathname.startsWith("//")) fail(400, "URL 路径无效。");
    if (pathname === "/api/admin") await admin(req, res);
    else await serveStatic(req, res, pathname);
  } catch (error) {
    if (!res.headersSent && !res.destroyed) {
      send(res, error.status || 500, { error: error.status ? error.message : "本地预览请求失败。" }, undefined, req.method === "HEAD");
    } else if (!res.writableEnded) {
      res.end();
    }
  }
});

server.listen(Number(requestedPort), "127.0.0.1", () => {
  const port = server.address().port;
  console.log(`TakiyuHane merged preview:`);
  console.log(`  Blog:  http://127.0.0.1:${port}/`);
  console.log(`  Admin: http://127.0.0.1:${port}/admin/`);
  console.log(`  Mode:  ${options["write-local"] ? "LOCAL WRITE" : "IN-MEMORY DEMO"} | ${files.size} files | Login: ${options.login ? "required (password: demo)" : "automatic"}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    server.close();
    server.closeIdleConnections();
  });
}
