export type ManagedUiLanguage = "zh_CN" | "en";

/**
 * Bidirectional zh_CN <-> en UI dictionary for the 6 Managed Settings forms
 * (ManagedArticleForm, ManagedLicenseForm, ManagedCommentForm, ManagedFabForm,
 * ManagedGamesEditor, ManagedCompassEditor) and ManagedSettingsEditor.
 *
 * Registered after existing AdminLanguageFab pairs so existing entries are never overridden.
 */
export const MANAGED_TRANSLATION_PAIRS: ReadonlyArray<[string, string]> = [
	// ManagedSettingsEditor wrapper
	["正在加载当前配置…", "Loading current configuration…"],
	["暂不支持的配置分组：", "Unsupported config section:"],
	["(空)", "(empty)"],

	// Common controls & validation across Managed* forms
	["确认删", "Confirm"],
	["取消", "Cancel"],
	["删除条目", "Delete Item"],
	["图标预览", "Icon Preview"],
	["添加标签", "Add Tags"],
	["输入标签后按回车或点击添加（支持逗号分隔）", "Type tags and press Enter or click Add (comma-separated)"],
	["唯一标识（id，必填）", "Unique ID (id, required)"],
	["该 id 与列表中其他条目重复，请保持唯一。", "This ID duplicates another entry; keep IDs unique."],
	["未知", "Unknown"],

	// 1. ManagedArticleForm
	["必填项，请输入整数。", "Required. Please enter an integer."],
	["请输入整数，不支持小数或非数字内容。", "Enter a whole number; decimals and non-numeric input are not allowed."],
	["不能小于 0。", "Cannot be less than 0."],
	["最后更新提示", "Last Updated Notice"],
	["控制文章页顶部“最后更新于”时效提醒的显示条件。", "Controls when the 'Last Updated' freshness banner appears at the top of posts."],
	["启用最后更新提示", "Enable Last Updated Notice"],
	["关闭后文章页不渲染最后更新提示横幅。", "Hides the last-updated freshness banner on post pages when disabled."],
	["最少间隔天数（天，必填）", "Minimum Age (days, required)"],
	["按 UTC 日历日计算；0 表示立即显示，默认 90 天。", "Calculated by UTC calendar days; 0 shows immediately, default is 90 days."],
	["文末延伸阅读", "Post-End Discovery"],
	["配置文章底部的相关文章与随机推荐数量（单项上限 6 篇）。", "Configure related and random post counts at the bottom of posts (max 6 each)."],
	["启用延伸阅读区域", "Enable Discovery Section"],
	["总开关关闭后，构建阶段不计算且不渲染文末推荐区块。", "When off, skips computing and rendering post-end recommendations at build time."],
	["相关文章推荐", "Related Posts"],
	["仅展示至少共享一个标签或分类的文章。", "Shows only posts sharing at least one tag or category."],
	["启用相关文章推荐", "Enable Related Posts"],
	["最多显示数量（0–6，必填）", "Max Display Count (0–6, required)"],
	["整数 0–6，默认 3 篇。", "Integer 0–6, default 3."],
	["随机文章推荐", "Random Posts"],
	["按当前文章稳定抽样，同一构建中结果固定。", "Deterministically sampled per post; stable within the same build."],
	["启用随机文章推荐", "Enable Random Posts"],
	["整数 0–6，默认 2 篇。", "Integer 0–6, default 2."],
	[
		"当前相关推荐与随机推荐均未启用或数量均为 0，文章页将不会渲染延伸阅读区块。",
		"Both related and random recommendations are disabled or set to 0; the discovery section will not render.",
	],
	["文章分享与海报", "Post Share & Poster"],
	["控制文章末尾的分享工具条及分享海报默认排版选项。", "Controls the share toolbar at the end of posts and default share poster layout."],
	["启用文章分享区块", "Enable Share Section"],
	["关闭后不渲染分享按钮与海报工具，不引入客户端脚本水合。", "Omits share buttons, poster tools, and client-side hydration when disabled."],
	["海报默认包含文章封面", "Include Cover Image in Poster"],
	["封面缺失或不可用时会自动降级为无封面排版。", "Automatically falls back to a coverless layout if the cover is missing or unavailable."],

	// 2. ManagedLicenseForm
	["署名-非商业性使用-相同方式共享", "Attribution-NonCommercial-ShareAlike"],
	["署名", "Attribution"],
	["署名-相同方式共享", "Attribution-ShareAlike"],
	["署名-非商业性使用", "Attribution-NonCommercial"],
	["放弃版权（公有领域）", "No Rights Reserved (Public Domain)"],
	["启用版权声明时，协议名称为必填项。", "License name is required when license notice is enabled."],
	["启用版权声明时，协议链接为必填项。", "License URL is required when license notice is enabled."],
	["请输入以 http:// 或 https:// 开头的完整链接。", "Enter a full URL starting with http:// or https://."],
	["全站文章版权声明", "Site-Wide Article License"],
	[
		"文章页默认展示此知识共享或自定义许可协议；单篇文章可通过 frontmatter 单独覆写。",
		"Default Creative Commons or custom license shown on posts; can be overridden per post via frontmatter.",
	],
	["启用文章版权声明", "Enable Article License"],
	["关闭后默认不显示文章底部版权声明卡片。", "Hides the license card at the bottom of posts by default when disabled."],
	["常用协议快捷填充", "Quick License Presets"],
	["协议名称（必填）", "License Name (Required)"],
	["显示在版权卡片中的许可协议标题。", "License title displayed in the copyright card."],
	["协议详情链接（必填）", "License URL (Required)"],
	["点击协议名称后跳转的官方许可说明地址。", "Official license deed URL opened when clicking the license name."],
	["展示预览", "Display Preview"],
	["未填写协议名称", "No license name set"],
	["未填写协议链接", "No license URL set"],

	// 3. ManagedCommentForm
	["关闭（none）", "Disabled (none)"],
	["不挂载任何评论系统", "Do not mount any comment system"],
	["轻量无服务评论，填写公开 envId", "Lightweight serverless comments via public envId"],
	["基于 GitHub Discussions", "Powered by GitHub Discussions"],
	["独立服务端评论，填写公开 serverURL", "Self-hosted comment server via public serverURL"],
	["pathname（按文章路径，推荐）", "pathname (by post path, recommended)"],
	["url（按完整 URL）", "url (by full URL)"],
	["title（按页面标题）", "title (by page title)"],
	["og:title（按 OpenGraph 标题）", "og:title (by OpenGraph title)"],
	["specific（按文章稳定标识）", "specific (by stable post ID)"],
	["number（按 Discussion 编号）", "number (by Discussion number)"],
	["最新", "Latest"],
	["最早", "Oldest"],
	["最热", "Hottest"],
	["允许登录", "Login Optional"],
	["禁用登录", "Login Disabled"],
	["强制登录", "Login Required"],
	["昵称 (nick)", "Nickname (nick)"],
	["邮箱 (mail)", "Email (mail)"],
	["网址 (link)", "Website (link)"],
	["启用 Twikoo 时，环境 ID（envId）为必填项。", "Environment ID (envId) is required when Twikoo is enabled."],
	["启用 Giscus 时，公开仓库（owner/repo）为必填项。", "Public repository (owner/repo) is required when Giscus is enabled."],
	["格式应为 owner/repo（例如 user/blog-comments）。", "Format must be owner/repo (e.g. user/blog-comments)."],
	["启用 Giscus 时，仓库 ID（repoId）为必填项。", "Repository ID (repoId) is required when Giscus is enabled."],
	["启用 Giscus 时，分类 ID（categoryId）为必填项。", "Category ID (categoryId) is required when Giscus is enabled."],
	["启用 Waline 时，服务端公开地址（serverURL）为必填项。", "Public server URL (serverURL) is required when Waline is enabled."],
	["仅支持 http:// 或 https:// 协议地址。", "Only http:// or https:// URLs are supported."],
	["请输入有效的 HTTP(S) 服务端 URL（如 https://comments.example.com）。", "Enter a valid HTTP(S) server URL (e.g. https://comments.example.com)."],
	["请输入每页评论条数（正整数）。", "Enter comments per page (positive integer)."],
	["请输入 1–100 之间的整数。", "Enter an integer between 1 and 100."],
	["安全提示：仅填写公开前端参数，切勿填写任何密钥", "Security Notice: Public frontend settings only — never enter secrets"],
	[
		"评论配置会直接输出到公开静态页面与仓库源码。请仅填写公开服务地址、公开仓库/ID 等非敏感信息，严禁填入 API Secret、管理密码、Private Token 或人机验证密钥；脚本 CDN 地址、样式链接等高级项已隐藏并保留原配置值。",
		"Comment config is written directly into public static pages and repository source. Enter only public server URLs and repo IDs — never API secrets, admin passwords, private tokens, or captcha keys. Script CDN and style URLs remain hidden and preserved.",
	],
	["评论系统总控", "Comment System Controls"],
	["关闭或选择 none 时不产生外部网络请求与额外 DOM 占位。", "Makes zero external requests and renders no extra DOM when disabled or set to none."],
	["全局启用评论功能", "Enable Comments Globally"],
	["单篇文章仍可通过 frontmatter 的 comment: false 单独关闭。", "Individual posts can still disable comments via comment: false in frontmatter."],
	["评论提供商", "Comment Provider"],
	["视口懒加载（推荐开启）", "Viewport Lazy Loading (Recommended)"],
	["视口懒加载", "Viewport Lazy Loading"],
	["读者滚动接近评论区时才动态加载评论组件，减少首屏开销。", "Loads the comment widget only when readers scroll near it to reduce initial load."],
	[
		"已开启全局评论开关，但提供商仍为 none，文章页不会渲染评论区；请选择 Twikoo、Giscus 或 Waline。",
		"Global comments are enabled, but the provider is still none. Choose Twikoo, Giscus, or Waline to render comments.",
	],
	[
		"当前未启用任何评论提供商（provider: none），无需配置额外参数。已有的其他提供商配置会在后台保留。",
		"No comment provider active (provider: none). Existing settings for other providers are preserved in the config.",
	],
	["Twikoo 公开参数", "Twikoo Public Settings"],
	[
		"填写 Twikoo 公开环境 ID 或服务端地址；客户端脚本 CDN 地址保持配置文件默认设置。",
		"Enter your public Twikoo environment ID or server URL; the client script CDN remains as configured.",
	],
	["环境 ID / 服务端公开地址（envId，必填）", "Environment ID / Public Server URL (envId, required)"],
	["https://your-twikoo.vercel.app 或腾讯云环境 ID", "https://your-twikoo.vercel.app or CloudBase envId"],
	[
		"仅填写 Twikoo 前端连接所需的公开环境 ID 或公开 URL，勿填管理密码。",
		"Enter only the public envId or URL needed by the frontend; never enter an admin password.",
	],
	["评论语言（lang）", "Comment Language (lang)"],
	["auto（跟随站点）", "auto (follow site)"],
	["输入框占位提示（placeholder，可选）", "Input Placeholder (placeholder, optional)"],
	["留空则不显示自定义占位提示。", "Leave blank for no custom placeholder."],
	["Giscus 公开参数", "Giscus Public Settings"],
	[
		"前往 giscus.app 为已开启 Discussions 的公开 GitHub 仓库生成以下公开标识；client.js 脚本地址等高级项不在此暴露。",
		"Generate these public IDs at giscus.app for a public GitHub repo with Discussions enabled; advanced options like client.js URL stay preserved.",
	],
	["公开 GitHub 仓库（repo，必填）", "Public GitHub Repo (repo, required)"],
	["必须为公开仓库，格式 owner/repo。", "Must be a public repository in owner/repo format."],
	["仓库 ID（repoId，必填）", "Repository ID (repoId, required)"],
	["对应 giscus.app 的 data-repo-id。", "Matches data-repo-id from giscus.app."],
	["Discussion 分类名（category，可选）", "Discussion Category (category, optional)"],
	["推荐使用 Announcements；留空不限制分类名。", "Announcements is recommended; leave blank to allow any category."],
	["Discussion 分类 ID（categoryId，必填）", "Discussion Category ID (categoryId, required)"],
	["对应 giscus.app 的 data-category-id。", "Matches data-category-id from giscus.app."],
	["页面映射方式（mapping）", "Page Mapping (mapping)"],
	["评论输入框位置（inputPosition）", "Comment Box Position (inputPosition)"],
	["评论输入框位置", "Comment Box Position"],
	["列表下方 (bottom)", "Below comments (bottom)"],
	["列表上方 (top)", "Above comments (top)"],
	["亮色主题名（theme.light）", "Light Theme (theme.light)"],
	["填写 giscus 内置主题键（如 light、noborder_light）。", "Enter a built-in giscus theme key (e.g. light, noborder_light)."],
	["暗色主题名（theme.dark）", "Dark Theme (theme.dark)"],
	["填写 giscus 内置主题键（如 dark、noborder_dark）。", "Enter a built-in giscus theme key (e.g. dark, noborder_dark)."],
	["显示主贴表情反应", "Show Main Post Reactions"],
	["对应 reactionsEnabled。", "Maps to reactionsEnabled."],
	["Waline 公开参数", "Waline Public Settings"],
	[
		"仅暴露公开连接与展示参数；客户端脚本/样式链接、验证码密钥及高级回调项已隐藏并自动保留原值。",
		"Exposes public connection and display options only; script/style URLs, captcha keys, and advanced callbacks stay hidden and preserved.",
	],
	["服务端公开地址（serverURL，必填）", "Public Server URL (serverURL, required)"],
	[
		"须为以 http:// 或 https:// 开头的公开服务地址；请勿填写任何密钥或管理员凭据。",
		"Must be a public URL starting with http:// or https://; never enter secrets or admin credentials.",
	],
	["输入框占位提示（locale.placeholder）", "Input Placeholder (locale.placeholder)"],
	["保留 locale 中其他自定义文案字段。", "Preserves any other custom text fields in locale."],
	["评论排序（commentSorting）", "Comment Sorting (commentSorting)"],
	["评论排序", "Comment Sorting"],
	["登录模式（login）", "Login Mode (login)"],
	["登录模式", "Login Mode"],
	["每页评论条数（pageSize，1–100）", "Comments per Page (pageSize, 1–100)"],
	["严格正整数，默认 10 条。", "Positive integer, default 10."],
	["文章表情反应（reaction）", "Article Reactions (reaction)"],
	["文章表情反应", "Article Reactions"],
	["在评论区上方展示文章表情互动按钮。", "Displays emoji reaction buttons above the comment section."],
	["展示身份字段（meta）", "Visible Profile Fields (meta)"],
	["选择评论框中向访客展示的资料输入项。", "Choose which visitor profile fields appear in the comment form."],
	["必填身份字段（requiredMeta）", "Required Profile Fields (requiredMeta)"],
	["留空则允许匿名评论；勾选必填时会自动启用对应展示字段。", "Leave empty to allow anonymous comments; requiring a field automatically shows it."],

	// 4. ManagedFabForm
	["滚动越过首屏横幅后浮现，点击平滑回到页面顶部。", "Appears after scrolling past the hero banner; smoothly scrolls to top."],
	["悬浮目录", "Floating TOC"],
	[
		"弹窗式文章目录导航；桌面端已有侧栏目录，默认限移动端与平板文章页。",
		"Popup table of contents; desktop already has a sidebar TOC, so limited to mobile/tablet posts by default.",
	],
	["直达评论区", "Jump to Comments"],
	[
		"平滑滚动至评论区；仅在站点已开启评论系统且当前页支持评论时渲染。",
		"Smoothly scrolls to comments; only rendered when comments are enabled globally and on the current page.",
	],
	["返回首页", "Back to Home"],
	["在非首页子路由快速返回站点首页。", "Quickly returns to the home page from subpages."],
	["移动端", "Mobile"],
	["平板", "Tablet"],
	["桌面端", "Desktop"],
	["全设备", "All Devices"],
	["全部页面", "All Pages"],
	["悬浮按钮栏（FAB）总控", "Floating Action Bar (FAB) Controls"],
	[
		"控制角落悬浮控制流的整体开关、停靠侧与按钮尺寸；现有偏移边距配置将原样保留。",
		"Controls visibility, corner alignment, and button size for floating actions; existing offset margins are preserved.",
	],
	["启用悬浮按钮栏", "Enable Floating Action Bar"],
	["关闭后零 DOM 与零悬浮脚本输出。", "Outputs zero DOM and zero floating scripts when disabled."],
	["停靠位置（align）", "Dock Side (align)"],
	["悬浮按钮停靠位置", "FAB Dock Side"],
	["左下角 (start)", "Bottom Left (start)"],
	["右下角 (end)", "Bottom Right (end)"],
	["默认停靠右下角（end）。", "Docked to bottom right (end) by default."],
	["按钮尺寸（size）", "Button Size (size)"],
	["悬浮按钮尺寸", "FAB Button Size"],
	["紧凑 40px (small)", "Compact 40px (small)"],
	["标准 56px (regular)", "Standard 56px (regular)"],
	["仅支持 M3E 规范中的 small（40px）与 regular（56px）。", "Supports only M3E small (40px) and regular (56px)."],
	["已保留视口边距配置：", "Preserved viewport offsets:"],
	["按钮项开关与顺序", "Action Items & Order"],
	[
		"调整每一项的启用状态与数组顺序；各按钮的设备限制、页面范围及专属参数将完整保留。",
		"Toggle items and reorder the array; device restrictions, page scopes, and item-specific options are preserved.",
	],
	[
		"提示：主题当前仅内置 4 类标准按钮（top / toc / comment / home），其中直达评论按钮仅在站点已开启有效评论系统时才会显示。",
		"Note: The theme includes 4 built-in actions (top / toc / comment / home). Jump to Comments only appears when a valid comment system is active.",
	],
	["当前未配置任何 FAB 按钮项，可从下方添加内置按钮。", "No FAB items configured yet. Add built-in actions below."],
	["保留原始未知类型项及其字段。", "Preserves the original unknown item type and its fields."],
	["点击后保持展开", "Stay Open on Select"],
	["点击后自动收起", "Auto-Close on Select"],
	["含首页均显示", "Shown on Home Too"],
	["仅子页面显示", "Subpages Only"],
	["收起限制详情", "Hide Details"],
	["展开限制详情", "Show Details"],
	["允许显示的设备范围（devices，至少保留一项）", "Allowed Devices (devices, keep at least one)"],
	["目录抓取深度（depth）", "TOC Heading Depth (depth)"],
	["目录抓取深度", "TOC Heading Depth"],
	["1 级", "Level 1"],
	["2 级", "Level 2"],
	["3 级", "Level 3"],
	["点击标题后自动收起", "Auto-Close on Heading Click"],
	["对应 closeOnSelect。", "Maps to closeOnSelect."],
	["仅在非首页路由显示（onlySubPages）", "Subpages Only (onlySubPages)"],
	["仅在非首页路由显示", "Show on Subpages Only"],
	["开启后在站点首页自动隐藏返回首页按钮。", "Automatically hides Back to Home on the site home page."],
	["页面限制（pages）：", "Page Scope (pages):"],
	["· 滚动触发阈值（保留）：", "· Scroll threshold (preserved):"],
	["· 评论容器选择器（保留）：", "· Comment container selector (preserved):"],
	["补齐缺失的内置按钮：", "Add missing built-in buttons:"],

	// 5. ManagedGamesEditor
	["游玩中 (playing)", "Playing (playing)"],
	["已通关 (completed)", "Cleared (completed)"],
	["待玩 (backlog)", "Backlog (backlog)"],
	["愿望单 (wishlist)", "Wishlist (wishlist)"],
	["游玩中", "Playing"],
	["已通关", "Cleared"],
	["待玩", "Backlog"],
	["愿望单", "Wishlist"],
	["开放世界 (open-world)", "Open World (open-world)"],
	["沙盒 (sandbox)", "Sandbox (sandbox)"],
	["角色扮演 (rpg)", "RPG (rpg)"],
	["动作 (action)", "Action (action)"],
	["休闲 (casual)", "Casual (casual)"],
	["评分须为数字（0–5，支持 0.5 步进）。", "Rating must be a number (0–5, 0.5 steps)."],
	["评分范围须在 0 到 5 之间。", "Rating must be between 0 and 5."],
	["游玩时长须为非负数值。", "Playtime must be a non-negative number."],
	["游玩时长不能为负数。", "Playtime cannot be negative."],
	["链接须以 http:// 或 https:// 开头。", "URL must start with http:// or https://."],
	["对应", "Maps to"],
	["的", "—"],
	[
		"数组。评分（0–5）与时长（小时）按数值保存，发行年份按字符串保存，未展示的原始扩展字段将自动保留。",
		"array. Rating (0–5) and playtime (hours) are saved as numbers, release year as text, and hidden extra fields are preserved.",
	],
	["游戏列表", "Games List"],
	["新增游戏", "Add Game"],
	["筛选游戏", "Filter games"],
	["按名称、ID、开发商或标签搜索…", "Search by name, ID, developer, or tags…"],
	["暂无游戏条目，点击上方“新增游戏”创建第一条记录。", "No games yet. Click 'Add Game' above to create the first entry."],
	["游戏条目列表", "Game entries list"],
	["未命名游戏", "Untitled Game"],
	["未填开发商", "No developer"],
	["请从左侧选择一个游戏条目进行编辑，或点击“新增游戏”。", "Select a game from the left to edit, or click 'Add Game'."],
	["必填项完整", "Required Fields Complete"],
	["如 minecraft", "e.g. minecraft"],
	["必填项：用于 URL 片段与禁用列表匹配。", "Required: used for URL fragments and hide-list matching."],
	["建议使用小写字母、数字和短横线。", "Lowercase letters, digits, and hyphens recommended."],
	["游戏名称（name，必填）", "Game Name (name, required)"],
	["如 Minecraft", "e.g. Minecraft"],
	["必填项：展示在游戏卡片主标题。", "Required: displayed as the game card title."],
	["开发商 / 工作室（developer，必填）", "Developer / Studio (developer, required)"],
	["如 Mojang Studios", "e.g. Mojang Studios"],
	["必填项：展示在游戏卡片副标题。", "Required: displayed as the game card subtitle."],
	["游玩状态（status）", "Play Status (status)"],
	["所属分类键（category，必填）", "Category Key (category, required)"],
	["必填项：需对应 gamesConfig.categories 中的 key。", "Required: must match a key in gamesConfig.categories."],
	["游戏简评 / 感受（description，必填）", "Game Review / Notes (description, required)"],
	["写一段对该游戏的简评或游玩感受…", "Write a short review or impressions of this game…"],
	["必填项：展示在游戏卡片正文区域。", "Required: displayed in the game card body."],
	["评分（0–5，数值）", "Rating (0–5, number)"],
	["如 4.5", "e.g. 4.5"],
	["可选，0.5 步进，留空省略。", "Optional, 0.5 steps; leave blank to omit."],
	["游玩时长（小时，数值）", "Playtime (hours, number)"],
	["如 86", "e.g. 86"],
	["可选非负数，留空省略。", "Optional non-negative number; leave blank to omit."],
	["游玩平台（platform）", "Platform (platform)"],
	["发行年份（year，文本）", "Release Year (year, text)"],
	['按字符串保存，如 "2026"。', 'Saved as string, e.g. "2026".'],
	["横屏封面（cover，可选）", "Landscape Cover (cover, optional)"],
	["assets/games/xxx.jpg 或 https://...", "assets/games/xxx.jpg or https://..."],
	["支持 src/assets 相对路径、/public 绝对路径或远程 URL。", "Supports src/assets relative paths, /public paths, or remote URLs."],
	["回退图标（icon，可选）", "Fallback Icon (icon, optional)"],
	["无封面或封面加载失败时展示的 Iconify 图标。", "Iconify icon shown when no cover is set or loading fails."],
	["官网 / 商店链接（link，可选）", "Website / Store URL (link, optional)"],
	["类型标签（tags，可选）", "Genre Tags (tags, optional)"],
	["展示该游戏（enable）", "Show This Game (enable)"],
	["展示该游戏", "Show This Game"],
	["关闭后不参与渲染与计数。", "Excluded from rendering and counts when disabled."],
	["特别推荐徽章（featured）", "Featured Badge (featured)"],
	["特别推荐徽章", "Featured Badge"],
	["开启后卡片左上角显示 Featured 徽章。", "Shows a Featured badge in the top-left corner of the card."],

	// 6. ManagedCompassEditor
	["AI · 对话 (chat)", "AI · Chat (chat)"],
	["AI · 编程 (coding)", "AI · Coding (coding)"],
	["AI · 图像 (image)", "AI · Images (image)"],
	["AI · 音频 (audio)", "AI · Audio (audio)"],
	["AI · 视频 (video)", "AI · Video (video)"],
	["AI · 写作 (writing)", "AI · Writing (writing)"],
	["AI · 搜索 (search)", "AI · Search (search)"],
	["AI · 其他 (other)", "AI · Other (other)"],
	["对话", "Chat"],
	["编程", "Coding"],
	["图像", "Images"],
	["音频", "Audio"],
	["视频", "Video"],
	["搜索", "Search"],
	["每日高频 (daily)", "Daily (daily)"],
	["每周常用 (weekly)", "Weekly (weekly)"],
	["偶尔使用 (occasional)", "Occasional (occasional)"],
	["尝鲜探索 (experimental)", "Experimental (experimental)"],
	["每日", "Daily"],
	["每周", "Weekly"],
	["偶尔", "Occasional"],
	["尝鲜", "Experimental"],
	["探索页展示规则（对应 shirones/settings/ai-tools.ts）", "Compass Display Rules (maps to shirones/settings/ai-tools.ts)"],
	["条将在探索页展示。 实际探索页（/compass/ 与 /zh-cn/compass/）", "visible on Compass. Live Compass (/compass/ & /zh-cn/compass/)"],
	["仅展示填写了有效小写 http:// 或 https:// 链接的条目", "only displays entries with a valid lowercase http:// or https:// URL"],
	["；中文页副文案使用", "; Chinese page subtitle uses"],
	["（留空回退", "(falls back to"],
	["），英文页使用", "when empty), English page uses"],
	["，繁体/日文等其他语种及原始字段会完整保留。", ", and Traditional Chinese / Japanese / other raw fields are preserved."],
	["工具与导航列表", "Tools & Links"],
	["筛选条目", "Filter items"],
	["按名称、分类、URL 或简介搜索…", "Search by name, category, URL, or description…"],
	["暂无条目，点击上方“新增条目”开始配置探索页导航。", "No entries yet. Click 'Add Item' above to configure Compass links."],
	["探索条目列表", "Compass entries list"],
	["未命名条目", "Untitled Item"],
	["探索页可见", "Visible on Compass"],
	["未展示（缺有效 URL）", "Hidden (needs valid URL)"],
	["请从左侧选择一个条目进行编辑，或点击“新增条目”。", "Select an entry from the left to edit, or click 'Add Item'."],
	["探索页不展示（需有效 HTTP(S) URL）", "Hidden on Compass (needs valid HTTP(S) URL)"],
	["如 example-chat", "e.g. example-chat"],
	["必填项：条目唯一标识。", "Required: unique identifier for this entry."],
	["工具 / 站点名称（name，必填）", "Tool / Site Name (name, required)"],
	["如 Claude / ChatGPT", "e.g. Claude / ChatGPT"],
	["必填项：展示在探索页瓷砖标题。", "Required: displayed as the Compass tile title."],
	["访问链接（url，探索页展示必需）", "Visit URL (url, required for Compass display)"],
	["未填写 URL：数据可保存，但不会显示在探索页（/compass/）。", "No URL set: saved to data, but hidden on Compass (/compass/)."],
	[
		"必须以小写 http:// 或 https:// 开头且包含有效地址，否则探索页会跳过此项。",
		"Must start with lowercase http:// or https:// and include a valid host, or Compass will skip it.",
	],
	["有效 HTTP(S) 地址，将按分组渲染到探索页。", "Valid HTTP(S) URL; rendered under its category on Compass."],
	["工具分类（category）", "Tool Category (category)"],
	["使用频率（frequency）", "Usage Frequency (frequency)"],
	["Iconify 图标（icon，必填）", "Iconify Icon (icon, required)"],
	["必填项：用于分组图标及瓷砖图标。", "Required: used for shelf and tile icons."],
	["主题色（color，可选）", "Accent Color (color, optional)"],
	["选择主题色", "Choose Accent Color"],
	["可选十六进制色值，留空则省略该字段。", "Optional hex color; leave blank to omit."],
	["多语简介（description，必填）", "Localized Descriptions (description, required)"],
	["收起繁中 / 日文", "Hide zh_TW / ja"],
	["展开繁中 / 日文", "Show zh_TW / ja"],
	["英文简介（description.en · 英文页展示及中文页回退，必填）", "English Description (description.en · EN page & ZH fallback, required)"],
	[
		"英文探索页读取 description.en，中文页在 description.zh_CN 留空时也会回退至此，建议务必填写。",
		"Used on the English Compass page and as fallback on the Chinese page when description.zh_CN is empty.",
	],
	["简体中文简介（description.zh_CN · 中文页优先展示，留空回退 en）", "Simplified Chinese Description (description.zh_CN · ZH page primary, falls back to en)"],
	["中文探索页展示的简体中文说明（留空时回退英文简介）…", "Simplified Chinese description for the Chinese Compass page (falls back to English when empty)…"],
	["繁体中文简介（description.zh_TW，可选）", "Traditional Chinese Description (description.zh_TW, optional)"],
	["日文简介（description.ja，可选）", "Japanese Description (description.ja, optional)"],
	["使用场景备注（usage，可选多语）", "Usage Notes (usage, optional locales)"],
	["全空时自动省略", "Omitted when all blank"],
	["英文使用场景（usage.en）", "English Usage (usage.en)"],
	["简体中文使用场景（usage.zh_CN）", "Simplified Chinese Usage (usage.zh_CN)"],
	["每天：写作、思路梳理", "e.g. Daily: writing, brainstorming (zh_CN)"],
	["繁体中文使用场景（usage.zh_TW）", "Traditional Chinese Usage (usage.zh_TW)"],
	["日文使用场景（usage.ja）", "Japanese Usage (usage.ja)"],
	["标签（tags，可选）", "Tags (tags, optional)"],
];

