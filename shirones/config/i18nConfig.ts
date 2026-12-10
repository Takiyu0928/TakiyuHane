import type { I18nConfig } from "@/types/i18nConfig.ts";
import { withUserConfig } from "@/utils/config-overlay.ts";

export const i18nConfig: I18nConfig = withUserConfig("i18n", {
	zh_CN: {
		styleTonalSpot: "柔和色调",
		styleVibrant: "鲜艳",
		styleContent: "内容配色",
		styleExpressive: "表现力",
		styleRainbow: "彩虹",
		styleFruitSalad: "缤纷",
		styleMonochrome: "单色",
		styleNeutral: "中性",
		styleFidelity: "原色保真",
	},
});
