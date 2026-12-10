<script lang="ts">
import FAB from "@components/atoms/action/FAB.svelte";
import { onDestroy, onMount } from "svelte";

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
];

const zhToEn = new Map<string, string>();
const enToZh = new Map<string, string>();
for (const [zh, en] of pairs) {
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
	const exact = map.get(trimmed);
	if (exact && exact !== trimmed) {
		const start = value.indexOf(trimmed);
		return `${value.slice(0, start)}${exact}${value.slice(start + trimmed.length)}`;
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
	if (!(node instanceof Element) || node.matches(EXCLUDED_SELECTOR)) return;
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
