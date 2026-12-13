<script lang="ts">
import FAB from "@components/atoms/action/FAB.svelte";
import { onDestroy, onMount } from "svelte";
import { MANAGED_TRANSLATION_PAIRS, translateManagedDynamic } from "./managedTranslations";

let { size = "regular" }: { size?: "small" | "regular" } = $props();

type UiLanguage = "zh_CN" | "en";

const STORAGE_KEY = "mizuki-ui-language";
const EXCLUDED_SELECTOR = "pre, code, script, style, textarea, [data-no-ui-translate]";
const TRANSLATABLE_ATTRIBUTES = ["aria-label", "placeholder", "title"];

// Bidirectional zh_CN <-> en dictionary covering Shirone shell + TakiyuUI Admin Studio
const pairs: ReadonlyArray<[string, string]> = [
	// Top bar & DisplaySettings & Theme
	["工作台", "Studio"],
	["显示设置", "Display Settings"],
	["主题色", "Theme Color"],
	["配色风格", "Color Style"],
	["背景纹理", "Background Texture"],
	["纹理透明度", "Texture Opacity"],
	["壁纸模式", "Wallpaper Mode"],
	["横幅模式", "Banner Mode"],
	["纯色模式", "Solid Mode"],
	["浅色模式", "Light Mode"],
	["深色模式", "Dark Mode"],
	["跟随系统", "Auto Mode"],
	["重置为默认", "Reset to Default"],
	["返回顶部", "Back to Top"],
	["个人博客管理项目", "Personal Blog Studio"],

	// Auth & Status
	["正在连接工作台…", "Connecting to studio…"],
	["登录后管理博客文章、项目展示、相册与站点配置。", "Sign in to manage blog posts, projects, albums, and site settings."],
	["管理密码", "Admin Password"],
	["输入你的管理密码", "Enter your admin password"],
	["正在验证…", "Verifying…"],
	["进入工作室", "Enter Studio"],
	["本地演示", "Local Demo"],
	["刷新", "Refresh"],
	["退出", "Sign Out"],
	["还有未保存的更改", "Unsaved Changes"],
	["离开后，这些未保存的修改将被放弃。要先回去保存吗？", "Leaving now will discard your unsaved changes. Return to save first?"],
	["放弃更改并离开", "Discard & Leave"],
	["继续编辑", "Keep Editing"],
	["已同步", "Synced"],
	["有未保存的更改", "Unsaved changes"],

	// Workspace Navigation Bar
	["概览", "Overview"],
	["文章", "Posts"],
	["相册", "Albums"],
	["日记", "Diary"],
	["项目", "Projects"],
	["站点设置", "Site Settings"],

	// Dashboard Cards
	["访问博客", "Visit Blog"],
	["网站设置", "Site Settings"],
	["新建文章", "New Post"],
	["刷新仓库", "Refresh Repo"],
	["编辑站长资料", "Edit Profile"],
	["工作台公告", "Studio Notice"],
	["所有文章均已就绪，随时可以开始记录新的内容。", "All posts are ready. Start writing something new anytime."],
	["常用设置", "Quick Settings"],
	["站点统计", "Site Stats"],
	["文章总数", "Total Posts"],
	["草稿箱", "Drafts"],
	["相册集", "Albums"],
	["日记条数", "Diary Entries"],
	["项目展示", "Projects"],
	["站点配置", "Config Sections"],
	["文章日历", "Post Calendar"],
	["回到今天", "Back to Today"],
	["上个月", "Previous Month"],
	["下个月", "Next Month"],
	["已发布", "Published"],
	["草稿", "Draft"],
	["关于", "About"],
	["读取失败", "Read Error"],
	["未设日期", "No date"],
	["点击进入编辑正文内容。", "Click to open and edit content."],
	["暂无文章，点击左侧「新建文章」开始创作。", "No posts yet. Click 'New Post' to start writing."],

	// 11 Site Sections
	["网站信息", "Site Info"],
	["首页横幅", "Home Banner"],
	["首页公告", "Announcement"],
	["网站音乐", "Site Music"],
	["友链", "Friends"],
	["技能展示", "Skills"],
	["时间线", "Timeline"],
	["设备展示", "Devices"],
	["顶栏与菜单", "Navbar & Menu"],
	["侧栏布局", "Sidebar Layout"],

	// Module headers & catalogs
	["文章管理", "Post Manager"],
	["所见即所得写作、管理草稿与发布文章", "Visual WYSIWYG writing, drafts, and publishing"],
	["文章目录", "Post List"],
	["相册管理", "Album Manager"],
	["相册信息与照片批量上传、删除", "Manage album metadata and upload or remove photos"],
	["相册列表", "Album List"],
	["日记管理", "Diary Manager"],
	["记录心情、地点、标签与配图", "Record mood, location, tags, and photos"],
	["日记列表", "Diary List"],
	["站点与展示配置", "Site & Showcase Config"],
	["项目展示、首页横幅、公告、音乐、友链、导航与侧栏", "Projects, banner, announcement, music, friends, nav & sidebar"],
	["配置分类", "Config Sections"],
	["搜索标题或关键词…", "Search title or keywords…"],
	["搜索目录", "Search list"],
	["新建相册", "New Album"],
	["新建日记", "New Diary"],
	["新增条目", "Add Item"],
	["添加条目", "Add Item"],
	["没有匹配的文章。", "No matching posts."],
	["暂无相册。", "No albums yet."],
	["暂无日记。", "No diary entries yet."],
	["选择一个条目开始编辑", "Select an item to edit"],
	["从左侧目录选择任意文章、相册、日记或站点配置，或点击右上角按钮新建内容。", "Pick any post, album, diary entry, or config section from the left, or click the top-right button to create one."],
	["返回目录", "Back to List"],

	// Editor actions & Post views
	["删除", "Delete"],
	["保存演示", "Save Demo"],
	["保存并提交", "Save & Commit"],
	["正在保存…", "Saving…"],
	["写作", "Write"],
	["预览", "Preview"],
	["发布设置", "Publish Settings"],
	["文章标题", "Post Title"],
	["正文内容", "Body Content"],
	["正文", "Body"],
	["可视化编辑", "Visual Editor"],
	["Markdown 源码", "Markdown Source"],
	["正在上传图片…", "Uploading images…"],
	["传图", "Upload"],
	["链接地址", "Link URL"],
	["应用链接", "Apply Link"],
	["图片地址或外链 URL", "Image Path or URL"],
	["图片说明（可选）", "Alt Text (Optional)"],
	["插入图片", "Insert Image"],
	["代码块语言", "Code Language"],
	["提示框样式", "Callout Style"],
	["取消提示框", "Remove Callout"],
	["表格操作", "Table Actions"],
	["删除表格", "Delete Table"],
	["一级标题", "Heading 1"],
	["二级标题", "Heading 2"],
	["三级标题", "Heading 3"],
	["无序列表", "Bullet List"],
	["有序列表", "Ordered List"],
	["待办清单", "Task List"],
	["引用块", "Blockquote"],
	["代码块", "Code Block"],
	["表格", "Table"],
	["分割线", "Divider"],
	["上传本地图片", "Upload Image"],
	["插入图片外链", "Insert Image URL"],
	["发布日期", "Published Date"],
	["更新日期（可选）", "Updated Date (Optional)"],
	["文章分类", "Category"],
	["文章标签（逗号分隔）", "Tags (comma-separated)"],
	["作者", "Author"],
	["文章摘要", "Summary"],
	["保存为草稿", "Save as Draft"],
	["置顶文章", "Pin Post"],
	["编辑关于页面", "Edit About Page"],

	// ImageField & Upload actions
	["本地上传", "Local Upload"],
	["URL 上传", "URL Upload"],
	["上传中…", "Uploading…"],
	["输入远程图片 URL", "Remote Image URL"],
	["直接使用外链", "Use External URL"],
	["拉取并上传到仓库", "Fetch & Upload"],
	["拉取中…", "Fetching…"],
	["拉取并上传", "Fetch & Upload"],
	["本地上传插图", "Upload Image"],
	["插入图片 URL", "Insert Image URL"],
	["图片外链 URL", "External Image URL"],
	["插入到正文", "Insert into Body"],
	["封面图片（支持本地上传或 URL）", "Cover Image (Local Upload or URL)"],
	["配图（支持多张本地上传或 URL）", "Images (Multiple Local Uploads or URLs)"],
	["头像地址（支持本地上传或 URL）", "Avatar (Local Upload or URL)"],
	["输入图片路径、外链 URL，或点击右侧上传", "Enter image path, external URL, or upload on the right"],
	["添加外链", "Add URL"],
	["移除图片", "Remove Image"],
	["收起", "Close"],
	["关闭", "Close"],
	["移除", "Remove"],
	["移除此条目", "Remove Item"],

	// Album / Diary / Site / Banner / Projects / Arrays
	["相册目录 ID", "Album Folder ID"],
	["相册 ID（英文/数字/短横线）", "Album ID (letters/digits/hyphens)"],
	["相册标题", "Album Title"],
	["相册日期", "Album Date"],
	["拍摄地点", "Location"],
	["相册标签（逗号分隔）", "Album Tags (comma-separated)"],
	["图片布局", "Photo Layout"],
	["相册描述", "Album Description"],
	["隐藏相册", "Hide Album"],
	["尚未上传图片。", "No photos uploaded yet."],
	["发布日期与时间", "Date & Time"],
	["心情", "Mood"],
	["地点", "Location"],
	["标签（逗号分隔）", "Tags (comma-separated)"],
	["日记正文", "Diary Content"],
	["网站信息与站长资料", "Site Info & Profile"],
	["站点基本信息", "Basic Site Info"],
	["网站标题", "Site Title"],
	["副标题", "Subtitle"],
	["网站地址", "Site URL"],
	["建站日期", "Start Date"],
	["默认主题色 Hue (0-360)", "Default Theme Hue (0-360)"],
	["固定主题色", "Lock Theme Color"],
	["站长资料", "Author Profile"],
	["侧栏与主页布局", "Sidebar & Home Layout"],
	["布局预设", "Layout Presets"],
	["极简双栏", "Minimal Dual"],
	["完整双栏", "Full Dual"],
	["单侧栏", "Single Sidebar"],
	["页面布局实时预览", "Live Layout Preview"],
	["站长名称", "Author Name"],
	["站长简介", "Author Bio"],
	["特色页面开关", "Feature Pages"],
	["番剧", "Anime"],
	["友链", "Friends"],
	["技能", "Skills"],
	["设备", "Devices"],
	["AI 工具", "AI Tools"],
	["首页公告设置", "Announcement Settings"],
	["公告标题", "Title"],
	["公告类型", "Type"],
	["公告正文", "Content"],
	["允许访客关闭", "Closable"],
	["显示跳转链接", "Show Link"],
	["链接文字", "Link Text"],
	["链接地址", "Link URL"],
	["首页横幅与标题", "Home Banner & Title"],
	["桌面端横幅（Desktop）", "Desktop Banners"],
	["移动端横幅（Mobile）", "Mobile Banners"],
	["首页主标题", "Hero Title"],
	["首页副标题（逗号分隔）", "Hero Subtitles (comma-separated)"],
	["启用横幅轮播", "Enable Carousel"],
	["启用水波纹", "Enable Waves"],
	["网站音乐与歌单", "Music & Playlist"],
	["启用音乐播放器", "Enable Music Player"],
	["显示悬浮播放器", "Show Floating Player"],
	["歌单 ID", "Playlist ID"],
	["本地歌曲列表", "Local Playlist"],
	["添加歌曲", "Add Track"],
	["歌曲名称", "Track Title"],
	["歌手", "Artist"],
	["封面图片", "Cover Image"],
	["音频变量或路径", "Audio Path / Var"],
	["时长（秒）", "Duration (sec)"],
	["顶栏与二级菜单", "Navbar & Submenus"],
	["菜单名称", "Menu Label"],
	["图标名称", "Icon Name"],
	["外部链接", "External Link"],
	["添加一级菜单", "Add Top Menu"],
	["侧栏布局配置", "Sidebar Layout"],
	["个人资料", "Profile"],
	["公告", "Announcement"],
	["侧栏音乐", "Sidebar Music"],
	["文章分类", "Categories"],
	["文章标签", "Tags"],
	["文章目录", "Table of Contents"],
	["日历", "Calendar"],
	["上移", "Move Up"],
	["下移", "Move Down"],
	["设备展示管理", "Devices Manager"],
	["Shirone 原生项目卡片实时预览", "Live Shirone ProjectCard Preview"],
	["定位编辑此项目 ↓", "Jump to Editor ↓"],
	["项目名称", "Project Name"],
	["项目 ID", "Project ID"],
	["项目简介", "Description"],
	["项目封面", "Project Cover"],
	["项目类别", "Category"],
	["项目状态", "Status"],
	["技术栈（逗号分隔）", "Tech Stack (comma-separated)"],
	["访问地址", "Visit URL"],
	["源码地址", "Source URL"],
	["开始日期", "Start Date"],
	["结束日期", "End Date"],
	["首页推荐", "Featured"],
	["显示图片", "Show Image"],
	["网站名称", "Site Name"],
	["网站链接", "Site URL"],
	["网站图标/头像", "Site Icon / Avatar"],
	["网站简介", "Description"],
	["技能名称", "Skill Name"],
	["技能 ID", "Skill ID"],
	["技能说明", "Description"],
	["技能类别", "Category"],
	["熟练度", "Proficiency"],
	["标题", "Title"],
	["日期", "Date"],
	["说明", "Description"],
	["图标", "Icon"],
	["类型", "Type"],
	["设备分类", "Device Category"],
	["设备名称", "Device Name"],
	["设备图片", "Device Image"],
	["规格", "Specs"],
	["详情链接", "Detail URL"],
	["全部", "All"],
	["其他", "Other"],

	// Live2D / Pio Manager
	["Live2D 模型", "Live2D Models"],
	["Live2D 看板娘与模型管理", "Live2D Mascot & Model Manager"],
	["基础开关与展示参数", "Basic Switches & Display"],
	["启用 Live2D 看板娘", "Enable Live2D Mascot"],
	["移动端隐藏", "Hide on Mobile"],
	["隐藏内置 About 菜单", "Hide Built-in About Menu"],
	["停靠位置", "Dock Position"],
	["交互模式", "Interaction Mode"],
	["画布宽度 (px)", "Canvas Width (px)"],
	["画布高度 (px)", "Canvas Height (px)"],
	["添加外链或自定义路径", "Add URL / Custom Path"],
	["模型入口 JSON 地址", "Model Entry JSON Path / URL"],
	["添加到列表", "Add to List"],
	["默认模型入口", "Primary Model Entry"],
	["上传模型文件夹", "Upload Model Folder"],
	["上传模型文件", "Upload Model Files"],
	["自定义上传目录名（留空则沿用本地文件夹名）", "Target Folder Name (optional)"],
	["补充文件", "Add Files"],
	["删除目录", "Delete Folder"],
	["已启用", "Active"],
	["设为启用", "Activate"],
	["交互台词与提示语", "Dialog & Interaction Lines"],
	["欢迎语（welcome）", "Welcome Message"],
	["返回首页提示（home）", "Home Tip"],
	["关闭提示（close）", "Close Tip"],
	["关于链接（link）", "About Link"],
	["触摸随机台词（每行一条）", "Touch Lines (one per line)"],
	["换装提示台词（每行一条）", "Outfit Switch Lines (one per line)"],

	// Visual NavBar Editor
	["发布导航", "Publish Navigation"],
	["发布演示导航", "Publish Demo Navigation"],
	["正在发布…", "Publishing…"],
	["实时导航预览（先预览再发布）", "Live Navigation Preview"],
	["桌面顶栏", "Desktop Bar"],
	["手机菜单", "Mobile Menu"],
	["新增站内页面", "Add Page Link"],
	["新增下拉分组", "Add Dropdown Group"],
	["新增外部链接", "Add External Link"],
	["添加站内子页", "Add Subpage"],
	["添加外部链接", "Add External Link"],
	["站内页面", "Internal Page"],
	["下拉分组", "Dropdown Group"],
	["菜单显示名称", "Menu Label"],
	["选择站内页面", "Select Site Page"],
	["外部网址", "External URL"],
	["在新标签页打开", "Open in New Tab"],
	["在导航栏中显示", "Visible in Navbar"],
	["显示此入口", "Show Item"],
	["菜单图标", "Menu Icon"],
	["选择图标", "Choose Icon"],
	["收起图标列表", "Hide Icons"],
	["收起图标", "Hide Icons"],
	["已隐藏", "Hidden"],
	["页面已关闭", "Page Disabled"],
	["含关闭页面", "Has Disabled Page"],
	["在导航中隐藏", "Hide in Nav"],
	["去开启页面", "Enable Page"],

	// Special Features Module
	["特色功能", "Special Features"],
	["特色功能分组导航", "Special feature section navigation"],
	["桌面右键菜单", "Desktop Context Menu"],
	["图片辉光占位", "Image Tonal Bloom"],
	["Umami 访问统计", "Umami Analytics"],
	["LLMs.txt 与 AI 检索", "LLMs.txt & AI Indexing"],
	["订阅与机器可读输出", "Feeds & Machine-Readable Outputs"],
	["保存已修改项", "Save Modified"],
	["保存此项", "Save Section"],
	["重新读取", "Reload"],
	["未保存", "Unsaved"],
	["只读状态", "Read-Only"],
	["始终生成", "Always Generated"],
	["已关闭", "Off"],
	["未启用", "Inactive"],
	["恢复默认参数", "Reset Defaults"],
	["复制链接", "Copy Link"],
	[
		"以下前 4 项分别对应独立配置文件，支持分组单独保存与重新读取，互不覆盖；保存后需重新构建部署生效。",
		"The first 4 groups map to separate config files and can be saved or reloaded independently without overwriting each other. Changes take effect after rebuild & deploy.",
	],
	["启用桌面右键菜单", "Enable Desktop Context Menu"],
	[
		"仅在桌面端精细指针设备生效；输入框自动保留原生右键菜单。",
		"Active on desktop fine-pointer devices only; native menus are kept in editable inputs.",
	],
	["可选菜单动作", "Available Menu Actions"],
	["复制选中文本", "Copy Selected Text"],
	["仅在页面存在选中文字时显示", "Shown only when text is selected on the page"],
	["页面向下滚动后显示，平滑回到顶部", "Shown after scrolling down for smooth scroll to top"],
	["复制页面链接", "Copy Page Link"],
	["一键复制当前页面分享链接", "Copy the current page URL with one click"],
	["已启用动作展示顺序", "Enabled Action Order"],
	["当前未选择任何动作，启用后右键菜单不会弹出。", "No actions selected. The context menu will not open even when enabled."],
	["已保留页面限定配置：", "Preserved page restrictions:"],
	["启用 Tonal Bloom 图片辉光占位", "Enable Tonal Bloom Image Placeholder"],
	[
		"图片加载前锁定尺寸并展示色调辉光；关闭后零额外 DOM 与开销。",
		"Locks dimensions with a tonal glow before images load; zero extra DOM or overhead when disabled.",
	],
	["模糊半径（px，0–100）", "Blur Radius (px, 0–100)"],
	["默认 20 px，控制辉光扩散柔和度。", "Default 20 px; controls glow softness."],
	["图层不透明度（0–1）", "Layer Opacity (0–1)"],
	["默认 0.7，支持 0 到 1 之间的小数。", "Default 0.7; decimal between 0 and 1."],
	["淡入过渡时长（ms，0–3000）", "Fade Transition Duration (ms, 0–3000)"],
	["默认 300 ms，图片就绪后的渐显时长。", "Default 300 ms; fade-in duration once loaded."],
	["推荐默认值：20 px · 0.7 · 300 ms", "Recommended defaults: 20 px · 0.7 · 300 ms"],
	["模糊半径需在 0 至 100 px 之间。", "Blur radius must be between 0 and 100 px."],
	["不透明度需在 0 至 1 之间。", "Opacity must be between 0 and 1."],
	["过渡时长需在 0 至 3000 ms 之间。", "Transition duration must be between 0 and 3000 ms."],
	["安全提示：仅填写公开信息，禁止填写密钥", "Security Notice: Public values only — never enter secrets"],
	[
		"此配置会直接写入公开静态页面与仓库源码。仅可填写公开分享链接、公开 Website ID 与采集脚本 URL，严禁填写 API Key、Bearer Token、密码或任何私密凭据。",
		"This config is written directly into public static pages and repository source. Enter only a public Share URL, public Website ID, and Script URL. Never enter API keys, Bearer tokens, passwords, or private credentials.",
	],
	["启用 Umami 访问统计", "Enable Umami Analytics"],
	["关闭时不加载任何外部统计脚本与 DOM，保持零额外负担。", "Loads zero external scripts or DOM when disabled."],
	["公开统计展示 + 访问采集", "Public Stats + Tracking"],
	["仅公开统计展示", "Public Stats Only"],
	["仅访问采集", "Tracking Only"],
	["待完善公开参数", "Incomplete Public Config"],
	["公开分享链接（shareUrl，可选）", "Public Share URL (shareUrl, optional)"],
	["用于在前台读取公开访问量展示；仅需采集时可留空。", "Used to display public view counts; leave empty for tracking only."],
	["网站公开 ID（websiteId，UUID）", "Public Website ID (websiteId, UUID)"],
	["Umami 后台提供的公开 UUID，需与采集脚本 URL 成对填写。", "Public UUID from Umami; must be paired with Script URL."],
	["采集脚本链接（scriptUrl）", "Tracker Script URL (scriptUrl)"],
	["以 https:// 开头的 Umami 公开采集脚本地址。", "Public Umami tracking script URL starting with https://."],
	["公开分享链接不能包含空格。", "Public Share URL cannot contain spaces."],
	["采集脚本链接不能包含空格。", "Script URL cannot contain spaces."],
	["禁止在公开前端配置中填写密钥、Token 或凭据。", "Secrets, tokens, or credentials are not allowed in public frontend config."],
	["请输入有效的 https:// 公开链接。", "Enter a valid public https:// URL."],
	["请使用 https:// 开头的公开地址。", "URL must start with https://."],
	["请输入包含有效域名的公开链接。", "Enter a public URL with a valid domain."],
	["禁止在链接中包含账号密码或认证凭据。", "Embedded credentials in URLs are not allowed."],
	["请填写完整的公开资源路径。", "Enter a complete public resource path."],
	[
		"Website ID 需为标准公开 UUID（如 12345678-1234-1234-1234-1234567890ab）。",
		"Website ID must be a standard public UUID (e.g. 12345678-1234-1234-1234-1234567890ab).",
	],
	["Website ID 与采集脚本 URL 需成对填写才能启用访问采集。", "Website ID and Script URL must both be filled to enable tracking."],
	[
		"开启统计后，请至少填写公开分享 URL，或成对填写 Website ID 与采集脚本 URL。",
		"When enabled, provide a public Share URL or both Website ID and Script URL.",
	],
	["启用 LLMs.txt 端点", "Enable LLMs.txt Endpoints"],
	["关闭后不输出静态文件，访问返回 404。", "Skips static generation and returns 404 when disabled."],
	["生成全量正文（llms-full.txt）", "Generate Full Text (llms-full.txt)"],
	["关闭时仅生成目录索引 /llms.txt。", "Only /llms.txt directory index is generated when off."],
	["单篇摘要最大字数（20–2000）", "Max Summary Length (20–2000)"],
	["仅作用于 /llms.txt 目录摘要，不影响全文输出。", "Applies to /llms.txt summaries only; does not affect full text."],
	["敏感标签黑名单（逗号分隔）", "Excluded Tags (comma-separated)"],
	["命中任意标签的文章将从 LLM 索引与全文中剔除。", "Posts with any listed tag are excluded from LLM outputs."],
	["敏感分类黑名单（逗号分隔）", "Excluded Categories (comma-separated)"],
	[
		"加密文章、草稿与未列出文章已自动隔离，此处可追加按分类排除。",
		"Encrypted, draft, and hidden posts are excluded automatically; add categories to exclude here.",
	],
	["站点 AI 自我介绍（可选）", "Site Summary for AI (Optional)"],
	["留空时自动回退为站点副标题或站长简介", "Leave blank to fall back to site subtitle or author bio"],
	["核心引导页面（corePages）", "Core Pages (corePages)"],
	["添加核心页面", "Add Core Page"],
	["页面标题", "Page Title"],
	["页面路径或链接", "Path or URL"],
	["页面说明（可选）", "Page Description (Optional)"],
	["简短介绍该页面用途", "Brief description of this page"],
	["核心引导页面为空时，构建期将不输出 Core Pages 段落。", "When empty, the Core Pages section is omitted at build time."],
	["自定义扩展章节（customSections）", "Custom Sections (customSections)"],
	["可选向 AI 额外推荐开源项目、文档或外部链接章节。", "Optionally recommend extra open-source projects, docs, or links to AI models."],
	["添加扩展章节", "Add Section"],
	["扩展章节", "Custom Section"],
	["移除章节", "Remove Section"],
	["章节标题", "Section Title"],
	["章节说明（可选）", "Section Description (Optional)"],
	["章节简介", "Brief section summary"],
	["条目标题", "Item Title"],
	["条目链接", "Item URL"],
	["条目说明（可选）", "Item Description (Optional)"],
	["摘要截断字数需为 20 至 2000 之间的整数。", "Summary max length must be an integer between 20 and 2000."],
	["核心引导页面的标题不能为空。", "Core page title cannot be empty."],
	["核心引导页面链接需以 / 或 http(s):// 开头。", "Core page URL must start with / or http(s)://."],
	["自定义扩展章节的标题不能为空。", "Custom section title cannot be empty."],
	["自定义扩展条目的标题不能为空。", "Custom section item title cannot be empty."],
	["自定义扩展条目链接需以 / 或 http(s):// 开头。", "Custom section item URL must start with / or http(s)://."],
	["站点基准域名：", "Site Base Origin:"],
	[
		"RSS、Atom、Sitemap 与 robots.txt 在双语构建期始终自动生成且不可关闭；LLMs 端点状态跟随上方已保存的 LLMs.txt 配置。",
		"RSS, Atom, Sitemap, and robots.txt are always generated in bilingual builds and cannot be disabled. LLMs endpoint status reflects the saved LLMs.txt config above.",
	],
	[
		"上方 LLMs.txt 配置有未保存修改，下方状态仍展示当前已保存配置；保存并重新部署后生效。",
		"LLMs.txt has unsaved edits above. Status below shows the currently saved config and updates after saving and redeploying.",
	],
	["RSS 订阅", "RSS Feed"],
	["标准 RSS 2.0 订阅源，供阅读器订阅更新。", "Standard RSS 2.0 feed for feed readers."],
	["Atom 订阅", "Atom Feed"],
	["标准 Atom 1.0 订阅源，兼容主流 RSS/Atom 客户端。", "Standard Atom 1.0 feed for RSS/Atom clients."],
	["站点地图（Sitemap）", "Sitemap Index"],
	["供搜索引擎收录公开页面的 XML 站点地图索引。", "XML sitemap index for search engine indexing."],
	["爬虫协议（robots.txt）", "Crawler Rules (robots.txt)"],
	["声明抓取规则与双语 Sitemap 入口地址。", "Declares crawler rules and bilingual sitemap entries."],
	["AI 精简索引（llms.txt）", "AI Index (llms.txt)"],
	["受上方 LLMs.txt 总开关控制，面向大模型的站点结构化目录。", "Controlled by the LLMs.txt master switch above; structured site directory for LLMs."],
	["AI 全文汇编（llms-full.txt）", "AI Full Archive (llms-full.txt)"],
	["受上方 LLMs.txt 总开关与全量正文开关共同控制。", "Controlled by both the LLMs.txt master switch and full-text switch above."],

	// Post Settings (hidden / comment / series / seriesOrder)
	["所属专栏（series）", "Series (series)"],
	["管理专栏", "Manage Series"],
	["不归属任何专栏", "No series"],
	["专栏内排序（可选整数）", "Series Order (Optional Integer)"],
	["留空按发布时间排序，如 1、2、3", "Leave blank to sort by publish date, e.g. 1, 2, 3"],
	["仅接受整数（如 1、2、3），清空后将移除 seriesOrder 字段。", "Integers only (e.g. 1, 2, 3); clearing removes the seriesOrder field."],
	["专栏排序需为整数（可留空）。", "Series order must be an integer (or blank)."],
	["专栏排序需为有效整数。", "Series order must be a valid integer."],
	["草稿不会在正式站点构建与公开输出。", "Drafts are excluded from production builds and public output."],
	["置顶后将优先展示在文章列表顶部。", "Pinned posts appear at the top of the post list."],
	["隐藏文章（未列出）", "Unlisted Post (Hidden)"],
	["直链仍公开", "Direct Link Still Public"],
	["仅直链", "Unlisted"],
	[
		"开启后将从首页、归档、专栏、标签、搜索、订阅源与站点地图隐藏，但页面仍会正常生成，知晓直链的访客依然可以公开访问（非私密加密）。",
		"Hides this post from Home, Archive, Series, Tags, Search, Feeds, and Sitemap, while the page is still generated and publicly accessible via direct link (not password-protected).",
	],
	["允许文章评论", "Allow Comments"],
	[
		"关闭后将在本文 frontmatter 写入 comment: false，仅对当前文章关闭评论区。",
		"When off, writes comment: false to this post's frontmatter to disable comments for this post only.",
	],

	// Series Management
	["专栏", "Series"],
	["专栏管理", "Series Manager"],
	["管理专栏元信息、连载状态与 Markdown 简介", "Manage series metadata, status, and Markdown overview"],
	["专栏目录", "Series Directory"],
	["专栏系列", "Series Collections"],
	["新建专栏", "New Series"],
	["暂无专栏，点击右上角「新建专栏」创建。", "No series yet. Click 'New Series' to create one."],
	["专栏对应仓库文件", "Series repository file"],
	[
		"。为避免已归属文章的专栏引用失效，暂不支持删除或重命名已有专栏。",
		". Deleting or renaming existing series is disabled to prevent breaking post references.",
	],
	["专栏标题", "Series Title"],
	["例如：前端架构笔记", "e.g. Frontend Architecture Notes"],
	["专栏标识（slug）", "Series Slug"],
	["专栏标识（只读）", "Series Slug (Read-Only)"],
	["例如：frontend-notes", "e.g. frontend-notes"],
	["仅支持小写字母、数字和短横线，创建后不可重命名。", "Lowercase letters, digits, and hyphens only; cannot be renamed after creation."],
	["已有专栏禁止重命名与删除，以保持文章归属稳定。", "Existing series cannot be renamed or deleted to preserve post links."],
	["专栏状态", "Series Status"],
	["连载中（ongoing）", "Ongoing (ongoing)"],
	["已完结（completed）", "Completed (completed)"],
	["连载中", "Ongoing"],
	["已完结", "Completed"],
	["默认文章分类（可选）", "Default Category (Optional)"],
	["留空则不指定默认分类", "Leave blank for no default category"],
	["归属此专栏的文章未单独设置分类时可参考此默认分类。", "Fallback category for posts in this series without an explicit category."],
	["专栏简介正文（Markdown）", "Series Overview (Markdown)"],
	["编写专栏介绍、阅读路线或背景说明，支持 Markdown 排版与插图…", "Write a series overview, reading guide, or background notes in Markdown…"],
	["归属此专栏的文章", "Posts in This Series"],
	["可在「文章管理 → 发布设置」中调整文章归属与排序", "Adjust post assignment and order under Posts → Publish Settings"],
	["暂无文章归属此专栏，可在「文章管理 → 发布设置」中将文章关联到此专栏。", "No posts assigned yet. Assign posts under Posts → Publish Settings."],
	["请填写专栏标识（slug）。", "Please enter a series slug."],
	["专栏标识长度不能超过 64 个字符。", "Series slug cannot exceed 64 characters."],
	[
		"专栏标识仅支持小写字母、数字和短横线，且不能以短横线开头或结尾。",
		"Slug may only contain lowercase letters, digits, and hyphens, without leading or trailing hyphens.",
	],
	[
		"该专栏标识已存在，请更换其他标识以避免覆盖已有专栏。",
		"This series slug already exists. Choose another slug to avoid overwriting it.",
	],

	// Profile Social Links
	["社交链接", "Social Links"],
	["添加社交链接", "Add Social Link"],
	["常用图标", "Icon Presets"],
	["链接名称", "Link Name"],
	["例如：GitHub / Bilibili", "e.g. GitHub / Bilibili"],
	["图标名称（Iconify）", "Icon Name (Iconify)"],
	["例如：fa7-brands:github", "e.g. fa7-brands:github"],
	["https://... 或 mailto:you@example.com 或 /rss.xml", "https://..., mailto:you@example.com, or /rss.xml"],
	["暂无社交链接，点击右上角「添加社交链接」添加。", "No social links yet. Click 'Add Social Link' to add one."],
	["请填写链接名称。", "Please enter a link name."],
	["请填写图标名称。", "Please enter an icon name."],
	["图标格式需为 集合名:图标名（如 fa7-brands:github）。", "Icon must use prefix:name format (e.g. fa7-brands:github)."],
	["请填写链接地址。", "Please enter a link URL."],
	["链接地址不能包含空格。", "Link URL cannot contain spaces."],
	["请填写有效的 http(s)://、mailto: 或站内 / 开头链接。", "Enter a valid http(s)://, mailto:, or internal / path URL."],

	// 6 New Managed Settings Sections
	["文章详情页", "Article Page"],
	["文章详情页配置", "Article Page Settings"],
	["版权声明", "License"],
	["文章版权声明配置", "Article License Settings"],
	["评论系统", "Comments"],
	["评论系统配置", "Comment System Settings"],
	["悬浮按钮", "Floating Actions (FAB)"],
	["悬浮操作栏配置", "Floating Action Bar Settings"],
	["游戏展示", "Games Showcase"],
	["游戏展示数据管理", "Games Data Manager"],
	["探索 / AI 工具", "Compass / AI Tools"],
	["探索与 AI 工具清单", "Compass & AI Tools"],
	[
		"页面显示总开关仍在「网站信息」的特色页面开关中管理，此处仅编辑数据内容，互不覆盖。",
		"The page visibility toggle is still managed under Site Info → Feature Pages. This section edits data entries only without overwriting switches.",
	],
	["前往网站信息", "Go to Site Info"],
];

