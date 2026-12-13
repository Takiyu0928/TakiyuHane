export interface RepoInfo {
	owner: string;
	repo: string;
	branch: string;
}

export interface TreeFile {
	path: string;
	sha: string;
	size?: number;
}

export interface OtherSection {
	id: string;
	label: string;
	icon: string;
	count: number | "array" | "object";
	note?: string;
	path?: string;
	variable?: string;
}

export type FieldSpec = [key: string, label: string, type: string, choices?: string[]];

export const FEATURE_CONFIG_FILES: Array<{ key: string; label: string; path: string; variable: string }> = [
	{ key: "anime", label: "番剧", path: "shirones/config/animeConfig.ts", variable: "animeConfig" },
	{ key: "moments", label: "日记 / 动态", path: "shirones/config/momentsConfig.ts", variable: "momentsConfig" },
	{ key: "albums", label: "相册", path: "shirones/config/albumsConfig.ts", variable: "albumsConfig" },
	{ key: "devices", label: "设备", path: "shirones/config/devicesConfig.ts", variable: "devicesConfig" },
	{ key: "friends", label: "友链", path: "shirones/config/friendsConfig.ts", variable: "friendsConfig" },
	{ key: "projects", label: "项目", path: "shirones/config/projectsConfig.ts", variable: "projectsConfig" },
	{ key: "skills", label: "技能", path: "shirones/config/skillsConfig.ts", variable: "skillsConfig" },
	{ key: "timeline", label: "时间线", path: "shirones/config/timelineConfig.ts", variable: "timelineConfig" },
	{ key: "about", label: "关于", path: "shirones/config/aboutConfig.ts", variable: "aboutConfig" },
	{ key: "games", label: "游戏", path: "shirones/config/gamesConfig.ts", variable: "gamesConfig" },
	{ key: "compass", label: "探索", path: "shirones/config/compassConfig.ts", variable: "compassConfig" },
	{ key: "series", label: "专栏", path: "shirones/config/seriesConfig.ts", variable: "seriesConfig" },
];

export type ManagedSettingSectionId = "article" | "license" | "comment" | "fab" | "games" | "compass";

export interface ManagedSettingSectionMeta {
	id: ManagedSettingSectionId;
	label: string;
	title: string;
	path: string;
	variable: string;
	commitMessage: string;
}

export const MANAGED_SETTING_SECTIONS: Record<ManagedSettingSectionId, ManagedSettingSectionMeta> = {
	article: {
		id: "article",
		label: "文章详情页",
		title: "文章详情页配置",
		path: "shirones/config/articleConfig.ts",
		variable: "articleConfig",
		commitMessage: "更新文章详情页配置（shirones/config/articleConfig.ts）",
	},
	license: {
		id: "license",
		label: "版权声明",
		title: "文章版权声明配置",
		path: "shirones/config/licenseConfig.ts",
		variable: "licenseConfig",
		commitMessage: "更新文章版权声明配置（shirones/config/licenseConfig.ts）",
	},
	comment: {
		id: "comment",
		label: "评论系统",
		title: "评论系统配置",
		path: "shirones/config/commentConfig.ts",
		variable: "commentConfig",
		commitMessage: "更新评论系统配置（shirones/config/commentConfig.ts）",
	},
	fab: {
		id: "fab",
		label: "悬浮按钮",
		title: "悬浮操作栏配置",
		path: "shirones/config/fabConfig.ts",
		variable: "fabConfig",
		commitMessage: "更新悬浮操作栏配置（shirones/config/fabConfig.ts）",
	},
	games: {
		id: "games",
		label: "游戏展示",
		title: "游戏展示数据管理",
		path: "shirones/config/data/games.ts",
		variable: "gamesData",
		commitMessage: "更新游戏展示数据（shirones/config/data/games.ts）",
	},
	compass: {
		id: "compass",
		label: "探索 / AI 工具",
		title: "探索与 AI 工具清单",
		path: "shirones/settings/ai-tools.ts",
		variable: "aiToolsData",
		commitMessage: "更新探索与 AI 工具清单（shirones/settings/ai-tools.ts）",
	},
};

export function isManagedSettingSection(id: string): id is ManagedSettingSectionId {
	return id in MANAGED_SETTING_SECTIONS;
}

export const otherSections: OtherSection[] = [
	{ id: "site", label: "网站信息", icon: "material-symbols:settings-outline-rounded", count: 2, note: "站点标题、网址、主题色、功能页面开关与站长资料。" },
	{ id: "navbar", label: "顶栏与菜单", icon: "material-symbols:menu-rounded", count: 6, note: "顶栏一级与二级菜单的名称、链接、图标、顺序与隐藏状态（shirones/settings/nav-bar.json）。", path: "shirones/settings/nav-bar.json" },
	{ id: "sidebar", label: "侧栏与主页布局", icon: "material-symbols:view-sidebar-outline-rounded", count: 9, note: "侧边栏开关、单/双栏模式、左右栏位及各侧栏卡片的启用状态、定位与显示页面（shirones/config/sidebarConfig.ts）。", path: "shirones/config/sidebarConfig.ts", variable: "sidebarConfig" },
	{ id: "banner", label: "首页横幅", icon: "material-symbols:wallpaper-rounded", count: 2, note: "桌面与移动端横幅图片、轮播、水波与首页标题。" },
	{ id: "announcement", label: "首页公告", icon: "material-symbols:campaign-outline-rounded", count: 1, note: "侧栏公告正文、关闭开关与跳转链接。" },
	{ id: "music", label: "网站音乐", icon: "material-symbols:music-note-rounded", count: 2, note: "本地曲库、Meting 歌单与播放器默认设置。" },
	{ id: "live2d", label: "Live2D 模型", icon: "material-symbols:face-retouching-natural-outline-rounded", count: 1, note: "看板娘开关、模型列表、位置尺寸与交互台词（shirones/settings/live2d.json）。", path: "shirones/settings/live2d.json" },
	{ id: "features", label: "特色功能", icon: "material-symbols:extension-outline-rounded", count: 5, note: "桌面右键菜单、图片辉光占位、Umami 访问统计、LLMs.txt 与双语订阅及机器可读输出。" },
	{ id: "article", label: "文章详情页", icon: "material-symbols:article-outline-rounded", count: 3, note: "最后更新提示、延伸阅读与分享海报（shirones/config/articleConfig.ts）。", path: "shirones/config/articleConfig.ts", variable: "articleConfig" },
	{ id: "license", label: "版权声明", icon: "material-symbols:copyright-outline-rounded", count: 1, note: "文章底部默认版权协议开关、名称与链接（shirones/config/licenseConfig.ts）。", path: "shirones/config/licenseConfig.ts", variable: "licenseConfig" },
	{ id: "comment", label: "评论系统", icon: "material-symbols:comment-outline-rounded", count: 3, note: "全局评论总开关、懒加载与 Twikoo / Giscus / Waline 配置（shirones/config/commentConfig.ts）。", path: "shirones/config/commentConfig.ts", variable: "commentConfig" },
	{ id: "fab", label: "悬浮按钮", icon: "material-symbols:touch-app-outline-rounded", count: 4, note: "右下角悬浮控制栏对齐、尺寸、边距与按钮项（shirones/config/fabConfig.ts）。", path: "shirones/config/fabConfig.ts", variable: "fabConfig" },
	{ id: "projects", label: "项目展示", icon: "material-symbols:deployed-code-outline-rounded", count: "array", path: "shirones/config/data/projects.ts", variable: "projectsData" },
	{ id: "games", label: "游戏展示", icon: "material-symbols:sports-esports-outline-rounded", count: "array", note: "游戏展示数据清单（shirones/config/data/games.ts）。", path: "shirones/config/data/games.ts", variable: "gamesData" },
	{ id: "compass", label: "探索 / AI 工具", icon: "material-symbols:explore-rounded", count: "array", note: "探索页 AI 工具清单（shirones/settings/ai-tools.ts）。", path: "shirones/settings/ai-tools.ts", variable: "aiToolsData" },
	{ id: "friends", label: "友链", icon: "material-symbols:handshake-outline-rounded", count: "array", path: "shirones/config/data/friends.ts", variable: "friendsData" },
	{ id: "skills", label: "技能展示", icon: "material-symbols:workspaces-outline-rounded", count: "array", path: "shirones/config/data/skills.ts", variable: "skillsData" },
	{ id: "timeline", label: "时间线", icon: "material-symbols:timeline-rounded", count: "array", path: "shirones/config/data/timeline.ts", variable: "timelineData" },
	{ id: "devices", label: "设备展示", icon: "material-symbols:devices-rounded", count: "array", path: "shirones/config/data/devices.ts", variable: "devicesData" },
];

