<script lang="ts">
import Button from "@components/atoms/action/Button.svelte";
import IconButton from "@components/atoms/action/IconButton.svelte";
import AccentBar from "@components/atoms/display/AccentBar.svelte";
import Avatar from "@components/atoms/display/Avatar.svelte";
import Card from "@components/atoms/display/Card.svelte";
import Divider from "@components/atoms/display/Divider.svelte";
import TextField from "@components/atoms/input/TextField.svelte";
import SegmentedButton from "@components/atoms/selection/SegmentedButton.svelte";
import Switch from "@components/atoms/selection/Switch.svelte";
import CalendarView from "@components/molecules/CalendarView.svelte";
import PageHeader from "@components/molecules/PageHeader.svelte";
import ProjectCard from "@components/molecules/ProjectCard.svelte";
import Icon from "@iconify/svelte";
import { showSnackbar } from "@utils/snackbar";
import type { CalendarPost } from "@utils/calendar-data";
import type { ProjectItem, ProjectPhase } from "@/types/projectsConfig";
import { onMount } from "svelte";
import ImageField from "./ImageField.svelte";
import ManagedSettingsEditor from "./ManagedSettingsEditor.svelte";
import NavBarEditor from "./NavBarEditor.svelte";
import RichMarkdownEditor from "./RichMarkdownEditor.svelte";
import SeriesEditor, { type SeriesEditorModel } from "./SeriesEditor.svelte";
import SidebarLayoutEditor from "./SidebarLayoutEditor.svelte";
import SpecialFeaturesEditor, { type SpecialFeaturesModel } from "./SpecialFeaturesEditor.svelte";
import {
	adminApi,
	arraySchemas,
	clone,
	DEFAULT_CONTEXT_MENU_CONFIG,
	DEFAULT_IMAGE_BLOOM_CONFIG,
	DEFAULT_LIVE2D_SETTINGS,
	DEFAULT_LLMS_CONFIG,
	DEFAULT_NAV_BAR_SETTINGS,
	DEFAULT_UMAMI_CONFIG,
	FEATURE_CONFIG_FILES,
	featurePageLabels,
	fileBase64,
	fileName,
	isManagedSettingSection,
	MANAGED_SETTING_SECTIONS,
	otherSections,
	parseFrontmatter,
	PROFILE_SOCIAL_ICON_CHOICES,
	rawText,
	resolveImageUrl,
	serializePostPreservingRaw,
	serializeSeriesPreservingRaw,
	sidebarNames,
	slugify,
	SPECIAL_FEATURE_CONFIGS,
	stringifyMoment,
	validateImageBloomConfig,
	validateLlmsConfig,
	validateProfileLinks,
	validateSeriesOrderText,
	validateSeriesSlug,
	validateUmamiConfig,
	type ContextMenuActionId,
	type FieldSpec,
	type ManagedSettingSectionId,
	type NavBarMenuItem,
	type ProfileLinkItem,
	type RepoInfo,
	type SeriesEntry,
	type SeriesStatus,
	type SpecialFeatureKey,
	type TreeFile,
} from "./adminApi";

type ModuleId = "home" | "posts" | "series" | "albums" | "diary" | "other";

interface PostEntry {
	path: string;
	title: string;
	published: string;
	updated: string;
	date: string;
	category: string;
	tags: string[];
	description: string;
	image: string;
	words: number;
	draft: boolean;
	hidden: boolean;
	comment: boolean;
	series: string;
	seriesOrder?: number;
	unreadable?: boolean;
	about?: boolean;
}

const modulesMeta: Record<ModuleId, { label: string; title: string; subtitle: string; icon: string; catalog: string }> = {
	home: { label: "概览", title: "TakiyuUI Studio", subtitle: "文章、草稿、相册与站点设置一览", icon: "material-symbols:dashboard-outline-rounded", catalog: "" },
	posts: { label: "文章", title: "文章管理", subtitle: "所见即所得写作、管理草稿与发布文章", icon: "material-symbols:article-outline-rounded", catalog: "文章目录" },
	series: { label: "专栏", title: "专栏管理", subtitle: "管理专栏元信息、连载状态与 Markdown 简介", icon: "material-symbols:auto-stories-outline-rounded", catalog: "专栏目录" },
	albums: { label: "相册", title: "相册管理", subtitle: "整理相册信息与批量上传照片", icon: "material-symbols:photo-library-outline-rounded", catalog: "相册目录" },
	diary: { label: "日记", title: "日记管理", subtitle: "记录日常片段、心情、地点与配图", icon: "material-symbols:auto-awesome-outline-rounded", catalog: "日记目录" },
	other: { label: "站点", title: "站点设置", subtitle: "配置站点资料、项目展示、横幅、公告、导航与侧栏", icon: "material-symbols:tune-rounded", catalog: "设置分类" },
};

// Auth & Global State
let authState = $state<"checking" | "login" | "ready">("checking");
let passwordInput = $state("");
let loginError = $state("");
let busy = $state(false);
let demo = $state(false);
let assetBase = $state("");
let repo = $state<RepoInfo | null>(null);
let files = $state<TreeFile[]>([]);
let cache = new Map<string, any>();

// Navigation & Selection
let activeModule = $state<ModuleId>("home");
let activeOther = $state("site");
let selectedId = $state<string | null>(null);
let searchQuery = $state("");
let dirty = $state(false);
let leaveDialogOpen = $state(false);
let pendingLeaveResolve: ((discard: boolean) => void) | null = null;

// Catalog Data
let postList = $state<PostEntry[]>([]);
let seriesList = $state<SeriesEntry[]>([]);
let albumList = $state<{ id: string; title: string; date: string; subtitle: string; count: number; cover: string }[]>([]);
let diaryList = $state<{ path: string; id: string; content: string; date: string; location: string; mood: string; tags: string[] }[]>([]);
let projectsCount = $state(0);
let profileSummary = $state({ name: "Takiyu", bio: "世界は大きい、君は行かなければならない", avatar: "/admin/takiyu-avatar.png" });
let otherCounts = $state<Record<string, number | string>>({});

// Active Editor State
let editorKind = $state<string>("");
let editorModel = $state<any>(null);
let postView = $state("write");
let editorDocSeq = $state(0);
let projectFilter = $state("all");
let highlightedProjectIdx = $state<number | null>(null);
let savingFeatureGroup = $state<SpecialFeatureKey | "all" | null>(null);
let profileLinkIconPicker = $state<number | null>(null);

// File input helpers
let fileInputEl = $state<HTMLInputElement | null>(null);
let folderInputEl = $state<HTMLInputElement | null>(null);
let pendingUploadCb: ((fileList: File[]) => Promise<void>) | null = null;
let live2dNewUrl = $state("");
let live2dUrlOpen = $state(false);
let live2dUploadFolder = $state("");

function notify(message: string, isError = false) {
	const text =
		demo && !isError
			? message
					.replace(/已提交到 GitHub(?:，博客将自动重新部署。)?/g, "已保存在本地演示中")
					.replace(/已从 GitHub 刷新最新内容/g, "已刷新演示内容")
			: message;
	showSnackbar(isError ? `操作未完成：${text}` : text, {
		icon: isError ? "material-symbols:error-outline-rounded" : "material-symbols:check-circle-outline-rounded",
	});
}

function imgUrl(path: string, contextDir = ""): string {
	return resolveImageUrl(path, files, repo, demo, assetBase, contextDir);
}

function avatarPreviewUrl(raw: string | undefined): string {
	if (!raw) return "/admin/takiyu-avatar.png";
	if (/^(?:https?:\/\/|data:image\/)/i.test(raw)) return raw;
	return imgUrl(raw);
}

function confirmLeave(): Promise<boolean> {
	if (!dirty) return Promise.resolve(true);
	leaveDialogOpen = true;
	return new Promise((resolve) => {
		pendingLeaveResolve = resolve;
	});
}

function resolveLeave(discard: boolean) {
	leaveDialogOpen = false;
	const fn = pendingLeaveResolve;
	pendingLeaveResolve = null;
	if (discard) dirty = false;
	fn?.(discard);
}

async function apiCall(action: string, payload: Record<string, unknown> = {}) {
	try {
		return await adminApi(action, payload);
	} catch (err: any) {
		if (err?.status === 401 && action !== "login" && action !== "session") {
			authState = "login";
		}
		throw err;
	}
}

async function readFile(path: string, force = false) {
	const key = `file:${path}`;
	if (!force && cache.has(key)) return clone(cache.get(key));
	const data = await apiCall("file.read", { path });
	cache.set(key, data);
	return clone(data);
}

async function readModel(path: string, variable: string, force = false) {
	const key = `model:${path}:${variable}`;
	if (!force && cache.has(key)) return clone(cache.get(key));
	const data = await apiCall("model.read", { path, variable });
	cache.set(key, data);
	return clone(data);
}

async function saveModel(model: { path: string; variable: string; value: any; sha: string }, message: string) {
	const res = await apiCall("model.write", {
		path: model.path,
		variable: model.variable,
		value: model.value,
		sha: model.sha,
		message,
	});
	cache.delete(`model:${model.path}:${model.variable}`);
	cache.delete(`file:${model.path}`);
	await loadTree(true);
	return res;
}

function getPostPaths(): string[] {
	return files.filter((f) => /^shirones\/content\/posts\/.+\.mdx?$/.test(f.path)).map((f) => f.path);
}

function getSeriesPaths(): string[] {
	return files.filter((f) => /^shirones\/content\/series\/.+\.md$/i.test(f.path)).map((f) => f.path);
}

