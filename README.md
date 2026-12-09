# TakiyuHane

Takiyu’s personal blog, presented as **TakiyuUI**. It uses [Shirone](https://github.com/LyraVoid/Shirone) through the [`shirones` package](https://docs.shirone.mysqil.com/guide/npm-package/). Articles, configuration, and site assets live in this repository.

## Local preview

Use Node.js 26.13 or later and pnpm 11.28.2.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Run `pnpm check` to check the project and `pnpm build` to generate the static site and search index in `dist/`. Use `pnpm preview` to check that output locally.

## Content and settings

- `shirones/content/posts/` — articles and their cover images.
- `shirones/content/spec/about.md` — the About page.
- `shirones/config/` — appearance, navigation, sidebar, and feature settings.
- `shirones/config/data/` — devices and local playlist.
- `shirones/snapshots/` — cached public Bangumi watchlist.
- `public/` — banners, audio, favicons, and the NOIR Live2D assets.

Preview a new deployment before moving the existing domain. The separate administration site is not part of this project yet.