export const arraySchemas: Record<string, FieldSpec[]> = {
	friends: [
		["title", "网站名称", "text"],
		["siteurl", "网站链接", "url"],
		["imgurl", "网站图标/头像", "image"],
		["desc", "网站简介", "textarea"],
		["tags", "标签（逗号分隔）", "list"],
	],
	projects: [
		["title", "项目名称", "text"],
		["key", "项目标识 Key", "text"],
		["summary", "项目简介", "textarea"],
		["cover", "项目封面", "image"],
		["category", "项目类别", "select", ["web", "mobile", "desktop", "tool", "other"]],
		["phase", "项目阶段", "select", ["shipped", "building", "exploring"]],
		["technologies", "技术栈（逗号分隔）", "list"],
		["website", "访问地址", "url"],
		["repository", "源码地址", "url"],
		["year", "年份（如 2026）", "text"],
		["featured", "代表项目", "boolean"],
	],
	skills: [
		["name", "技能名称", "text"],
		["category", "技能类别", "text"],
		["level", "熟练度", "select", ["beginner", "intermediate", "advanced", "expert"]],
		["icon", "图标名称", "text"],
		["description", "技能说明", "textarea"],
	],
	timeline: [
		["title", "标题", "text"],
		["date", "时间（如 2026.08）", "text"],
		["category", "分类", "text"],
		["subtitle", "副标题 / 机构", "text"],
		["location", "地点", "text"],
		["icon", "图标", "text"],
		["description", "说明", "textarea"],
		["tags", "标签（逗号分隔）", "list"],
		["featured", "重点里程碑", "boolean"],
	],
	playlist: [
		["id", "曲目 ID", "text"],
		["title", "歌曲名称", "text"],
		["artist", "歌手", "text"],
		["cover", "封面图片", "image"],
		["source", "音频地址", "text"],
		["duration", "时长（秒）", "number"],
	],
	devices: [
		["id", "设备 ID", "text"],
		["name", "设备名称", "text"],
		["brand", "品牌", "text"],
		["category", "分类（如 mobile / desk / audio）", "text"],
		["status", "状态", "select", ["active", "backup", "archived", "wishlist"]],
		["specs", "核心规格", "text"],
		["image", "设备图片", "image"],
		["link", "详情链接", "url"],
		["year", "购入年份", "text"],
		["description", "简评说明", "textarea"],
		["featured", "主力推荐", "boolean"],
	],
};

export const sidebarNames: Record<string, string> = {
	profile: "个人资料",
	announcement: "公告",
	music: "侧栏音乐",
	categories: "文章分类",
	series: "专栏系列",
	tags: "文章标签",
	toc: "文章目录",
	stats: "站点统计",
	calendar: "日历",
};

export const featurePageLabels: Record<string, string> = {
	anime: "番剧",
	diary: "日记",
	moments: "日记 / 动态",
	friends: "友链",
	projects: "项目",
	skills: "技能",
	timeline: "时间线",
	albums: "相册",
	devices: "设备",
	about: "关于",
	games: "游戏",
	compass: "探索",
	series: "专栏",
};

export interface NavBarMenuItem {
	id: string;
	preset?: string;
	name: string;
	url?: string;
	icon?: string;
	pageKey?: string;
	external?: boolean;
	hidden?: boolean;
	children?: NavBarMenuItem[];
}

export interface NavBarSettingsFile {
	version: number;
	links: NavBarMenuItem[];
}

export interface InternalNavPageSpec {
	key: string;
	preset?: string;
	label: string;
	i18nToken?: string;
	url: string;
	icon: string;
	featureKey?: string;
}

export const INTERNAL_NAV_PAGES: InternalNavPageSpec[] = [
	{ key: "home", preset: "Home", label: "首页", i18nToken: "$t:home", url: "/", icon: "material-symbols:home-outline-rounded" },
	{ key: "archive", preset: "Archive", label: "归档", i18nToken: "$t:archive", url: "/archive/", icon: "material-symbols:archive-outline-rounded" },
	{ key: "anime", preset: "Anime", label: "番剧", i18nToken: "$t:anime", url: "/anime/", icon: "material-symbols:live-tv-outline-rounded", featureKey: "anime" },
	{ key: "moments", preset: "Moments", label: "日记 / 动态", i18nToken: "$t:moments", url: "/moments/", icon: "material-symbols:auto-awesome-outline-rounded", featureKey: "moments" },
	{ key: "albums", preset: "Albums", label: "相册", i18nToken: "$t:albums", url: "/albums/", icon: "material-symbols:photo-library-outline-rounded", featureKey: "albums" },
	{ key: "devices", preset: "Devices", label: "设备", i18nToken: "$t:devices", url: "/devices/", icon: "material-symbols:devices-rounded", featureKey: "devices" },
	{ key: "about", preset: "About", label: "关于", i18nToken: "$t:about", url: "/about/", icon: "material-symbols:info-outline-rounded", featureKey: "about" },
	{ key: "friends", preset: "Friends", label: "友链", i18nToken: "$t:friends", url: "/friends/", icon: "material-symbols:handshake-outline-rounded", featureKey: "friends" },
	{ key: "timeline", preset: "Timeline", label: "时间线", i18nToken: "$t:timeline", url: "/timeline/", icon: "material-symbols:timeline-rounded", featureKey: "timeline" },
	{ key: "projects", preset: "Projects", label: "项目", i18nToken: "$t:projects", url: "/projects/", icon: "material-symbols:deployed-code-outline-rounded", featureKey: "projects" },
	{ key: "skills", preset: "Skills", label: "技能", i18nToken: "$t:skills", url: "/skills/", icon: "material-symbols:workspaces-outline-rounded", featureKey: "skills" },
	{ key: "categories", preset: "Categories", label: "分类", i18nToken: "$t:categories", url: "/categories/", icon: "material-symbols:folder-outline-rounded" },
	{ key: "tags", preset: "Tags", label: "标签", i18nToken: "$t:tags", url: "/tags/", icon: "material-symbols:tag-rounded" },
	{ key: "series", preset: "Series", label: "专栏", i18nToken: "$t:series", url: "/series/", icon: "material-symbols:auto-stories-outline-rounded", featureKey: "series" },
	{ key: "games", preset: "Games", label: "游戏", i18nToken: "$t:games", url: "/games/", icon: "material-symbols:sports-esports-outline-rounded", featureKey: "games" },
	{ key: "compass", preset: "Compass", label: "探索", i18nToken: "$t:compass", url: "/compass/", icon: "material-symbols:explore-rounded", featureKey: "compass" },
];