const ISSUE_PAIRS: ReadonlyArray<[string, string]> = [
	["缺少 id", "Missing id"],
	["id 重复", "Duplicate id"],
	["缺少名称", "Missing name"],
	["缺少开发商", "Missing developer"],
	["缺少分类", "Missing category"],
	["状态无效", "Invalid status"],
	["缺少简评", "Missing review"],
	["缺少图标", "Missing icon"],
	["分类无效", "Invalid category"],
	["频率无效", "Invalid frequency"],
	["缺少英文简介", "Missing English description"],
];

const DEVICE_PAIRS: ReadonlyArray<[string, string]> = [
	["全设备", "All Devices"],
	["移动端", "Mobile"],
	["平板", "Tablet"],
	["桌面端", "Desktop"],
];

const PAGE_PAIRS: ReadonlyArray<[string, string]> = [
	["全部页面", "All Pages"],
	["首页", "Home"],
	["文章页", "Post"],
	["归档", "Archive"],
	["友链", "Friends"],
	["动态", "Moments"],
	["番剧", "Anime"],
	["探索", "Compass"],
	["技能", "Skills"],
	["项目", "Projects"],
	["设备", "Devices"],
	["游戏", "Games"],
	["时间线", "Timeline"],
	["相册", "Albums"],
	["关于", "About"],
	["分类", "Categories"],
	["标签", "Tags"],
	["专栏", "Series"],
];

