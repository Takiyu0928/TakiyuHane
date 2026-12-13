import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { once } from "node:events";
import test from "node:test";
import { findVariable, replaceModelValue } from "../api/admin.js";
import {
  MANAGED_SETTING_SECTIONS, parseFrontmatter, serializePostPreservingRaw,
  serializeSeriesPreservingRaw, stringifySeries, validateSeriesOrderText, validateSeriesSlug,
} from "../src/components/admin/adminApi.ts";

test("article publishing controls preserve unknown fields and support removing series", () => {
  const source = "---\r\ntitle: Demo\r\nlicense:\r\n  name: Example\r\n---\r\n\r\nText";
  const { data, body } = parseFrontmatter(source);
  const updated = serializePostPreservingRaw(source, data, {
    ...data, hidden: true, comment: false, series: "demo", seriesOrder: 0,
  }, body, body, false);
  const parsed = parseFrontmatter(updated);
  assert.equal(parsed.data.seriesOrder, 0);
  assert.equal(parsed.data.hidden, true);
  assert.equal(parsed.data.comment, false);
  const removed = serializePostPreservingRaw(updated, parsed.data, {
    ...parsed.data, series: "", seriesOrder: undefined,
  }, parsed.body, parsed.body, false);
  assert.doesNotMatch(removed, /^series/m);
  assert.match(removed, /license:\r\n  name: Example/);
  assert.equal(parseFrontmatter(removed).body, body);
});

test("series metadata, duplicate names and optional order", () => {
  assert.equal(validateSeriesSlug("demo-2", ["demo"]), "");
  assert.ok(validateSeriesSlug("demo", ["Demo"]));
  assert.ok(validateSeriesSlug("nested/demo"));
  assert.equal(validateSeriesOrderText("").value, undefined);
  assert.equal(validateSeriesOrderText("1.2").valid, false);
  const source = stringifySeries({ title: "示例", defaultCategory: "Demo", status: "ongoing" }, "Intro");
  const { data, body } = parseFrontmatter(source);
  const updated = serializeSeriesPreservingRaw(source, data, {
    ...data, status: "completed", defaultCategory: "",
  }, body, body);
  assert.equal(parseFrontmatter(updated).data.status, "completed");
  assert.equal(parseFrontmatter(updated).data.defaultCategory, undefined);
  assert.equal(parseFrontmatter(updated).body, body);
});

const edits = [
  ["profileConfig", (v) => { v.links.push({ name: "Demo", icon: "mdi:link", url: "https://example.org/" }); },
    (v) => { v.links.at(-1).url = "invalid"; }],
  ["articleConfig", (v) => { v.discovery.related.count = (v.discovery.related.count + 1) % 7; },
    (v) => { v.discovery.random.count = 7; }],
  ["licenseConfig", (v) => { v.name += " demo"; },
    (v) => { v.url = "invalid"; }],
  ["commentConfig", (v) => {
    v.enable = true;
    v.provider = "waline";
    v.waline.serverURL = "https://comments.example.org";
    v.waline.locale.placeholder += " demo";
  }, (v) => { v.waline.serverURL = ""; }],
  ["fabConfig", (v) => { v.enable = !v.enable; v.items.reverse(); },
    (v) => { v.size = "invalid"; }],
  ["gamesData", (v) => { v[0].hours = (v[0].hours ?? 0) + 1; },
    (v) => { v.push(v[0]); }, "shirones/config/data/games.ts"],
  ["aiToolsData", (v) => { v[0].description.zh_CN = "示例简介"; },
    (v) => { v[0].url = "invalid"; }, "shirones/settings/ai-tools.ts"],
];

test("comment providers require their public identifiers", () => {
  const source = readFileSync(new URL("../shirones/config/commentConfig.ts", import.meta.url), "utf8");
  const { value } = findVariable(source, "commentConfig");
  const save = () => replaceModelValue(source, "commentConfig", value);
  value.enable = true;
  value.provider = "twikoo";
  value.twikoo.envId = "";
  assert.throws(save);
  value.twikoo.envId = "demo-cloud";
  assert.doesNotThrow(save);
  value.provider = "giscus";
  Object.assign(value.giscus, { repo: "owner/blog", repoId: "repo-id", categoryId: "" });
  assert.throws(save);
  value.giscus.categoryId = "category-id";
  assert.doesNotThrow(save);
  value.provider = "waline";
  value.waline.serverURL = "https://example.org/";
  value.waline.pageSize = 101;
  assert.throws(save, { status: 400 });
});