const zhToEn = new Map<string, string>();
const enToZh = new Map<string, string>();
for (const [zh, en] of pairs) {
	if (!zhToEn.has(zh)) zhToEn.set(zh, en);
	if (!enToZh.has(en)) enToZh.set(en, zh);
}
for (const [zh, en] of MANAGED_TRANSLATION_PAIRS) {
	if (!zhToEn.has(zh)) zhToEn.set(zh, en);
	if (!enToZh.has(en)) enToZh.set(en, zh);
}

let language = $state<UiLanguage>("zh_CN");
let observer: MutationObserver | undefined;
let scheduledFrame: number | undefined;

const targetLanguage = $derived<UiLanguage>(language === "zh_CN" ? "en" : "zh_CN");
const buttonText = $derived(language === "zh_CN" ? "EN" : "ZH");
const buttonLabel = $derived(language === "zh_CN" ? "切换为英文 / Switch to English" : "Switch to Chinese / 切换为中文");

function translateValue(value: string, target: UiLanguage): string {
	const trimmed = value.trim();
	if (!trimmed) return value;
	const map = target === "en" ? zhToEn : enToZh;
	let translated = map.get(trimmed);
	if (!translated) {
		const collapsed = trimmed.replace(/\s+/g, " ");
		if (collapsed !== trimmed) translated = map.get(collapsed);
		if (!translated) translated = translateManagedDynamic(collapsed, target) ?? undefined;
	}
	if (translated && translated !== trimmed) {
		const start = value.indexOf(trimmed);
		return `${value.slice(0, start)}${translated}${value.slice(start + trimmed.length)}`;
	}
	return value;
}

