import crypto from "node:crypto";
import ts from "typescript";
import { validateManagedSettings } from "../lib/managed-settings.js";

const COOKIE = "takiyu_admin_v2";
const SESSION_AGE = 60 * 60 * 12;
const MUTATIONS = new Set(["file.write", "file.upload", "file.delete", "model.write"]);
const ALLOWED = [
  "shirones/content/",
  "shirones/config/",
  "shirones/settings/",
  "shirones/assets/",
  "public/images/",
  "public/assets/",
  "public/pio/",
];
let installationCache = null;

function json(res, status, data) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 6_000_000) throw new Error("请求内容超过 6 MB，请压缩图片后重试。");
  }
  return raw ? JSON.parse(raw) : {};
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

function secret() {
  return process.env.SESSION_SECRET || process.env.ADMIN_PASSWORD || "";
}

function sign(value) {
  return crypto.createHmac("sha256", secret()).update(value).digest("base64url");
}

function cookieMap(req) {
  return Object.fromEntries(
    String(req.headers.cookie || "")
      .split(";")
      .map((v) => v.trim())
      .filter(Boolean)
      .map((v) => {
        const at = v.indexOf("=");
        return [v.slice(0, at), decodeURIComponent(v.slice(at + 1))];
      }),
  );
}

function localNoAuth(req) {
  if (process.env.VERCEL || process.env.VERCEL_ENV) return false;
  if (process.env.LOCAL_NO_AUTH !== "1") return false;
  const host = String(req.headers.host || "").toLowerCase().split(":")[0];
  return host === "127.0.0.1" || host === "localhost" || host === "[::1]";
}

function authenticated(req) {
  if (localNoAuth(req)) return true;
  if (!secret()) return false;
  const token = cookieMap(req)[COOKIE];
  if (!token) return false;
  const [issued, nonce, signature] = token.split(".");
  if (!issued || !nonce || !signature || !safeEqual(signature, sign(`${issued}.${nonce}`))) return false;
  return Date.now() - Number(issued) < SESSION_AGE * 1000;
}

function setSession(req, res) {
  const issued = String(Date.now());
  const nonce = crypto.randomBytes(18).toString("base64url");
  const value = `${issued}.${nonce}.${sign(`${issued}.${nonce}`)}`;
  const forwarded = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim();
  const secure = forwarded === "https" || String(req.headers.host || "").includes("vercel.app");
  res.setHeader(
    "Set-Cookie",
    `${COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; ${secure ? "Secure; " : ""}SameSite=Lax; Max-Age=${SESSION_AGE}`,
  );
}

