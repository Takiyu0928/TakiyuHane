import type { AnnouncementConfig } from "@/types/announcementConfig";
import { withUserConfig } from "@/utils/config-overlay.ts";
import { siteConfig } from "@/config/siteConfig";

/**
 * 公告栏配置
 * 组件显示由 sidebarConfig 统一控制
 */
export const announcementConfig: AnnouncementConfig = withUserConfig(
	"announcement",
	{
		title: "", // 公告标题，填空使用 i18n 字符串 Key.announcement
		content: "ブログへようこそ！これはサンプルの告知です",
		closable: true, // 允许用户关闭公告
		link: {
			enable: true, // 启用链接
			text: "Learn More",
			url: "/about/",
			external: false,
		},
	},
);

if (siteConfig.base === "/zh-cn" && announcementConfig.link) {
	const link = announcementConfig.link;
	// The standard button is UI; an authored label or announcement stays literal.
	if (link.text === "Learn More") link.text = "了解更多";
	if (!link.external && /^\/(?!\/|zh-cn(?:\/|$)|admin(?:\/|$))/.test(link.url)) {
		link.url = `/zh-cn${link.url}`;
	}
}