function translateNode(node: Node, target: UiLanguage) {
	if (node.nodeType === Node.TEXT_NODE) {
		const textNode = node as Text;
		const nextValue = translateValue(textNode.data, target);
		if (nextValue !== textNode.data) textNode.data = nextValue;
		return;
	}
	if (!(node instanceof Element)) return;
	if (node.tagName === "TEXTAREA") {
		for (const attr of ["placeholder", "aria-label"]) {
			const val = node.getAttribute(attr);
			if (!val) continue;
			const nextVal = translateValue(val, target);
			if (nextVal !== val) node.setAttribute(attr, nextVal);
		}
		return;
	}
	if (node.matches(EXCLUDED_SELECTOR)) return;
	for (const attr of TRANSLATABLE_ATTRIBUTES) {
		const val = node.getAttribute(attr);
		if (!val) continue;
		const nextVal = translateValue(val, target);
		if (nextVal !== val) node.setAttribute(attr, nextVal);
	}
	for (const child of node.childNodes) translateNode(child, target);
}

function applyLanguage(target: UiLanguage) {
	language = target;
	document.documentElement.lang = target === "zh_CN" ? "zh-CN" : "en";
	document.documentElement.dataset.uiLanguage = target;
	translateNode(document.body, target);
}

function scheduleTranslation() {
	if (scheduledFrame !== undefined) return;
	scheduledFrame = requestAnimationFrame(() => {
		scheduledFrame = undefined;
		translateNode(document.body, language);
	});
}

