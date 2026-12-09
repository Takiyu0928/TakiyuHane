import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { momentSchema, postSchema, seriesSchema, specSchema } from "shirones/collections";

// The old editor may store calendar dates as strings. Accept real ISO dates
// without silently normalizing invalid values such as 2026-02-30.
const calendarDate = z.preprocess((value) => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value ? date : value;
}, z.date());

const posts = defineCollection({
  loader: glob({ base: "./shirones/content/posts", pattern: "**/*.{md,mdx}" }),
  schema: postSchema.extend({ published: calendarDate, updated: calendarDate.optional() }),
});
const moments = defineCollection({
  loader: glob({ base: "./shirones/content/moments", pattern: "**/*.md" }),
  schema: momentSchema,
});
const spec = defineCollection({
  loader: glob({ base: "./shirones/content/spec", pattern: "**/*.{md,mdx}" }),
  schema: specSchema,
});
const series = defineCollection({
  loader: glob({ base: "./shirones/content/series", pattern: "**/*.md" }),
  schema: seriesSchema,
});

export const collections = { posts, moments, spec, series } as const;
