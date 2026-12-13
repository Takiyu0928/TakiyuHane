/**
 * 站点罗盘数据（本地数据源）。
 * 用途：src/pages/compass.astro → organisms/CompassSection → molecules/CompassTile。
 * 添加站点：往对应 Shelf.entries 追加一项；数组顺序即展示顺序。
 * - icon：Iconify 名（material-symbols:xxx）或图片 URL（http(s)/绝对路径）；
 *   省略时瓷砖显示 label 首字母 tonal 块（不自动抓取 favicon）。
 * - image：用户自定义图片 URL（http(s)/绝对路径），优先于 icon 渲染；
 *   加载失败自动降级为首字母块。
 */

import { aiToolsData, getLocaleString } from "../../settings/ai-tools.ts";

/** 单条站点记录 */
export interface CompassEntry {
	/** 站点名（瓷砖标题） */
	label: string;
	/** 外链地址 */
	href: string;
	/** 一句话说明（瓷砖副行；省略则显示域名） */
	note?: string;
	/** 图标：Iconify 名或图片 URL；省略 = 首字母兜底 */
	icon?: string;
	/** 用户自定义图片（http(s)/绝对路径）：优先于 icon 渲染；省略则走 icon/首字母 */
	image?: string;
}

/** 分组（Shelf = 罗盘上的收纳格） */
export interface CompassShelf {
	/** 锚点 id（字母数字，作分组定位与跳转） */
	key: string;
	/** 分组名 */
	name: string;
	/** 分组图标（Iconify 名，SectionTitle 行首） */
	icon?: string;
	/** 分组副文案（标题下弱文本，可选） */
	blurb?: string;
	entries: CompassEntry[];
}

const groups = new Map<string, CompassShelf>();
const locale = import.meta.env?.PUBLIC_TAKIYU_UI_LOCALE ??
	(typeof process !== "undefined" ? process.env.PUBLIC_TAKIYU_UI_LOCALE : undefined) ?? "en";
const groupLabels: Record<string, string> = {
	chat: "AI · Chat", coding: "AI · Coding", image: "AI · Images", audio: "AI · Audio",
	video: "AI · Video", writing: "AI · Writing", search: "AI · Search", other: "AI · Other",
};

for (const tool of aiToolsData) {
	if (!tool.url || !/^https?:\/\//.test(tool.url)) continue;
	let group = groups.get(tool.category);
	if (!group) {
		group = { key: tool.category, name: groupLabels[tool.category] ?? tool.category, icon: tool.icon, entries: [] };
		groups.set(tool.category, group);
	}
	const note = getLocaleString(tool.description, locale) || getLocaleString(tool.description, "en");
	group.entries.push({ label: tool.name, href: tool.url, note, icon: tool.icon });
}

export const compassData: CompassShelf[] = [...groups.values()];
