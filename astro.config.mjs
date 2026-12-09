import { defineConfig } from "astro/config";
import shirones from "shirones";

export default defineConfig({
  integrations: [
    shirones({ pagefind: false }),
    {
      name: "takiyuhane-live2d",
      hooks: {
        "astro:config:setup": ({ injectScript }) => {
          injectScript("page", 'import "/src/scripts/live2d.js";');
        },
      },
    },
  ],
  redirects: {
    "/diary/": { status: 301, destination: "/moments/" },
  },
});