const FAB_ITEM_PAIRS: ReadonlyArray<[string, string]> = [
	["返回顶部", "Back to Top"],
	["悬浮目录", "Floating TOC"],
	["直达评论区", "Jump to Comments"],
	["返回首页", "Back to Home"],
];

function buildBidirectional(entries: ReadonlyArray<[string, string]>) {
	const zhToEn = new Map<string, string>();
	const enToZh = new Map<string, string>();
	for (const [zh, en] of entries) {
		if (!zhToEn.has(zh)) zhToEn.set(zh, en);
		if (!enToZh.has(en)) enToZh.set(en, zh);
	}
	return { zhToEn, enToZh };
}

const issueMap = buildBidirectional(ISSUE_PAIRS);
const deviceMap = buildBidirectional(DEVICE_PAIRS);
const pageMap = buildBidirectional(PAGE_PAIRS);
const fabItemMap = buildBidirectional(FAB_ITEM_PAIRS);

function translateTokenList(
	raw: string,
	target: ManagedUiLanguage,
	dict: { zhToEn: Map<string, string>; enToZh: Map<string, string> },
	zhSep: string,
	enSep: string,
	requireAllKnown: boolean,
): string | null {
	const inSep = target === "en" ? zhSep : enSep;
	const outSep = target === "en" ? enSep : zhSep;
	const map = target === "en" ? dict.zhToEn : dict.enToZh;
	const parts = raw.split(inSep).map((p) => p.trim()).filter(Boolean);
	if (parts.length === 0) return null;

	let changed = false;
	const mapped: string[] = [];
	for (const part of parts) {
		const hit = map.get(part);
		if (hit) {
			mapped.push(hit);
			if (hit !== part) changed = true;
		} else if (requireAllKnown) {
			return null;
		} else {
			mapped.push(part);
		}
	}
	return changed || inSep !== outSep ? mapped.join(outSep) : null;
}