export const NAV_I18N_DISPLAY: Record<string, string> = {
	"$t:home": "首页",
	"$t:takiyuLinks": "链接",
	"$t:takiyuMy": "我的",
	"$t:takiyuAiTools": "AI 工具",
	"$t:archive": "归档",
	"$t:anime": "番剧",
	"$t:moments": "日记",
	"$t:albums": "相册",
	"$t:devices": "设备",
	"$t:about": "关于",
	"$t:more": "更多",
	"$t:timeline": "时间线",
	"$t:projects": "项目",
	"$t:skills": "技能",
	"$t:friends": "友链",
	"$t:categories": "分类",
	"$t:tags": "标签",
	"$t:series": "专栏",
	"$t:games": "游戏",
	"$t:compass": "探索",
};

export const NAV_ICON_CHOICES: Array<{ icon: string; label: string; keywords: string }> = [
	{ icon: "material-symbols:home-outline-rounded", label: "首页", keywords: "home 首页 房子" },
	{ icon: "material-symbols:archive-outline-rounded", label: "归档", keywords: "archive 归档 盒子" },
	{ icon: "material-symbols:link", label: "链接", keywords: "link 链接 友链" },
	{ icon: "material-symbols:person", label: "个人", keywords: "person my 个人 我的" },
	{ icon: "material-symbols:info-outline-rounded", label: "关于", keywords: "info about 关于" },
	{ icon: "material-symbols:apps-rounded", label: "更多", keywords: "apps more 更多 分组" },
	{ icon: "material-symbols:live-tv-outline-rounded", label: "番剧", keywords: "anime tv 番剧 追番 影视" },
	{ icon: "material-symbols:auto-awesome-outline-rounded", label: "日记", keywords: "moments diary 日记 动态 闪耀" },
	{ icon: "material-symbols:photo-library-outline-rounded", label: "相册", keywords: "albums gallery photo 相册 图库" },
	{ icon: "material-symbols:devices-rounded", label: "设备", keywords: "devices 设备 装备" },
	{ icon: "material-symbols:timeline-rounded", label: "时间线", keywords: "timeline 时间线 历程" },
	{ icon: "material-symbols:deployed-code-outline-rounded", label: "项目", keywords: "projects code 项目 作品" },
	{ icon: "material-symbols:workspaces-outline-rounded", label: "技能", keywords: "skills 技能 能力" },
	{ icon: "material-symbols:handshake-outline-rounded", label: "友链", keywords: "friends 友链 朋友" },
	{ icon: "material-symbols:folder-outline-rounded", label: "分类", keywords: "categories folder 分类 文件夹" },
	{ icon: "material-symbols:tag-rounded", label: "标签", keywords: "tags 标签" },
	{ icon: "material-symbols:auto-stories-outline-rounded", label: "专栏", keywords: "series book 专栏 书本 阅读" },
	{ icon: "material-symbols:sports-esports-outline-rounded", label: "游戏", keywords: "games 游戏 手柄" },
	{ icon: "material-symbols:explore-rounded", label: "探索", keywords: "compass explore 探索 导航" },
	{ icon: "material-symbols:article-outline-rounded", label: "文章", keywords: "article post 文章" },
	{ icon: "material-symbols:music-note-rounded", label: "音乐", keywords: "music 音乐 歌单" },
	{ icon: "material-symbols:language", label: "网站", keywords: "web globe 网站 外链" },
	{ icon: "material-symbols:open-in-new-rounded", label: "外链", keywords: "external 外链 打开" },
	{ icon: "material-symbols:star-outline-rounded", label: "精选", keywords: "star 精选 收藏" },
	{ icon: "material-symbols:favorite-outline-rounded", label: "喜欢", keywords: "heart love 喜欢 爱心" },
	{ icon: "material-symbols:terminal-rounded", label: "代码", keywords: "code terminal 代码 开发" },
	{ icon: "material-symbols:mail-outline-rounded", label: "联系", keywords: "mail email 邮件 联系" },
	{ icon: "material-symbols:rss-feed-rounded", label: "订阅", keywords: "rss feed 订阅" },
	{ icon: "fa7-brands:github", label: "GitHub", keywords: "github git 代码 开源" },
	{ icon: "fa7-brands:bilibili", label: "Bilibili", keywords: "bilibili b站 哔哩哔哩" },
	{ icon: "fa7-brands:x-twitter", label: "X / Twitter", keywords: "twitter x 推特" },
	{ icon: "fa7-brands:youtube", label: "YouTube", keywords: "youtube 视频" },
	{ icon: "fa7-brands:discord", label: "Discord", keywords: "discord 社区" },
	{ icon: "fa7-brands:telegram", label: "Telegram", keywords: "telegram tg 频道" },
	{ icon: "material-symbols:face-retouching-natural-outline-rounded", label: "看板娘", keywords: "live2d pio 看板娘" },
	{ icon: "material-symbols:palette-outline", label: "设计", keywords: "design palette 设计 主题" },
];

