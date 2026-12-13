import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { findVariable, replaceModelValue } from "../api/admin.js";
import { localizeFeeds } from "./localize-feeds.mjs";

for (const [name, change, invalid] of [
  ["contextMenuConfig", { enable: true, actions: ["backToTop"] }, { actions: ["unsupported"] }],
  ["imageBloomConfig", { opacity: 0.42, blurRadius: 12 }, { opacity: 1.1 }],
  ["umamiConfig", { enable: true, shareUrl: "https://example.org/share/demo" }, { scriptUrl: "file:///invalid" }],
  ["llmsConfig", { generateFull: false, excludeTags: ["private", "不公开"] }, { descriptionMaxLength: 0 }],
]) {
  test(name, () => {
    const source = readFileSync(new URL(`../shirones/config/${name}.ts`, import.meta.url), "utf8");
    const { value } = findVariable(source, name);
    const edited = { ...value, ...change };
    const output = replaceModelValue(source, name, edited);
    assert.deepEqual(findVariable(output, name).value, edited);
    assert.equal(replaceModelValue(output, name, edited), output);
    assert.deepEqual(output.match(/\/\*[^]*?\*\//g), source.match(/\/\*[^]*?\*\//g));
    assert.throws(() => replaceModelValue(source, name, { ...edited, ...invalid }));
  });
}

test("Chinese discovery links, optional LLM archive and both sitemaps", (t) => {
  const root = mkdtempSync(join(tmpdir(), "takiyuhane-feeds-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const dir = join(root, "zh-cn");
  mkdirSync(dir);
  const origin = "https://example.org/";
  const home = origin + "zh-cn/";
  const read = (name) => readFileSync(join(dir, name), "utf8");
  const put = (name, text) => writeFileSync(join(dir, name), text);
  for (const name of ["robots.txt", "../robots.txt"]) put(name, `Sitemap: ${origin}sitemap-index.xml`);
  put("index.html", `<head><link href="${origin}rss.xml"><link href="${origin}atom.xml"></head><body>${origin}rss.xml</body>`);
  put("rss.xml", `<link>${origin}</link>`);
  put("atom.xml", `<link href="${origin}atom.xml"/><id>${origin}</id>`);
  localizeFeeds(dir);
  put("llms.txt", `[Home](${origin}) [Archive](${origin}llms-full.txt) [External](https://other.example/)`);
  put("llms-full.txt", "public articles");
  localizeFeeds(dir);
  assert.equal(read("index.html"), `<head><link href="${home}rss.xml"><link href="${home}atom.xml"></head><body>${origin}rss.xml</body>`);
  assert.equal(read("rss.xml"), `<link>${home}</link>`);
  assert.equal(read("atom.xml"), `<link href="${home}atom.xml"/><id>${home}</id>`);
  assert.equal(read("llms.txt"), `[Home](${home}) [Archive](${home}llms-full.txt) [External](https://other.example/)`);
  assert.equal(read("../robots.txt").match(/Sitemap:/g).length, 2);
  assert.equal(read("robots.txt"), `Sitemap: ${home}sitemap-index.xml`);
});
