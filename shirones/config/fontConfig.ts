import type { FontConfig, ResolvedFontOptions } from "@/types/fontConfig.ts";
import { withUserConfig } from "@/utils/config-overlay.ts";
import { resolveFontOptions as resolve } from "@/utils/font-options.ts";

/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  Shirone 全站字体配置（与 https://github.com/LyraVoid/Shirone 保持一致）
 * ─────────────────────────────────────────────────────────────────────────────
 *  1. `body`：西文与数字/符号字体 —— Outfit (400 / 500 / 700)
 *  2. `cjk` ：中日韩字体 —— Yozai Medium（悠哉圆体，由 shirones 主题包内置并自动子集化）
 *  3. `mono`：等宽代码字体 —— JetBrains Mono
 */
export const fontConfig: FontConfig = withUserConfig("font", {
	mode: "custom",
	fontFamilies: [
		{
			id: "outfit-body",
			family: "Outfit",
			role: "body",
			source: "fontsource",
			variants: [
				{
					file: "@fontsource/outfit/400.css",
					weight: 400,
					style: "normal",
				},
				{
					file: "@fontsource/outfit/500.css",
					weight: 500,
					style: "normal",
				},
				{
					file: "@fontsource/outfit/700.css",
					weight: 700,
					style: "normal",
				},
			],
			fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
			display: "swap",
			preload: false,
		},
		{
			id: "yozai-cjk",
			family: "Yozai Medium",
			role: "cjk",
			source: "local",
			variants: [
				{
					file: "src/assets/fonts/Yozai-Medium.ttf",
					weight: 500,
					style: "normal",
				},
			],
			fallback: ["system-ui", "sans-serif"],
			display: "swap",
			preload: false,
		},
		{
			id: "jetbrains-mono",
			family: "JetBrains Mono",
			role: "mono",
			source: "local",
			variants: [
				{
					file: "src/assets/fonts/JetBrainsMono-Regular.woff2",
					weight: 400,
					style: "normal",
				},
				{
					file: "src/assets/fonts/JetBrainsMono-Italic.woff2",
					weight: 400,
					style: "italic",
				},
			],
			fallback: [
				"ui-monospace",
				"SFMono-Regular",
				"Menlo",
				"Monaco",
				"Consolas",
				"monospace",
			],
			display: "swap",
			preload: false,
		},
	],
	subsetting: {
		enable: true,
		includeContent: true,
		includeI18n: true,
		includeConfig: true,
		includeCommon: true,
		allowRemoteText: false,
	},
	budget: {
		maxTotalBytes: 6 * 1024 * 1024,
		maxFamilyBytes: 4 * 1024 * 1024,
	},
});

export const resolvedFontOptions: ResolvedFontOptions = resolve(fontConfig);
export const resolveFontOptions: (config: FontConfig) => ResolvedFontOptions =
	resolve;