export const DEFAULT_NAV_BAR_SETTINGS: NavBarSettingsFile = {
	version: 1,
	links: [
		{ id: "home", preset: "Home", name: "$t:home", url: "/", icon: "material-symbols:home-outline-rounded", pageKey: "home", external: false, hidden: false },
		{ id: "archive", preset: "Archive", name: "$t:archive", url: "/archive/", icon: "material-symbols:archive-outline-rounded", pageKey: "archive", external: false, hidden: false },
		{
			id: "links",
			name: "Links",
			icon: "material-symbols:link",
			hidden: false,
			children: [
				{ id: "github", preset: "GitHub", name: "GitHub", url: "https://github.com/Takiyu0928/TakiyuHane", icon: "fa7-brands:github", pageKey: "github", external: true, hidden: false },
				{ id: "bilibili", name: "Bilibili", url: "https://space.bilibili.com/1590135171", icon: "fa7-brands:bilibili", external: true, hidden: false },
			],
		},
		{
			id: "my",
			name: "My",
			icon: "material-symbols:person",
			hidden: false,
			children: [
				{ id: "anime", preset: "Anime", name: "$t:anime", url: "/anime/", icon: "material-symbols:live-tv-outline-rounded", pageKey: "anime", external: false, hidden: false },
				{ id: "moments", preset: "Moments", name: "$t:moments", url: "/moments/", icon: "material-symbols:auto-awesome-outline-rounded", pageKey: "moments", external: false, hidden: false },
				{ id: "albums", preset: "Albums", name: "$t:albums", url: "/albums/", icon: "material-symbols:photo-library-outline-rounded", pageKey: "albums", external: false, hidden: false },
				{ id: "devices", preset: "Devices", name: "$t:devices", url: "/devices/", icon: "material-symbols:devices-rounded", pageKey: "devices", external: false, hidden: false },
			],
		},
		{ id: "about", preset: "About", name: "$t:about", url: "/about/", icon: "material-symbols:info-outline-rounded", pageKey: "about", external: false, hidden: false },
		{
			id: "more",
			name: "$t:more",
			icon: "material-symbols:apps-rounded",
			hidden: false,
			children: [
				{ id: "timeline", preset: "Timeline", name: "$t:timeline", url: "/timeline/", icon: "material-symbols:timeline-rounded", pageKey: "timeline", external: false, hidden: false },
				{ id: "projects", preset: "Projects", name: "$t:projects", url: "/projects/", icon: "material-symbols:deployed-code-outline-rounded", pageKey: "projects", external: false, hidden: false },
				{ id: "skills", preset: "Skills", name: "$t:skills", url: "/skills/", icon: "material-symbols:workspaces-outline-rounded", pageKey: "skills", external: false, hidden: false },
			],
		},
	],
};

export const DEFAULT_LIVE2D_SETTINGS = {
	enable: true,
	models: ["/pio/models/NOIR/noir-v3.model3.json"],
	position: "left",
	width: 280,
	height: 250,
	mode: "draggable",
	hiddenOnMobile: true,
	hideAboutMenu: false,
	dialog: {
		welcome: "Welcome to Takiyu's blog!",
		touch: ["What are you doing?", "Stop touching me!", "Don't bully me like that!"],
		home: "Click here to go back to homepage!",
		skin: ["Want to see my new outfit?", "The new outfit looks great~"],
		close: "QWQ See you next time~",
		link: "https://github.com/Takiyu0928/TakiyuHane",
	},
};

export type SpecialFeatureKey = "contextMenu" | "imageBloom" | "umami" | "llms";

export interface SpecialFeatureConfigMeta {
	key: SpecialFeatureKey;
	label: string;
	path: string;
	variable: string;
	commitMessage: string;
}

export const SPECIAL_FEATURE_CONFIGS: Record<SpecialFeatureKey, SpecialFeatureConfigMeta> = {
	contextMenu: {
		key: "contextMenu",
		label: "桌面右键菜单",
		path: "shirones/config/contextMenuConfig.ts",
		variable: "contextMenuConfig",
		commitMessage: "更新桌面右键菜单配置（shirones/config/contextMenuConfig.ts）",
	},
	imageBloom: {
		key: "imageBloom",
		label: "图片辉光占位",
		path: "shirones/config/imageBloomConfig.ts",
		variable: "imageBloomConfig",
		commitMessage: "更新图片辉光占位配置（shirones/config/imageBloomConfig.ts）",
	},
	umami: {
		key: "umami",
		label: "Umami 访问统计",
		path: "shirones/config/umamiConfig.ts",
		variable: "umamiConfig",
		commitMessage: "更新 Umami 访问统计配置（shirones/config/umamiConfig.ts）",
	},
	llms: {
		key: "llms",
		label: "LLMs.txt 与 AI 检索",
		path: "shirones/config/llmsConfig.ts",
		variable: "llmsConfig",
		commitMessage: "更新 LLMs.txt 配置（shirones/config/llmsConfig.ts）",
	},
};

export type ContextMenuActionId = "copySelection" | "backToTop" | "sharePageLink";

export const CONTEXT_MENU_ACTION_OPTIONS: Array<{
	id: ContextMenuActionId;
	label: string;
	description: string;
	icon: string;
}> = [
	{
		id: "copySelection",
		label: "复制选中文本",
		description: "仅在页面存在选中文字时显示",
		icon: "material-symbols:content-copy-rounded",
	},
	{
		id: "backToTop",
		label: "返回顶部",
		description: "页面向下滚动后显示，平滑回到顶部",
		icon: "material-symbols:keyboard-arrow-up-rounded",
	},
	{
		id: "sharePageLink",
		label: "复制页面链接",
		description: "一键复制当前页面分享链接",
		icon: "material-symbols:link-rounded",
	},
];

export const DEFAULT_CONTEXT_MENU_CONFIG = {
	enable: true,
	actions: ["copySelection", "backToTop", "sharePageLink"] as ContextMenuActionId[],
};

export const DEFAULT_IMAGE_BLOOM_CONFIG = {
	enable: true,
	blurRadius: 20,
	opacity: 0.7,
	transitionDuration: 300,
};

export const DEFAULT_UMAMI_CONFIG = {
	enable: false,
	shareUrl: "",
	websiteId: "",
	scriptUrl: "",
};

export const DEFAULT_LLMS_CONFIG = {
	enable: true,
	generateFull: true,
	siteSummary: "",
	descriptionMaxLength: 200,
	excludeTags: ["secret", "private"],
	excludeCategories: [] as string[],
	corePages: [
		{ title: "Home", url: "/", description: "Main blog entrance and latest post stream." },
		{ title: "About", url: "/about/", description: "Author profile, technical stack, and background." },
		{ title: "Archive", url: "/archive/", description: "Chronological index of all published writings." },
	],
	customSections: [] as Array<{
		title: string;
		description?: string;
		items: Array<{ title: string; url: string; description?: string }>;
	}>,
};