/**
 * Bidirectional translator for dynamic strings with interpolated counts, labels,
 * or joined lists in the 6 Managed Settings editors.
 */
export function translateManagedDynamic(text: string, target: ManagedUiLanguage): string | null {
	if (target === "en") {
		let m: RegExpExecArray | null;

		if ((m = /^超出上限：最大允许 (\d+)（超过会被截断为 (\d+)）。$/.exec(text))) {
			return `Exceeds limit: maximum allowed is ${m[1]} (higher values are clamped to ${m[2]}).`;
		}
		if ((m = /^当前使用自定义表情图标数组（共 (\d+) 项），已原样保留。$/.exec(text))) {
			return `Using custom reaction icon array (${m[1]} items), preserved as-is.`;
		}
		if ((m = /^原配置值为 "(.+)"，实际类型仅支持 small \/ regular，修改后将保存为标准枚举值。$/.exec(text))) {
			return `Original value is "${m[1]}". Only small / regular are supported; editing saves a standard value.`;
		}
		if ((m = /^(\d+)\s*\/\s*(\d+)\s*已启用$/.exec(text))) {
			return `${m[1]} / ${m[2]} Enabled`;
		}
		if ((m = /^自定义项 \((.+)\)$/.exec(text))) {
			return `Custom Item (${m[1]})`;
		}
		if ((m = /^设备：(.+)$/.exec(text))) {
			const translated = translateTokenList(m[1], "en", deviceMap, " / ", " / ", false) ?? m[1];
			return `Devices: ${translated}`;
		}
		if ((m = /^页面：(.+)$/.exec(text))) {
			const translated = translateTokenList(m[1], "en", pageMap, "、", ", ", false) ?? m[1];
			return `Pages: ${translated}`;
		}
		if ((m = /^深度：(.+) 级$/.exec(text))) {
			return `Depth: ${m[1]} levels`;
		}
		if ((m = /^滚动阈值：(.+)$/.exec(text))) {
			return `Scroll Threshold: ${m[1]}`;
		}
		if ((m = /^目标：(.+)$/.exec(text))) {
			return `Target: ${m[1]}`;
		}
		if ((m = /^启用 (.+)$/.exec(text))) {
			const itemEn = fabItemMap.zhToEn.get(m[1]);
			if (itemEn || /^[a-z0-9_-]+$/i.test(m[1])) return `Enable ${itemEn ?? m[1]}`;
		}
		if ((m = /^添加 (.+)$/.exec(text))) {
			const itemEn = fabItemMap.zhToEn.get(m[1]);
			if (itemEn) return `Add ${itemEn}`;
		}
		if ((m = /^待完善 \((\d+)\)$/.exec(text))) {
			return `Incomplete (${m[1]})`;
		}
		if ((m = /^第 (\d+) 项$/.exec(text))) {
			return `Item #${m[1]}`;
		}
		if ((m = /^没有匹配 “(.+)” 的游戏条目。$/.exec(text))) {
			return `No games matching "${m[1]}".`;
		}
		if ((m = /^没有匹配 “(.+)” 的条目。$/.exec(text))) {
			return `No items matching "${m[1]}".`;
		}
		if ((m = /^移除标签 (.+)$/.exec(text))) {
			return `Remove tag ${m[1]}`;
		}
		if ((m = /^当前共 (\d+) 条记录，其中$/.exec(text))) {
			return `${m[1]} entries total, with`;
		}

		// Joined validation issue lists (title="缺少 id、缺少名称" or badge="缺少 id · 缺少名称")
		const exactIssue = issueMap.zhToEn.get(text);
		if (exactIssue) return exactIssue;
		if (text.includes(" · ")) {
			const joined = translateTokenList(text, "en", issueMap, " · ", " · ", true);
			if (joined) return joined;
		}
		if (text.includes("、")) {
			const joinedIssues = translateTokenList(text, "en", issueMap, "、", ", ", true);
			if (joinedIssues) return joinedIssues;
			const joinedPages = translateTokenList(text, "en", pageMap, "、", ", ", true);
			if (joinedPages) return joinedPages;
		}
		// Single page name inside <strong>{formatPagesSummary(item.pages)}</strong>
		if (text === "文章页" || text === "首页" || text === "归档") {
			return pageMap.zhToEn.get(text) ?? null;
		}
		return null;
	}

	// target === "zh_CN"
	let m: RegExpExecArray | null;

	if ((m = /^Exceeds limit: maximum allowed is (\d+) \(higher values are clamped to (\d+)\)\.$/.exec(text))) {
		return `超出上限：最大允许 ${m[1]}（超过会被截断为 ${m[2]}）。`;
	}
	if ((m = /^Using custom reaction icon array \((\d+) items\), preserved as-is\.$/.exec(text))) {
		return `当前使用自定义表情图标数组（共 ${m[1]} 项），已原样保留。`;
	}
	if ((m = /^Original value is "(.+)"\. Only small \/ regular are supported; editing saves a standard value\.$/.exec(text))) {
		return `原配置值为 "${m[1]}"，实际类型仅支持 small / regular，修改后将保存为标准枚举值。`;
	}
	if ((m = /^(\d+)\s*\/\s*(\d+)\s*Enabled$/.exec(text))) {
		return `${m[1]} / ${m[2]} 已启用`;
	}
	if ((m = /^Custom Item \((.+)\)$/.exec(text))) {
		return `自定义项 (${m[1]})`;
	}
	if ((m = /^Devices: (.+)$/.exec(text))) {
		const translated = translateTokenList(m[1], "zh_CN", deviceMap, " / ", " / ", false) ?? m[1];
		return `设备：${translated}`;
	}
	if ((m = /^Pages: (.+)$/.exec(text))) {
		const translated = translateTokenList(m[1], "zh_CN", pageMap, "、", ", ", false) ?? m[1];
		return `页面：${translated}`;
	}
	if ((m = /^Depth: (.+) levels$/.exec(text))) {
		return `深度：${m[1]} 级`;
	}
	if ((m = /^Scroll Threshold: (.+)$/.exec(text))) {
		return `滚动阈值：${m[1]}`;
	}
	if ((m = /^Target: (.+)$/.exec(text))) {
		return `目标：${m[1]}`;
	}
	if ((m = /^Enable (.+)$/.exec(text))) {
		const itemZh = fabItemMap.enToZh.get(m[1]);
		if (itemZh || /^[a-z0-9_-]+$/i.test(m[1])) return `启用 ${itemZh ?? m[1]}`;
	}
	if ((m = /^Add (.+)$/.exec(text))) {
		const itemZh = fabItemMap.enToZh.get(m[1]);
		if (itemZh) return `添加 ${itemZh}`;
	}
	if ((m = /^Incomplete \((\d+)\)$/.exec(text))) {
		return `待完善 (${m[1]})`;
	}
	if ((m = /^Item #(\d+)$/.exec(text))) {
		return `第 ${m[1]} 项`;
	}
	if ((m = /^No games matching "(.+)"\.$/.exec(text))) {
		return `没有匹配 “${m[1]}” 的游戏条目。`;
	}
	if ((m = /^No items matching "(.+)"\.$/.exec(text))) {
		return `没有匹配 “${m[1]}” 的条目。`;
	}
	if ((m = /^Remove tag (.+)$/.exec(text))) {
		return `移除标签 ${m[1]}`;
	}
	if ((m = /^(\d+) entries total, with$/.exec(text))) {
		return `当前共 ${m[1]} 条记录，其中`;
	}

	const exactIssueZh = issueMap.enToZh.get(text);
	if (exactIssueZh) return exactIssueZh;
	if (text.includes(" · ")) {
		const joined = translateTokenList(text, "zh_CN", issueMap, " · ", " · ", true);
		if (joined) return joined;
	}
	if (text.includes(", ")) {
		const joinedIssues = translateTokenList(text, "zh_CN", issueMap, "、", ", ", true);
		if (joinedIssues) return joinedIssues;
		const joinedPages = translateTokenList(text, "zh_CN", pageMap, "、", ", ", true);
		if (joinedPages) return joinedPages;
	}
	if (text === "Post" || text === "Home" || text === "Archive") {
		return pageMap.enToZh.get(text) ?? null;
	}
	return null;
}
