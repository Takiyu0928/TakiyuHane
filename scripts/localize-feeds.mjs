import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Shirone 0.1.7 uses Astro.site without BASE_URL for feed metadata.
// Article URLs already include the base, so only adjust discovery and channel links.
export function localizeFeeds(directory) {
  const robots = join(directory, "robots.txt");
  const rules = readFileSync(robots, "utf8");
  const sitemap = rules.match(/^Sitemap:\s*(\S+)/m)?.[1];
  const root = new URL("/", sitemap).href;
  const home = new URL("/zh-cn/", root).href;

  function update(file, transform) {
    const original = readFileSync(file, "utf8");
    const output = transform(original);
    if (output !== original) writeFileSync(file, output);
  }

  const files = new Set(readdirSync(directory, { recursive: true }));
  for (const file of files) {
    if (!file.endsWith(".html")) continue;
    update(join(directory, file), (html) => html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/i,
      (head) => head.replace(/<link\b[^>]*>/gi, (link) => link
        .replace(`href="${root}rss.xml"`, `href="${home}rss.xml"`)
        .replace(`href="${root}atom.xml"`, `href="${home}atom.xml"`))));
  }
  update(join(directory, "rss.xml"), (xml) => xml.replace(`<link>${root}</link>`, `<link>${home}</link>`));
  update(join(directory, "atom.xml"), (xml) => xml
    .replace(`<link href="${root}"`, `<link href="${home}"`)
    .replace(`<link href="${root}atom.xml"`, `<link href="${home}atom.xml"`)
    .replace(`<id>${root}</id>`, `<id>${home}</id>`));

  if (files.has("llms.txt")) {
    // Only rewrite links backed by an actual localized page or archive.
    update(join(directory, "llms.txt"), (text) => text.replace(/\]\((https?:\/\/[^)]+)\)/g, (match, href) => {
      if (!href.startsWith(root) || href.startsWith(home)) return match;
      const path = href.slice(root.length);
      const file = path === "llms-full.txt" ? path : join(path, "index.html");
      return files.has(file) ? `](${home}${path})` : match;
    }));
  }

  const chineseMap = `${home}sitemap-index.xml`;
  update(robots, (text) => text.replace(sitemap, chineseMap));
  // Crawlers discover both independent builds through the origin's robots.txt.
  update(join(directory, "..", "robots.txt"), (text) =>
    text.includes(chineseMap) ? text : `${text.trimEnd()}\nSitemap: ${chineseMap}\n`);
}
