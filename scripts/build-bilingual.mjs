import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { localizeFeeds } from "./localize-feeds.mjs";

const { bin } = JSON.parse(readFileSync("node_modules/astro/package.json", "utf8"));
const astro = resolve("node_modules/astro", typeof bin === "string" ? bin : bin.astro);
const pagefind = resolve("node_modules/pagefind/lib/runner/bin.cjs");

function run(args, language) {
  const result = spawnSync(process.execPath, args, {
    stdio: "inherit",
    env: { ...process.env, PUBLIC_TAKIYU_UI_LOCALE: language },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

// The root build cleans dist. Index it before building the independent Chinese
// routes underneath it so English search results never include both variants.
for (const [language, directory] of [["en", "dist"], ["zh_CN", "dist/zh-cn"]]) {
  run([astro, "build", "--outDir", directory], language);
  if (language === "zh_CN") localizeFeeds(directory);
  run([pagefind, "--site", directory], language);
}
