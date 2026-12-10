import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { defineConfig } from "astro/config";
import shirones from "shirones";

const EXTRA_FONT_EXTS = new Set([".json", ".ts", ".js", ".astro", ".svelte"]);
const localePrefix = process.env.PUBLIC_TAKIYU_UI_LOCALE === "zh_CN" ? "/zh-cn" : "";

function collectExtraFontCharacters() {
  const roots = [
    resolve("shirones/settings"),
    resolve("src/components"),
    resolve("src/pages"),
    resolve("src/scripts"),
  ];
  const chars = new Set();
  const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && EXTRA_FONT_EXTS.has(extname(entry.name).toLowerCase())) {
        const text = readFileSync(full, "utf8");
        for (const ch of text) {
          if (ch.charCodeAt(0) > 127) chars.add(ch);
        }
      }
    }
  };
  for (const dir of roots) walk(dir);
  return Array.from(chars).join("");
}

export default defineConfig({
  integrations: [
    shirones({
      pagefind: false,
      fonts: {
        extraCharacters: collectExtraFontCharacters(),
      },
    }),
    {
      name: "takiyuhane-site-extensions",
      hooks: {
        "astro:config:setup": ({ injectScript }) => {
          injectScript("page", 'import "/src/scripts/live2d.js";');
          injectScript("page", 'import "/src/scripts/site-extensions.ts";');
        },
      },
    },
  ],
  redirects: {
    "/diary/": { status: 301, destination: `${localePrefix}/moments/` },
    "/ai-tools/": { status: 301, destination: `${localePrefix}/compass/` },
  },
});