test("the server rejects missing form fields and unsupported theme values", () => {
  for (const [variable, change] of [
    ["licenseConfig", (v) => { v.enable = true; v.url = ""; }],
    ["fabConfig", (v) => { v.size = "large"; }],
    ["gamesData", (v) => { v[0].developer = " "; }],
    ["gamesData", (v) => { v[0].rating = 4.2; }],
    ["aiToolsData", (v) => { v[0].description.en = ""; }],
    ["aiToolsData", (v) => { v[0].color = "blue"; }],
  ]) {
    const { path } = Object.values(MANAGED_SETTING_SECTIONS).find((section) => section.variable === variable);
    const source = readFileSync(new URL("../" + path, import.meta.url), "utf8");
    const { value } = findVariable(source, variable);
    change(value);
    assert.throws(() => replaceModelValue(source, variable, value), { status: 400 });
  }
});

for (const [variable, edit, invalidate, path = `shirones/config/${variable}.ts`] of edits) {
  test(`${variable} preserves data and rejects invalid edits`, () => {
    const source = readFileSync(new URL("../" + path, import.meta.url), "utf8");
    const { value } = findVariable(source, variable);
    assert.equal(replaceModelValue(source, variable, value), source);
    edit(value);
    const updated = replaceModelValue(source, variable, value);
    assert.deepEqual(findVariable(updated, variable).value, value);
    if (!Array.isArray(value)) {
      assert.deepEqual(updated.match(/^\s*\/\/.*$/gm), source.match(/^\s*\/\/.*$/gm));
    }
    invalidate(value);
    assert.throws(() => replaceModelValue(source, variable, value), { status: 400 });
  });
}

test("in-memory API persists individual settings and protects series against stale edits", { timeout: 20000 }, async (t) => {
  const server = spawn(process.execPath, ["scripts/preview-merged.mjs", "--port=0"], {
    cwd: new URL("../", import.meta.url), stdio: ["ignore", "pipe", "inherit"],
  });
  t.after(() => server.kill());
  let log = "";
  while (!log.includes("IN-MEMORY DEMO")) {
    const [chunk] = await once(server.stdout, "data");
    log += chunk;
  }
  const url = log.match(/http:\/\/127\.0\.0\.1:\d+/)[0] + "/api/admin";
  async function call(action, data, status = 200) {
    const response = await fetch(url, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...data }),
    });
    const result = await response.json();
    assert.equal(response.status, status, result.error);
    return result;
  }
  for (const [variable, edit, invalidate, path = `shirones/config/${variable}.ts`] of edits) {
    const ref = { variable, path };
    if (variable !== "profileConfig") {
      const section = Object.values(MANAGED_SETTING_SECTIONS).find((s) => s.variable === variable);
      assert.equal(section?.path, path);
    }
    const { value, sha } = await call("model.read", ref);
    edit(value);
    await call("model.write", { ...ref, value, sha });
    const fresh = await call("model.read", ref);
    assert.deepEqual(fresh.value, value);
    await call("model.write", { ...ref, value, sha }, 409);
    invalidate(value);
    await call("model.write", { ...ref, value, sha: fresh.sha }, 400);
  }
  const path = "shirones/content/series/demo-roundtrip.md";
  const content = '---\ntitle: "示例"\nstatus: ongoing\n---\n\nIntro';
  await call("file.write", { path, content });
  await call("file.write", { path, content }, 409);
  const original = await call("file.read", { path });
  const next = content.replace("ongoing", "completed");
  await call("file.write", { path, content: next, sha: original.sha });
  await call("file.write", { path, content, sha: original.sha }, 409);
  assert.equal((await call("file.read", { path })).content, next);
});