function toggleLanguage() {
	const next = targetLanguage;
	applyLanguage(next);
	try {
		localStorage.setItem(STORAGE_KEY, next);
	} catch {}
	window.dispatchEvent(new CustomEvent("mizuki:language-change", { detail: { language: next } }));
}

function restoreLanguage() {
	let stored: string | null = null;
	try {
		stored = localStorage.getItem(STORAGE_KEY);
	} catch {}
	const initial: UiLanguage = stored === "en" || stored === "zh_CN" ? stored : "zh_CN";
	applyLanguage(initial);
}

onMount(() => {
	restoreLanguage();
	observer = new MutationObserver(scheduleTranslation);
	observer.observe(document.body, {
		childList: true,
		characterData: true,
		subtree: true,
	});
	document.addEventListener("astro:page-load", restoreLanguage);
	document.addEventListener("swup:contentReplaced", restoreLanguage);
});

onDestroy(() => {
	observer?.disconnect();
	if (scheduledFrame !== undefined) cancelAnimationFrame(scheduledFrame);
	if (typeof document === "undefined") return;
	document.removeEventListener("astro:page-load", restoreLanguage);
	document.removeEventListener("swup:contentReplaced", restoreLanguage);
});
</script>

<div id="fab-language-btn" class="m3-fab-item inline-flex items-center justify-center" data-no-ui-translate>
	<FAB
		variant="primary"
		{size}
		lowered={true}
		ariaLabel={buttonLabel}
		onclick={toggleLanguage}
	>
		<span class="admin-lang-fab__text" aria-hidden="true">{buttonText}</span>
	</FAB>
</div>

<style>
.m3-fab-item {
	pointer-events: auto;
	position: relative;
}

.admin-lang-fab__text {
	font-size: 0.95rem;
	font-weight: 700;
	line-height: 1;
	letter-spacing: 0.02em;
}
</style>