function clearSession(res) {
  res.setHeader("Set-Cookie", `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
}

function repoInfo() {
  return {
    owner: process.env.GITHUB_OWNER || "Takiyu0928",
    repo: process.env.GITHUB_REPO || "TakiyuHane",
    branch: process.env.GITHUB_BRANCH?.trim() || "main",
  };
}

function canWriteInDeployment() {
  if (process.env.VERCEL_ENV === "production" || (!process.env.VERCEL && !process.env.VERCEL_ENV)) return true;
  const branch = process.env.GITHUB_BRANCH?.trim();
  const deploymentBranch = process.env.VERCEL_GIT_COMMIT_REF;
  return Boolean(branch && branch !== "main" && branch !== "master" && (!deploymentBranch || deploymentBranch === branch));
}

function b64url(value) {
  return Buffer.from(value).toString("base64url");
}

async function githubToken() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  const appId = process.env.GITHUB_APP_ID;
  const installationId = process.env.GITHUB_INSTALLATION_ID;
  const privateKey = process.env.GITHUB_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!appId || !installationId || !privateKey) {
    if (process.env.LOCAL_PUBLIC_READ === "1") return null;
    throw new Error("未配置 GitHub Token 或 GitHub App 凭证。");
  }
  if (installationCache && installationCache.expires > Date.now() + 60_000) return installationCache.token;
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = b64url(JSON.stringify({ iat: now - 30, exp: now + 540, iss: appId }));
  const input = `${header}.${payload}`;
  const signature = crypto.sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url");
  const response = await fetch(`https://api.github.com/app/installations/${installationId}/access_tokens`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${input}.${signature}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "GitHub App 获取访问令牌失败。");
  installationCache = { token: data.token, expires: new Date(data.expires_at).getTime() };
  return data.token;
}

async function github(path, options = {}) {
  const token = await githubToken();
  const method = String(options.method || "GET").toUpperCase();
  if (!token && method !== "GET") {
    throw new Error("当前为只读模式；保存、上传或删除前请在环境变量中配置 GITHUB_TOKEN。");
  }
  const response = await fetch(`https://api.github.com${path}`, {
    ...options,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "takiyuhane-admin",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  const text = await response.text();
  const data = text ? JSON.parse(text) : {};
  if (!response.ok) throw new Error(data.message || `GitHub API 错误 (${response.status})`);
  return data;
}

function checkPath(path) {
  if (typeof path !== "string" || !path || path.length > 2048) throw new Error("文件路径无效。");
  if (path.includes("..") || path.includes("\\") || path.startsWith("/") || /[\x00-\x1f\x7f:<>"|?*]/.test(path)) {
    throw new Error("文件路径包含非法字符。");
  }
  const parts = path.split("/");
  if (parts.some((p) => !p || p.startsWith("."))) throw new Error("不允许访问隐藏或无效路径。");
  if (!ALLOWED.some((prefix) => path.startsWith(prefix))) throw new Error("不允许访问该仓库路径。");
  return path;
}

function encodePath(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}

async function tree() {
  const { owner, repo, branch } = repoInfo();
  const ref = await github(`/repos/${owner}/${repo}/git/ref/heads/${encodeURIComponent(branch)}`);
  const commit = await github(`/repos/${owner}/${repo}/git/commits/${ref.object.sha}`);
  const result = await github(`/repos/${owner}/${repo}/git/trees/${commit.tree.sha}?recursive=1`);
  return (result.tree || [])
    .filter((item) => item.type === "blob" && ALLOWED.some((prefix) => item.path.startsWith(prefix)))
    .map((item) => ({ path: item.path, sha: item.sha, size: item.size }));
}

async function getFile(path) {
  const clean = checkPath(path);
  const { owner, repo, branch } = repoInfo();
  const data = await github(`/repos/${owner}/${repo}/contents/${encodePath(clean)}?ref=${encodeURIComponent(branch)}`);
  return {
    path: clean,
    sha: data.sha,
    size: data.size,
    content: Buffer.from(data.content || "", "base64").toString("utf8"),
  };
}

async function writeBase64File(path, base64, sha, message) {
  const clean = checkPath(path);
  const { owner, repo, branch } = repoInfo();
  const body = { message: message || `admin: update ${clean}`, content: base64, branch };
  if (sha) body.sha = sha;
  return github(`/repos/${owner}/${repo}/contents/${encodePath(clean)}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

async function writeFile(path, content, sha, message) {
  return writeBase64File(path, Buffer.from(content, "utf8").toString("base64"), sha, message);
}

async function deleteFile(path, sha, message) {
  const clean = checkPath(path);
  const { owner, repo, branch } = repoInfo();
  return github(`/repos/${owner}/${repo}/contents/${encodePath(clean)}`, {
    method: "DELETE",
    body: JSON.stringify({ message: message || `admin: delete ${clean}`, sha, branch }),
  });
}

function collectStringConsts(source) {
  const env = new Map();
  for (const stmt of source.statements) {
    if (!ts.isVariableStatement(stmt)) continue;
    for (const decl of stmt.declarationList.declarations) {
      if (ts.isIdentifier(decl.name) && decl.initializer && ts.isStringLiteralLike(decl.initializer)) {
        env.set(decl.name.text, decl.initializer.text);
      }
    }
  }
  return env;
}

function unwrapExpression(node) {
  let cur = node;
  while (cur) {
    if (ts.isParenthesizedExpression(cur) || ts.isAsExpression(cur) || ts.isSatisfiesExpression(cur)) {
      cur = cur.expression;
      continue;
    }
    if (
      ts.isCallExpression(cur) &&
      ts.isIdentifier(cur.expression) &&
      cur.expression.text === "withUserConfig" &&
      cur.arguments.length >= 2
    ) {
      cur = cur.arguments[1];
      continue;
    }
    break;
  }
  return cur;
}

function nodeValue(rawNode, source, constEnv) {
  const node = unwrapExpression(rawNode);
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isTemplateExpression(node)) {
    let text = node.head.text;
    for (const span of node.templateSpans) {
      const resolved = nodeValue(span.expression, source, constEnv);
      if (typeof resolved !== "string" && typeof resolved !== "number") {
        return { __raw: node.getText(source) };
      }
      text += String(resolved) + span.literal.text;
    }
    return text;
  }
  if (ts.isIdentifier(node) && constEnv.has(node.text)) return constEnv.get(node.text);
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken && ts.isNumericLiteral(node.operand)) {
    return -Number(node.operand.text);
  }
  if (node.kind === ts.SyntaxKind.TrueKeyword) return true;
  if (node.kind === ts.SyntaxKind.FalseKeyword) return false;
  if (node.kind === ts.SyntaxKind.NullKeyword) return null;
  if (ts.isArrayLiteralExpression(node)) return node.elements.map((item) => nodeValue(item, source, constEnv));
  if (ts.isObjectLiteralExpression(node)) {
    const object = {};
    for (const prop of node.properties) {
      if (ts.isPropertyAssignment(prop)) {
        const key =
          ts.isIdentifier(prop.name) || ts.isStringLiteral(prop.name) || ts.isNumericLiteral(prop.name)
            ? prop.name.text
            : prop.name.getText(source);
        object[key] = nodeValue(prop.initializer, source, constEnv);
      } else if (ts.isShorthandPropertyAssignment(prop)) {
        object[prop.name.text] = constEnv.has(prop.name.text)
          ? constEnv.get(prop.name.text)
          : { __raw: prop.name.text };
      }
    }
    return object;
  }
  return { __raw: node.getText(source) };
}

export function findVariable(sourceText, variable) {
  const source = ts.createSourceFile("config.ts", sourceText, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const constEnv = collectStringConsts(source);
  let found = null;
  const visit = (node) => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === variable && node.initializer) {
      found = node;
    }
    if (!found) ts.forEachChild(node, visit);
  };
  visit(source);
  if (!found) throw new Error(`未在文件中找到变量 ${variable}。`);
  const target = unwrapExpression(found.initializer);
  return { source, declaration: found, target, value: nodeValue(target, source, constEnv) };
}

export function serialize(value, depth = 0) {
  const pad = "\t".repeat(depth);
  const child = "\t".repeat(depth + 1);
  if (value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).length === 1 && typeof value.__raw === "string") {
    return value.__raw;
  }
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (value === null || value === undefined) return "null";
  if (Array.isArray(value)) {
    if (!value.length) return "[]";
    return `[\n${value.map((item) => `${child}${serialize(item, depth + 1)},`).join("\n")}\n${pad}]`;
  }
  const entries = Object.entries(value);
  if (!entries.length) return "{}";
  return `{\n${entries
    .map(([key, item]) => `${child}${/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key) ? key : JSON.stringify(key)}: ${serialize(item, depth + 1)},`)
    .join("\n")}\n${pad}}`;
}

const featureModels = new Set(["contextMenuConfig", "imageBloomConfig", "umamiConfig", "llmsConfig"]);

function validateFeature(variable, value) {
  if (typeof value?.enable !== "boolean") throw new Error("请指定功能开关。");
  if (variable === "contextMenuConfig") {
    const actions = ["copySelection", "backToTop", "sharePageLink"];
    if (!Array.isArray(value.actions) || value.actions.some((item) => !actions.includes(item)) ||
        (value.enable && !value.actions.length)) throw new Error("请选择有效的右键菜单操作。");
  }
  if (variable === "imageBloomConfig") {
    const numbers = [value.blurRadius, value.opacity, value.transitionDuration];
    if (numbers.some((n) => !Number.isFinite(n) || n < 0) || value.opacity > 1) {
      throw new Error("辉光参数应为非负数，透明度范围为 0 到 1。");
    }
  }
  if (variable === "umamiConfig") {
    const { shareUrl, scriptUrl, websiteId } = value;
    for (const url of [shareUrl, scriptUrl]) {
      if (!url) continue;
      const parsed = URL.canParse(url) && new URL(url);
      if (!parsed || !["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
        throw new Error("Umami 地址必须是不含凭据的公开 HTTP(S) 地址。");
      }
    }
    if (value.enable && (!shareUrl && !scriptUrl || Boolean(scriptUrl) !== Boolean(websiteId?.trim()))) {
      throw new Error("请填写公开分享地址，或同时填写网站 ID 和采集脚本地址。");
    }
  }
  if (variable === "llmsConfig" && (typeof value.generateFull !== "boolean" ||
      !Number.isInteger(value.descriptionMaxLength) || value.descriptionMaxLength < 1)) {
    throw new Error("请检查 LLM 全文开关和摘要长度。");
  }
}

// Edit leaf values from right to left to retain inline documentation and source offsets.
function patchSettings(source, node, previous, next, depth = 0) {
  const start = node.getStart(source);
  const original = source.text.slice(start, node.end);
  if (JSON.stringify(previous) === JSON.stringify(next)) return original;
  if (!ts.isObjectLiteralExpression(node) || !next || typeof next !== "object" || Array.isArray(next)) {
    return serialize(next, depth);
  }
  const props = node.properties.filter(ts.isPropertyAssignment);
  if (Object.keys(next).some((key) => !props.some((prop) => prop.name.text === key))) {
    return serialize(next, depth);
  }
  let result = original;
  for (const prop of props.reverse()) {
    const key = prop.name.text;
    if (!Object.hasOwn(next, key)) continue;
    const field = prop.initializer;
    const content = patchSettings(source, field, previous[key], next[key], depth + 1);
    result = result.slice(0, field.getStart(source) - start) + content + result.slice(field.end - start);
  }
  return result;
}

export function replaceModelValue(sourceText, variable, value) {
  const parsed = findVariable(sourceText, variable);
  const managed = validateManagedSettings(variable, value);
  if (featureModels.has(variable)) validateFeature(variable, value);
  const start = parsed.target.getStart(parsed.source);
  const end = parsed.target.getEnd();
  const content = managed || featureModels.has(variable)
    ? patchSettings(parsed.source, parsed.target, parsed.value, value)
    : serialize(value);
  return `${sourceText.slice(0, start)}${content}${sourceText.slice(end)}`;
}

async function readModel(path, variable) {
  const file = await getFile(path);
  return { ...file, variable, value: findVariable(file.content, variable).value };
}

async function writeModel(path, variable, value, sha, message) {
  const file = await getFile(path);
  if (sha && file.sha !== sha) throw new Error("GitHub 文件已经更新，请刷新后再保存。");
  const output = replaceModelValue(file.content, variable, value);
  return writeFile(path, output, file.sha, message);
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.statusCode = 204;
    return res.end();
  }
  if (req.method !== "POST") return json(res, 405, { error: "仅支持 POST 请求。" });
  try {
    const body = await readBody(req);
    const action = body.action;
    if (action === "login") {
      const expected = process.env.ADMIN_PASSWORD;
      if (!expected) throw new Error("服务端未配置 ADMIN_PASSWORD 环境变量。");
      if (!safeEqual(body.password || "", expected)) return json(res, 401, { error: "后台密码错误。" });
      setSession(req, res);
      return json(res, 200, { ok: true, repo: repoInfo() });
    }
    if (action === "logout") {
      clearSession(res);
      return json(res, 200, { ok: true });
    }
    if (action === "session") {
      return json(res, authenticated(req) ? 200 : 401, {
        authenticated: authenticated(req),
        localNoAuth: localNoAuth(req),
        repo: repoInfo(),
      });
    }
    if (!authenticated(req)) return json(res, 401, { error: "未登录或登录已过期，请重新登录。" });
    if (MUTATIONS.has(action) && !canWriteInDeployment()) {
      return json(res, 403, { error: "预览环境仅允许写入显式配置的测试分支，且必须与部署分支一致。" });
    }

    if (action === "tree") return json(res, 200, { files: await tree(), repo: repoInfo() });
    if (action === "file.read") return json(res, 200, await getFile(body.path));
    if (action === "file.write") {
      return json(res, 200, { ok: true, result: await writeFile(body.path, body.content || "", body.sha, body.message) });
    }
    if (action === "file.upload") {
      return json(res, 200, { ok: true, result: await writeBase64File(body.path, body.base64, body.sha, body.message) });
    }
    if (action === "file.delete") {
      return json(res, 200, { ok: true, result: await deleteFile(body.path, body.sha, body.message) });
    }
    if (action === "model.read") return json(res, 200, await readModel(body.path, body.variable));
    if (action === "model.write") {
      return json(res, 200, { ok: true, result: await writeModel(body.path, body.variable, body.value, body.sha, body.message) });
    }
    throw new Error("未知操作。");
  } catch (error) {
    console.error(error);
    json(res, /登录|密码/.test(error.message) ? 401 : 400, { error: error.message || "操作失败。" });
  }
}