function seriesSlugFromPath(path: string): string {
	return String(path)
		.replace(/^shirones\/content\/series\//i, "")
		.replace(/\.md$/i, "");
}

function getMomentPaths(): string[] {
	return files.filter((f) => /^shirones\/content\/moments\/.+\.md$/.test(f.path)).map((f) => f.path);
}

function dirOf(path: string): string {
	const idx = path.lastIndexOf("/");
	return idx > 0 ? path.slice(0, idx) : "";
}

function getAlbumIds(): string[] {
	return [...new Set(files.map((f) => f.path.match(/^public\/images\/albums\/([^/]+)\/info\.json$/)?.[1]).filter(Boolean) as string[])];
}

function getAlbumImages(id: string): TreeFile[] {
	return files.filter(
		(f) => f.path.startsWith(`public/images/albums/${id}/`) && !f.path.endsWith("/info.json") && /\.(avif|webp|png|jpe?g|gif)$/i.test(f.path),
	);
}

async function loadTree(force = false) {
	if (files.length && !force) return;
	const res = await apiCall("tree");
	files = res.files || [];
	repo = res.repo;
	demo = res.demo === true;
	assetBase = demo ? res.assetBase || "" : "";
}

async function loadPostsCatalog() {
	const entries = await Promise.all(
		getPostPaths().map(async (path): Promise<PostEntry> => {
			try {
				const { content } = await readFile(path);
				const { data, body } = parseFrontmatter(content);
				const tags = Array.isArray(data.tags) ? data.tags : [];
				const plain = String(body || "").replace(/```[\s\S]*?```/g, "").replace(/[#>*`[\]()!-]/g, " ").replace(/\s+/g, " ").trim();
				const orderCheck = validateSeriesOrderText(data.seriesOrder === undefined || data.seriesOrder === null ? "" : String(data.seriesOrder));
				return {
					path,
					title: data.title || fileName(path),
					published: data.published || "",
					updated: data.updated || "",
					date: data.updated || data.published || "",
					category: data.category || "未分类",
					tags,
					description: data.description || plain.slice(0, 120),
					image: data.image || "",
					words: plain.length,
					draft: data.draft === true,
					hidden: data.hidden === true,
					comment: data.comment !== false,
					series: String(data.series ?? "").trim(),
					seriesOrder: orderCheck.valid ? orderCheck.value : undefined,
				};
			} catch {
				return {
					path,
					title: fileName(path),
					published: "",
					updated: "",
					date: "",
					category: "",
					tags: [],
					description: "读取失败，请刷新重试",
					image: "",
					words: 0,
					draft: false,
					hidden: false,
					comment: true,
					series: "",
					unreadable: true,
				};
			}
		}),
	);
	entries.sort((a, b) => (b.date || "").localeCompare(a.date || ""));
	postList = entries;
}

async function loadSeriesCatalog() {
	const entries = await Promise.all(
		getSeriesPaths().map(async (path): Promise<SeriesEntry> => {
			const slug = seriesSlugFromPath(path);
			try {
				const { content } = await readFile(path);
				const { data, body } = parseFrontmatter(content);
				const status: SeriesStatus = data.status === "completed" ? "completed" : "ongoing";
				return {
					path,
					slug,
					title: String(data.title || slug),
					status,
					defaultCategory: String(data.defaultCategory ?? "").trim(),
					body: String(body || "").trim(),
					postCount: 0,
				};
			} catch {
				return {
					path,
					slug,
					title: slug,
					status: "ongoing",
					defaultCategory: "",
					body: "",
					postCount: 0,
					unreadable: true,
				};
			}
		}),
	);
	entries.sort((a, b) => a.title.localeCompare(b.title, "zh-CN"));
	seriesList = entries;
}

async function loadAlbumsCatalog() {
	albumList = await Promise.all(
		getAlbumIds().map(async (id) => {
			try {
				const file = await readFile(`public/images/albums/${id}/info.json`);
				const info = JSON.parse(file.content);
				const imgs = getAlbumImages(id);
				return {
					id,
					title: info.title || id,
					date: info.date || "未设日期",
					subtitle: `${info.date || "未设日期"}${info.tags?.length ? ` · ${info.tags.join(" / ")}` : ""}`,
					count: imgs.length,
					cover: imgs[0] ? imgUrl(imgs[0].path) : "",
				};
			} catch {
				return { id, title: id, date: "", subtitle: "读取失败", count: 0, cover: "" };
			}
		}),
	);
}

async function loadDiaryCatalog() {
	const paths = getMomentPaths();
	const items = await Promise.all(
		paths.map(async (path) => {
			try {
				const { content } = await readFile(path);
				const { data, body } = parseFrontmatter(content);
				return {
					path,
					id: fileName(path).replace(/\.md$/i, ""),
					content: String(body || "").trim() || "无内容",
					date: String(data.published || ""),
					location: String(data.location || ""),
					mood: String(data.mood || ""),
					tags: Array.isArray(data.tags) ? data.tags : [],
				};
			} catch {
				return { path, id: fileName(path), content: "读取失败", date: "", location: "", mood: "", tags: [] };
			}
		}),
	);
	diaryList = items.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

async function loadDashboardSummary() {
	await Promise.all([loadPostsCatalog(), loadSeriesCatalog(), loadAlbumsCatalog(), loadDiaryCatalog()]);
	const [projRes, profRes] = await Promise.allSettled([
		readModel("shirones/config/data/projects.ts", "projectsData"),
		readModel("shirones/config/profileConfig.ts", "profileConfig"),
	]);
	if (projRes.status === "fulfilled" && Array.isArray(projRes.value?.value)) {
		projectsCount = projRes.value.value.length;
	}
	if (profRes.status === "fulfilled" && profRes.value?.value) {
		const p = profRes.value.value;
		profileSummary = {
			name: p.name || "Takiyu",
			bio: p.bio || "世界は大きい、君は行かなければならない",
			avatar: avatarPreviewUrl(p.avatar),
		};
	}
}

async function loadOtherCounts() {
	const next: Record<string, number | string> = {};
	await Promise.all(
		otherSections.map(async (sec) => {
			if (sec.id === "navbar") {
				try {
					const raw = await readFile("shirones/settings/nav-bar.json");
					const parsed = JSON.parse(raw.content || "{}");
					next[sec.id] = Array.isArray(parsed.links) ? parsed.links.length : sec.count;
				} catch {
					next[sec.id] = sec.count;
				}
			} else if (sec.count === "array" || sec.count === "object") {
				try {
					const m = await readModel(sec.path!, sec.variable!);
					next[sec.id] = Array.isArray(m.value) ? m.value.length : Object.keys(m.value || {}).length;
				} catch {
					next[sec.id] = "!";
				}
			} else {
				next[sec.id] = sec.count;
			}
		}),
	);
	otherCounts = next;
}

// Derived Dashboard Calendar Data for REAL Shirone CalendarView.svelte
const calendarData = $derived.by(() => {
	const postsByDate: Record<string, CalendarPost[]> = {};
	const monthSet = new Set<string>();
	for (const post of postList) {
		const key = String(post.published || post.date || "").slice(0, 10);
		if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
		monthSet.add(key.slice(0, 7));
		(postsByDate[key] ||= []).push({
			id: post.path,
			title: post.title,
			url: `#post:${encodeURIComponent(post.path)}`,
			date: key,
		});
	}
	return { postsByDate, activeMonths: [...monthSet].sort() };
});

const draftsList = $derived(postList.filter((p) => p.draft));

// Filtered Catalog Lists
const seriesPostCounts = $derived.by(() => {
	const counts: Record<string, number> = {};
	for (const p of postList) {
		if (p.series) counts[p.series] = (counts[p.series] || 0) + 1;
	}
	return counts;
});

const existingSeriesSlugs = $derived(
	[...new Set([...seriesList.map((s) => s.slug), ...getSeriesPaths().map((p) => seriesSlugFromPath(p))])],
);

const postSeriesOrderCheck = $derived(
	editorKind === "post" && !editorModel?.isAbout
		? validateSeriesOrderText(editorModel?.data?.seriesOrderText ?? "")
		: { valid: true, value: undefined, error: "" },
);

const profileLinksValidation = $derived(
	editorKind === "site"
		? validateProfileLinks(editorModel?.profile?.value?.links || [])
		: { valid: true, errors: [], firstError: "" },
);

const filteredPosts = $derived.by(() => {
	const q = searchQuery.trim().toLowerCase();
	const about: PostEntry[] = files.some((f) => f.path === "shirones/content/spec/about.md")
		? [{ path: "shirones/content/spec/about.md", title: "关于页面", published: "", updated: "", date: "", category: "独立页面", tags: [], description: "网站 /about 页面", image: "", words: 0, draft: false, hidden: false, comment: true, series: "", about: true }]
		: [];
	const all = [...postList, ...about];
	return q ? all.filter((p) => `${p.title} ${p.tags.join(" ")} ${p.category} ${p.series} ${p.path}`.toLowerCase().includes(q)) : all;
});

const filteredSeries = $derived.by(() => {
	const q = searchQuery.trim().toLowerCase();
	return q
		? seriesList.filter((s) => `${s.title} ${s.slug} ${s.defaultCategory} ${s.status}`.toLowerCase().includes(q))
		: seriesList;
});

const filteredAlbums = $derived.by(() => {
	const q = searchQuery.trim().toLowerCase();
	return q ? albumList.filter((a) => `${a.title} ${a.subtitle} ${a.id}`.toLowerCase().includes(q)) : albumList;
});

const filteredDiary = $derived.by(() => {
	const q = searchQuery.trim().toLowerCase();
	return q ? diaryList.filter((d) => `${d.content} ${d.date} ${d.location} ${d.tags.join(" ")}`.toLowerCase().includes(q)) : diaryList;
});

const filteredOtherSections = $derived.by(() => {
	const q = searchQuery.trim().toLowerCase();
	return q ? otherSections.filter((s) => `${s.label} ${s.note || ""}`.toLowerCase().includes(q)) : otherSections;
});

// Sync TopAppBar active state
function syncTopNavActive(key: string) {
	if (typeof document === "undefined") return;
	document.querySelectorAll<HTMLElement>("#navbar [data-nav-key]").forEach((el) => {
		const active = el.dataset.navKey === key;
		el.classList.toggle("top-app-bar__nav-link--active", active);
		if (active) el.setAttribute("aria-current", "page");
		else el.removeAttribute("aria-current");
	});
}

async function navigateTo(mod: ModuleId, targetSection?: string) {
	if (!(await confirmLeave())) return false;
	activeModule = mod;
	selectedId = null;
	editorKind = "";
	editorModel = null;
	dirty = false;
	searchQuery = "";
	syncTopNavActive(targetSection || mod);
	busy = true;
	try {
		if (mod === "home") {
			await loadDashboardSummary();
		} else if (mod === "posts") {
			await Promise.all([loadPostsCatalog(), loadSeriesCatalog()]);
		} else if (mod === "series") {
			await Promise.all([loadSeriesCatalog(), loadPostsCatalog()]);
		} else if (mod === "albums") {
			await loadAlbumsCatalog();
		} else if (mod === "diary") {
			await loadDiaryCatalog();
		} else if (mod === "other") {
			await loadOtherCounts();
			if (targetSection) {
				await openOtherSection(targetSection);
			}
		}
	} catch (err: any) {
		notify(err.message || "加载失败", true);
	} finally {
		busy = false;
	}
	return true;
}

// --- Post Editor Operations ---
async function openPost(path: string, force = false) {
	if (!(await confirmLeave())) return;
	busy = true;
	try {
		const isAbout = path === "shirones/content/spec/about.md";
		if (!isAbout && seriesList.length === 0 && getSeriesPaths().length > 0) {
			await loadSeriesCatalog();
		}
		const file = await readFile(path, force);
		const parsed = parseFrontmatter(file.content);
		const rawSeriesOrder = parsed.data.seriesOrder;
		selectedId = path;
		editorKind = "post";
		postView = "write";
		editorDocSeq += 1;
		editorModel = {
			path,
			sha: file.sha,
			isAbout,
			isNew: false,
			original: file.content,
			prevData: clone(parsed.data),
			prevBody: parsed.body,
			data: {
				title: parsed.data.title || "",
				published: parsed.data.published || "",
				updated: parsed.data.updated || "",
				category: parsed.data.category || "",
				tagsText: Array.isArray(parsed.data.tags) ? parsed.data.tags.join(", ") : "",
				description: parsed.data.description || "",
				image: parsed.data.image || "",
				draft: Boolean(parsed.data.draft),
				pinned: Boolean(parsed.data.pinned),
				hidden: parsed.data.hidden === true,
				comment: parsed.data.comment !== false,
				series: String(parsed.data.series ?? "").trim(),
				seriesOrderText:
					rawSeriesOrder !== undefined && rawSeriesOrder !== null && String(rawSeriesOrder).trim() !== ""
						? String(rawSeriesOrder).trim()
						: "",
				author: parsed.data.author || "",
			},
			body: parsed.body,
		};
		dirty = false;
	} catch (err: any) {
		notify(err.message, true);
	} finally {
		busy = false;
	}
}

async function createNewPost() {
	if (activeModule !== "posts") {
		const ok = await navigateTo("posts");
		if (!ok) return;
	} else if (!(await confirmLeave())) return;
	if (seriesList.length === 0 && getSeriesPaths().length > 0) {
		await loadSeriesCatalog();
	}
	const today = new Date().toISOString().slice(0, 10);
	const path = `shirones/content/posts/new-${Date.now()}.md`;
	selectedId = path;
	editorKind = "post";
	postView = "write";
	editorDocSeq += 1;
	editorModel = {
		path,
		sha: null,
		isAbout: false,
		isNew: true,
		original: "",
		prevData: {},
		prevBody: "",
		data: {
			title: "",
			published: today,
			updated: "",
			category: "",
			tagsText: "",
			description: "",
			image: "",
			draft: true,
			pinned: false,
			hidden: false,
			comment: true,
			series: "",
			seriesOrderText: "",
			author: "Takiyu",
		},
		body: "",
	};
	dirty = false;
}

function buildPostSource(): string {
	if (!editorModel) return "";
	if (editorModel.isAbout) {
		return serializePostPreservingRaw(editorModel.original, editorModel.prevData, {}, editorModel.prevBody, editorModel.body, true);
	}
	const d = editorModel.data;
	const prev = editorModel.prevData || {};
	const tags = String(d.tagsText || "")
		.split(",")
		.map((s) => s.trim())
		.filter(Boolean);
	const trimmedSeries = String(d.series || "").trim();
	const orderCheck = validateSeriesOrderText(d.seriesOrderText ?? "");
	if (!orderCheck.valid) {
		throw new Error(orderCheck.error);
	}

	const nextData: Record<string, any> = editorModel.isNew ? {} : { ...prev };
	nextData.title = d.title;
	nextData.published = d.published;

	if (d.updated) nextData.updated = d.updated;
	else if (!editorModel.isNew && "updated" in prev) nextData.updated = "";

	if (d.category || (!editorModel.isNew && "category" in prev)) nextData.category = d.category;
	if (tags.length > 0 || (!editorModel.isNew && "tags" in prev)) nextData.tags = tags;
	if (d.description || (!editorModel.isNew && "description" in prev)) nextData.description = d.description;
	if (d.image || (!editorModel.isNew && "image" in prev)) nextData.image = d.image;
	if (d.author || (!editorModel.isNew && "author" in prev)) nextData.author = d.author;

	if (editorModel.isNew) {
		nextData.draft = Boolean(d.draft);
		if (d.pinned) nextData.pinned = true;
		if (d.hidden) nextData.hidden = true;
		if (d.comment === false) nextData.comment = false;
		if (trimmedSeries) nextData.series = trimmedSeries;
		if (orderCheck.value !== undefined) nextData.seriesOrder = orderCheck.value;
	} else {
		if ("draft" in prev || d.draft) nextData.draft = Boolean(d.draft);
		if ("pinned" in prev || d.pinned) nextData.pinned = Boolean(d.pinned);

		if ("hidden" in prev) nextData.hidden = Boolean(d.hidden);
		else if (d.hidden === true) nextData.hidden = true;

		if ("comment" in prev) nextData.comment = Boolean(d.comment);
		else if (d.comment === false) nextData.comment = false;

		if (trimmedSeries) nextData.series = trimmedSeries;
		else if ("series" in prev) nextData.series = undefined;

		if (orderCheck.value !== undefined) nextData.seriesOrder = orderCheck.value;
		else if ("seriesOrder" in prev) nextData.seriesOrder = undefined;
	}

	return serializePostPreservingRaw(editorModel.original, prev, nextData, editorModel.prevBody, editorModel.body, false);
}

async function savePost() {
	if (!editorModel.isAbout) {
		const orderCheck = validateSeriesOrderText(editorModel.data.seriesOrderText ?? "");
		if (!orderCheck.valid) throw new Error(orderCheck.error);
	}
	const content = buildPostSource();
	const parsed = editorModel.isAbout ? { data: {} as Record<string, any> } : parseFrontmatter(content);
	if (!editorModel.isAbout && !parsed.data.title?.trim()) throw new Error("请填写文章标题。");
	if (!editorModel.isAbout) {
		for (const key of ["published", "updated"]) {
			const val = parsed.data[key];
			if (key === "updated" && !val) continue;
			const dt = new Date(`${val}T00:00:00Z`);
			if (!/^\d{4}-\d{2}-\d{2}$/.test(val || "") || Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== val) {
				throw new Error(`${key === "published" ? "发布日期" : "更新日期"}需为有效 YYYY-MM-DD 格式。`);
			}
		}
	}
	const targetPath = editorModel.isNew ? `shirones/content/posts/${slugify(parsed.data.title)}.md` : editorModel.path;
	await apiCall("file.write", {
		path: targetPath,
		content,
		sha: editorModel.sha,
		message: `${editorModel.isNew ? "新增" : "更新"}文章：${parsed.data.title || "关于页面"}`,
	});
	cache.clear();
	await loadTree(true);
	await Promise.all([loadPostsCatalog(), loadSeriesCatalog()]);
	dirty = false;
	await openPost(targetPath, true);
	notify("文章已提交到 GitHub，博客将自动重新部署。");
}

// --- Series Editor Operations (shirones/content/series/*.md, no delete/rename) ---
async function openSeries(path: string, force = false) {
	if (!(await confirmLeave())) return;
	busy = true;
	try {
		const file = await readFile(path, force);
		const parsed = parseFrontmatter(file.content);
		const slug = seriesSlugFromPath(path);
		const status: SeriesStatus = parsed.data.status === "completed" ? "completed" : "ongoing";
		const model: SeriesEditorModel = {
			path,
			slug,
			sha: file.sha,
			isNew: false,
			original: file.content,
			prevData: clone(parsed.data),
			prevBody: parsed.body,
			data: {
				title: String(parsed.data.title || ""),
				status,
				defaultCategory: String(parsed.data.defaultCategory ?? "").trim(),
			},
			body: parsed.body,
		};
		selectedId = path;
		editorKind = "series";
		editorDocSeq += 1;
		editorModel = model;
		dirty = false;
	} catch (err: any) {
		notify(err.message, true);
	} finally {
		busy = false;
	}
}

async function createNewSeries() {
	if (activeModule !== "series") {
		const ok = await navigateTo("series");
		if (!ok) return;
	} else if (!(await confirmLeave())) return;
	const model: SeriesEditorModel = {
		path: "",
		slug: "",
		sha: null,
		isNew: true,
		slugTouched: false,
		original: "",
		prevData: {},
		prevBody: "",
		data: {
			title: "",
			status: "ongoing",
			defaultCategory: "",
		},
		body: "",
	};
	selectedId = "new-series";
	editorKind = "series";
	editorDocSeq += 1;
	editorModel = model;
	dirty = false;
}

async function saveSeries() {
	const m = editorModel as SeriesEditorModel;
	const title = String(m.data.title || "").trim();
	if (!title) throw new Error("请填写专栏标题。");
	const status: SeriesStatus = m.data.status === "completed" ? "completed" : "ongoing";
	const defaultCategory = String(m.data.defaultCategory || "").trim();

	let targetPath = m.path;
	if (m.isNew) {
		await loadTree(true);
		const currentSlugs = getSeriesPaths().map((p) => seriesSlugFromPath(p));
		const slugErr = validateSeriesSlug(m.slug, currentSlugs);
		if (slugErr) throw new Error(slugErr);
		const cleanSlug = m.slug.trim();
		targetPath = `shirones/content/series/${cleanSlug}.md`;
		if (files.some((f) => f.path.toLowerCase() === targetPath.toLowerCase())) {
			throw new Error("该专栏标识已存在，请更换其他标识以避免覆盖已有专栏。");
		}
	}

	const nextData: Record<string, any> = m.isNew ? {} : { ...(m.prevData || {}) };
	nextData.title = title;
	nextData.status = status;
	if (defaultCategory) nextData.defaultCategory = defaultCategory;
	else if (!m.isNew && "defaultCategory" in (m.prevData || {})) nextData.defaultCategory = undefined;

	const content = serializeSeriesPreservingRaw(
		m.original,
		m.prevData || {},
		nextData as { title: string; status: SeriesStatus; defaultCategory?: string },
		m.prevBody || "",
		m.body || "",
	);

	await apiCall("file.write", {
		path: targetPath,
		content,
		sha: m.isNew ? undefined : m.sha,
		message: `${m.isNew ? "新增" : "更新"}专栏：${title}`,
	});
	cache.delete(`file:${targetPath}`);
	await loadTree(true);
	await loadSeriesCatalog();
	dirty = false;
	await openSeries(targetPath, true);
	notify("专栏已提交到 GitHub，博客将自动重新部署。");
}

async function deletePost() {
	if (!confirm(`确定删除“${editorModel.data.title || fileName(editorModel.path)}”吗？`)) return;
	await apiCall("file.delete", { path: editorModel.path, sha: editorModel.sha, message: `删除文章：${editorModel.data.title || editorModel.path}` });
	cache.clear();
	await loadTree(true);
	await loadPostsCatalog();
	selectedId = null;
	editorKind = "";
	editorModel = null;
	dirty = false;
	notify("文章已删除。");
}

// --- Album Operations ---
async function openAlbum(id: string, force = false) {
	if (!(await confirmLeave())) return;
	busy = true;
	try {
		const path = `public/images/albums/${id}/info.json`;
		const file = await readFile(path, force);
		const info = JSON.parse(file.content);
		selectedId = id;
		editorKind = "album";
		editorModel = {
			id,
			path,
			sha: file.sha,
			isNew: false,
			value: { ...info, tagsText: Array.isArray(info.tags) ? info.tags.join(", ") : "" },
		};
		dirty = false;
	} catch (err: any) {
		notify(err.message, true);
	} finally {
		busy = false;
	}
}

async function createNewAlbum() {
	if (!(await confirmLeave())) return;
	const today = new Date().toLocaleDateString("en-CA");
	selectedId = `new-album-${Date.now()}`;
	editorKind = "album";
	editorModel = {
		id: "",
		path: "",
		sha: null,
		isNew: true,
		newId: "",
		value: { title: "", date: today, location: "", description: "", tagsText: "", hidden: false, password: "", layout: "grid", columns: 3 },
	};
	dirty = false;
}

async function saveAlbum() {
	const m = editorModel;
	const id = m.isNew ? slugify(m.newId) : m.id;
	if (!m.value.title?.trim()) throw new Error("请填写相册标题。");
	if (m.isNew && !m.newId?.trim()) throw new Error("请填写相册 ID。");
	const payload = clone(m.value);
	payload.tags = String(payload.tagsText || "").split(",").map((s: string) => s.trim()).filter(Boolean);
	delete payload.tagsText;
	payload.columns = Number(payload.columns) || 3;
	const path = `public/images/albums/${id}/info.json`;
	await apiCall("file.write", { path, content: `${JSON.stringify(payload, null, 2)}\n`, sha: m.sha, message: `${m.isNew ? "新增" : "更新"}相册：${payload.title}` });
	cache.clear();
	await loadTree(true);
	await loadAlbumsCatalog();
	dirty = false;
	await openAlbum(id, true);
	notify("相册信息已提交到 GitHub。");
}

async function deleteAlbum() {
	const id = editorModel.id;
	const targets = files.filter((f) => f.path.startsWith(`public/images/albums/${id}/`));
	if (!confirm(`确定删除相册“${editorModel.value.title || id}”及 ${Math.max(0, targets.length - 1)} 张图片吗？`)) return;
	for (const f of targets) await apiCall("file.delete", { path: f.path, sha: f.sha, message: `删除相册文件：${f.path}` });
	cache.clear();
	await loadTree(true);
	await loadAlbumsCatalog();
	selectedId = null;
	editorKind = "";
	editorModel = null;
	dirty = false;
	notify("相册已删除。");
}

// --- Diary / Moments Operations (shirones/content/moments/*.md) ---
async function openDiary(path: string, force = false) {
	if (!(await confirmLeave())) return;
	busy = true;
	try {
		const file = await readFile(path, force);
		const parsed = parseFrontmatter(file.content);
		const imgUrls = Array.isArray(parsed.data.images)
			? parsed.data.images.map((img: any) => (typeof img === "string" ? img : img?.src || "")).filter(Boolean)
			: [];
		selectedId = path;
		editorKind = "diary";
		editorDocSeq += 1;
		editorModel = {
			path,
			sha: file.sha,
			isNew: false,
			item: {
				id: fileName(path).replace(/\.md$/i, ""),
				date: String(parsed.data.published || new Date().toISOString()),
				mood: String(parsed.data.mood || ""),
				location: String(parsed.data.location || ""),
				content: String(parsed.body || "").trim(),
				tagsText: Array.isArray(parsed.data.tags) ? parsed.data.tags.join(", ") : "",
				imagesText: imgUrls.join(", "),
				pinned: Boolean(parsed.data.pinned),
				draft: Boolean(parsed.data.draft),
			},
		};
		dirty = false;
	} catch (err: any) {
		notify(err.message, true);
	} finally {
		busy = false;
	}
}

async function createNewDiary() {
	if (!(await confirmLeave())) return;
	const now = new Date();
	const stamp = now.toISOString().slice(0, 10);
	const id = `${stamp}-${now.getTime().toString(36).slice(-4)}`;
	selectedId = "new";
	editorKind = "diary";
	editorDocSeq += 1;
	editorModel = {
		path: `shirones/content/moments/${id}.md`,
		sha: undefined,
		isNew: true,
		item: { id, date: now.toISOString(), mood: "", location: "", content: "", tagsText: "", imagesText: "", pinned: false, draft: false },
	};
	dirty = false;
}

async function saveDiary() {
	const m = editorModel;
	if (!m.item.content?.trim()) throw new Error("请填写日记内容。");
	const tags = String(m.item.tagsText || "").split(",").map((s: string) => s.trim()).filter(Boolean);
	const images = String(m.item.imagesText || "")
		.split(",")
		.map((s: string) => s.trim())
		.filter(Boolean)
		.map((src: string) => ({ src, alt: "" }));
	const content = stringifyMoment(
		{
			published: m.item.date || new Date().toISOString(),
			mood: m.item.mood || "",
			location: m.item.location || "",
			tags,
			images,
			pinned: Boolean(m.item.pinned),
			draft: Boolean(m.item.draft),
		},
		m.item.content,
	);
	await apiCall("file.write", {
		path: m.path,
		content,
		sha: m.sha,
		message: `${m.isNew ? "新增" : "更新"}日记动态：${m.item.id}`,
	});
	cache.delete(`file:${m.path}`);
	await loadTree(true);
	await loadDiaryCatalog();
	dirty = false;
	await openDiary(m.path, true);
	notify("日记已保存到 shirones/content/moments/。");
}

async function deleteDiary() {
	if (!confirm(`确定删除日记 ${editorModel.item.id} 吗？`)) return;
	await apiCall("file.delete", { path: editorModel.path, sha: editorModel.sha, message: `删除日记：${editorModel.path}` });
	cache.delete(`file:${editorModel.path}`);
	await loadTree(true);
	await loadDiaryCatalog();
	selectedId = null;
	editorKind = "";
	editorModel = null;
	dirty = false;
	notify("日记已删除。");
}

// --- Site Settings (`other`) Operations ---
function prepareArrayItems(items: any[], schema: FieldSpec[]) {
	return (items || []).map((item) => {
		if (item?.__raw) return clone(item);
		const row = clone(item);
		for (const [key, , type] of schema) {
			if (type === "list") row[`__list_${key}`] = Array.isArray(row[key]) ? row[key].join(", ") : "";
			else if (type === "boolean") row[key] = Boolean(row[key]);
			else if (type === "number") row[key] = Number(row[key]) || 0;
			else row[key] = rawText(row[key]);
		}
		return row;
	});
}

function finalizeArrayItems(rows: any[], schema: FieldSpec[], prev: any[]) {
	return rows.map((row, index) => {
		if (row?.__raw) return { __raw: row.__raw };
		const old = clone(prev[index] || {});
		const out = clone(row);
		for (const [key, , type] of schema) {
			if (type === "list") {
				out[key] = String(out[`__list_${key}`] || "").split(",").map((s: string) => s.trim()).filter(Boolean);
				delete out[`__list_${key}`];
			} else if (type === "number") {
				out[key] = Number(out[key]) || 0;
			} else if (type === "boolean") {
				out[key] = Boolean(out[key]);
			} else if (old[key]?.__raw && typeof out[key] === "string" && /^[A-Za-z_$][\w$]*$/.test(out[key])) {
				out[key] = { __raw: out[key] };
			}
		}
		if ("id" in out && !out.id) out.id = index + 1;
		return out;
	});
}

function normalizeContextMenuValue(raw: any) {
	const validActions: ContextMenuActionId[] = ["copySelection", "backToTop", "sharePageLink"];
	const actions = Array.isArray(raw?.actions)
		? raw.actions.filter((item: unknown): item is ContextMenuActionId => typeof item === "string" && validActions.includes(item as ContextMenuActionId))
		: clone(DEFAULT_CONTEXT_MENU_CONFIG.actions);
	const out: Record<string, any> = {
		enable: raw?.enable !== false,
		actions,
	};
	if (Array.isArray(raw?.pages) && raw.pages.length > 0) {
		out.pages = raw.pages.map((p: unknown) => String(p)).filter(Boolean);
	}
	return out;
}

function normalizeImageBloomValue(raw: any) {
	return {
		enable: raw?.enable !== false,
		blurRadius: raw?.blurRadius ?? DEFAULT_IMAGE_BLOOM_CONFIG.blurRadius,
		opacity: raw?.opacity ?? DEFAULT_IMAGE_BLOOM_CONFIG.opacity,
		transitionDuration: raw?.transitionDuration ?? DEFAULT_IMAGE_BLOOM_CONFIG.transitionDuration,
	};
}

function normalizeUmamiValue(raw: any) {
	return {
		enable: Boolean(raw?.enable),
		shareUrl: String(raw?.shareUrl ?? ""),
		websiteId: String(raw?.websiteId ?? ""),
		scriptUrl: String(raw?.scriptUrl ?? ""),
	};
}

function normalizeLlmsValue(raw: any) {
	const excludeTags = Array.isArray(raw?.excludeTags) ? raw.excludeTags.map((t: unknown) => String(t).trim()).filter(Boolean) : clone(DEFAULT_LLMS_CONFIG.excludeTags);
	const excludeCategories = Array.isArray(raw?.excludeCategories) ? raw.excludeCategories.map((c: unknown) => String(c).trim()).filter(Boolean) : [];
	const corePages = Array.isArray(raw?.corePages)
		? raw.corePages.map((p: any) => ({
				title: String(p?.title ?? ""),
				url: String(p?.url ?? ""),
				description: String(p?.description ?? ""),
			}))
		: clone(DEFAULT_LLMS_CONFIG.corePages);
	const customSections = Array.isArray(raw?.customSections)
		? raw.customSections.map((sec: any) => ({
				title: String(sec?.title ?? ""),
				description: String(sec?.description ?? ""),
				items: Array.isArray(sec?.items)
					? sec.items.map((it: any) => ({
							title: String(it?.title ?? ""),
							url: String(it?.url ?? ""),
							description: String(it?.description ?? ""),
						}))
					: [],
			}))
		: [];
	return {
		value: {
			enable: raw?.enable !== false,
			generateFull: raw?.generateFull !== false,
			siteSummary: String(raw?.siteSummary ?? ""),
			descriptionMaxLength: raw?.descriptionMaxLength ?? DEFAULT_LLMS_CONFIG.descriptionMaxLength,
			excludeTags,
			excludeCategories,
			corePages,
			customSections,
		},
		excludeTagsText: excludeTags.join(", "),
		excludeCategoriesText: excludeCategories.join(", "),
	};
}

async function loadSingleFeatureGroup(key: SpecialFeatureKey, force = false) {
	const meta = SPECIAL_FEATURE_CONFIGS[key];
	try {
		const model = await readModel(meta.path, meta.variable, force);
		if (key === "contextMenu") {
			return { path: meta.path, variable: meta.variable, sha: model.sha, value: normalizeContextMenuValue(model.value) };
		}
		if (key === "imageBloom") {
			return { path: meta.path, variable: meta.variable, sha: model.sha, value: normalizeImageBloomValue(model.value) };
		}
		if (key === "umami") {
			return { path: meta.path, variable: meta.variable, sha: model.sha, value: normalizeUmamiValue(model.value) };
		}
		const normalized = normalizeLlmsValue(model.value);
		return {
			path: meta.path,
			variable: meta.variable,
			sha: model.sha,
			value: normalized.value,
			excludeTagsText: normalized.excludeTagsText,
			excludeCategoriesText: normalized.excludeCategoriesText,
		};
	} catch (err: any) {
		const fallback =
			key === "contextMenu"
				? { value: clone(DEFAULT_CONTEXT_MENU_CONFIG) }
				: key === "imageBloom"
					? { value: clone(DEFAULT_IMAGE_BLOOM_CONFIG) }
					: key === "umami"
						? { value: clone(DEFAULT_UMAMI_CONFIG) }
						: normalizeLlmsValue(DEFAULT_LLMS_CONFIG);
		return {
			path: meta.path,
			variable: meta.variable,
			sha: "",
			...fallback,
			error: err?.message || `读取 ${meta.path} 失败。`,
		};
	}
}

function syncFeaturesDirty() {
	if (editorKind !== "features" || !editorModel?.groupDirty) return;
	dirty = Object.values(editorModel.groupDirty).some(Boolean);
}

function markFeatureDirty(key: SpecialFeatureKey) {
	if (editorKind !== "features" || !editorModel?.groupDirty) return;
	editorModel.groupDirty = { ...editorModel.groupDirty, [key]: true };
	dirty = true;
}

function buildFeaturePayload(key: SpecialFeatureKey) {
	const group = editorModel?.[key];
	if (!group || group.error) {
		throw new Error(`${SPECIAL_FEATURE_CONFIGS[key].label}尚未成功读取，无法保存。`);
	}
	if (key === "contextMenu") {
		return normalizeContextMenuValue(group.value);
	}
	if (key === "imageBloom") {
		const err = validateImageBloomConfig(group.value || {});
		if (err) throw new Error(err);
		return {
			enable: Boolean(group.value.enable),
			blurRadius: Number(group.value.blurRadius),
			opacity: Number(group.value.opacity),
			transitionDuration: Number(group.value.transitionDuration),
		};
	}
	if (key === "umami") {
		const validation = validateUmamiConfig(group.value || {});
		if (!validation.valid) {
			throw new Error(validation.shareUrlError || validation.websiteIdError || validation.scriptUrlError || validation.formError || "Umami 配置校验未通过。");
		}
		return {
			enable: Boolean(group.value.enable),
			shareUrl: String(group.value.shareUrl || "").trim(),
			websiteId: String(group.value.websiteId || "").trim(),
			scriptUrl: String(group.value.scriptUrl || "").trim(),
		};
	}
	const splitCsv = (raw: string) =>
		[...new Set(String(raw || "").split(/[,，]/).map((s) => s.trim()).filter(Boolean))];
	const cleanLink = (item: any) => {
		const desc = String(item?.description || "").trim();
		return {
			title: String(item?.title || "").trim(),
			url: String(item?.url || "").trim(),
			...(desc ? { description: desc } : {}),
		};
	};
	const corePages = (group.value.corePages || []).map(cleanLink);
	const customSections = (group.value.customSections || []).map((sec: any) => {
		const desc = String(sec?.description || "").trim();
		return {
			title: String(sec?.title || "").trim(),
			...(desc ? { description: desc } : {}),
			items: (sec?.items || []).map(cleanLink),
		};
	});
	const candidate = {
		enable: Boolean(group.value.enable),
		generateFull: Boolean(group.value.generateFull),
		siteSummary: String(group.value.siteSummary || "").trim(),
		descriptionMaxLength: Number(group.value.descriptionMaxLength),
		excludeTags: splitCsv(group.excludeTagsText),
		excludeCategories: splitCsv(group.excludeCategoriesText),
		corePages,
		customSections,
	};
	const err = validateLlmsConfig(candidate);
	if (err) throw new Error(err);
	return candidate;
}

async function saveFeatureGroup(key: SpecialFeatureKey) {
	if (busy || editorKind !== "features") return;
	const meta = SPECIAL_FEATURE_CONFIGS[key];
	busy = true;
	savingFeatureGroup = key;
	try {
		const payload = buildFeaturePayload(key);
		const group = editorModel[key];
		await saveModel(
			{ path: meta.path, variable: meta.variable, sha: group.sha, value: payload },
			meta.commitMessage,
		);
		const fresh = await loadSingleFeatureGroup(key, true);
		editorModel[key] = fresh;
		if (key === "llms" && !fresh.error) {
			editorModel.savedLlmsStatus = {
				enable: Boolean(fresh.value?.enable),
				generateFull: Boolean(fresh.value?.generateFull),
			};
		}
		editorModel.groupDirty = { ...editorModel.groupDirty, [key]: false };
		syncFeaturesDirty();
		notify(`${meta.label}已提交到 GitHub，博客将自动重新部署。`);
	} catch (err: any) {
		notify(err?.message || "保存失败", true);
	} finally {
		savingFeatureGroup = null;
		busy = false;
	}
}

async function reloadFeatureGroup(key: SpecialFeatureKey) {
	if (busy || editorKind !== "features") return;
	const meta = SPECIAL_FEATURE_CONFIGS[key];
	if (editorModel.groupDirty?.[key] && !confirm(`确定重新读取「${meta.label}」并放弃本组未保存的修改吗？`)) {
		return;
	}
	busy = true;
	try {
		const fresh = await loadSingleFeatureGroup(key, true);
		editorModel[key] = fresh;
		if (key === "llms" && !fresh.error) {
			editorModel.savedLlmsStatus = {
				enable: Boolean(fresh.value?.enable),
				generateFull: Boolean(fresh.value?.generateFull),
			};
		}
		editorModel.groupDirty = { ...editorModel.groupDirty, [key]: false };
		syncFeaturesDirty();
		notify(`已从 GitHub 刷新最新内容（${meta.label}）`);
	} catch (err: any) {
		notify(err?.message || "刷新失败", true);
	} finally {
		busy = false;
	}
}

async function openOtherSection(id: string, force = false) {
	if (!(await confirmLeave())) return;
	const previousSection = activeOther;
	const previousId = selectedId;
	activeOther = id;
	selectedId = id;
	projectFilter = "all";
	highlightedProjectIdx = null;
	profileLinkIconPicker = null;
	busy = true;
	try {
		if (id === "site") {
			const [site, profile] = await Promise.all([
				readModel("shirones/config/siteConfig.ts", "siteConfig", force),
				readModel("shirones/config/profileConfig.ts", "profileConfig", force),
			]);
			site.value.themeColor ||= { hue: 240, fixed: false, style: "tonalSpot", spec: "2025" };
			profile.value.links = Array.isArray(profile.value.links)
				? profile.value.links.map((item: any) => ({
						...item,
						name: String(item?.name ?? ""),
						icon: String(item?.icon ?? ""),
						url: String(item?.url ?? ""),
					}))
				: [];
			const featureModels: Record<string, any> = {};
			const featureStates: Record<string, boolean> = {};
			await Promise.all(
				FEATURE_CONFIG_FILES.map(async (fc) => {
					try {
						const m = await readModel(fc.path, fc.variable, force);
						featureModels[fc.key] = m;
						featureStates[fc.key] = m.value?.enable !== false;
					} catch {}
				}),
			);
			editorKind = "site";
			editorModel = { site, profile, featureModels, featureStates, initialFeatureStates: { ...featureStates } };
		} else if (id === "live2d") {
			let l2dSha: string | undefined;
			let val: any = clone(DEFAULT_LIVE2D_SETTINGS);
			try {
				const l2dFile = await readFile("shirones/settings/live2d.json", force);
				l2dSha = l2dFile.sha;
				val = { ...val, ...JSON.parse(l2dFile.content || "{}") };
			} catch {}
			val.enable = val.enable !== false;
			val.models = Array.isArray(val.models) ? val.models.filter(Boolean) : [];
			val.position = val.position === "right" ? "right" : "left";
			val.width = Number(val.width) || 280;
			val.height = Number(val.height) || 250;
			val.mode = ["static", "fixed", "draggable"].includes(val.mode) ? val.mode : "draggable";
			val.hiddenOnMobile = val.hiddenOnMobile !== false;
			val.hideAboutMenu = Boolean(val.hideAboutMenu);
			val.dialog ||= {};
			const d = val.dialog;
			d.welcome = Array.isArray(d.welcome) ? d.welcome.join("\n") : String(d.welcome || "");
			d.home = String(d.home || "");
			d.close = String(d.close || "");
			d.link = String(d.link || "");
			const touchArr = Array.isArray(d.touch) ? d.touch : d.touch ? [String(d.touch)] : [];
			const skinArr = Array.isArray(d.skin) ? d.skin : d.skin ? [String(d.skin)] : [];
			editorKind = "live2d";
			editorModel = {
				path: "shirones/settings/live2d.json",
				sha: l2dSha,
				value: val,
				touchText: touchArr.join("\n"),
				skinText: skinArr.join("\n"),
			};
		} else if (id === "announcement") {
			const model = await readModel("shirones/config/announcementConfig.ts", "announcementConfig", force);
			model.value ||= {};
			model.value.link ||= { enable: false, text: "", url: "", external: false };
			editorKind = "announcement";
			editorModel = model;
		} else if (id === "music") {
			const [config, playlist] = await Promise.all([
				readModel("shirones/config/musicConfig.ts", "musicConfig", force),
				readModel("shirones/config/data/music.ts", "musicTracks", force),
			]);
			config.value.meting ||= { server: "netease", type: "playlist", id: "", preload: "none" };
			editorKind = "music";
			editorModel = {
				config,
				playlist,
				rows: prepareArrayItems(playlist.value || [], arraySchemas.playlist),
			};
		} else if (id === "banner") {
			const site = await readModel("shirones/config/siteConfig.ts", "siteConfig", force);
			site.value.banner ||= {};
			const b = site.value.banner;
			b.src ||= { desktop: [], mobile: [] };
			b.src.desktop = Array.isArray(b.src.desktop) ? b.src.desktop : [b.src.desktop].filter(Boolean);
			b.src.mobile = Array.isArray(b.src.mobile) ? b.src.mobile : [b.src.mobile].filter(Boolean);
			b.carousel ||= { enable: true, interval: 3000, fadeDuration: 1200, animation: "ken-burns" };
			b.waves ||= { enable: true };
			b.homeText ||= { enable: true, title: "", subtitle: [], typewriter: { enable: true, speed: 100, deleteSpeed: 50, pauseTime: 2000, loop: true } };
			b.homeText.typewriter ||= { enable: true, speed: 100, deleteSpeed: 50, pauseTime: 2000, loop: true };
			editorKind = "banner";
			editorModel = {
				site,
				subtitleText: Array.isArray(b.homeText.subtitle) ? b.homeText.subtitle.join(", ") : String(b.homeText.subtitle || ""),
			};
		} else if (id === "navbar") {
			const normalizeNavItems = (list: any[], prefix = "nav"): NavBarMenuItem[] =>
				(Array.isArray(list) ? list : []).map((raw, i) => {
					const item: NavBarMenuItem = {
						id: String(raw?.id || `${prefix}-${i}-${Date.now().toString(36)}`),
						name: String(raw?.name ?? ""),
						hidden: Boolean(raw?.hidden),
					};
					if (raw?.preset) item.preset = String(raw.preset);
					if (raw?.url !== undefined) item.url = String(raw.url);
					if (raw?.icon) item.icon = String(raw.icon);
					if (raw?.pageKey) item.pageKey = String(raw.pageKey);
					if (raw?.external !== undefined) item.external = Boolean(raw.external);
					if (Array.isArray(raw?.children)) item.children = normalizeNavItems(raw.children, `${item.id}-sub`);
					return item;
				});

			let navSha: string | undefined;
			let settings = clone(DEFAULT_NAV_BAR_SETTINGS);
			try {
				const navFile = await readFile("shirones/settings/nav-bar.json", force);
				navSha = navFile.sha;
				const parsed = JSON.parse(navFile.content || "{}");
				if (Array.isArray(parsed.links)) {
					settings = { version: Number(parsed.version) || 1, links: normalizeNavItems(parsed.links) };
				}
			} catch {}

			let siteTitle = "TakiyuUI";
			const featureFlags: Record<string, boolean> = {};
			try {
				const site = await readModel("shirones/config/siteConfig.ts", "siteConfig", force);
				siteTitle = site.value?.title || siteTitle;
			} catch {}

			await Promise.all(
				FEATURE_CONFIG_FILES.map(async (fc) => {
					try {
						const m = await readModel(fc.path, fc.variable, force);
						featureFlags[fc.key] = m.value?.enable !== false;
					} catch {}
				}),
			);

			editorKind = "navbar";
			editorModel = {
				path: "shirones/settings/nav-bar.json",
				sha: navSha,
				settings,
				siteTitle,
				featureFlags,
			};
		} else if (id === "sidebar") {
			const model = await readModel("shirones/config/sidebarConfig.ts", "sidebarConfig", force);
			model.value ||= { enable: true, arrangement: "dual", side: "left", components: [] };
			model.value.components ||= [];
			editorKind = "sidebar";
			editorModel = model;
		} else if (id === "features") {
			const [contextMenu, imageBloom, umami, llms, siteRes] = await Promise.all([
				loadSingleFeatureGroup("contextMenu", force),
				loadSingleFeatureGroup("imageBloom", force),
				loadSingleFeatureGroup("umami", force),
				loadSingleFeatureGroup("llms", force),
				readModel("shirones/config/siteConfig.ts", "siteConfig", force).catch(() => null),
			]);
			const featuresModel: SpecialFeaturesModel = {
				siteUrl: String(siteRes?.value?.site || ""),
				contextMenu,
				imageBloom,
				umami,
				llms: llms as SpecialFeaturesModel["llms"],
				savedLlmsStatus: {
					enable: Boolean(llms.value?.enable),
					generateFull: Boolean(llms.value?.generateFull),
				},
				groupDirty: {
					contextMenu: false,
					imageBloom: false,
					umami: false,
					llms: false,
				},
			};
			editorKind = "features";
			editorModel = featuresModel;
		} else if (isManagedSettingSection(id)) {
			const meta = MANAGED_SETTING_SECTIONS[id];
			const model = await readModel(meta.path, meta.variable, force);
			if (activeModule !== "other" || selectedId !== id) return;
			const expectsArray = id === "games" || id === "compass";
			if (!model.value || typeof model.value !== "object" || "__raw" in model.value || Array.isArray(model.value) !== expectsArray) {
				throw new Error(`无法识别 ${meta.path} 中的 ${meta.variable}，请检查配置后刷新。`);
			}
			editorKind = "managed";
			editorModel = {
				...model,
				id,
				label: meta.label,
				title: meta.title,
				commitMessage: meta.commitMessage,
			};
		} else {
			const sec = otherSections.find((s) => s.id === id);
			const schema = arraySchemas[id];
			if (!sec || !schema) return;
			const model = await readModel(sec.path!, sec.variable!, force);
			editorKind = "array";
			editorModel = { id, label: sec.label, ...model, rows: prepareArrayItems(model.value || [], schema) };
		}
		dirty = false;
	} catch (err: any) {
		if (activeModule === "other" && selectedId === id) {
			activeOther = previousSection;
			selectedId = previousId;
		}
		notify(err.message, true);
	} finally {
		busy = false;
	}
}

// Convert Shirone projectsData row → official Shirone ProjectItem for REAL ProjectCard.svelte!
function toShironeProject(row: any, index: number): ProjectItem {
	const tech = String(row.__list_technologies ?? (Array.isArray(row.technologies) ? row.technologies.join(", ") : ""))
		.split(",")
		.map((s: string) => s.trim())
		.filter(Boolean);
	const phase: ProjectPhase = ["shipped", "building", "exploring"].includes(row.phase) ? row.phase : "building";
	return {
		key: row.key || `project-${index}`,
		title: row.title || "未命名项目",
		summary: row.summary || "暂无项目简介，可在下方表单编辑。",
		category: row.category || "web",
		phase,
		technologies: tech,
		cover: row.cover ? imgUrl(row.cover) : undefined,
		website: /^https?:\/\//i.test(String(row.website || "")) ? String(row.website) : undefined,
		repository: /^https?:\/\//i.test(String(row.repository || "")) ? String(row.repository) : undefined,
		year: row.year ? String(row.year) : undefined,
		featured: Boolean(row.featured),
	};
}

const projectCategoryCounts = $derived.by(() => {
	const counts: Record<string, number> = { all: 0, web: 0, mobile: 0, desktop: 0, other: 0 };
	if (editorKind !== "array" || editorModel?.id !== "projects") return counts;
	const rows = editorModel.rows || [];
	counts.all = rows.length;
	for (const r of rows) {
		const cat = r.category || "other";
		counts[cat] = (counts[cat] || 0) + 1;
	}
	return counts;
});

const effectiveProjectFilter = $derived(
	projectFilter !== "all" && !(projectCategoryCounts[projectFilter] > 0) ? "all" : projectFilter,
);

const projectFilterOptions = $derived(
	[
		{ value: "all", label: `全部 (${projectCategoryCounts.all})` },
		{ value: "web", label: `Web (${projectCategoryCounts.web})` },
		{ value: "mobile", label: `Mobile (${projectCategoryCounts.mobile})` },
		{ value: "desktop", label: `Desktop (${projectCategoryCounts.desktop})` },
		{ value: "other", label: `Other (${projectCategoryCounts.other})` },
	].filter((opt) => opt.value === "all" || projectCategoryCounts[opt.value] > 0),
);

function addProfileLink() {
	if (editorKind !== "site" || !editorModel?.profile?.value) return;
	const next: ProfileLinkItem = { name: "", icon: "material-symbols:link", url: "https://" };
	editorModel.profile.value.links = [...(editorModel.profile.value.links || []), next];
	dirty = true;
}

function removeProfileLink(index: number) {
	if (editorKind !== "site" || !editorModel?.profile?.value) return;
	editorModel.profile.value.links = (editorModel.profile.value.links || []).filter((_: unknown, i: number) => i !== index);
	profileLinkIconPicker = null;
	dirty = true;
}

function moveProfileLink(index: number, delta: number) {
	if (editorKind !== "site" || !editorModel?.profile?.value) return;
	const list = [...(editorModel.profile.value.links || [])];
	const next = index + delta;
	if (next < 0 || next >= list.length) return;
	[list[index], list[next]] = [list[next], list[index]];
	editorModel.profile.value.links = list;
	profileLinkIconPicker = null;
	dirty = true;
}

function addArrayRow(schemaKey: string) {
	const schema = arraySchemas[schemaKey];
	if (!schema || !editorModel?.rows) return;
	const row: Record<string, any> = {};
	for (const [key, , type, choices] of schema) {
		if (type === "list") row[`__list_${key}`] = "";
		else if (type === "boolean") row[key] = false;
		else if (type === "number") row[key] = 0;
		else if (type === "select") row[key] = choices?.[0] || "";
		else row[key] = "";
	}
	editorModel.rows = [...editorModel.rows, row];
	dirty = true;
}

function removeArrayRow(index: number) {
	editorModel.rows = editorModel.rows.filter((_: any, i: number) => i !== index);
	dirty = true;
}

function scrollToProjectRow(idx: number) {
	highlightedProjectIdx = idx;
	const el = document.getElementById(`array-row-${idx}`);
	if (el) {
		el.scrollIntoView({ behavior: "smooth", block: "center" });
		el.querySelector<HTMLElement>("input, textarea, select")?.focus({ preventScroll: true });
	}
}

async function handleSave() {
	if (busy || !editorKind) return;
	busy = true;
	try {
		if (editorKind === "post") {
			await savePost();
		} else if (editorKind === "series") {
			await saveSeries();
		} else if (editorKind === "album") {
			await saveAlbum();
		} else if (editorKind === "diary") {
			await saveDiary();
		} else if (editorKind === "site") {
			const s = editorModel.site.value;
			if (s.site && !String(s.site).endsWith("/")) s.site += "/";
			const rawLinks: ProfileLinkItem[] = Array.isArray(editorModel.profile.value.links) ? editorModel.profile.value.links : [];
			const linkCheck = validateProfileLinks(rawLinks);
			if (!linkCheck.valid) {
				throw new Error(linkCheck.firstError);
			}
			editorModel.profile.value.links = rawLinks.map((item) => ({
				...item,
				name: String(item.name || "").trim(),
				icon: String(item.icon || "").trim(),
				url: String(item.url || "").trim(),
			}));
			await saveModel(editorModel.site, "更新网站基本信息（shirones/config/siteConfig.ts）");
			await saveModel(editorModel.profile, "更新站长资料（shirones/config/profileConfig.ts）");
			for (const fc of FEATURE_CONFIG_FILES) {
				const model = editorModel.featureModels?.[fc.key];
				if (!model) continue;
				const nextEnable = Boolean(editorModel.featureStates?.[fc.key]);
				if (nextEnable !== Boolean(editorModel.initialFeatureStates?.[fc.key])) {
					model.value.enable = nextEnable;
					await saveModel(model, `${nextEnable ? "开启" : "关闭"}功能页面：${fc.label}`);
				}
			}
			dirty = false;
			await openOtherSection("site", true);
			notify("网站信息与页面开关已保存。");
		} else if (editorKind === "live2d") {
			const val = clone(editorModel.value);
			val.models = (val.models || []).map((s: string) => String(s || "").trim()).filter(Boolean);
			val.width = Math.max(120, Math.min(800, Number(val.width) || 280));
			val.height = Math.max(120, Math.min(800, Number(val.height) || 250));
			val.dialog ||= {};
			val.dialog.touch = String(editorModel.touchText || "")
				.split(/\r?\n/)
				.map((s: string) => s.trim())
				.filter(Boolean);
			val.dialog.skin = String(editorModel.skinText || "")
				.split(/\r?\n/)
				.map((s: string) => s.trim())
				.filter(Boolean);
			await apiCall("file.write", {
				path: "shirones/settings/live2d.json",
				content: `${JSON.stringify(val, null, 2)}\n`,
				sha: editorModel.sha,
				message: "更新 Live2D 看板娘配置（shirones/settings/live2d.json）",
			});
			cache.delete("file:shirones/settings/live2d.json");
			await loadTree(true);
			dirty = false;
			await openOtherSection("live2d", true);
			notify("Live2D 模型配置已保存至 shirones/settings/live2d.json。");
		} else if (editorKind === "announcement") {
			if (!String(editorModel.value.content || "").trim()) throw new Error("请填写公告正文。");
			await saveModel(editorModel, "更新首页公告内容");
			dirty = false;
			await openOtherSection("announcement", true);
			notify("首页公告已保存并提交。");
		} else if (editorKind === "music") {
			const list = finalizeArrayItems(editorModel.rows, arraySchemas.playlist, editorModel.playlist.value || []);
			list.forEach((item: any, idx: number) => {
				if (!item.id) item.id = slugify(item.title || `track-${idx + 1}`);
			});
			editorModel.playlist.value = list;
			await saveModel(editorModel.config, "更新音乐播放器设置（shirones/config/musicConfig.ts）");
			await saveModel(editorModel.playlist, "更新本地歌曲列表（shirones/config/data/music.ts）");
			dirty = false;
			await openOtherSection("music", true);
			notify("音乐配置与曲库已保存。");
		} else if (editorKind === "banner") {
			editorModel.site.value.banner.homeText.subtitle = String(editorModel.subtitleText || "")
				.split(",")
				.map((s: string) => s.trim())
				.filter(Boolean);
			await saveModel(editorModel.site, "更新首页横幅与标题设置");
			dirty = false;
			await openOtherSection("banner", true);
			notify("首页横幅设置已保存。");
		} else if (editorKind === "navbar") {
			const cleanLinks = (list: NavBarMenuItem[]): NavBarMenuItem[] =>
				(list || []).map((item) => {
					const out: NavBarMenuItem = {
						id: item.id,
						...(item.preset ? { preset: item.preset } : {}),
						name: String(item.name || "").trim() || "未命名菜单",
						...(item.url !== undefined && !Array.isArray(item.children) ? { url: String(item.url).trim() } : {}),
						...(item.icon ? { icon: item.icon } : {}),
						...(item.pageKey ? { pageKey: item.pageKey } : {}),
						...(item.external !== undefined && !Array.isArray(item.children) ? { external: Boolean(item.external) } : {}),
						hidden: Boolean(item.hidden),
						...(Array.isArray(item.children) ? { children: cleanLinks(item.children) } : {}),
					};
					return out;
				});
			const payload = { version: 1, links: cleanLinks(editorModel.settings.links) };
			await apiCall("file.write", {
				path: "shirones/settings/nav-bar.json",
				content: `${JSON.stringify(payload, null, 2)}\n`,
				sha: editorModel.sha,
				message: "更新顶栏导航配置（shirones/settings/nav-bar.json）",
			});
			cache.delete("file:shirones/settings/nav-bar.json");
			await loadTree(true);
			await loadOtherCounts();
			dirty = false;
			await openOtherSection("navbar", true);
			notify("导航菜单已发布至 shirones/settings/nav-bar.json。");
		} else if (editorKind === "sidebar") {
			await saveModel(editorModel, "更新侧栏布局与功能开关");
			dirty = false;
			await openOtherSection("sidebar", true);
			notify("侧栏布局已保存。");
		} else if (editorKind === "features") {
			const keys: SpecialFeatureKey[] = ["contextMenu", "imageBloom", "umami", "llms"];
			const dirtyKeys = keys.filter((k) => editorModel.groupDirty?.[k] && !editorModel[k]?.error);
			if (!dirtyKeys.length) {
				notify("当前没有需要保存的特色功能更改。");
				return;
			}
			const payloads = dirtyKeys.map((k) => ({ key: k, payload: buildFeaturePayload(k) }));
			savingFeatureGroup = "all";
			try {
				for (const { key, payload } of payloads) {
					const meta = SPECIAL_FEATURE_CONFIGS[key];
					await saveModel(
						{ path: meta.path, variable: meta.variable, sha: editorModel[key].sha, value: payload },
						meta.commitMessage,
					);
					const fresh = await loadSingleFeatureGroup(key, true);
					editorModel[key] = fresh;
					if (key === "llms" && !fresh.error) {
						editorModel.savedLlmsStatus = {
							enable: Boolean(fresh.value?.enable),
							generateFull: Boolean(fresh.value?.generateFull),
						};
					}
					editorModel.groupDirty = { ...editorModel.groupDirty, [key]: false };
					syncFeaturesDirty();
				}
				notify("已修改的特色功能配置已提交到 GitHub，博客将自动重新部署。");
			} finally {
				savingFeatureGroup = null;
			}
		} else if (editorKind === "managed") {
			const id = editorModel.id as ManagedSettingSectionId;
			const meta = MANAGED_SETTING_SECTIONS[id];
			await saveModel(editorModel, meta.commitMessage);
			await loadOtherCounts();
			dirty = false;
			await openOtherSection(id, true);
			notify(`${meta.label}已提交到 GitHub，博客将自动重新部署。`);
		} else if (editorKind === "devices") {
			const flat = finalizeArrayItems(editorModel.rows, arraySchemas.devices, []);
			const grouped: Record<string, any[]> = {};
			flat.forEach((row: any) => {
				const cat = row.category?.trim() || "自定义";
				delete row.category;
				(grouped[cat] ||= []).push(row);
			});
			editorModel.value = grouped;
			await saveModel(editorModel, "更新设备展示");
			await loadOtherCounts();
			dirty = false;
			await openOtherSection("devices", true);
			notify("设备展示已保存。");
		} else if (editorKind === "array") {
			const id = editorModel.id;
			editorModel.value = finalizeArrayItems(editorModel.rows, arraySchemas[id], editorModel.value || []);
			await saveModel(editorModel, `更新${editorModel.label || "页面数据"}`);
			await loadOtherCounts();
			dirty = false;
			await openOtherSection(id, true);
			notify("内容已保存并提交。");
		}
	} catch (err: any) {
		notify(err.message || "保存失败", true);
	} finally {
		busy = false;
	}
}

// --- Upload Helpers ---
function triggerUpload(accept: string, multiple: boolean, onFiles: (files: File[]) => Promise<void>) {
	pendingUploadCb = onFiles;
	if (!fileInputEl) return;
	fileInputEl.accept = accept;
	fileInputEl.multiple = multiple;
	fileInputEl.value = "";
	fileInputEl.click();
}

async function onFilePicked() {
	const cb = pendingUploadCb;
	pendingUploadCb = null;
	const list = fileInputEl?.files ? [...fileInputEl.files] : [];
	if (cb && list.length) await cb(list);
}

async function uploadBatch(list: File[], makePath: (f: File) => string, message: string, maxMb = 4) {
	for (const f of list) {
		if (f.size > maxMb * 1024 * 1024) throw new Error(`${f.name} 超过 ${maxMb} MB，请压缩后上传。`);
		const path = makePath(f);
		const existing = files.find((item) => item.path === path);
		await apiCall("file.upload", { path, base64: await fileBase64(f), sha: existing?.sha, message: `${message}：${f.name}` });
	}
	cache.clear();
	await loadTree(true);
}

// --- Live2D Repository Scanner & Uploaders ---
const live2dRepoGroups = $derived.by(() => {
	const groups = new Map<string, { folder: string; entries: string[]; files: TreeFile[]; totalSize: number }>();
	for (const f of files) {
		const m = f.path.match(/^public\/pio\/models\/([^/]+)\/(.+)$/);
		if (!m) continue;
		const folder = m[1];
		let g = groups.get(folder);
		if (!g) {
			g = { folder, entries: [], files: [], totalSize: 0 };
			groups.set(folder, g);
		}
		g.files.push(f);
		g.totalSize += f.size || 0;
		if (/\.model3?\.json$/i.test(f.path)) {
			g.entries.push(`/${f.path.replace(/^public\//, "")}`);
		}
	}
	return [...groups.values()].sort((a, b) => a.folder.localeCompare(b.folder, "en"));
});

function toggleLive2dModelActive(modelPath: string) {
	const list: string[] = editorModel.value.models || [];
	if (list.includes(modelPath)) {
		editorModel.value.models = list.filter((p) => p !== modelPath);
	} else {
		editorModel.value.models = [...list, modelPath];
	}
	dirty = true;
}

function moveLive2dModel(idx: number, delta: number) {
	const list = [...(editorModel.value.models || [])];
	const next = idx + delta;
	if (next < 0 || next >= list.length) return;
	[list[idx], list[next]] = [list[next], list[idx]];
	editorModel.value.models = list;
	dirty = true;
}

function addLive2dModelUrl() {
	const clean = live2dNewUrl.trim();
	if (!clean || (!clean.startsWith("/") && !/^https?:\/\/\S+$/i.test(clean))) {
		notify("请输入以 /pio/ 或 https:// 开头的模型 JSON 地址。", true);
		return;
	}
	if (!(editorModel.value.models || []).includes(clean)) {
		editorModel.value.models = [...(editorModel.value.models || []), clean];
		dirty = true;
	}
	live2dNewUrl = "";
	live2dUrlOpen = false;
	notify("已添加到 Live2D 模型列表（点击右上角保存生效）。");
}

function triggerLive2dFolderUpload() {
	if (!folderInputEl || busy) return;
	folderInputEl.value = "";
	folderInputEl.click();
}

async function onLive2dFolderPicked() {
	const list = folderInputEl?.files ? [...folderInputEl.files] : [];
	if (!list.length) return;
	busy = true;
	try {
		const validFiles = list.filter((f) => {
			const rel = (f as any).webkitRelativePath || f.name;
			return !rel.split("/").some((part: string) => part.startsWith("."));
		});
		if (!validFiles.length) throw new Error("未在所选文件夹中找到可上传的模型文件。");
		const fallbackFolder = slugify(live2dUploadFolder.trim() || `model-${Date.now()}`);
		const detectedEntries: string[] = [];
		await uploadBatch(
			validFiles,
			(f) => {
				const rawRel = String((f as any).webkitRelativePath || `${fallbackFolder}/${f.name}`).replace(/\\/g, "/");
				const parts = rawRel.split("/").filter(Boolean);
				const folder = live2dUploadFolder.trim() ? slugify(live2dUploadFolder.trim()) : parts[0] || fallbackFolder;
				const inner = parts.length > 1 ? parts.slice(1).join("/") : f.name;
				const fullPath = `public/pio/models/${folder}/${inner}`;
				if (/\.model3?\.json$/i.test(fullPath)) detectedEntries.push(`/${fullPath.replace(/^public\//, "")}`);
				return fullPath;
			},
			"上传 Live2D 模型文件夹",
			4.2,
		);
		if (detectedEntries.length > 0 && editorKind === "live2d") {
			const cur: string[] = editorModel.value.models || [];
			const toAdd = detectedEntries.filter((e) => !cur.includes(e));
			if (toAdd.length) {
				editorModel.value.models = [...cur, ...toAdd];
				dirty = true;
			}
		}
		live2dUploadFolder = "";
		notify(`已上传 ${validFiles.length} 个模型文件${detectedEntries.length ? `，并自动识别 ${detectedEntries.length} 个模型入口` : ""}。`);
	} catch (err: any) {
		notify(err.message || "模型文件夹上传失败", true);
	} finally {
		busy = false;
	}
}

function uploadLive2dFilesToFolder(targetFolder?: string) {
	const folder = targetFolder || slugify(live2dUploadFolder.trim() || "custom-model");
	triggerUpload(".json,.moc,.moc3,.png,.jpg,.jpeg,.webp,.bin", true, async (list) => {
		busy = true;
		try {
			const detectedEntries: string[] = [];
			await uploadBatch(
				list,
				(f) => {
					const fullPath = `public/pio/models/${folder}/${f.name}`;
					if (/\.model3?\.json$/i.test(fullPath)) detectedEntries.push(`/${fullPath.replace(/^public\//, "")}`);
					return fullPath;
				},
				`上传 Live2D 文件到 ${folder}`,
				4.2,
			);
			if (detectedEntries.length > 0 && editorKind === "live2d") {
				const cur: string[] = editorModel.value.models || [];
				const toAdd = detectedEntries.filter((e) => !cur.includes(e));
				if (toAdd.length) {
					editorModel.value.models = [...cur, ...toAdd];
					dirty = true;
				}
			}
			notify(`已上传 ${list.length} 个文件到 public/pio/models/${folder}/。`);
		} catch (err: any) {
			notify(err.message || "上传失败", true);
		} finally {
			busy = false;
		}
	});
}

async function deleteLive2dFolder(folder: string) {
	const targets = files.filter((f) => f.path.startsWith(`public/pio/models/${folder}/`));
	if (!confirm(`确定删除 Live2D 模型目录 “${folder}” 及其 ${targets.length} 个文件吗？`)) return;
	busy = true;
	try {
		for (const f of targets) {
			await apiCall("file.delete", { path: f.path, sha: f.sha, message: `删除 Live2D 模型文件：${f.path}` });
		}
		cache.clear();
		await loadTree(true);
		if (editorKind === "live2d") {
			const prefix = `/pio/models/${folder}/`;
			const before = (editorModel.value.models || []).length;
			editorModel.value.models = (editorModel.value.models || []).filter((p: string) => !p.startsWith(prefix));
			if (editorModel.value.models.length !== before) dirty = true;
		}
		notify(`已删除模型目录 ${folder}。`);
	} catch (err: any) {
		notify(err.message || "删除失败", true);
	} finally {
		busy = false;
	}
}

async function uploadImagesToRepo(list: File[], folder = "uploads"): Promise<string[]> {
	const added: string[] = [];
	busy = true;
	try {
		await uploadBatch(
			list,
			(f) => {
				const ext = f.name.split(".").pop()?.toLowerCase() || "png";
				const base = slugify(f.name.replace(/\.[^.]+$/, ""));
				const safe = `${Date.now()}-${base}.${ext}`;
				const rel = folder ? `assets/images/${folder}/${safe}` : `assets/images/${safe}`;
				added.push(`/${rel}`);
				return `public/${rel}`;
			},
			"上传图片资源",
		);
		return added;
	} finally {
		busy = false;
	}
}

let albumUrlOpen = $state(false);
let albumUrlInput = $state("");
let bannerUrlMode = $state<"desktop" | "mobile" | null>(null);
let bannerUrlInput = $state("");

async function importAlbumPhotoFromUrl() {
	const clean = albumUrlInput.trim();
	if (!/^https?:\/\/\S+$/i.test(clean)) {
		notify("请输入以 http:// 或 https:// 开头的图片 URL。", true);
		return;
	}
	const albumId = editorModel.id;
	busy = true;
	try {
		const res = await fetch(clean, { mode: "cors" });
		if (!res.ok) throw new Error(`远端返回状态码 ${res.status}`);
		const blob = await res.blob();
		const extFromType = blob.type.split("/")[1]?.split("+")[0]?.replace("jpeg", "jpg");
		const extFromUrl = clean.split("?")[0].match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
		const ext = extFromType || extFromUrl || "png";
		const base = slugify(clean.split("?")[0].split("/").pop()?.replace(/\.[^.]+$/, "") || "photo");
		const file = new File([blob], `${base}.${ext}`, { type: blob.type || `image/${ext}` });
		await uploadBatch([file], () => `public/images/albums/${albumId}/${Date.now()}-${base}.${ext}`, "从 URL 导入相册图片");
		await loadAlbumsCatalog();
		await openAlbum(albumId, true);
		albumUrlInput = "";
		albumUrlOpen = false;
		notify("已从 URL 导入图片到相册。");
	} catch (err: any) {
		notify(`URL 导入失败（目标站点可能禁止跨域访问）：${err?.message || ""}`, true);
	} finally {
		busy = false;
	}
}

function addBannerUrlRef(mode: "desktop" | "mobile") {
	const clean = bannerUrlInput.trim();
	if (!/^https?:\/\/\S+$/i.test(clean)) {
		notify("请输入以 http:// 或 https:// 开头的横幅图片 URL。", true);
		return;
	}
	editorModel.site.value.banner.src[mode] = [...(editorModel.site.value.banner.src[mode] || []), clean];
	dirty = true;
	bannerUrlInput = "";
	bannerUrlMode = null;
	notify("已添加横幅图片 URL（点击右上角「保存」生效）。");
}

function uploadAlbumPhotos() {
	const albumId = editorModel.id;
	triggerUpload("image/*", true, async (list) => {
		busy = true;
		try {
			await uploadBatch(list, (f) => `public/images/albums/${albumId}/${Date.now()}-${slugify(f.name.replace(/\.[^.]+$/, ""))}.${f.name.split(".").pop()?.toLowerCase() || "png"}`, "上传相册图片");
			await loadAlbumsCatalog();
			await openAlbum(albumId, true);
			notify("相册图片已上传。");
		} catch (err: any) {
			notify(err.message, true);
		} finally {
			busy = false;
		}
	});
}

async function deleteImageFile(path: string, sha: string) {
	if (!confirm(`确定删除图片 ${fileName(path)} 吗？`)) return;
	busy = true;
	try {
		await apiCall("file.delete", { path, sha, message: `删除图片：${path}` });
		cache.clear();
		await loadTree(true);
		if (editorKind === "album") {
			await loadAlbumsCatalog();
			await openAlbum(editorModel.id, true);
		}
		notify("图片已删除。");
	} catch (err: any) {
		notify(err.message, true);
	} finally {
		busy = false;
	}
}

function uploadProfileAvatar() {
	triggerUpload("image/*", false, async ([file]) => {
		if (!file) return;
		busy = true;
		try {
			const ext = file.name.split(".").pop()?.toLowerCase() || "png";
			const name = `admin-avatar-${Date.now()}.${ext}`;
			await uploadBatch([file], () => `public/assets/images/${name}`, "上传站长头像");
			editorModel.profile.value.avatar = `/assets/images/${name}`;
			await saveModel(editorModel.profile, "更新站长头像");
			dirty = false;
			await openOtherSection("site", true);
			notify("站长头像已更新。");
		} catch (err: any) {
			notify(err.message, true);
		} finally {
			busy = false;
		}
	});
}

function uploadBannerImage(mode: "desktop" | "mobile") {
	triggerUpload("image/*", true, async (list) => {
		busy = true;
		try {
			const dir = mode === "desktop" ? "desktop-banner" : "mobile-banner";
			const added: string[] = [];
			await uploadBatch(list, (f) => {
				const safe = `${Date.now()}-${slugify(f.name.replace(/\.[^.]+$/, ""))}.${f.name.split(".").pop()?.toLowerCase() || "jpg"}`;
				added.push(`/assets/${dir}/${safe}`);
				return `public/assets/${dir}/${safe}`;
			}, `上传${mode === "desktop" ? "桌面端" : "移动端"}横幅`);
			editorModel.site.value.banner.src[mode] = [...(editorModel.site.value.banner.src[mode] || []), ...added];
			await saveModel(editorModel.site, `添加${mode === "desktop" ? "桌面端" : "移动端"}横幅图片`);
			dirty = false;
			await openOtherSection("banner", true);
			notify("横幅图片已上传并写入配置。");
		} catch (err: any) {
			notify(err.message, true);
		} finally {
			busy = false;
		}
	});
}

function removeBannerRef(mode: "desktop" | "mobile", idx: number) {
	if (!confirm("确定从横幅列表移除这张图片吗？")) return;
	editorModel.site.value.banner.src[mode] = editorModel.site.value.banner.src[mode].filter((_: any, i: number) => i !== idx);
	dirty = true;
}

function moveSidebarItem(index: number, delta: number) {
	const list = [...(editorModel.value.components || [])];
	const next = index + delta;
	if (next < 0 || next >= list.length) return;
	[list[index], list[next]] = [list[next], list[index]];
	editorModel.value.components = list;
	dirty = true;
}

// --- Auth & Hash Routing ---
async function handleLogin(event: SubmitEvent) {
	event.preventDefault();
	loginError = "";
	busy = true;
	try {
		const res = await apiCall("login", { password: passwordInput });
		repo = res.repo;
		passwordInput = "";
		authState = "ready";
		await loadTree(true);
		await handleHashRoute();
		notify("登录成功");
	} catch (err: any) {
		loginError = err.message || "密码错误";
		notify(loginError, true);
	} finally {
		busy = false;
	}
}

async function handleLogout() {
	if (!(await confirmLeave())) return;
	try { await apiCall("logout"); } catch {}
	files = [];
	cache.clear();
	selectedId = null;
	editorKind = "";
	editorModel = null;
	dirty = false;
	authState = "login";
}

async function handleRefresh() {
	if (busy || !(await confirmLeave())) return;
	busy = true;
	try {
		cache.clear();
		await loadTree(true);
		if (activeModule === "home") {
			await loadDashboardSummary();
		} else if (activeModule === "posts") {
			await Promise.all([loadPostsCatalog(), loadSeriesCatalog()]);
			if (editorKind === "post" && !editorModel?.isNew && selectedId) {
				busy = false;
				await openPost(selectedId, true);
				busy = true;
			}
		} else if (activeModule === "series") {
			await Promise.all([loadSeriesCatalog(), loadPostsCatalog()]);
			if (editorKind === "series" && !editorModel?.isNew && selectedId) {
				busy = false;
				await openSeries(selectedId, true);
				busy = true;
			}
		} else if (activeModule === "albums") {
			await loadAlbumsCatalog();
		} else if (activeModule === "diary") {
			await loadDiaryCatalog();
		} else {
			await loadOtherCounts();
			if (editorKind && activeOther) {
				busy = false;
				await openOtherSection(activeOther, true);
				busy = true;
			}
		}
		notify("已从 GitHub 刷新最新内容");
	} catch (err: any) {
		notify(err.message, true);
	} finally {
		busy = false;
	}
}

function syncTopAppBarActive(navKey: string) {
	if (typeof document === "undefined") return;
	const targetKey = navKey || "home";
	document.querySelectorAll<HTMLElement>("[data-nav-key]").forEach((link) => {
		const active = (link.dataset.navKey || "") === targetKey;
		link.classList.toggle("top-app-bar__nav-link--active", active);
		if (active) link.setAttribute("aria-current", "page");
		else link.removeAttribute("aria-current");
	});
	document.querySelectorAll<HTMLElement>("[data-nav-group]").forEach((group) => {
		const trigger = group.querySelector<HTMLElement>(":scope > button.top-app-bar__nav-link");
		if (!trigger) return;
		const active = Boolean(group.querySelector(".top-app-bar__submenu-item.top-app-bar__nav-link--active"));
		trigger.classList.toggle("top-app-bar__nav-link--active", active);
		group.classList.remove("open");
		trigger.setAttribute("aria-expanded", "false");
	});
}

async function handleHashRoute() {
	const raw = window.location.hash.replace(/^#/, "");
	if (!raw || raw === "home") {
		await navigateTo("home");
		syncTopAppBarActive("home");
		return;
	}
	if (raw.startsWith("post:")) {
		const path = decodeURIComponent(raw.slice(5));
		if (await navigateTo("posts")) await openPost(path);
		syncTopAppBarActive("posts");
		return;
	}
	if (raw.startsWith("series:")) {
		const path = decodeURIComponent(raw.slice(7));
		if (await navigateTo("series")) await openSeries(path);
		syncTopAppBarActive("series");
		return;
	}
	if (raw === "posts" || raw === "series" || raw === "albums" || raw === "diary" || raw === "other") {
		await navigateTo(raw);
		syncTopAppBarActive(raw === "other" ? activeOther : raw);
		return;
	}
	if (otherSections.some((s) => s.id === raw)) {
		await navigateTo("other", raw);
		syncTopAppBarActive(raw);
		return;
	}
	await navigateTo("home");
	syncTopAppBarActive("home");
}

function goHash(hash: string) {
	if (window.location.hash === `#${hash}`) {
		void handleHashRoute();
	} else {
		window.location.hash = hash;
	}
}

onMount(() => {
	const onHash = () => {
		if (authState === "ready") void handleHashRoute();
	};
	const onBeforeUnload = (e: BeforeUnloadEvent) => {
		if (dirty) {
			e.preventDefault();
			e.returnValue = "";
		}
	};
	window.addEventListener("hashchange", onHash);
	window.addEventListener("beforeunload", onBeforeUnload);

	(async () => {
		try {
			const session = await apiCall("session");
			repo = session.repo;
			authState = "ready";
			await loadTree(true);
			await handleHashRoute();
		} catch {
			authState = "login";
		}
	})();

	return () => {
		window.removeEventListener("hashchange", onHash);
		window.removeEventListener("beforeunload", onBeforeUnload);
	};
});
</script>

<input bind:this={fileInputEl} type="file" hidden onchange={onFilePicked} />
<input bind:this={folderInputEl} type="file" hidden multiple webkitdirectory onchange={onLive2dFolderPicked} />

<!-- Unsaved Changes M3E Dialog -->
{#if leaveDialogOpen}
	<div class="m3-modal-backdrop" role="presentation">
		<Card color="var(--float-panel-bg)" radius="xl" class="m3-modal-card p-6">
			<div class="flex items-center gap-2.5 mb-2">
				<AccentBar size="small" />
				<h2 class="text-lg font-bold text-[var(--on-surface)] m-0">还有未保存的更改</h2>
			</div>
			<p class="text-sm text-[var(--on-surface-variant)] mb-5">离开后，这些未保存的修改将被放弃。要先回去保存吗？</p>
			<div class="flex justify-end gap-2">
				<Button variant="tonal" label="放弃更改并离开" onclick={() => resolveLeave(true)} />
				<Button variant="filled" label="继续编辑" onclick={() => resolveLeave(false)} />
			</div>
		</Card>
	</div>
{/if}

{#if authState === "checking"}
	<Card color="var(--card-bg)" radius="l" class="p-10 text-center">
		<p class="text-[var(--on-surface-variant)]">正在连接工作台…</p>
	</Card>
{:else if authState === "login"}
	<div class="admin-login-wrap">
		<Card color="var(--card-bg)" radius="xl" class="admin-login-card p-7">
			<div class="flex flex-col items-center text-center mb-5">
				<Avatar src="/admin/takiyu-avatar.png" alt="Takiyu" size={84} shape="rounded" class="mb-3" />
				<div class="w-6 h-1 rounded-full bg-[var(--primary)] mb-3"></div>
				<h1 class="text-xl font-bold text-[var(--on-surface)] m-0">TakiyuUI Studio</h1>
				<p class="text-sm text-[var(--on-surface-variant)] mt-1">登录后管理博客文章、项目展示、相册与站点配置。</p>
			</div>
			<form class="flex flex-col gap-4" onsubmit={handleLogin}>
				<TextField
					type="password"
					label="管理密码"
					placeholder="输入你的管理密码"
					autocomplete="current-password"
					bind:value={passwordInput}
					error={loginError}
				/>
				<Button type="submit" variant="filled" full disabled={busy} icon="material-symbols:login-rounded" label={busy ? "正在验证…" : "进入工作室"} />
			</form>
		</Card>
	</div>
{:else}
	<!-- Persistent Admin Workspace Navigation Bar -->
	<Card color="var(--card-bg)" radius="l" class="p-2.5 mb-4">
		<div class="flex flex-wrap items-center justify-between gap-2">
			<div class="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
				<button type="button" class="shirone-bar-chip" class:shirone-bar-chip--selected={activeModule === "home"} onclick={() => goHash("home")}>
					<Icon icon="material-symbols:home-rounded" class="text-lg" />
					<span>概览</span>
				</button>
				<button type="button" class="shirone-bar-chip" class:shirone-bar-chip--selected={activeModule === "posts"} onclick={() => goHash("posts")}>
					<Icon icon="material-symbols:article-outline-rounded" class="text-lg" />
					<span>文章</span>
					{#if postList.length > 0}<span class="shirone-bar-count">{postList.length}</span>{/if}
				</button>
				<button type="button" class="shirone-bar-chip" class:shirone-bar-chip--selected={activeModule === "series"} onclick={() => goHash("series")}>
					<Icon icon="material-symbols:auto-stories-outline-rounded" class="text-lg" />
					<span>专栏</span>
					{#if seriesList.length > 0}<span class="shirone-bar-count">{seriesList.length}</span>{/if}
				</button>
				<button type="button" class="shirone-bar-chip" class:shirone-bar-chip--selected={activeModule === "albums"} onclick={() => goHash("albums")}>
					<Icon icon="material-symbols:photo-library-outline-rounded" class="text-lg" />
					<span>相册</span>
					{#if albumList.length > 0}<span class="shirone-bar-count">{albumList.length}</span>{/if}
				</button>
				<button type="button" class="shirone-bar-chip" class:shirone-bar-chip--selected={activeModule === "diary"} onclick={() => goHash("diary")}>
					<Icon icon="material-symbols:auto-awesome-outline-rounded" class="text-lg" />
					<span>日记</span>
					{#if diaryList.length > 0}<span class="shirone-bar-count">{diaryList.length}</span>{/if}
				</button>
				<button type="button" class="shirone-bar-chip" class:shirone-bar-chip--selected={activeModule === "other" && activeOther === "projects"} onclick={() => goHash("projects")}>
					<Icon icon="material-symbols:deployed-code-outline-rounded" class="text-lg" />
					<span>项目</span>
					{#if projectsCount > 0}<span class="shirone-bar-count">{projectsCount}</span>{/if}
				</button>
				<button type="button" class="shirone-bar-chip" class:shirone-bar-chip--selected={activeModule === "other" && activeOther === "live2d"} onclick={() => goHash("live2d")}>
					<Icon icon="material-symbols:face-retouching-natural-outline-rounded" class="text-lg" />
					<span>Live2D</span>
					{#if live2dRepoGroups.length > 0}<span class="shirone-bar-count">{live2dRepoGroups.length}</span>{/if}
				</button>
				<button type="button" class="shirone-bar-chip" class:shirone-bar-chip--selected={activeModule === "other" && activeOther === "features"} onclick={() => goHash("features")}>
					<Icon icon="material-symbols:extension-outline-rounded" class="text-lg" />
					<span>特色功能</span>
					<span class="shirone-bar-count">5</span>
				</button>
				<button type="button" class="shirone-bar-chip" class:shirone-bar-chip--selected={activeModule === "other" && activeOther !== "projects" && activeOther !== "live2d" && activeOther !== "features"} onclick={() => goHash("site")}>
					<Icon icon="material-symbols:settings-outline-rounded" class="text-lg" />
					<span>站点设置</span>
					<span class="shirone-bar-count">{otherSections.length}</span>
				</button>
			</div>
			<div class="flex items-center gap-1.5 shrink-0">
				{#if demo}
					<span class="demo-chip">本地演示</span>
				{/if}
				<Button variant="tonal" size="xsmall" icon="material-symbols:refresh-rounded" label="刷新" onclick={handleRefresh} disabled={busy} />
				<Button variant="text" size="xsmall" icon="material-symbols:logout-rounded" label="退出" onclick={handleLogout} />
			</div>
		</div>
	</Card>

	<!-- ==================== HOME: 3-COLUMN SHIRONE DASHBOARD ==================== -->
	{#if activeModule === "home"}
		<div class="shirone-dashboard-grid">
			<!-- Left Column (17.5rem): Profile + Announcement + Quick Tags -->
			<aside class="shirone-col shirone-col--left">
				<Card color="var(--card-bg)" radius="l" class="p-3">
					<button type="button" class="profile-cover-btn" onclick={() => goHash("site")} aria-label="编辑站长资料">
						<Avatar src={profileSummary.avatar || "/admin/takiyu-avatar.png"} alt={profileSummary.name} size={176} shape="rounded" class="w-full" />
					</button>
					<div class="px-2 pt-3 text-center">
						<div class="text-lg font-bold text-[var(--on-surface)]">{profileSummary.name}</div>
						<div class="w-5 h-1 rounded-full bg-[var(--primary)] mx-auto my-2"></div>
						<p class="text-sm text-[var(--on-surface-variant)] mb-3 leading-relaxed">{profileSummary.bio}</p>
						<div class="flex flex-wrap justify-center gap-1.5">
							<IconButton href="/" label="访问博客" title="访问博客">
								<Icon icon="material-symbols:language" class="text-xl" />
							</IconButton>
							<IconButton label="网站设置" title="网站设置" onclick={() => goHash("site")}>
								<Icon icon="material-symbols:settings-outline-rounded" class="text-xl" />
							</IconButton>
							<IconButton label="新建文章" title="新建文章" onclick={createNewPost}>
								<Icon icon="material-symbols:edit-square-outline-rounded" class="text-xl" />
							</IconButton>
							<IconButton label="刷新仓库" title="刷新仓库" onclick={handleRefresh}>
								<Icon icon="material-symbols:refresh-rounded" class="text-xl" />
							</IconButton>
						</div>
					</div>
				</Card>

				<Card color="var(--card-bg)" radius="l" class="p-4 flex flex-col gap-3">
					<div class="flex items-center gap-2 font-bold text-[var(--on-surface)]">
						<AccentBar size="small" />
						<span>工作台公告</span>
					</div>
					<p class="text-sm text-[var(--on-surface-variant)] m-0 leading-relaxed">
						{#if draftsList.length > 0}
							当前有 <strong class="text-[var(--primary)]">{draftsList.length}</strong> 篇未发布草稿，最近编辑：《{draftsList[0].title}》。
						{:else}
							所有文章均已就绪，随时可以开始记录新的内容。
						{/if}
					</p>
					<div class="flex flex-wrap gap-2">
						{#if draftsList.length > 0}
							<Button variant="filled" size="xsmall" icon="material-symbols:edit-outline-rounded" label="继续编辑" onclick={() => goHash(`post:${encodeURIComponent(draftsList[0].path)}`)} />
						{/if}
						<Button variant="tonal" size="xsmall" icon="material-symbols:add-rounded" label="新建文章" onclick={createNewPost} />
					</div>
				</Card>

				<Card color="var(--card-bg)" radius="l" class="p-4 flex flex-col gap-2">
					<div class="flex items-center gap-2 font-bold text-[var(--on-surface)] mb-1">
						<AccentBar size="small" />
						<span>常用设置</span>
					</div>
					{#each otherSections as sec (sec.id)}
						<button type="button" class="shirone-cat-link m3-state-layer" onclick={() => goHash(sec.id)}>
							<span class="flex items-center gap-2">
								<Icon icon={sec.icon} class="text-lg text-[var(--primary)]" />
								<span>{sec.label}</span>
							</span>
							<Icon icon="material-symbols:chevron-right-rounded" class="text-lg opacity-60" />
						</button>
					{/each}
				</Card>
			</aside>

			<!-- Center Column (1fr): Authentic Shirone Post Cards -->
			<div class="shirone-col shirone-col--center">
				<div class="flex flex-col gap-4">
					{#each postList.slice(0, 6) as post (post.path)}
						<Card color="var(--card-bg)" radius="l" onClick={() => goHash(`post:${encodeURIComponent(post.path)}`)} class="p-5 md:p-6">
							<div class="shirone-post-card">
								<div class="shirone-post-card__main">
									<div class="flex items-center gap-2.5">
										<AccentBar size="medium" />
										<h2 class="shirone-post-card__title">{post.title}</h2>
									</div>
									<div class="flex flex-wrap items-center gap-3 text-xs text-[var(--on-surface-variant)]">
										<span class="inline-flex items-center gap-1.5">
											<span class="shirone-meta-icon"><Icon icon="material-symbols:calendar-today-outline-rounded" /></span>
											{post.published || post.date || "未设日期"}
										</span>
										<span class="inline-flex items-center gap-1.5">
											<span class="shirone-meta-icon"><Icon icon="material-symbols:folder-outline-rounded" /></span>
											{post.category || "文章"}
										</span>
										<span class="inline-flex items-center gap-1.5">
											<span class="shirone-meta-icon"><Icon icon="material-symbols:notes-rounded" /></span>
											{post.words} 字
										</span>
										<span class="status-pill" data-status={post.unreadable ? "error" : post.draft ? "draft" : "published"}>
											{post.unreadable ? "读取失败" : post.draft ? "草稿" : "已发布"}
										</span>
										{#if post.hidden}
											<span class="status-pill" data-status="muted">仅直链</span>
										{/if}
										{#if post.series}
											<span class="shirone-tag-badge">{post.series}{typeof post.seriesOrder === "number" ? ` #${post.seriesOrder}` : ""}</span>
										{/if}
									</div>
									<p class="text-sm text-[var(--on-surface-variant)] m-0 line-clamp-2">{post.description || "点击进入编辑正文内容。"}</p>
									{#if post.tags.length > 0}
										<div class="flex flex-wrap gap-1.5 pt-0.5">
											{#each post.tags as tag}
												<span class="shirone-tag-badge"># {tag}</span>
											{/each}
										</div>
									{/if}
								</div>
								{#if post.image}
									<div class="shirone-post-card__cover">
										<img src={imgUrl(post.image, dirOf(post.path))} alt={post.title} loading="lazy" />
									</div>
								{:else}
									<div class="shirone-post-card__enter" aria-hidden="true">
										<Icon icon="material-symbols:chevron-right-rounded" class="text-3xl" />
									</div>
								{/if}
							</div>
						</Card>
					{:else}
						<Card color="var(--card-bg)" radius="l" class="p-10 text-center">
							<p class="text-[var(--on-surface-variant)]">暂无文章，点击左侧「新建文章」开始创作。</p>
						</Card>
					{/each}
				</div>

				<div class="flex justify-center pt-1">
					<Button variant="tonal" icon="material-symbols:article-outline-rounded" label={`管理全部 ${postList.length} 篇文章`} onclick={() => goHash("posts")} />
				</div>
			</div>

			<!-- Right Column (17.5rem): Site Stats + REAL Shirone CalendarView + Quick Settings -->
			<aside class="shirone-col shirone-col--right">
				<Card color="var(--card-bg)" radius="l" class="p-4 flex flex-col gap-2">
					<div class="flex items-center gap-2 font-bold text-[var(--on-surface)] mb-1">
						<AccentBar size="small" />
						<span>站点统计</span>
					</div>
					{#each [
						["material-symbols:article-outline-rounded", "文章总数", postList.length, () => goHash("posts")],
						["material-symbols:edit-note-rounded", "草稿箱", draftsList.length, () => goHash("posts")],
						["material-symbols:auto-stories-outline-rounded", "专栏系列", seriesList.length, () => goHash("series")],
						["material-symbols:photo-library-outline-rounded", "相册集", albumList.length, () => goHash("albums")],
						["material-symbols:auto-awesome-outline-rounded", "日记条数", diaryList.length, () => goHash("diary")],
						["material-symbols:deployed-code-outline-rounded", "项目展示", projectsCount, () => goHash("projects")],
						["material-symbols:tune-rounded", "站点配置", otherSections.length, () => goHash("site")],
					] as [iconName, label, value, action]}
						<button type="button" class="shirone-stat-row m3-state-layer" onclick={action as () => void}>
							<span class="flex items-center gap-2.5 text-sm text-[var(--on-surface-variant)]">
								<Icon icon={iconName as string} class="text-xl text-[var(--primary)]" />
								{label}
							</span>
							<strong class="text-base text-[var(--on-surface)]">{value}</strong>
						</button>
					{/each}
				</Card>

				<Card color="var(--card-bg)" radius="l" class="p-4">
					<div class="flex items-center gap-2 font-bold text-[var(--on-surface)] mb-3">
						<AccentBar size="small" />
						<span>文章日历</span>
					</div>
					<CalendarView
						locale="zh-CN"
						startOfWeek="mon"
						postsByDate={calendarData.postsByDate}
						activeMonths={calendarData.activeMonths}
						backTodayLabel="回到今天"
						prevMonthLabel="上个月"
						nextMonthLabel="下个月"
					/>
				</Card>
			</aside>
		</div>
	{:else}
		<!-- ==================== WORKSPACE: 2-COLUMN SHIRONE EDITOR ==================== -->
		<Card color="var(--card-bg)" radius="l" class="p-5 md:p-6 mb-4">
			<div class="flex flex-wrap items-center justify-between gap-4">
				<PageHeader
					title={modulesMeta[activeModule].title}
					subtitle={modulesMeta[activeModule].subtitle}
					icon={modulesMeta[activeModule].icon}
					class="!mb-0"
				/>
				<div class="flex flex-wrap items-center gap-2">
					<Button variant="tonal" size="small" icon="material-symbols:refresh-rounded" label="刷新" onclick={handleRefresh} disabled={busy} />
					{#if activeModule === "posts"}
						<Button variant="filled" size="small" icon="material-symbols:add-rounded" label="新建文章" onclick={createNewPost} disabled={busy} />
					{:else if activeModule === "series"}
						<Button variant="filled" size="small" icon="material-symbols:add-rounded" label="新建专栏" onclick={createNewSeries} disabled={busy} />
					{:else if activeModule === "albums"}
						<Button variant="filled" size="small" icon="material-symbols:add-rounded" label="新建相册" onclick={createNewAlbum} disabled={busy} />
					{:else if activeModule === "diary"}
						<Button variant="filled" size="small" icon="material-symbols:add-rounded" label="新建日记" onclick={createNewDiary} disabled={busy} />
					{:else if activeModule === "other" && (editorKind === "array" || editorKind === "devices")}
						<Button variant="filled" size="small" icon="material-symbols:add-rounded" label="新增条目" onclick={() => addArrayRow(editorKind === "devices" ? "devices" : editorModel.id)} disabled={busy} />
					{/if}
				</div>
			</div>
		</Card>

		<div class="shirone-workspace-grid" class:has-editor={Boolean(editorKind)}>
			<!-- Left Sticky Catalog -->
			<aside class="shirone-catalog-col">
				<Card color="var(--card-bg)" radius="l" class="p-4 flex flex-col gap-3">
					<div class="flex items-center gap-2 font-bold text-[var(--on-surface)]">
						<AccentBar size="small" />
						<span>{modulesMeta[activeModule].catalog}</span>
					</div>
					<TextField
						placeholder="搜索标题或关键词…"
						label="搜索目录"
						hideLabel
						bind:value={searchQuery}
					>
						<Icon slot="leading" icon="material-symbols:search-rounded" class="text-lg text-[var(--on-surface-variant)]" />
					</TextField>

					<div class="shirone-catalog-list">
						{#if activeModule === "posts"}
							{#each filteredPosts as item (item.path)}
								<button
									type="button"
									class="shirone-side-item m3-state-layer"
									class:active={selectedId === item.path}
									onclick={() => openPost(item.path)}
								>
									<span class="min-w-0 flex-1">
										<span class="block text-sm font-bold truncate">{item.title}</span>
										<span class="block text-xs text-[var(--on-surface-variant)] truncate">{item.about ? "独立页面" : item.date || "未设日期"}</span>
									</span>
									<span class="flex items-center gap-1 shrink-0">
										{#if item.hidden}
											<span class="status-pill" data-status="muted">仅直链</span>
										{/if}
										<span class="status-pill" data-status={item.about ? "published" : item.unreadable ? "error" : item.draft ? "draft" : "published"}>
											{item.about ? "关于" : item.draft ? "草稿" : "已发布"}
										</span>
									</span>
								</button>
							{:else}
								<p class="text-sm text-[var(--on-surface-variant)] p-2">没有匹配的文章。</p>
							{/each}
						{:else if activeModule === "series"}
							{#each filteredSeries as ser (ser.path)}
								<button
									type="button"
									class="shirone-side-item m3-state-layer"
									class:active={selectedId === ser.path}
									onclick={() => openSeries(ser.path)}
								>
									<span class="min-w-0 flex-1">
										<span class="block text-sm font-bold truncate">{ser.title}</span>
										<span class="block text-xs text-[var(--on-surface-variant)] truncate font-mono">{ser.slug}</span>
									</span>
									<span class="flex items-center gap-1 shrink-0">
										<span class="status-pill" data-status={ser.unreadable ? "error" : ser.status === "completed" ? "published" : "draft"}>
											{ser.unreadable ? "读取失败" : ser.status === "completed" ? "已完结" : "连载中"}
										</span>
										<span class="shirone-count-badge">{seriesPostCounts[ser.slug] || 0}</span>
									</span>
								</button>
							{:else}
								<p class="text-sm text-[var(--on-surface-variant)] p-2">暂无专栏，点击右上角「新建专栏」创建。</p>
							{/each}
						{:else if activeModule === "albums"}
							{#each filteredAlbums as alb (alb.id)}
								<button type="button" class="shirone-side-item m3-state-layer" class:active={selectedId === alb.id} onclick={() => openAlbum(alb.id)}>
									<span class="min-w-0 flex-1">
										<span class="block text-sm font-bold truncate">{alb.title}</span>
										<span class="block text-xs text-[var(--on-surface-variant)] truncate">{alb.subtitle}</span>
									</span>
									<span class="shirone-count-badge">{alb.count} 张</span>
								</button>
							{:else}
								<p class="text-sm text-[var(--on-surface-variant)] p-2">暂无相册。</p>
							{/each}
						{:else if activeModule === "diary"}
							{#each filteredDiary as item (item.path)}
								<button type="button" class="shirone-side-item m3-state-layer" class:active={selectedId === item.path} onclick={() => openDiary(item.path)}>
									<span class="min-w-0 flex-1">
										<span class="block text-sm font-bold truncate">{item.content.slice(0, 26)}</span>
										<span class="block text-xs text-[var(--on-surface-variant)] truncate">{item.date.slice(0, 10)}{item.location ? ` · ${item.location}` : ""}</span>
									</span>
									{#if item.mood}<span class="text-sm">{item.mood}</span>{/if}
								</button>
							{:else}
								<p class="text-sm text-[var(--on-surface-variant)] p-2">暂无日记。</p>
							{/each}
						{:else if activeModule === "other"}
							{#each filteredOtherSections as sec (sec.id)}
								<button type="button" class="shirone-side-item m3-state-layer" disabled={busy} class:active={selectedId === sec.id} onclick={() => openOtherSection(sec.id)}>
									<span class="flex items-center gap-2 min-w-0 flex-1">
										<Icon icon={sec.icon} class="text-lg text-[var(--primary)] shrink-0" />
										<span class="block text-sm font-bold truncate">{sec.label}</span>
									</span>
									{#if otherCounts[sec.id] !== undefined}
										<span class="shirone-count-badge">{otherCounts[sec.id]}</span>
									{/if}
								</button>
							{/each}
						{/if}
					</div>
				</Card>
			</aside>

			<!-- Right Editor Panel -->
			<section class="shirone-editor-col">
				<Card color="var(--card-bg)" radius="l" class="p-5 md:p-7 min-h-[28rem]">
					{#if !editorKind}
						<div class="flex flex-col items-center justify-center text-center py-16 gap-3">
							<span class="w-14 h-14 rounded-2xl bg-[var(--primary-container)] text-[var(--on-primary-container)] grid place-items-center">
								<Icon icon={modulesMeta[activeModule].icon} class="text-3xl" />
							</span>
							<h2 class="text-lg font-bold text-[var(--on-surface)] m-0">选择一个条目开始编辑</h2>
							<p class="text-sm text-[var(--on-surface-variant)] m-0 max-w-sm">从左侧目录选择任意文章、相册、日记或站点配置，或点击右上角按钮新建内容。</p>
						</div>
					{:else}
						<form class="flex flex-col gap-5" onsubmit={(e) => { e.preventDefault(); void handleSave(); }}>
							<!-- Shared Editor Header -->
							<div class="flex flex-wrap items-start justify-between gap-3">
								<div class="min-w-0">
									<button type="button" class="mobile-back-btn mb-2" onclick={async () => { if (await confirmLeave()) { editorKind = ""; editorModel = null; selectedId = null; } }}>
										<Icon icon="material-symbols:arrow-back-rounded" /> 返回目录
									</button>
									<div class="flex items-center gap-2.5">
										<AccentBar size="medium" />
										<h2 class="text-xl font-bold text-[var(--on-surface)] m-0">
											{#if editorKind === "post"}{editorModel.isAbout ? "编辑关于页面" : editorModel.isNew ? "新建文章" : editorModel.data.title || "编辑文章"}
											{:else if editorKind === "series"}{editorModel.isNew ? "新建专栏" : editorModel.data.title || editorModel.slug}
											{:else if editorKind === "album"}{editorModel.isNew ? "新建相册" : editorModel.value.title || editorModel.id}
											{:else if editorKind === "diary"}{editorModel.isNew ? "新建日记" : `编辑日记 #${editorModel.item.id}`}
											{:else if editorKind === "site"}网站信息与站长资料
											{:else if editorKind === "live2d"}Live2D 看板娘与模型管理
											{:else if editorKind === "announcement"}首页公告设置
											{:else if editorKind === "music"}网站音乐与歌单
											{:else if editorKind === "banner"}首页横幅与标题
											{:else if editorKind === "navbar"}顶栏与二级菜单
											{:else if editorKind === "sidebar"}侧栏布局配置
											{:else if editorKind === "features"}特色功能
											{:else if editorKind === "managed"}{editorModel.title || editorModel.label}
											{:else if editorKind === "devices"}设备展示管理
											{:else}{editorModel.label}管理{/if}
										</h2>
									</div>
									<div class="flex flex-wrap items-center gap-2 mt-1.5">
										{#if editorModel?.path}
											<code class="text-xs font-mono text-[var(--on-surface-variant)]">{editorModel.path}</code>
										{/if}
										<span class="status-pill" data-status={dirty ? "draft" : "published"}>{dirty ? "有未保存的更改" : "已同步"}</span>
									</div>
								</div>
								<div class="flex flex-wrap items-center gap-2">
									{#if (editorKind === "post" && !editorModel.isAbout && !editorModel.isNew) || (editorKind === "album" && !editorModel.isNew) || (editorKind === "diary" && !editorModel.isNew)}
										<Button
											variant="outlined"
											size="small"
											icon="material-symbols:delete-outline-rounded"
											label="删除"
											onclick={() => editorKind === "post" ? deletePost() : editorKind === "album" ? deleteAlbum() : deleteDiary()}
											disabled={busy}
										/>
									{/if}
									<Button
										type="submit"
										variant="filled"
										size="small"
										icon={editorKind === "navbar" ? "material-symbols:publish-rounded" : "material-symbols:save-outline-rounded"}
										label={
											editorKind === "navbar"
												? busy ? "正在发布…" : demo ? "发布演示导航" : "发布导航"
												: editorKind === "features"
													? busy ? "正在保存…" : demo ? "保存演示" : "保存已修改项"
													: busy ? "正在保存…" : demo ? "保存演示" : "保存并提交"
										}
										disabled={busy || (editorKind === "features" && !dirty)}
									/>
								</div>
							</div>

							<Divider />

							<!-- ========== POST EDITOR ========== -->
							{#if editorKind === "post"}
								{#if !editorModel.isAbout}
									<div class="max-w-xs">
										<SegmentedButton
											label="文章视图"
											options={[{ value: "write", label: "写作" }, { value: "settings", label: "发布设置" }]}
											bind:value={postView}
										/>
									</div>
								{/if}

								{#if postView === "write" || editorModel.isAbout}
									<div class="flex flex-col gap-4">
										{#if !editorModel.isAbout}
											<TextField label="文章标题" bind:value={editorModel.data.title} oninput={() => (dirty = true)} />
										{/if}
										<div class="m3-field">
											<span class="m3-field__label">正文内容</span>
											<RichMarkdownEditor
												bind:value={editorModel.body}
												documentKey={`${editorModel.path}:${editorDocSeq}`}
												resolveImage={(src) => imgUrl(src, dirOf(editorModel.path))}
												onUploadImages={(list) => uploadImagesToRepo(list, "posts")}
												onNotify={notify}
												onChange={() => (dirty = true)}
												disabled={busy}
											/>
										</div>
									</div>
								{:else if postView === "settings"}
									<div class="m3-form-grid">
										<TextField type="date" label="发布日期" bind:value={editorModel.data.published} oninput={() => (dirty = true)} />
										<TextField type="date" label="更新日期（可选）" bind:value={editorModel.data.updated} oninput={() => (dirty = true)} />
										<TextField label="文章分类" bind:value={editorModel.data.category} oninput={() => (dirty = true)} />
										<TextField label="文章标签（逗号分隔）" bind:value={editorModel.data.tagsText} oninput={() => (dirty = true)} />
										<TextField label="作者" bind:value={editorModel.data.author} oninput={() => (dirty = true)} />
										<label class="m3-field">
											<div class="flex items-center justify-between gap-2">
												<span class="m3-field__label">所属专栏（series）</span>
												<button type="button" class="m3-inline-link text-xs" onclick={() => goHash("series")}>管理专栏</button>
											</div>
											<select
												class="m3-select"
												bind:value={editorModel.data.series}
												onchange={() => (dirty = true)}
												disabled={busy}
											>
												<option value="">不归属任何专栏</option>
												{#if editorModel.data.series && !seriesList.some((s) => s.slug === editorModel.data.series)}
													<option value={editorModel.data.series}>{editorModel.data.series}（未找到专栏文件）</option>
												{/if}
												{#each seriesList as ser (ser.slug)}
													<option value={ser.slug}>{ser.title} ({ser.slug})</option>
												{/each}
											</select>
										</label>
										<div class="m3-field">
											<TextField
												label="专栏内排序（可选整数）"
												placeholder="留空按发布时间排序，如 1、2、3"
												bind:value={editorModel.data.seriesOrderText}
												error={postSeriesOrderCheck.error}
												oninput={() => (dirty = true)}
												disabled={busy}
											/>
											{#if !postSeriesOrderCheck.error}
												<span class="m3-field-hint">仅接受整数（如 1、2、3），清空后将移除 seriesOrder 字段。</span>
											{/if}
										</div>
										<ImageField
											class="m3-span-full"
											label="封面图片（支持本地上传或 URL）"
											bind:value={editorModel.data.image}
											resolvePreview={(src) => imgUrl(src, dirOf(editorModel.path))}
											onUploadFiles={(list) => uploadImagesToRepo(list, "posts")}
											onNotify={notify}
											onChange={() => (dirty = true)}
											disabled={busy}
										/>
										<label class="m3-field m3-span-full">
											<span class="m3-field__label">文章摘要</span>
											<textarea class="m3-textarea" rows="3" bind:value={editorModel.data.description} oninput={() => (dirty = true)}></textarea>
										</label>
										<div class="m3-switch-row">
											<div class="min-w-0">
												<div>保存为草稿</div>
												<div class="m3-switch-desc">草稿不会在正式站点构建与公开输出。</div>
											</div>
											<Switch
												bind:checked={
													() => Boolean(editorModel.data.draft),
													(v) => { editorModel.data.draft = v; dirty = true; }
												}
												label="保存为草稿"
												icons
											/>
										</div>
										<div class="m3-switch-row">
											<div class="min-w-0">
												<div>置顶文章</div>
												<div class="m3-switch-desc">置顶后将优先展示在文章列表顶部。</div>
											</div>
											<Switch
												bind:checked={
													() => Boolean(editorModel.data.pinned),
													(v) => { editorModel.data.pinned = v; dirty = true; }
												}
												label="置顶文章"
												icons
											/>
										</div>
										<div class="m3-switch-row m3-span-full">
											<div class="min-w-0">
												<div class="flex flex-wrap items-center gap-2">
													<span>隐藏文章（未列出）</span>
													<span class="status-pill" data-status="muted">直链仍公开</span>
												</div>
												<div class="m3-switch-desc">开启后将从首页、归档、专栏、标签、搜索、订阅源与站点地图隐藏，但页面仍会正常生成，知晓直链的访客依然可以公开访问（非私密加密）。</div>
											</div>
											<Switch
												bind:checked={
													() => Boolean(editorModel.data.hidden),
													(v) => { editorModel.data.hidden = v; dirty = true; }
												}
												label="隐藏文章（未列出）"
												icons
											/>
										</div>
										<div class="m3-switch-row m3-span-full">
											<div class="min-w-0">
												<div>允许文章评论</div>
												<div class="m3-switch-desc">关闭后将在本文 frontmatter 写入 comment: false，仅对当前文章关闭评论区。</div>
											</div>
											<Switch
												bind:checked={
													() => editorModel.data.comment !== false,
													(v) => { editorModel.data.comment = v; dirty = true; }
												}
												label="允许文章评论"
												icons
											/>
										</div>
									</div>
								{/if}

							<!-- ========== SERIES EDITOR ========== -->
							{:else if editorKind === "series"}
								<SeriesEditor
									bind:model={editorModel}
									documentKey={`${editorModel.path || "new-series"}:${editorDocSeq}`}
									existingSlugs={existingSeriesSlugs}
									assignedPosts={postList.filter((p) => p.series === editorModel.slug)}
									{busy}
									resolveImage={(src) => imgUrl(src, "shirones/content/series")}
									onUploadImages={(list) => uploadImagesToRepo(list, "series")}
									onNotify={notify}
									onChange={() => (dirty = true)}
									onOpenPost={(path) => goHash(`post:${encodeURIComponent(path)}`)}
								/>

							<!-- ========== ALBUM EDITOR ========== -->
							{:else if editorKind === "album"}
								<div class="m3-form-grid">
									{#if editorModel.isNew}
										<TextField label="相册 ID（英文/数字/短横线）" bind:value={editorModel.newId} oninput={() => (dirty = true)} />
									{:else}
										<TextField label="相册目录 ID" value={editorModel.id} disabled />
									{/if}
									<TextField label="相册标题" bind:value={editorModel.value.title} oninput={() => (dirty = true)} />
									<TextField type="date" label="相册日期" bind:value={editorModel.value.date} oninput={() => (dirty = true)} />
									<TextField label="拍摄地点" bind:value={editorModel.value.location} oninput={() => (dirty = true)} />
									<TextField label="相册标签（逗号分隔）" bind:value={editorModel.value.tagsText} oninput={() => (dirty = true)} />
									<label class="m3-field">
										<span class="m3-field__label">图片布局</span>
										<select class="m3-select" bind:value={editorModel.value.layout} onchange={() => (dirty = true)}>
											<option value="grid">grid</option>
											<option value="masonry">masonry</option>
										</select>
									</label>
									<label class="m3-field m3-span-full">
										<span class="m3-field__label">相册描述</span>
										<textarea class="m3-textarea" rows="3" bind:value={editorModel.value.description} oninput={() => (dirty = true)}></textarea>
									</label>
									<div class="m3-switch-row">
										<span>隐藏相册</span>
										<Switch bind:checked={editorModel.value.hidden} label="隐藏相册" icons />
									</div>
								</div>

								{#if !editorModel.isNew}
									<Divider />
									<div class="flex flex-wrap items-center justify-between gap-3">
										<div class="flex items-center gap-2 font-bold">
											<AccentBar size="small" />
											<span>相册照片（{getAlbumImages(editorModel.id).length} 张）</span>
										</div>
										<div class="flex flex-wrap items-center gap-2">
											<Button variant="tonal" size="xsmall" icon="material-symbols:upload-rounded" label="本地上传" onclick={uploadAlbumPhotos} disabled={busy} />
											<Button variant={albumUrlOpen ? "filled" : "outlined"} size="xsmall" icon="material-symbols:link-rounded" label="URL 上传" onclick={() => (albumUrlOpen = !albumUrlOpen)} disabled={busy} />
										</div>
									</div>
									{#if albumUrlOpen}
										<div class="m3-inline-url-bar">
											<div class="flex-1 min-w-[200px]">
												<TextField type="url" label="输入远程图片 URL" placeholder="https://example.com/photo.jpg" bind:value={albumUrlInput} disabled={busy} />
											</div>
											<Button variant="filled" size="xsmall" icon="material-symbols:cloud-download-outline-rounded" label="拉取并上传" onclick={importAlbumPhotoFromUrl} disabled={busy} />
											<IconButton label="关闭" onclick={() => (albumUrlOpen = false)}><Icon icon="material-symbols:close-rounded" class="text-base" /></IconButton>
										</div>
									{/if}
									<div class="m3-media-grid">
										{#each getAlbumImages(editorModel.id) as pic (pic.path)}
											<div class="m3-media-card">
												<img src={imgUrl(pic.path)} alt={fileName(pic.path)} loading="lazy" />
												<div class="m3-media-foot">
													<span class="truncate text-xs font-mono">{fileName(pic.path)}</span>
													<IconButton label="删除图片" onclick={() => deleteImageFile(pic.path, pic.sha)}>
														<Icon icon="material-symbols:delete-outline-rounded" class="text-base" />
													</IconButton>
												</div>
											</div>
										{:else}
											<p class="text-sm text-[var(--on-surface-variant)]">尚未上传图片。</p>
										{/each}
									</div>
								{/if}

							<!-- ========== DIARY EDITOR ========== -->
							{:else if editorKind === "diary"}
								<div class="m3-form-grid">
									<TextField label="发布日期与时间" bind:value={editorModel.item.date} oninput={() => (dirty = true)} />
									<TextField label="心情" bind:value={editorModel.item.mood} oninput={() => (dirty = true)} />
									<TextField label="地点" bind:value={editorModel.item.location} oninput={() => (dirty = true)} />
									<TextField label="标签（逗号分隔）" bind:value={editorModel.item.tagsText} oninput={() => (dirty = true)} />
									<div class="m3-field m3-span-full">
										<span class="m3-field__label">日记正文</span>
										<RichMarkdownEditor
											compact={true}
											placeholder="记录此刻的想法，支持工具栏排版、/ 快捷插入或直接粘贴图片…"
											bind:value={editorModel.item.content}
											documentKey={`${editorModel.path}:${editorDocSeq}`}
											resolveImage={imgUrl}
											onUploadImages={(list) => uploadImagesToRepo(list, "diary")}
											onNotify={notify}
											onChange={() => (dirty = true)}
											disabled={busy}
										/>
									</div>
									<ImageField
										class="m3-span-full"
										label="配图（支持多张本地上传或 URL）"
										multiple={true}
										bind:value={editorModel.item.imagesText}
										resolvePreview={imgUrl}
										onUploadFiles={(list) => uploadImagesToRepo(list, "diary")}
										onNotify={notify}
										onChange={() => (dirty = true)}
										disabled={busy}
									/>
								</div>

							<!-- ========== SITE & PROFILE SETTINGS ========== -->
							{:else if editorKind === "site"}
								<div class="flex items-center gap-2 font-bold"><AccentBar size="small" /><span>站点基本信息</span></div>
								<div class="m3-form-grid">
									<TextField label="网站标题" bind:value={editorModel.site.value.title} oninput={() => (dirty = true)} />
									<TextField label="副标题" bind:value={editorModel.site.value.subtitle} oninput={() => (dirty = true)} />
									<TextField label="网站地址" bind:value={editorModel.site.value.site} oninput={() => (dirty = true)} />
									<TextField label="站点语言（如 en / zh_CN）" bind:value={editorModel.site.value.lang} oninput={() => (dirty = true)} />
									<TextField
										type="number"
										label="默认主题色 Hue (0-360)"
										bind:value={
											() => String(editorModel.site.value.themeColor.hue ?? 240),
											(v) => {
												editorModel.site.value.themeColor.hue = Number(v) || 0;
												dirty = true;
											}
										}
									/>
									<div class="m3-switch-row">
										<span>固定主题色</span>
										<Switch
											bind:checked={
												() => Boolean(editorModel.site.value.themeColor.fixed),
												(v) => { editorModel.site.value.themeColor.fixed = v; dirty = true; }
											}
											label="固定主题色"
											icons
										/>
									</div>
								</div>

								<Divider />
								<div class="flex items-center gap-2 font-bold"><AccentBar size="small" /><span>站长资料</span></div>
								<div class="flex flex-wrap items-start gap-5">
									<div class="shrink-0">
										<Avatar src={avatarPreviewUrl(editorModel.profile.value.avatar)} alt="头像" size={112} shape="rounded" />
									</div>
									<div class="flex-1 min-w-[260px] flex flex-col gap-3.5">
										<TextField label="站长名称" bind:value={editorModel.profile.value.name} oninput={() => (dirty = true)} />
										<ImageField
											label="头像地址（支持本地上传或 URL）"
											bind:value={editorModel.profile.value.avatar}
											showPreview={false}
											resolvePreview={avatarPreviewUrl}
											onUploadFiles={(list) => uploadImagesToRepo(list, "avatar")}
											onNotify={notify}
											onChange={() => (dirty = true)}
											disabled={busy}
										/>
										<label class="m3-field">
											<span class="m3-field__label">站长简介</span>
											<textarea class="m3-textarea" rows="3" bind:value={editorModel.profile.value.bio} oninput={() => (dirty = true)}></textarea>
										</label>
									</div>
								</div>

								<Divider />
								<div class="flex flex-wrap items-center justify-between gap-3">
									<div class="flex items-center gap-2 font-bold">
										<AccentBar size="small" />
										<span>社交链接</span>
										<span class="shirone-count-badge">{(editorModel.profile.value.links || []).length}</span>
									</div>
									<Button
										variant="tonal"
										size="xsmall"
										icon="material-symbols:add-rounded"
										label="添加社交链接"
										onclick={addProfileLink}
										disabled={busy}
									/>
								</div>
								<div class="flex flex-col gap-3">
									{#each editorModel.profile.value.links as link, idx (idx)}
										{@const linkErr = profileLinksValidation.errors[idx] || { name: "", icon: "", url: "" }}
										<div class="m3-subcard flex-col">
											<div class="flex flex-wrap items-center justify-between gap-2 w-full">
												<div class="flex items-center gap-2 min-w-0">
													<span class="profile-link-icon-preview">
														<Icon icon={link.icon || "material-symbols:link"} class="text-lg" />
													</span>
													<span class="text-sm font-bold text-[var(--on-surface)] truncate">{link.name || `社交链接 #${idx + 1}`}</span>
												</div>
												<div class="flex flex-wrap items-center gap-1 shrink-0">
													<Button
														variant={profileLinkIconPicker === idx ? "filled" : "outlined"}
														size="xsmall"
														icon="material-symbols:apps-rounded"
														label={profileLinkIconPicker === idx ? "收起图标" : "常用图标"}
														onclick={() => (profileLinkIconPicker = profileLinkIconPicker === idx ? null : idx)}
														disabled={busy}
													/>
													<IconButton label="上移" disabled={busy || idx === 0} onclick={() => moveProfileLink(idx, -1)}>
														<Icon icon="material-symbols:arrow-upward-rounded" />
													</IconButton>
													<IconButton label="下移" disabled={busy || idx === editorModel.profile.value.links.length - 1} onclick={() => moveProfileLink(idx, 1)}>
														<Icon icon="material-symbols:arrow-downward-rounded" />
													</IconButton>
													<IconButton label="移除" disabled={busy} onclick={() => removeProfileLink(idx)}>
														<Icon icon="material-symbols:close-rounded" />
													</IconButton>
												</div>
											</div>
											{#if profileLinkIconPicker === idx}
												<div class="profile-icon-preset-grid w-full">
													{#each PROFILE_SOCIAL_ICON_CHOICES as choice (choice.icon)}
														<button
															type="button"
															class="profile-icon-preset"
															class:active={link.icon === choice.icon}
															onclick={() => {
																link.icon = choice.icon;
																if (!String(link.name || "").trim()) link.name = choice.label;
																profileLinkIconPicker = null;
																dirty = true;
															}}
														>
															<Icon icon={choice.icon} class="text-base shrink-0" />
															<span>{choice.label}</span>
														</button>
													{/each}
												</div>
											{/if}
											<div class="m3-form-grid w-full">
												<TextField
													label="链接名称"
													placeholder="例如：GitHub / Bilibili"
													bind:value={link.name}
													error={linkErr.name}
													oninput={() => (dirty = true)}
													disabled={busy}
												/>
												<TextField
													label="图标名称（Iconify）"
													placeholder="例如：fa7-brands:github"
													bind:value={link.icon}
													error={linkErr.icon}
													oninput={() => (dirty = true)}
													disabled={busy}
												/>
												<TextField
													class="m3-span-full"
													type="url"
													label="链接地址"
													placeholder="https://... 或 mailto:you@example.com 或 /rss.xml"
													bind:value={link.url}
													error={linkErr.url}
													oninput={() => (dirty = true)}
													disabled={busy}
												/>
											</div>
										</div>
									{:else}
										<p class="text-sm text-[var(--on-surface-variant)] m-0">暂无社交链接，点击右上角「添加社交链接」添加。</p>
									{/each}
								</div>

								<Divider />
								<div class="flex items-center gap-2 font-bold"><AccentBar size="small" /><span>特色页面开关（shirones/config/*Config.ts）</span></div>
								<div class="m3-form-grid">
									{#each FEATURE_CONFIG_FILES as fc (fc.key)}
										{#if editorModel.featureModels?.[fc.key]}
											<div class="m3-switch-row">
												<span>{fc.label}</span>
												<Switch
													bind:checked={
														() => Boolean(editorModel.featureStates[fc.key]),
														(v) => { editorModel.featureStates[fc.key] = v; dirty = true; }
													}
													label={fc.label}
													icons
												/>
											</div>
										{/if}
									{/each}
								</div>

							<!-- ========== LIVE2D / PIO MODEL MANAGER ========== -->
							{:else if editorKind === "live2d"}
								<div class="flex items-center gap-2 font-bold"><AccentBar size="small" /><span>基础开关与展示参数</span></div>
								<div class="m3-form-grid">
									<div class="m3-switch-row">
										<span>启用 Live2D 看板娘</span>
										<Switch bind:checked={editorModel.value.enable} label="启用 Live2D 看板娘" icons />
									</div>
									<div class="m3-switch-row">
										<span>移动端隐藏</span>
										<Switch bind:checked={editorModel.value.hiddenOnMobile} label="移动端隐藏" icons />
									</div>
									<div class="m3-switch-row">
										<span>隐藏内置 About 菜单</span>
										<Switch bind:checked={editorModel.value.hideAboutMenu} label="隐藏内置 About 菜单" icons />
									</div>
									<label class="m3-field">
										<span class="m3-field__label">停靠位置</span>
										<select class="m3-select" bind:value={editorModel.value.position} onchange={() => (dirty = true)}>
											<option value="left">左下角（left）</option>
											<option value="right">右下角（right）</option>
										</select>
									</label>
									<label class="m3-field">
										<span class="m3-field__label">交互模式</span>
										<select class="m3-select" bind:value={editorModel.value.mode} onchange={() => (dirty = true)}>
											<option value="draggable">可拖拽（draggable）</option>
											<option value="fixed">固定位置（fixed）</option>
											<option value="static">静态展示（static）</option>
										</select>
									</label>
									<TextField
										type="number"
										label="画布宽度 (px)"
										bind:value={
											() => String(editorModel.value.width ?? 280),
											(v) => { editorModel.value.width = Number(v) || 280; dirty = true; }
										}
									/>
									<TextField
										type="number"
										label="画布高度 (px)"
										bind:value={
											() => String(editorModel.value.height ?? 250),
											(v) => { editorModel.value.height = Number(v) || 250; dirty = true; }
										}
									/>
								</div>

								<Divider />

								<div class="flex flex-wrap items-center justify-between gap-3">
									<div class="flex items-center gap-2 font-bold">
										<AccentBar size="small" />
										<span>已启用模型列表（{editorModel.value.models.length} 个）</span>
									</div>
									<Button
										variant={live2dUrlOpen ? "filled" : "tonal"}
										size="xsmall"
										icon="material-symbols:link-rounded"
										label="添加外链或自定义路径"
										onclick={() => (live2dUrlOpen = !live2dUrlOpen)}
										disabled={busy}
									/>
								</div>

								{#if live2dUrlOpen}
									<div class="m3-inline-url-bar">
										<div class="flex-1 min-w-[220px]">
											<TextField
												label="模型入口 JSON 地址"
												placeholder="/pio/models/NOIR/noir-v3.model3.json 或 https://.../model3.json"
												bind:value={live2dNewUrl}
											/>
										</div>
										<Button variant="filled" size="xsmall" icon="material-symbols:add-rounded" label="添加到列表" onclick={addLive2dModelUrl} />
										<IconButton label="关闭" onclick={() => (live2dUrlOpen = false)}><Icon icon="material-symbols:close-rounded" class="text-base" /></IconButton>
									</div>
								{/if}

								<div class="flex flex-col gap-2.5">
									{#each editorModel.value.models as modelPath, idx (`${idx}-${modelPath}`)}
										<div class="m3-subcard items-center">
											<div class="flex-1 min-w-0">
												<TextField
													label={idx === 0 ? "默认模型入口" : `备选模型 #${idx + 1}`}
													bind:value={editorModel.value.models[idx]}
													oninput={() => (dirty = true)}
												/>
											</div>
											<div class="flex items-center gap-1 shrink-0">
												<IconButton label="上移" onclick={() => moveLive2dModel(idx, -1)}><Icon icon="material-symbols:arrow-upward-rounded" /></IconButton>
												<IconButton label="下移" onclick={() => moveLive2dModel(idx, 1)}><Icon icon="material-symbols:arrow-downward-rounded" /></IconButton>
												<IconButton label="移除" onclick={() => { editorModel.value.models = editorModel.value.models.filter((_: string, i: number) => i !== idx); dirty = true; }}>
													<Icon icon="material-symbols:close-rounded" />
												</IconButton>
											</div>
										</div>
									{:else}
										<p class="text-sm text-[var(--on-surface-variant)] m-0">当前未启用任何模型，可从下方仓库模型库勾选或点击右上角添加模型路径。</p>
									{/each}
								</div>

								<Divider />

								<div class="flex flex-wrap items-center justify-between gap-3">
									<div class="flex items-center gap-2 font-bold">
										<AccentBar size="small" />
										<span>仓库模型库（<code>public/pio/models/</code>）</span>
									</div>
									<div class="flex flex-wrap items-center gap-2">
										<Button variant="filled" size="xsmall" icon="material-symbols:drive-folder-upload-rounded" label="上传模型文件夹" onclick={triggerLive2dFolderUpload} disabled={busy} />
										<Button variant="tonal" size="xsmall" icon="material-symbols:upload-file-outline-rounded" label="上传模型文件" onclick={() => uploadLive2dFilesToFolder()} disabled={busy} />
									</div>
								</div>

								<div class="max-w-md">
									<TextField
										label="自定义上传目录名（留空则沿用本地文件夹名）"
										placeholder="例如：NOIR 或 Haru"
										bind:value={live2dUploadFolder}
										disabled={busy}
									/>
								</div>

								<div class="flex flex-col gap-3">
									{#each live2dRepoGroups as group (group.folder)}
										<div class="m3-subcard flex-col">
											<div class="flex flex-wrap items-center justify-between gap-2 w-full">
												<div class="flex items-center gap-2 min-w-0">
													<Icon icon="material-symbols:folder-open-outline-rounded" class="text-xl text-[var(--primary)] shrink-0" />
													<strong class="text-sm text-[var(--on-surface)]">{group.folder}</strong>
													<span class="shirone-count-badge">{group.files.length} 个文件 · {(group.totalSize / 1024).toFixed(1)} KB</span>
												</div>
												<div class="flex items-center gap-1.5">
													<Button variant="tonal" size="xsmall" icon="material-symbols:upload-rounded" label="补充文件" onclick={() => uploadLive2dFilesToFolder(group.folder)} disabled={busy} />
													<Button variant="outlined" size="xsmall" icon="material-symbols:delete-outline-rounded" label="删除目录" onclick={() => deleteLive2dFolder(group.folder)} disabled={busy} />
												</div>
											</div>
											{#if group.entries.length > 0}
												<div class="flex flex-col gap-1.5 w-full">
													{#each group.entries as entry (entry)}
														{@const isActive = (editorModel.value.models || []).includes(entry)}
														<div class="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--surface-container)]">
															<code class="text-xs font-mono text-[var(--on-surface)] break-all">{entry}</code>
															<Button
																variant={isActive ? "filled" : "tonal"}
																size="xsmall"
																icon={isActive ? "material-symbols:check-rounded" : "material-symbols:add-rounded"}
																label={isActive ? "已启用" : "设为启用"}
																onclick={() => toggleLive2dModelActive(entry)}
															/>
														</div>
													{/each}
												</div>
											{:else}
												<p class="text-xs text-[var(--on-surface-variant)] m-0">该目录下暂未检测到 <code>.model3.json</code> / <code>.model.json</code> 入口文件。</p>
											{/if}
										</div>
									{:else}
										<p class="text-sm text-[var(--on-surface-variant)] m-0">仓库 <code>public/pio/models/</code> 下暂无模型，点击上方「上传模型文件夹」即可批量上传。</p>
									{/each}
								</div>

								<Divider />

								<div class="flex items-center gap-2 font-bold"><AccentBar size="small" /><span>交互台词与提示语</span></div>
								<div class="m3-form-grid">
									<TextField label="欢迎语（welcome）" bind:value={editorModel.value.dialog.welcome} oninput={() => (dirty = true)} />
									<TextField label="返回首页提示（home）" bind:value={editorModel.value.dialog.home} oninput={() => (dirty = true)} />
									<TextField label="关闭提示（close）" bind:value={editorModel.value.dialog.close} oninput={() => (dirty = true)} />
									<TextField type="url" label="关于链接（link）" bind:value={editorModel.value.dialog.link} oninput={() => (dirty = true)} />
									<label class="m3-field m3-span-full">
										<span class="m3-field__label">触摸随机台词（每行一条）</span>
										<textarea class="m3-textarea" rows="4" bind:value={editorModel.touchText} oninput={() => (dirty = true)}></textarea>
									</label>
									<label class="m3-field m3-span-full">
										<span class="m3-field__label">换装提示台词（每行一条）</span>
										<textarea class="m3-textarea" rows="2" bind:value={editorModel.skinText} oninput={() => (dirty = true)}></textarea>
									</label>
								</div>

							<!-- ========== ANNOUNCEMENT ========== -->
							{:else if editorKind === "announcement"}
								<div class="m3-form-grid">
									<TextField label="公告标题" bind:value={editorModel.value.title} oninput={() => (dirty = true)} />
									<label class="m3-field">
										<span class="m3-field__label">公告类型</span>
										<select class="m3-select" bind:value={editorModel.value.type} onchange={() => (dirty = true)}>
											<option value="info">info</option>
											<option value="success">success</option>
											<option value="warning">warning</option>
											<option value="error">error</option>
										</select>
									</label>
									<label class="m3-field m3-span-full">
										<span class="m3-field__label">公告正文</span>
										<textarea class="m3-textarea" rows="4" bind:value={editorModel.value.content} oninput={() => (dirty = true)}></textarea>
									</label>
									<div class="m3-switch-row">
										<span>允许访客关闭</span>
										<Switch bind:checked={editorModel.value.closable} label="允许访客关闭" icons />
									</div>
									<div class="m3-switch-row">
										<span>显示跳转链接</span>
										<Switch bind:checked={editorModel.value.link.enable} label="显示跳转链接" icons />
									</div>
									<TextField label="链接文字" bind:value={editorModel.value.link.text} oninput={() => (dirty = true)} />
									<TextField label="链接地址" bind:value={editorModel.value.link.url} oninput={() => (dirty = true)} />
								</div>

							<!-- ========== BANNER ========== -->
							{:else if editorKind === "banner"}
								<div class="flex flex-wrap items-center justify-between gap-3">
									<div class="flex items-center gap-2 font-bold"><AccentBar size="small" /><span>桌面端横幅（Desktop）</span></div>
									<div class="flex flex-wrap items-center gap-2">
										<Button variant="tonal" size="xsmall" icon="material-symbols:upload-rounded" label="本地上传" onclick={() => uploadBannerImage("desktop")} disabled={busy} />
										<Button variant={bannerUrlMode === "desktop" ? "filled" : "outlined"} size="xsmall" icon="material-symbols:link-rounded" label="URL 上传" onclick={() => { bannerUrlMode = bannerUrlMode === "desktop" ? null : "desktop"; bannerUrlInput = ""; }} disabled={busy} />
									</div>
								</div>
								{#if bannerUrlMode === "desktop"}
									<div class="m3-inline-url-bar">
										<div class="flex-1 min-w-[200px]">
											<TextField type="url" label="桌面端横幅图片 URL" placeholder="https://example.com/banner-desktop.jpg" bind:value={bannerUrlInput} />
										</div>
										<Button variant="filled" size="xsmall" icon="material-symbols:check-rounded" label="添加外链" onclick={() => addBannerUrlRef("desktop")} />
										<IconButton label="关闭" onclick={() => (bannerUrlMode = null)}><Icon icon="material-symbols:close-rounded" class="text-base" /></IconButton>
									</div>
								{/if}
								<div class="m3-media-grid">
									{#each editorModel.site.value.banner.src.desktop as src, i}
										<div class="m3-media-card">
											<img src={imgUrl(src)} alt="desktop banner" loading="lazy" />
											<div class="m3-media-foot">
												<span class="truncate text-xs font-mono">{fileName(src)}</span>
												<IconButton label="移除" onclick={() => removeBannerRef("desktop", i)}>
													<Icon icon="material-symbols:close-rounded" class="text-base" />
												</IconButton>
											</div>
										</div>
									{/each}
								</div>

								<div class="flex flex-wrap items-center justify-between gap-3 mt-2">
									<div class="flex items-center gap-2 font-bold"><AccentBar size="small" /><span>移动端横幅（Mobile）</span></div>
									<div class="flex flex-wrap items-center gap-2">
										<Button variant="tonal" size="xsmall" icon="material-symbols:upload-rounded" label="本地上传" onclick={() => uploadBannerImage("mobile")} disabled={busy} />
										<Button variant={bannerUrlMode === "mobile" ? "filled" : "outlined"} size="xsmall" icon="material-symbols:link-rounded" label="URL 上传" onclick={() => { bannerUrlMode = bannerUrlMode === "mobile" ? null : "mobile"; bannerUrlInput = ""; }} disabled={busy} />
									</div>
								</div>
								{#if bannerUrlMode === "mobile"}
									<div class="m3-inline-url-bar">
										<div class="flex-1 min-w-[200px]">
											<TextField type="url" label="移动端横幅图片 URL" placeholder="https://example.com/banner-mobile.jpg" bind:value={bannerUrlInput} />
										</div>
										<Button variant="filled" size="xsmall" icon="material-symbols:check-rounded" label="添加外链" onclick={() => addBannerUrlRef("mobile")} />
										<IconButton label="关闭" onclick={() => (bannerUrlMode = null)}><Icon icon="material-symbols:close-rounded" class="text-base" /></IconButton>
									</div>
								{/if}
								<div class="m3-media-grid">
									{#each editorModel.site.value.banner.src.mobile as src, i}
										<div class="m3-media-card">
											<img src={imgUrl(src)} alt="mobile banner" loading="lazy" />
											<div class="m3-media-foot">
												<span class="truncate text-xs font-mono">{fileName(src)}</span>
												<IconButton label="移除" onclick={() => removeBannerRef("mobile", i)}>
													<Icon icon="material-symbols:close-rounded" class="text-base" />
												</IconButton>
											</div>
										</div>
									{/each}
								</div>

								<Divider />
								<div class="m3-form-grid">
									<TextField label="首页主标题" bind:value={editorModel.site.value.banner.homeText.title} oninput={() => (dirty = true)} />
									<TextField label="首页副标题（逗号分隔）" bind:value={editorModel.subtitleText} oninput={() => (dirty = true)} />
									<div class="m3-switch-row">
										<span>启用横幅轮播</span>
										<Switch bind:checked={editorModel.site.value.banner.carousel.enable} label="启用横幅轮播" icons />
									</div>
									<div class="m3-switch-row">
										<span>启用水波纹</span>
										<Switch bind:checked={editorModel.site.value.banner.waves.enable} label="启用水波纹" icons />
									</div>
								</div>

							<!-- ========== MUSIC ========== -->
							{:else if editorKind === "music"}
								<div class="m3-form-grid">
									<div class="m3-switch-row">
										<span>启用音乐播放器</span>
										<Switch bind:checked={editorModel.config.value.enable} label="启用音乐播放器" icons />
									</div>
									<label class="m3-field">
										<span class="m3-field__label">曲库模式（provider）</span>
										<select class="m3-select" bind:value={editorModel.config.value.provider} onchange={() => (dirty = true)}>
											<option value="local">local（本地曲库）</option>
											<option value="meting">meting（云端歌单）</option>
											<option value="mixed">mixed（本地 + 云端混合）</option>
										</select>
									</label>
									<TextField label="Meting 歌单 ID" bind:value={editorModel.config.value.meting.id} oninput={() => (dirty = true)} />
									<label class="m3-field">
										<span class="m3-field__label">默认播放模式</span>
										<select class="m3-select" bind:value={editorModel.config.value.defaultMode} onchange={() => (dirty = true)}>
											<option value="sequence">sequence（顺序）</option>
											<option value="random">random（随机）</option>
											<option value="single">single（单曲循环）</option>
										</select>
									</label>
								</div>
								<Divider />
								<div class="flex items-center justify-between">
									<div class="flex items-center gap-2 font-bold"><AccentBar size="small" /><span>本地歌曲列表</span></div>
									<Button variant="tonal" size="xsmall" icon="material-symbols:add-rounded" label="添加歌曲" onclick={() => addArrayRow("playlist")} />
								</div>
								<div class="flex flex-col gap-3">
									{#each editorModel.rows as row, idx}
										<div class="m3-subcard">
											<div class="m3-form-grid flex-1">
												{#each arraySchemas.playlist as [key, label, type]}
													{#if type === "image"}
														<ImageField
															class="m3-span-full"
															{label}
															bind:value={row[key]}
															resolvePreview={imgUrl}
															onUploadFiles={(list) => uploadImagesToRepo(list, "music")}
															onNotify={notify}
															onChange={() => (dirty = true)}
															disabled={busy}
														/>
													{:else}
														<TextField type={type === "number" ? "number" : "text"} {label} bind:value={row[key]} oninput={() => (dirty = true)} />
													{/if}
												{/each}
											</div>
											<IconButton label="移除" onclick={() => removeArrayRow(idx)}><Icon icon="material-symbols:close-rounded" /></IconButton>
										</div>
									{/each}
								</div>

							<!-- ========== NAVBAR (VISUAL EDITOR -> shirones/settings/nav-bar.json) ========== -->
							{:else if editorKind === "navbar"}
								<NavBarEditor
									bind:links={editorModel.settings.links}
									siteTitle={editorModel.siteTitle}
									featureFlags={editorModel.featureFlags}
									onChange={() => (dirty = true)}
									onJumpSiteSettings={() => openOtherSection("site")}
								/>

							<!-- ========== SIDEBAR (VISUAL LAYOUT EDITOR -> shirones/config/sidebarConfig.ts) ========== -->
							{:else if editorKind === "sidebar"}
								<SidebarLayoutEditor
									bind:config={editorModel.value}
									onChange={() => (dirty = true)}
									onJumpNavBar={() => openOtherSection("navbar")}
								/>

							<!-- ========== SPECIAL FEATURES (5 INDEPENDENT GROUPS) ========== -->
							{:else if editorKind === "features"}
								<SpecialFeaturesEditor
									bind:model={editorModel}
									{busy}
									savingGroup={savingFeatureGroup}
									{demo}
									onMarkDirty={markFeatureDirty}
									onSaveGroup={saveFeatureGroup}
									onReloadGroup={reloadFeatureGroup}
									onNotify={notify}
								/>

							<!-- ========== MANAGED SETTINGS (article / license / comment / fab / games / compass) ========== -->
							{:else if editorKind === "managed" && isManagedSettingSection(editorModel.id)}
								{#if editorModel.id === "games" || editorModel.id === "compass"}
									<div class="m3-info-banner">
										<Icon icon="material-symbols:info-outline-rounded" class="text-lg text-[var(--primary)] shrink-0 mt-0.5" />
										<div class="text-xs leading-relaxed text-[var(--on-surface-variant)] flex flex-wrap items-center gap-1.5">
											<span>页面显示总开关仍在「网站信息」的特色页面开关中管理，此处仅编辑数据内容，互不覆盖。</span>
											<button type="button" class="m3-inline-link" onclick={() => openOtherSection("site")}>前往网站信息</button>
										</div>
									</div>
								{/if}
								{#key editorModel}
									<ManagedSettingsEditor section={editorModel.id} bind:value={editorModel.value} onChange={() => (dirty = true)} disabled={busy} />
								{/key}

							<!-- ========== ARRAY SECTIONS (PROJECTS WITH REAL SHIRONE ProjectCard + FRIENDS / SKILLS / TIMELINE / DEVICES) ========== -->
							{:else if editorKind === "array" || editorKind === "devices"}
								{@const schemaKey = editorKind === "devices" ? "devices" : editorModel.id}
								{@const schema = arraySchemas[schemaKey]}

								{#if schemaKey === "projects"}
									<div class="flex flex-col gap-4">
										<div class="flex flex-wrap items-center justify-between gap-3">
											<div class="flex items-center gap-2 font-bold">
												<AccentBar size="small" />
												<span>Shirone 原生项目卡片实时预览</span>
											</div>
											<div class="max-w-lg">
												<SegmentedButton label="项目分类筛选" options={projectFilterOptions} bind:value={projectFilter} />
											</div>
										</div>
										<div class="shirone-projects-grid">
											{#each editorModel.rows as row, idx (idx)}
												{#if effectiveProjectFilter === "all" || (row.category || "other") === effectiveProjectFilter}
													<div class="flex flex-col gap-2">
														<ProjectCard project={toShironeProject(row, idx)} delay={0} />
														<div class="flex justify-end">
															<Button variant="tonal" size="xsmall" icon="material-symbols:edit-outline-rounded" label="定位编辑此项目 ↓" onclick={() => scrollToProjectRow(idx)} />
														</div>
													</div>
												{/if}
											{/each}
										</div>
									</div>
									<Divider />
								{/if}

								<div class="flex items-center justify-between">
									<div class="flex items-center gap-2 font-bold"><AccentBar size="small" /><span>条目编辑（{editorModel.rows.length} 项）</span></div>
									<Button variant="tonal" size="xsmall" icon="material-symbols:add-rounded" label="添加条目" onclick={() => addArrayRow(schemaKey)} />
								</div>

								<div class="flex flex-col gap-3">
									{#each editorModel.rows as row, idx (idx)}
										<div id={`array-row-${idx}`} class="m3-subcard" class:highlighted={highlightedProjectIdx === idx}>
											<div class="m3-form-grid flex-1">
												{#each schema as [key, label, type, choices]}
													{#if type === "boolean"}
														<div class="m3-switch-row">
															<span>{label}</span>
															<Switch bind:checked={row[key]} {label} icons />
														</div>
													{:else if type === "textarea"}
														<label class="m3-field m3-span-full">
															<span class="m3-field__label">{label}</span>
															<textarea class="m3-textarea" rows="3" bind:value={row[key]} oninput={() => (dirty = true)}></textarea>
														</label>
													{:else if type === "select"}
														<label class="m3-field">
															<span class="m3-field__label">{label}</span>
															<select class="m3-select" bind:value={row[key]} onchange={() => (dirty = true)}>
																{#each choices || [] as ch}
																	<option value={ch}>{ch}</option>
																{/each}
															</select>
														</label>
													{:else if type === "image"}
														<ImageField
															class="m3-span-full"
															{label}
															bind:value={row[key]}
															resolvePreview={imgUrl}
															onUploadFiles={(list) => uploadImagesToRepo(list, schemaKey)}
															onNotify={notify}
															onChange={() => (dirty = true)}
															disabled={busy}
														/>
													{:else if type === "list"}
														<TextField {label} bind:value={row[`__list_${key}`]} oninput={() => (dirty = true)} />
													{:else}
														<TextField type={["date", "number", "url", "color"].includes(type) ? type : "text"} {label} bind:value={row[key]} oninput={() => (dirty = true)} />
													{/if}
												{/each}
											</div>
											<IconButton label="移除此条目" onclick={() => removeArrayRow(idx)}>
												<Icon icon="material-symbols:close-rounded" />
											</IconButton>
										</div>
									{/each}
								</div>
							{/if}
						</form>
					{/if}
				</Card>
			</section>
		</div>
	{/if}

	<!-- Workspace Repo Status Bar -->
	<div class="mt-4 flex flex-wrap items-center justify-between gap-2 px-2 text-xs text-[var(--on-surface-variant)]">
		<span class="inline-flex items-center gap-2">
			<span class="w-2 h-2 rounded-full bg-[var(--tertiary)]"></span>
			<code class="font-mono">{repo ? `${repo.owner}/${repo.repo} · ${repo.branch}` : "正在连接仓库…"}</code>
		</span>
		<div class="flex items-center gap-3">
			<span>{demo ? "本地演示 / 不连接 GitHub" : `已连接 GitHub / ${repo?.branch || "main"}`}</span>
			<button type="button" class="underline hover:text-[var(--primary)] cursor-pointer bg-transparent border-0 text-inherit" onclick={handleLogout}>退出登录</button>
		</div>
	</div>
{/if}

<style>
.admin-login-wrap {
	display: grid;
	place-items: center;
	padding: 2rem 0 3rem;
}
:global(.admin-login-card) {
	width: min(26rem, 100%);
}
.m3-modal-backdrop {
	position: fixed;
	inset: 0;
	z-index: 120;
	display: grid;
	place-items: center;
	padding: 1rem;
	background: rgba(0, 0, 0, 0.45);
	backdrop-filter: blur(6px);
}
:global(.m3-modal-card) {
	width: min(26rem, 100%);
	box-shadow: var(--m3e-elevation-4);
}
.demo-chip {
	display: inline-flex;
	align-items: center;
	padding: 0.15rem 0.6rem;
	border-radius: var(--shape-corner-full);
	background: var(--primary-container);
	color: var(--on-primary-container);
	font-size: 0.75rem;
	font-weight: 700;
}

/* Authentic 3-column Shirone Dashboard Grid */
.shirone-dashboard-grid {
	display: grid;
	grid-template-columns: var(--sidebar-width, 17.5rem) minmax(0, 1fr) var(--sidebar-width, 17.5rem);
	gap: 1rem;
	align-items: start;
}
.shirone-col {
	display: flex;
	flex-direction: column;
	gap: 1rem;
	min-width: 0;
}
.profile-cover-btn {
	display: block;
	width: 100%;
	padding: 0;
	border: 0;
	background: transparent;
	border-radius: var(--shape-corner-m);
	overflow: hidden;
	cursor: pointer;
}

/* Shirone CategoryBar Pills */
.shirone-bar-chip {
	display: inline-flex;
	align-items: center;
	gap: 0.45rem;
	height: 2rem;
	padding: 0 0.8rem;
	border: 0;
	border-radius: var(--shape-corner-full);
	background: var(--btn-regular-bg);
	color: var(--btn-content);
	font: var(--m3e-type-label-large);
	white-space: nowrap;
	flex-shrink: 0;
	cursor: pointer;
	transition: background-color var(--m3e-duration-short), color var(--m3e-duration-short);
}
.shirone-bar-chip:hover {
	background: var(--btn-regular-bg-hover);
}
.shirone-bar-chip--selected {
	background: var(--primary);
	color: var(--on-primary);
}
.shirone-bar-count {
	font-size: 0.7rem;
	font-weight: 700;
	padding: 0.05rem 0.38rem;
	border-radius: 0.375rem;
	background: var(--btn-regular-bg-active);
}

/* Authentic Shirone PostCard */
.shirone-post-card {
	display: flex;
	align-items: stretch;
	justify-content: space-between;
	gap: 1.25rem;
	width: 100%;
}
.shirone-post-card__main {
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
	gap: 0.65rem;
}
.shirone-post-card__title {
	margin: 0;
	font-size: 1.35rem;
	font-weight: 700;
	color: var(--on-surface);
	line-height: 1.3;
}
.shirone-meta-icon {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 1.65rem;
	height: 1.65rem;
	border-radius: var(--shape-corner-s);
	background: var(--btn-regular-bg);
	color: var(--primary);
	font-size: 1rem;
}
.shirone-tag-badge {
	display: inline-flex;
	align-items: center;
	height: 1.6rem;
	padding: 0 0.6rem;
	border-radius: var(--shape-corner-full);
	background: var(--btn-regular-bg);
	color: var(--btn-content);
	font-size: 0.75rem;
}
.shirone-post-card__cover {
	width: 28%;
	min-width: 10.5rem;
	max-width: 13.5rem;
	border-radius: var(--shape-corner-m);
	overflow: hidden;
	flex-shrink: 0;
}
.shirone-post-card__cover img {
	width: 100%;
	height: 100%;
	object-fit: cover;
}
.shirone-post-card__enter {
	display: grid;
	place-items: center;
	width: 3rem;
	border-radius: var(--shape-corner-m);
	background: var(--btn-regular-bg);
	color: var(--primary);
	flex-shrink: 0;
}

/* Sidebar Widgets */
.shirone-tonal-pill {
	display: inline-flex;
	align-items: center;
	height: 1.9rem;
	padding: 0 0.75rem;
	border: 0;
	border-radius: var(--shape-corner-full);
	background: var(--btn-regular-bg);
	color: var(--btn-content);
	font-size: 0.8rem;
	cursor: pointer;
}
.shirone-stat-row,
.shirone-cat-link {
	display: flex;
	align-items: center;
	justify-content: space-between;
	width: 100%;
	padding: 0.5rem 0.6rem;
	border: 0;
	border-radius: var(--shape-corner-m);
	background: transparent;
	color: var(--on-surface);
	font-size: 0.875rem;
	cursor: pointer;
	text-align: left;
}

.status-pill {
	display: inline-flex;
	align-items: center;
	padding: 0.12rem 0.55rem;
	border-radius: var(--shape-corner-full);
	font-size: 0.72rem;
	font-weight: 700;
	white-space: nowrap;
}
.status-pill[data-status="published"] {
	background: var(--tertiary-container);
	color: var(--on-tertiary-container);
}
.status-pill[data-status="draft"] {
	background: var(--secondary-container);
	color: var(--on-secondary-container);
}
.status-pill[data-status="error"] {
	background: var(--error-container);
	color: var(--on-error-container);
}
.status-pill[data-status="muted"] {
	background: var(--surface-container-high);
	color: var(--on-surface-variant);
}

/* 2-Column Workspace */
.shirone-workspace-grid {
	display: grid;
	grid-template-columns: var(--sidebar-width, 17.5rem) minmax(0, 1fr);
	gap: 1rem;
	align-items: start;
}
.shirone-catalog-col {
	position: sticky;
	top: 5rem;
	min-width: 0;
}
.shirone-editor-col {
	min-width: 0;
}
.shirone-catalog-list {
	display: flex;
	flex-direction: column;
	gap: 0.25rem;
	max-height: calc(100vh - 15rem);
	overflow-y: auto;
}
.shirone-side-item {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
	width: 100%;
	padding: 0.6rem 0.75rem;
	border: 0;
	border-radius: var(--shape-corner-m);
	background: transparent;
	color: var(--on-surface);
	text-align: left;
	cursor: pointer;
}
.shirone-side-item.active {
	background: var(--secondary-container);
	color: var(--on-secondary-container);
}
.shirone-count-badge {
	padding: 0.1rem 0.45rem;
	border-radius: var(--shape-corner-s);
	background: var(--surface-container-high);
	color: var(--on-surface-variant);
	font-size: 0.72rem;
	font-weight: 700;
}

/* M3E Form Controls */
.m3-form-grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 0.9rem;
}
.m3-span-full {
	grid-column: 1 / -1;
}
.m3-field {
	display: flex;
	flex-direction: column;
	gap: 0.4rem;
	min-width: 0;
}
.m3-field__label {
	font: var(--m3e-type-label-large);
	color: var(--on-surface-variant);
}
.m3-textarea,
.m3-select {
	width: 100%;
	padding: 0.7rem 0.9rem;
	border-radius: var(--shape-corner-m);
	border: 1px solid var(--outline-variant);
	background: var(--field-filled-bg);
	color: var(--on-surface);
	font: var(--m3e-type-body-large);
	resize: vertical;
}
.m3-textarea:focus,
.m3-select:focus {
	outline: 2px solid var(--primary);
	outline-offset: 1px;
}
.m3-textarea--code {
	font-family: var(--m3e-font-mono-family, var(--font-mono));
	font-size: 0.875rem;
	line-height: 1.65;
	background: var(--codeblock-bg);
}
.m3-switch-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.75rem;
	padding: 0.55rem 0.9rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface-container-low);
	font: var(--m3e-type-label-large);
	color: var(--on-surface);
}
.m3-subcard {
	display: flex;
	align-items: flex-start;
	gap: 0.75rem;
	padding: 1rem;
	border-radius: var(--shape-corner-l);
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
}
.m3-subcard.highlighted {
	border-color: var(--primary);
	box-shadow: 0 0 0 2px var(--primary-container);
}
.m3-advanced {
	padding: 0.85rem 1rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface-container-low);
	border: 1px dashed var(--outline-variant);
}
.m3-advanced summary {
	cursor: pointer;
	font: var(--m3e-type-label-large);
	color: var(--on-surface-variant);
}

/* Projects & Media Grids */
.shirone-projects-grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 1rem;
	align-items: start;
}
.m3-media-grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(11rem, 1fr));
	gap: 0.85rem;
}
.m3-media-card {
	border-radius: var(--shape-corner-m);
	overflow: hidden;
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
}
.m3-media-card img {
	width: 100%;
	aspect-ratio: 16 / 10;
	object-fit: cover;
}
.m3-media-foot {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.4rem;
	padding: 0.35rem 0.5rem 0.35rem 0.7rem;
}
.mobile-back-btn {
	display: none;
	align-items: center;
	gap: 0.35rem;
	border: 0;
	background: var(--btn-regular-bg);
	color: var(--btn-content);
	border-radius: var(--shape-corner-full);
	padding: 0.3rem 0.8rem;
	font-size: 0.8rem;
	cursor: pointer;
}

.m3-inline-url-bar {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.625rem;
	padding: 0.75rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface-container-low);
	border: 1px dashed var(--outline-variant);
}
.m3-info-banner {
	display: flex;
	align-items: flex-start;
	gap: 0.65rem;
	padding: 0.75rem 0.9rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
}
.m3-inline-link {
	border: 0;
	padding: 0;
	background: transparent;
	color: var(--primary);
	font-weight: 700;
	text-decoration: underline;
	cursor: pointer;
}
.m3-field-hint {
	font-size: 0.75rem;
	line-height: 1.45;
	color: var(--on-surface-variant);
}
.m3-switch-desc {
	font-size: 0.75rem;
	font-weight: 400;
	line-height: 1.45;
	color: var(--on-surface-variant);
	margin-top: 0.15rem;
}
.profile-link-icon-preview {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 2rem;
	height: 2rem;
	border-radius: var(--shape-corner-s);
	background: var(--primary-container);
	color: var(--on-primary-container);
	flex-shrink: 0;
}
.profile-icon-preset-grid {
	display: flex;
	flex-wrap: wrap;
	gap: 0.45rem;
	padding: 0.65rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface-container);
	border: 1px solid var(--outline-variant);
}
.profile-icon-preset {
	display: inline-flex;
	align-items: center;
	gap: 0.35rem;
	padding: 0.32rem 0.65rem;
	border-radius: var(--shape-corner-full);
	border: 1px solid var(--outline-variant);
	background: var(--surface-container-low);
	color: var(--on-surface);
	font-size: 0.78rem;
	cursor: pointer;
	transition: background-color 150ms ease, border-color 150ms ease;
}
.profile-icon-preset:hover,
.profile-icon-preset.active {
	border-color: var(--primary);
	background: var(--primary-container);
	color: var(--on-primary-container);
}

@media (max-width: 1279px) {
	.shirone-dashboard-grid {
		grid-template-columns: var(--sidebar-width, 17.5rem) minmax(0, 1fr);
	}
	.shirone-col--right {
		grid-column: 1 / -1;
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
}
@media (max-width: 1024px) {
	.shirone-workspace-grid {
		grid-template-columns: 1fr;
	}
	.shirone-catalog-col {
		position: static;
	}
	.shirone-workspace-grid.has-editor .shirone-catalog-col {
		display: none;
	}
	.shirone-workspace-grid:not(.has-editor) .shirone-editor-col {
		display: none;
	}
	.mobile-back-btn {
		display: inline-flex;
	}
	.shirone-col--right {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
}
@media (max-width: 768px) {
	.shirone-dashboard-grid,
	.shirone-col--right,
	.shirone-projects-grid,
	.m3-form-grid {
		grid-template-columns: 1fr;
	}
	.shirone-col--center { order: 1; }
	.shirone-col--left { order: 2; }
	.shirone-col--right { order: 3; }
	.shirone-post-card { flex-direction: column; }
	.shirone-post-card__cover { width: 100%; max-width: none; aspect-ratio: 16 / 9; }
	.shirone-post-card__enter { display: none; }
}
</style>