const SECRET_VALUE_PREFIX_RE = /^(?:sk-|pk_|ghp_|gho_|ghu_|ghs_|ghr_|github_pat_|xox[baprs]-|AIza|AKIA|eyJ[A-Za-z0-9_-]{8,}\.)/i;
const SECRET_KEYWORD_RE = /(?:^|[\s?&;#:=])(?:api[_-]?key|apikey|secret|access[_-]?token|auth[_-]?token|bearer|password|passwd|private[_-]?key|client[_-]?secret|session[_-]?secret)(?:[\s:=]|$)/i;
const SENSITIVE_QUERY_KEYS = new Set([
	"key",
	"apikey",
	"api_key",
	"api-key",
	"token",
	"access_token",
	"auth",
	"authorization",
	"secret",
	"password",
	"passwd",
	"private_key",
]);
const UMAMI_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function looksLikeSecret(value: string): boolean {
	const trimmed = value.trim();
	if (!trimmed) return false;
	if (SECRET_VALUE_PREFIX_RE.test(trimmed)) return true;
	if (/\bbearer\s+\S+/i.test(trimmed)) return true;
	if (SECRET_KEYWORD_RE.test(trimmed)) return true;
	return false;
}

function validatePublicHttpsUrl(raw: string, fieldLabel: string): string | null {
	const value = raw.trim();
	if (!value) return null;
	if (/\s/.test(value)) return `${fieldLabel}不能包含空格。`;
	if (looksLikeSecret(value)) return "禁止在公开前端配置中填写密钥、Token 或凭据。";
	let parsed: URL;
	try {
		parsed = new URL(value);
	} catch {
		return "请输入有效的 https:// 公开链接。";
	}
	if (parsed.protocol !== "https:") {
		return "请使用 https:// 开头的公开地址。";
	}
	if (!parsed.hostname || !parsed.hostname.includes(".")) {
		return "请输入包含有效域名的公开链接。";
	}
	if (parsed.username || parsed.password) {
		return "禁止在链接中包含账号密码或认证凭据。";
	}
	for (const key of parsed.searchParams.keys()) {
		if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
			return "禁止在公开前端配置中填写密钥、Token 或凭据。";
		}
	}
	if (!parsed.pathname || parsed.pathname === "/") {
		return "请填写完整的公开资源路径。";
	}
	return null;
}

export interface UmamiValidationResult {
	valid: boolean;
	shareUrlError: string;
	websiteIdError: string;
	scriptUrlError: string;
	formError: string;
}

export function validateUmamiConfig(input: {
	enable?: boolean;
	shareUrl?: string;
	websiteId?: string;
	scriptUrl?: string;
}): UmamiValidationResult {
	const enable = Boolean(input.enable);
	const shareUrl = String(input.shareUrl || "").trim();
	const websiteId = String(input.websiteId || "").trim();
	const scriptUrl = String(input.scriptUrl || "").trim();

	let shareUrlError = "";
	let websiteIdError = "";
	let scriptUrlError = "";
	let formError = "";

	if (shareUrl) {
		const err = validatePublicHttpsUrl(shareUrl, "公开分享链接");
		if (err) shareUrlError = err;
	}

	if (scriptUrl) {
		const err = validatePublicHttpsUrl(scriptUrl, "采集脚本链接");
		if (err) scriptUrlError = err;
	}

	if (websiteId) {
		if (/\s/.test(websiteId) || looksLikeSecret(websiteId)) {
			websiteIdError = "禁止在公开前端配置中填写密钥、Token 或凭据。";
		} else if (!UMAMI_UUID_RE.test(websiteId)) {
			websiteIdError = "Website ID 需为标准公开 UUID（如 12345678-1234-1234-1234-1234567890ab）。";
		}
	}

	if (Boolean(websiteId) !== Boolean(scriptUrl)) {
		formError = "Website ID 与采集脚本 URL 需成对填写才能启用访问采集。";
	} else if (enable && !shareUrl && !(websiteId && scriptUrl)) {
		formError = "开启统计后，请至少填写公开分享 URL，或成对填写 Website ID 与采集脚本 URL。";
	}

	return {
		valid: !shareUrlError && !websiteIdError && !scriptUrlError && !formError,
		shareUrlError,
		websiteIdError,
		scriptUrlError,
		formError,
	};
}

export function validateImageBloomConfig(input: {
	enable?: boolean;
	blurRadius?: unknown;
	opacity?: unknown;
	transitionDuration?: unknown;
}): string | null {
	const blurRadius = Number(input.blurRadius);
	if (!Number.isFinite(blurRadius) || blurRadius < 0 || blurRadius > 100) {
		return "模糊半径需在 0 至 100 px 之间。";
	}
	const opacity = Number(input.opacity);
	if (!Number.isFinite(opacity) || opacity < 0 || opacity > 1) {
		return "不透明度需在 0 至 1 之间。";
	}
	const transitionDuration = Number(input.transitionDuration);
	if (!Number.isFinite(transitionDuration) || transitionDuration < 0 || transitionDuration > 3000) {
		return "过渡时长需在 0 至 3000 ms 之间。";
	}
	return null;
}

export function validateLlmsConfig(input: {
	descriptionMaxLength?: unknown;
	corePages?: Array<{ title?: string; url?: string; description?: string }>;
	customSections?: Array<{
		title?: string;
		description?: string;
		items?: Array<{ title?: string; url?: string; description?: string }>;
	}>;
}): string | null {
	const maxLen = Number(input.descriptionMaxLength);
	if (!Number.isFinite(maxLen) || !Number.isInteger(maxLen) || maxLen < 20 || maxLen > 2000) {
		return "摘要截断字数需为 20 至 2000 之间的整数。";
	}
	const isSafeLinkUrl = (url: string) => {
		const trimmed = url.trim();
		return trimmed.startsWith("/") || /^https?:\/\/\S+$/i.test(trimmed);
	};
	for (const page of input.corePages || []) {
		if (!String(page.title || "").trim()) return "核心引导页面的标题不能为空。";
		if (!isSafeLinkUrl(String(page.url || ""))) return "核心引导页面链接需以 / 或 http(s):// 开头。";
	}
	for (const sec of input.customSections || []) {
		if (!String(sec.title || "").trim()) return "自定义扩展章节的标题不能为空。";
		for (const item of sec.items || []) {
			if (!String(item.title || "").trim()) return "自定义扩展条目的标题不能为空。";
			if (!isSafeLinkUrl(String(item.url || ""))) return "自定义扩展条目链接需以 / 或 http(s):// 开头。";
		}
	}
	return null;
}

export interface BilingualOutputItem {
	id: string;
	label: string;
	description: string;
	icon: string;
	alwaysOn: boolean;
	enabled: boolean;
	enPath: string;
	zhPath: string;
}

export function buildBilingualOutputs(llmsEnabled: boolean, llmsFullEnabled: boolean): BilingualOutputItem[] {
	return [
		{
			id: "rss",
			label: "RSS 订阅",
			description: "标准 RSS 2.0 订阅源，供阅读器订阅更新。",
			icon: "material-symbols:rss-feed-rounded",
			alwaysOn: true,
			enabled: true,
			enPath: "/rss.xml",
			zhPath: "/zh-cn/rss.xml",
		},
		{
			id: "atom",
			label: "Atom 订阅",
			description: "标准 Atom 1.0 订阅源，兼容主流 RSS/Atom 客户端。",
			icon: "material-symbols:podcasts-rounded",
			alwaysOn: true,
			enabled: true,
			enPath: "/atom.xml",
			zhPath: "/zh-cn/atom.xml",
		},
		{
			id: "sitemap",
			label: "站点地图（Sitemap）",
			description: "供搜索引擎收录公开页面的 XML 站点地图索引。",
			icon: "material-symbols:account-tree-outline-rounded",
			alwaysOn: true,
			enabled: true,
			enPath: "/sitemap-index.xml",
			zhPath: "/zh-cn/sitemap-index.xml",
		},
		{
			id: "robots",
			label: "爬虫协议（robots.txt）",
			description: "声明抓取规则与双语 Sitemap 入口地址。",
			icon: "material-symbols:smart-toy-outline-rounded",
			alwaysOn: true,
			enabled: true,
			enPath: "/robots.txt",
			zhPath: "/zh-cn/robots.txt",
		},
		{
			id: "llms",
			label: "AI 精简索引（llms.txt）",
			description: "受上方 LLMs.txt 总开关控制，面向大模型的站点结构化目录。",
			icon: "material-symbols:auto-awesome-outline-rounded",
			alwaysOn: false,
			enabled: llmsEnabled,
			enPath: "/llms.txt",
			zhPath: "/zh-cn/llms.txt",
		},
		{
			id: "llms-full",
			label: "AI 全文汇编（llms-full.txt）",
			description: "受上方 LLMs.txt 总开关与全量正文开关共同控制。",
			icon: "material-symbols:description-outline-rounded",
			alwaysOn: false,
			enabled: llmsEnabled && llmsFullEnabled,
			enPath: "/llms-full.txt",
			zhPath: "/zh-cn/llms-full.txt",
		},
	];
}

export async function adminApi(action: string, payload: Record<string, unknown> = {}) {
	const response = await fetch("/api/admin", {
		method: "POST",
		credentials: "same-origin",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ action, ...payload }),
	});
	const data = await response.json().catch(() => ({}));
	if (!response.ok) {
		const err = new Error(data.error || `请求失败（${response.status}）`) as Error & { status?: number };
		err.status = response.status;
		throw err;
	}
	return data;
}

export function clone<T>(value: T): T {
	return value == null ? value : JSON.parse(JSON.stringify(value));
}

export function slugify(value: string): string {
	return (
		String(value || "new-post")
			.trim()
			.toLowerCase()
			.replace(/[^\p{L}\p{N}]+/gu, "-")
			.replace(/^-|-$/g, "") || `entry-${Date.now()}`
	);
}

export function fileName(path: string): string {
	return String(path).split("/").pop() || path;
}

export function rawText(value: unknown): string {
	if (value && typeof value === "object" && "__raw" in value && typeof (value as { __raw: unknown }).__raw === "string") {
		return (value as { __raw: string }).__raw;
	}
	return value == null ? "" : String(value);
}

export function resolveImageUrl(
	path: string,
	files: TreeFile[],
	repo: RepoInfo | null,
	demo: boolean,
	assetBase: string,
	contextDir = "",
): string {
	if (!path) return "";
	const raw = String(path).trim();
	if (/^(?:https?:\/\/|data:image\/)/i.test(raw)) return raw;
	if (raw.startsWith("/admin/")) return raw;

	// Relative path next to a post (e.g. "./cover.webp")
	if (raw.startsWith("./") && contextDir) {
		const relCandidate = `${contextDir.replace(/\/+$/, "")}/${raw.slice(2)}`;
		if (files.some((f) => f.path === relCandidate)) {
			if (demo && assetBase) return `${assetBase}${relCandidate}`;
			return `https://raw.githubusercontent.com/${repo?.owner || "Takiyu0928"}/${repo?.repo || "TakiyuHane"}/${repo?.branch || "main"}/${relCandidate}`;
		}
	}

	// Shirone relative asset path (e.g. "../shirones/assets/images/Takiyu.png")
	const normalizedShirones = raw.replace(/^(?:\.\.\/)+/, "");
	if (normalizedShirones.startsWith("shirones/")) {
		if (demo && assetBase) return `${assetBase}${normalizedShirones}`;
		return `https://raw.githubusercontent.com/${repo?.owner || "Takiyu0928"}/${repo?.repo || "TakiyuHane"}/${repo?.branch || "main"}/${normalizedShirones}`;
	}

	const stripped = raw.replace(/^\.\//, "").replace(/^\//, "");
	const candidates = [raw.replace(/^\//, ""), `public/${stripped}`, `shirones/${stripped}`];
	const clean =
		candidates.find((c) => files.some((f) => f.path === c)) ||
		(raw.startsWith("/") ? `public/${stripped}` : stripped);

	// In merged TakiyuHane site, public/* is served directly at /... as well
	if (clean.startsWith("public/") && (!demo || !assetBase)) {
		return `/${clean.slice("public/".length)}`;
	}
	if (demo && assetBase) return `${assetBase}${clean}`;
	return `https://raw.githubusercontent.com/${repo?.owner || "Takiyu0928"}/${repo?.repo || "TakiyuHane"}/${repo?.branch || "main"}/${clean}`;
}

export interface ProfileLinkItem {
	name: string;
	icon: string;
	url: string;
	[key: string]: unknown;
}

export interface ProfileLinkFieldErrors {
	name: string;
	icon: string;
	url: string;
}

export const PROFILE_SOCIAL_ICON_CHOICES: Array<{ icon: string; label: string }> = [
	{ icon: "fa7-brands:github", label: "GitHub" },
	{ icon: "fa7-brands:bilibili", label: "Bilibili" },
	{ icon: "fa7-brands:x-twitter", label: "X / Twitter" },
	{ icon: "fa7-brands:youtube", label: "YouTube" },
	{ icon: "fa7-brands:discord", label: "Discord" },
	{ icon: "fa7-brands:telegram", label: "Telegram" },
	{ icon: "material-symbols:mail-outline-rounded", label: "Email" },
	{ icon: "material-symbols:rss-feed-rounded", label: "RSS" },
	{ icon: "material-symbols:language", label: "Website" },
];

const ICONIFY_NAME_RE = /^[a-z0-9][a-z0-9-]*:[a-z0-9][a-z0-9_-]*$/i;

export function validateProfileLinkUrl(raw: string): string {
	const value = String(raw || "").trim();
	if (!value) return "请填写链接地址。";
	if (/\s/.test(value)) return "链接地址不能包含空格。";
	if (value.startsWith("/")) {
		if (value.startsWith("//")) return "请填写有效的 http(s)://、mailto: 或站内 / 开头链接。";
		return "";
	}
	if (/^mailto:[^\s@]+@[^\s@]+\.[^\s@]+$/i.test(value)) return "";
	try {
		const parsed = new URL(value);
		if ((parsed.protocol === "https:" || parsed.protocol === "http:") && parsed.hostname) {
			return "";
		}
	} catch {}
	return "请填写有效的 http(s)://、mailto: 或站内 / 开头链接。";
}

export function validateProfileLinkItem(item: Partial<ProfileLinkItem>): ProfileLinkFieldErrors {
	const name = String(item?.name || "").trim();
	const icon = String(item?.icon || "").trim();
	const url = String(item?.url || "").trim();
	return {
		name: name ? "" : "请填写链接名称。",
		icon: !icon
			? "请填写图标名称。"
			: !ICONIFY_NAME_RE.test(icon)
				? "图标格式需为 集合名:图标名（如 fa7-brands:github）。"
				: "",
		url: validateProfileLinkUrl(url),
	};
}

export function validateProfileLinks(links: Array<Partial<ProfileLinkItem>>): {
	valid: boolean;
	errors: ProfileLinkFieldErrors[];
	firstError: string;
} {
	const errors = (links || []).map((item) => validateProfileLinkItem(item));
	let firstError = "";
	for (let i = 0; i < errors.length; i += 1) {
		const e = errors[i];
		const msg = e.name || e.icon || e.url;
		if (msg) {
			firstError = `第 ${i + 1} 条社交链接：${msg}`;
			break;
		}
	}
	return { valid: !firstError, errors, firstError };
}

export type SeriesStatus = "ongoing" | "completed";

export interface SeriesEntry {
	path: string;
	slug: string;
	title: string;
	status: SeriesStatus;
	defaultCategory: string;
	body: string;
	postCount: number;
	unreadable?: boolean;
}

const SAFE_SERIES_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function suggestSeriesSlug(raw: string): string {
	return String(raw || "")
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-+|-+$/g, "")
		.slice(0, 64);
}

export function validateSeriesSlug(raw: string, existingSlugs: string[] = []): string {
	const slug = String(raw || "").trim();
	if (!slug) return "请填写专栏标识（slug）。";
	if (slug.length > 64) return "专栏标识长度不能超过 64 个字符。";
	if (!SAFE_SERIES_SLUG_RE.test(slug)) {
		return "专栏标识仅支持小写字母、数字和短横线，且不能以短横线开头或结尾。";
	}
	const lower = slug.toLowerCase();
	if (existingSlugs.some((s) => s.toLowerCase() === lower)) {
		return "该专栏标识已存在，请更换其他标识以避免覆盖已有专栏。";
	}
	return "";
}

export function validateSeriesOrderText(raw: string): { valid: boolean; value: number | undefined; error: string } {
	const trimmed = String(raw ?? "").trim();
	if (!trimmed) return { valid: true, value: undefined, error: "" };
	if (!/^-?\d+$/.test(trimmed)) {
		return { valid: false, value: undefined, error: "专栏排序需为整数（可留空）。" };
	}
	const num = Number(trimmed);
	if (!Number.isSafeInteger(num)) {
		return { valid: false, value: undefined, error: "专栏排序需为有效整数。" };
	}
	return { valid: true, value: num, error: "" };
}

export function stringifySeries(
	data: { title: string; status: SeriesStatus; defaultCategory?: string; [key: string]: unknown },
	body: string,
): string {
	const order = ["title", "status", "defaultCategory"];
	const clean: Record<string, unknown> = {
		...data,
		title: String(data.title || "").trim(),
		status: data.status === "completed" ? "completed" : "ongoing",
	};
	const defaultCategory = String(data.defaultCategory || "").trim();
	if (defaultCategory) clean.defaultCategory = defaultCategory;
	else delete clean.defaultCategory;

	const keys = [
		...order.filter((key) => clean[key] !== undefined && clean[key] !== ""),
		...Object.keys(clean).filter((key) => !order.includes(key) && clean[key] !== undefined && clean[key] !== ""),
	];
	const trimmedBody = String(body || "").replace(/^\s+/, "");
	return `---\n${keys.map((key) => `${key}: ${yamlValue(clean[key])}`).join("\n")}\n---\n${trimmedBody ? `\n${trimmedBody}\n` : ""}`;
}

export function serializeSeriesPreservingRaw(
	original: string,
	prevData: Record<string, any>,
	nextData: { title: string; status: SeriesStatus; defaultCategory?: string; [key: string]: unknown },
	prevBody: string,
	nextBody: string,
): string {
	const match = (original || "").match(/^---[^\S\r\n]*\r?\n([\s\S]*?)\r?\n---[^\S\r\n]*(?:\r?\n|$)/);
	if (!match) return stringifySeries(nextData, nextBody);
	const eol = original.includes("\r\n") ? "\r\n" : "\n";
	const lines = match[1].split(/\r?\n/);
	const removableEmptyKeys = new Set(["defaultCategory"]);
	for (const [key, value] of Object.entries(nextData)) {
		const prevVal = prevData[key];
		if (value === prevVal || (value !== undefined && prevVal !== undefined && JSON.stringify(value) === JSON.stringify(prevVal))) {
			continue;
		}
		const keyRe = new RegExp(`^${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:(?:\\s|$)`);
		const index = lines.findIndex((line) => keyRe.test(line));
		const shouldRemove = value === undefined || (removableEmptyKeys.has(key) && value === "");
		if (index < 0) {
			if (!shouldRemove && value !== "") {
				lines.push(`${key}: ${yamlValue(value)}`);
			}
			continue;
		}
		let end = index + 1;
		while (end < lines.length && /^\s+\S/.test(lines[end])) end += 1;
		lines.splice(index, end - index, ...(shouldRemove ? [] : [`${key}: ${yamlValue(value)}`]));
	}
	const originalBody = original.slice(match[0].length);
	const bodyOut = nextBody === prevBody ? originalBody : `${eol}${nextBody}`;
	return `---${eol}${lines.join(eol)}${eol}---${eol}${bodyOut}`;
}

export function parseFrontmatter(source: string): { data: Record<string, any>; body: string; raw: string } {
	const match = String(source).match(/^---\s*\r?\n([\s\S]*?)\r?\n---\s*\r?\n?/);
	if (!match) return { data: {}, body: source, raw: "" };
	const data: Record<string, any> = {};
	const lines = match[1].split(/\r?\n/);
	for (let i = 0; i < lines.length; i += 1) {
		const line = lines[i];
		const hit = line.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
		if (!hit) continue;
		const key = hit[1];
		let value: any = hit[2].trim();
		if (value === "" && i + 1 < lines.length && /^\s+-\s+/.test(lines[i + 1])) {
			// Multiline YAML list (e.g. moment images or tags)
			const items: any[] = [];
			while (i + 1 < lines.length && /^\s+/.test(lines[i + 1])) {
				i += 1;
				const itemLine = lines[i].trim();
				if (itemLine.startsWith("- ")) {
					const rest = itemLine.slice(2).trim();
					const kv = rest.match(/^([A-Za-z][\w-]*):\s*(.*)$/);
					if (kv) {
						const obj: Record<string, string> = { [kv[1]]: kv[2].replace(/^['"]|['"]$/g, "") };
						while (i + 1 < lines.length && /^\s{4,}[A-Za-z][\w-]*:/.test(lines[i + 1])) {
							i += 1;
							const sub = lines[i].trim().match(/^([A-Za-z][\w-]*):\s*(.*)$/);
							if (sub) obj[sub[1]] = sub[2].replace(/^['"]|['"]$/g, "");
						}
						items.push(obj);
					} else {
						items.push(rest.replace(/^['"]|['"]$/g, ""));
					}
				}
			}
			data[key] = items;
			continue;
		}
		if (/^\[.*\]$/.test(value)) {
			try {
				value = JSON.parse(value);
			} catch {
				value = value
					.slice(1, -1)
					.split(",")
					.map((item: string) => item.trim().replace(/^['"]|['"]$/g, ""))
					.filter(Boolean);
			}
		} else if (/^(true|false)$/.test(value)) {
			value = value === "true";
		} else if (key === "seriesOrder" && /^-?\d+$/.test(value)) {
			value = Number(value);
		} else {
			value = value.replace(/^['"]|['"]$/g, "");
		}
		data[key] = value;
	}
	return { data, body: source.slice(match[0].length), raw: match[1] };
}

function yamlValue(value: unknown): string {
	if (Array.isArray(value)) return JSON.stringify(value);
	if (typeof value === "boolean" || typeof value === "number") return String(value);
	return JSON.stringify(value ?? "");
}

export function stringifyPost(data: Record<string, any>, body: string): string {
	const order = [
		"title", "published", "updated", "description", "image", "tags",
		"category", "pinned", "draft", "hidden", "comment", "series", "seriesOrder", "lang",
	];
	const keys = [
		...order.filter((key) => data[key] !== undefined && data[key] !== ""),
		...Object.keys(data).filter((key) => !order.includes(key) && data[key] !== undefined && data[key] !== ""),
	];
	return `---\n${keys.map((key) => `${key}: ${yamlValue(data[key])}`).join("\n")}\n---\n\n${String(body || "").replace(/^\s+/, "")}`;
}

export function stringifyMoment(data: Record<string, any>, body: string): string {
	const lines: string[] = [];
	lines.push(`published: ${data.published || new Date().toISOString()}`);
	if (data.pinned) lines.push("pinned: true");
	if (data.draft) lines.push("draft: true");
	if (data.location) lines.push(`location: ${JSON.stringify(data.location)}`);
	if (data.mood) lines.push(`mood: ${JSON.stringify(data.mood)}`);
	if (Array.isArray(data.tags) && data.tags.length > 0) {
		lines.push(`tags: [${data.tags.map((t: string) => JSON.stringify(t)).join(", ")}]`);
	}
	if (Array.isArray(data.images) && data.images.length > 0) {
		lines.push("images:");
		for (const img of data.images) {
			const src = typeof img === "string" ? img : img?.src;
			if (!src) continue;
			lines.push(`  - src: ${JSON.stringify(src)}`);
			if (typeof img === "object" && img?.alt) lines.push(`    alt: ${JSON.stringify(img.alt)}`);
		}
	}
	return `---\n${lines.join("\n")}\n---\n\n${String(body || "").replace(/^\s+/, "")}\n`;
}

export function serializePostPreservingRaw(
	original: string,
	prevData: Record<string, any>,
	nextData: Record<string, any>,
	prevBody: string,
	nextBody: string,
	isAbout: boolean,
): string {
	if (isAbout) return nextBody;
	const match = (original || "").match(/^---[^\S\r\n]*\r?\n([\s\S]*?)\r?\n---[^\S\r\n]*(?:\r?\n|$)/);
	if (!match) return stringifyPost(nextData, nextBody);
	const eol = original.includes("\r\n") ? "\r\n" : "\n";
	const lines = match[1].split(/\r?\n/);
	const removableEmptyKeys = new Set(["updated", "series", "seriesOrder"]);
	for (const [key, value] of Object.entries(nextData)) {
		const prevVal = prevData[key];
		if (value === prevVal || (value !== undefined && prevVal !== undefined && JSON.stringify(value) === JSON.stringify(prevVal))) {
			continue;
		}
		const keyRe = new RegExp(`^${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}:(?:\\s|$)`);
		const index = lines.findIndex((line) => keyRe.test(line));
		const shouldRemove = value === undefined || (removableEmptyKeys.has(key) && value === "");
		if (index < 0) {
			if (!shouldRemove && value !== "") lines.push(`${key}: ${yamlValue(value)}`);
			continue;
		}
		let end = index + 1;
		while (end < lines.length && /^\s+\S/.test(lines[end])) end += 1;
		lines.splice(index, end - index, ...(shouldRemove ? [] : [`${key}: ${yamlValue(value)}`]));
	}
	const originalBody = original.slice(match[0].length);
	const bodyOut = nextBody === prevBody ? originalBody : `${eol}${nextBody}`;
	return `---${eol}${lines.join(eol)}${eol}---${eol}${bodyOut}`;
}

function escapeHtml(value = ""): string {
	return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char] || char));
}

function inlineMd(text: string): string {
	return escapeHtml(text)
		.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" style="max-width:100%;border-radius:12px" />')
		.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
		.replace(/`([^`]+)`/g, "<code>$1</code>")
		.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
		.replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

export function renderMarkdown(source = ""): string {
	const blocks: string[] = [];
	const lines = String(source).split(/\r?\n/);
	let inCode = false;
	let code: string[] = [];
	let list: string[] = [];
	const flushList = () => {
		if (list.length) {
			blocks.push(`<ul>${list.map((item) => `<li>${inlineMd(item)}</li>`).join("")}</ul>`);
			list = [];
		}
	};
	for (const line of lines) {
		if (line.startsWith("```")) {
			flushList();
			if (inCode) {
				blocks.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
				code = [];
				inCode = false;
			} else {
				inCode = true;
			}
			continue;
		}
		if (inCode) {
			code.push(line);
			continue;
		}
		if (/^\s*[-*]\s+/.test(line)) {
			list.push(line.replace(/^\s*[-*]\s+/, ""));
			continue;
		}
		flushList();
		if (!line.trim()) continue;
		const heading = line.match(/^(#{1,4})\s+(.*)$/);
		if (heading) blocks.push(`<h${heading[1].length}>${inlineMd(heading[2])}</h${heading[1].length}>`);
		else if (line.startsWith("> ")) blocks.push(`<blockquote>${inlineMd(line.slice(2))}</blockquote>`);
		else blocks.push(`<p>${inlineMd(line)}</p>`);
	}
	flushList();
	if (inCode) blocks.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
	return blocks.join("") || "<p>正文为空。</p>";
}

export function fileBase64(file: File): Promise<string> {
	return new Promise((resolve, reject) => {
		const reader = new FileReader();
		reader.onload = () => resolve(String(reader.result).split(",")[1]);
		reader.onerror = () => reject(new Error(`读取文件失败：${file.name}`));
		reader.readAsDataURL(file);
	});
}
