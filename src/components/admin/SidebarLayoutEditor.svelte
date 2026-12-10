<script lang="ts">
import Button from "@components/atoms/action/Button.svelte";
import IconButton from "@components/atoms/action/IconButton.svelte";
import AccentBar from "@components/atoms/display/AccentBar.svelte";
import Divider from "@components/atoms/display/Divider.svelte";
import SegmentedButton from "@components/atoms/selection/SegmentedButton.svelte";
import Switch from "@components/atoms/selection/Switch.svelte";
import Icon from "@iconify/svelte";
import { onDestroy } from "svelte";

export interface SidebarWidgetItem {
	type: string;
	enable: boolean;
	slot: "top" | "sticky";
	column?: "primary" | "secondary";
	pages?: string[];
	collapseAfter?: number;
	startOfWeek?: "mon" | "sun";
}

export interface SidebarConfigValue {
	enable: boolean;
	arrangement: "single" | "dual";
	side: "left" | "right";
	components: SidebarWidgetItem[];
}

let {
	config = $bindable<SidebarConfigValue>({
		enable: true,
		arrangement: "dual",
		side: "left",
		components: [],
	}),
	onChange = () => {},
	onJumpNavBar = () => {},
}: {
	config: SidebarConfigValue;
	onChange?: () => void;
	onJumpNavBar?: () => void;
} = $props();

interface WidgetMeta {
	type: string;
	label: string;
	icon: string;
	desc: string;
	defaultSlot: "top" | "sticky";
	defaultColumn: "primary" | "secondary";
	hasCollapseAfter?: boolean;
	hasStartOfWeek?: boolean;
}

const WIDGET_CATALOG: WidgetMeta[] = [
	{
		type: "profile",
		label: "个人资料卡",
		icon: "material-symbols:person-outline-rounded",
		desc: "头像、昵称、个性签名与社交图标",
		defaultSlot: "top",
		defaultColumn: "primary",
	},
	{
		type: "music",
		label: "音乐播放器",
		icon: "material-symbols:music-note-rounded",
		desc: "常驻侧栏播放器与播放列表",
		defaultSlot: "top",
		defaultColumn: "primary",
	},
	{
		type: "announcement",
		label: "公告栏",
		icon: "material-symbols:campaign-outline-rounded",
		desc: "侧栏站点公告与跳转按钮",
		defaultSlot: "top",
		defaultColumn: "primary",
	},
	{
		type: "categories",
		label: "文章分类",
		icon: "material-symbols:folder-outline-rounded",
		desc: "展示文章分类列表及文章数",
		defaultSlot: "sticky",
		defaultColumn: "primary",
		hasCollapseAfter: true,
	},
	{
		type: "series",
		label: "专栏系列",
		icon: "material-symbols:auto-stories-outline-rounded",
		desc: "展示专题合集与系列文章",
		defaultSlot: "sticky",
		defaultColumn: "primary",
		hasCollapseAfter: true,
	},
	{
		type: "tags",
		label: "文章标签",
		icon: "material-symbols:tag-rounded",
		desc: "热门标签云快捷筛选",
		defaultSlot: "sticky",
		defaultColumn: "primary",
		hasCollapseAfter: true,
	},
	{
		type: "stats",
		label: "站点统计",
		icon: "material-symbols:bar-chart-rounded",
		desc: "文章、动态、字数与运行天数汇总",
		defaultSlot: "top",
		defaultColumn: "secondary",
	},
	{
		type: "calendar",
		label: "月度日历",
		icon: "material-symbols:calendar-month-outline-rounded",
		desc: "月度文章日历，支持点击日期与一键回到今天",
		defaultSlot: "top",
		defaultColumn: "secondary",
		hasStartOfWeek: true,
	},
	{
		type: "toc",
		label: "文章目录",
		icon: "material-symbols:toc-rounded",
		desc: "文章详情页滚动高亮目录（建议仅文章页启用）",
		defaultSlot: "sticky",
		defaultColumn: "secondary",
	},
];

const WIDGET_MAP = Object.fromEntries(WIDGET_CATALOG.map((w) => [w.type, w])) as Record<string, WidgetMeta>;

const PAGE_CHOICES: Array<{ value: string; label: string }> = [
	{ value: "home", label: "首页" },
	{ value: "post", label: "文章页" },
	{ value: "archive", label: "归档" },
	{ value: "friends", label: "友链" },
	{ value: "moments", label: "动态" },
	{ value: "anime", label: "番剧" },
	{ value: "compass", label: "探索" },
	{ value: "albums", label: "相册" },
	{ value: "devices", label: "设备" },
	{ value: "projects", label: "项目" },
	{ value: "skills", label: "技能" },
	{ value: "timeline", label: "时间线" },
	{ value: "games", label: "游戏" },
	{ value: "about", label: "关于" },
	{ value: "categories", label: "分类页" },
	{ value: "tags", label: "标签页" },
	{ value: "series", label: "专栏页" },
];

const COMMON_PAGES = [
	"home",
	"archive",
	"friends",
	"moments",
	"anime",
	"compass",
	"skills",
	"projects",
	"devices",
	"games",
	"timeline",
	"albums",
	"about",
	"post",
];

let previewPage = $state<string>("home");
let expandedTypes = $state<Record<string, boolean>>({});

// Ensure all 9 known widgets exist in config.components so users can toggle any of them on/off easily
$effect(() => {
	if (!Array.isArray(config.components)) {
		config.components = [];
	}
	const existing = new Set(config.components.map((c) => c.type));
	const missing = WIDGET_CATALOG.filter((w) => !existing.has(w.type));
	if (missing.length > 0) {
		config.components = [
			...config.components,
			...missing.map((m) => ({
				type: m.type,
				enable: false,
				slot: m.defaultSlot,
				...(m.defaultColumn === "secondary" ? { column: "secondary" as const } : {}),
				...(m.type === "toc" ? { pages: ["post"] } : {}),
				...(m.hasCollapseAfter ? { collapseAfter: 5 } : {}),
			})),
		];
	}
});

// Smooth sequential shift-reorder within a column
interface DragRect {
	type: string;
	top: number;
	height: number;
	centerY: number;
}

interface DragState {
	col: "primary" | "secondary";
	activeType: string;
	fromIdx: number;
	targetIdx: number;
	pointerId: number;
	startY: number;
	offsetY: number;
	gap: number;
	rects: DragRect[];
}

let dragState = $state<DragState | null>(null);

function markDirty() {
	config = { ...config, components: [...config.components] };
	onChange();
}

function getColumnOf(comp: SidebarWidgetItem): "primary" | "secondary" {
	if (config.arrangement !== "dual") return "primary";
	return comp.column === "secondary" ? "secondary" : "primary";
}

function isVisibleOnPage(comp: SidebarWidgetItem, page: string): boolean {
	if (!comp.enable) return false;
	if (!comp.pages || comp.pages.length === 0) return true;
	return comp.pages.includes(page);
}

const primaryItems = $derived(
	config.components.filter((c) => c.enable && getColumnOf(c) === "primary"),
);
const secondaryItems = $derived(
	config.arrangement === "dual"
		? config.components.filter((c) => c.enable && getColumnOf(c) === "secondary")
		: [],
);
const hiddenItems = $derived(config.components.filter((c) => !c.enable));

const leftPreviewItems = $derived.by(() => {
	if (!config.enable) return [];
	const list = config.side === "left" ? primaryItems : secondaryItems;
	return list.filter((c) => isVisibleOnPage(c, previewPage));
});

const rightPreviewItems = $derived.by(() => {
	if (!config.enable) return [];
	const list = config.side === "left" ? secondaryItems : primaryItems;
	return list.filter((c) => isVisibleOnPage(c, previewPage));
});

function reorderWithinColumn(col: "primary" | "secondary", fromIdx: number, targetIdx: number) {
	if (fromIdx === targetIdx) return;
	const colSlots: number[] = [];
	const colItems: SidebarWidgetItem[] = [];
	config.components.forEach((comp, idx) => {
		if (comp.enable && getColumnOf(comp) === col) {
			colSlots.push(idx);
			colItems.push(comp);
		}
	});
	if (
		fromIdx < 0 ||
		targetIdx < 0 ||
		fromIdx >= colItems.length ||
		targetIdx >= colItems.length
	) {
		return;
	}
	const reordered = [...colItems];
	const [moved] = reordered.splice(fromIdx, 1);
	reordered.splice(targetIdx, 0, moved);
	const next = [...config.components];
	colSlots.forEach((slotIdx, i) => {
		next[slotIdx] = reordered[i];
	});
	config.components = next;
	markDirty();
}

function moveInColumn(col: "primary" | "secondary", type: string, delta: number) {
	const colList = col === "primary" ? primaryItems : secondaryItems;
	const pos = colList.findIndex((c) => c.type === type);
	const targetPos = pos + delta;
	if (pos < 0 || targetPos < 0 || targetPos >= colList.length) return;
	reorderWithinColumn(col, pos, targetPos);
}

function startDrag(event: PointerEvent, col: "primary" | "secondary", activeType: string) {
	if (event.button !== 0 && event.pointerType === "mouse") return;
	const handle = event.currentTarget as HTMLElement | null;
	const container = handle?.closest<HTMLElement>(`[data-sb-col='${col}']`);
	if (!container) return;
	const els = Array.from(container.querySelectorAll<HTMLElement>(":scope > [data-sb-type]"));
	const rects: DragRect[] = els.map((el) => {
		const r = el.getBoundingClientRect();
		return {
			type: el.dataset.sbType || "",
			top: r.top,
			height: r.height,
			centerY: r.top + r.height / 2,
		};
	});
	const fromIdx = rects.findIndex((r) => r.type === activeType);
	if (fromIdx < 0 || rects.length < 2) return;
	const gap = Math.max(0, rects[1].top - (rects[0].top + rects[0].height));
	event.preventDefault();
	dragState = {
		col,
		activeType,
		fromIdx,
		targetIdx: fromIdx,
		pointerId: event.pointerId,
		startY: event.clientY,
		offsetY: 0,
		gap,
		rects,
	};
	document.body.style.userSelect = "none";
	document.body.style.cursor = "grabbing";
	window.addEventListener("pointermove", onDragMove, { passive: false });
	window.addEventListener("pointerup", endDrag);
	window.addEventListener("pointercancel", endDrag);
}

function onDragMove(event: PointerEvent) {
	if (!dragState || event.pointerId !== dragState.pointerId) return;
	event.preventDefault();
	const current = dragState;
	const { rects, fromIdx } = current;
	const first = rects[0];
	const last = rects[rects.length - 1];
	const origin = rects[fromIdx];

	const rawOffset = event.clientY - current.startY;
	const minOffset = first.top - origin.top - 10;
	const maxOffset = last.top + last.height - (origin.top + origin.height) + 10;
	const offsetY = Math.max(minOffset, Math.min(maxOffset, rawOffset));

	const dragTop = origin.top + offsetY;
	const dragBottom = dragTop + origin.height;
	let nextTarget = fromIdx;
	if (offsetY > 0) {
		for (let i = fromIdx + 1; i < rects.length; i++) {
			const threshold = rects[i].centerY + (i <= current.targetIdx ? -6 : 6);
			if (dragBottom > threshold) nextTarget = i;
		}
	} else if (offsetY < 0) {
		for (let i = fromIdx - 1; i >= 0; i--) {
			const threshold = rects[i].centerY + (i >= current.targetIdx ? 6 : -6);
			if (dragTop < threshold) nextTarget = i;
		}
	}

	dragState = { ...current, offsetY, targetIdx: nextTarget };
}

function endDrag(event?: PointerEvent) {
	if (event && (!dragState || event.pointerId !== dragState.pointerId)) return;
	if (!dragState) return;
	const finished = dragState;
	dragState = null;
	document.body.style.userSelect = "";
	document.body.style.cursor = "";
	window.removeEventListener("pointermove", onDragMove);
	window.removeEventListener("pointerup", endDrag);
	window.removeEventListener("pointercancel", endDrag);
	if (finished.targetIdx !== finished.fromIdx) {
		reorderWithinColumn(finished.col, finished.fromIdx, finished.targetIdx);
	}
}

function isShiftedIndex(fromIdx: number, targetIdx: number, idx: number): boolean {
	if (targetIdx > fromIdx) return idx > fromIdx && idx <= targetIdx;
	if (targetIdx < fromIdx) return idx >= targetIdx && idx < fromIdx;
	return false;
}

function getSbDragStyle(col: "primary" | "secondary", idx: number): string | undefined {
	if (!dragState || dragState.col !== col) return undefined;
	const { fromIdx, targetIdx, offsetY, rects, gap } = dragState;
	if (idx === fromIdx) {
		return `transform: translate3d(0, ${offsetY}px, 0) scale(1.012);`;
	}
	const shiftStep = rects[fromIdx].height + gap;
	if (targetIdx > fromIdx && idx > fromIdx && idx <= targetIdx) {
		return `transform: translate3d(0, ${-shiftStep}px, 0);`;
	}
	if (targetIdx < fromIdx && idx >= targetIdx && idx < fromIdx) {
		return `transform: translate3d(0, ${shiftStep}px, 0);`;
	}
	return "transform: translate3d(0, 0, 0);";
}

onDestroy(() => endDrag());

function toggleEnable(comp: SidebarWidgetItem, targetCol?: "primary" | "secondary") {
	comp.enable = !comp.enable;
	if (comp.enable && targetCol) {
		if (targetCol === "secondary") comp.column = "secondary";
		else delete comp.column;
	}
	markDirty();
}

function toggleColumn(comp: SidebarWidgetItem) {
	if (comp.column === "secondary") delete comp.column;
	else comp.column = "secondary";
	markDirty();
}

function toggleSlot(comp: SidebarWidgetItem) {
	comp.slot = comp.slot === "sticky" ? "top" : "sticky";
	markDirty();
}

function togglePage(comp: SidebarWidgetItem, page: string) {
	const current = Array.isArray(comp.pages) ? [...comp.pages] : [];
	if (current.includes(page)) {
		comp.pages = current.filter((p) => p !== page);
	} else {
		comp.pages = [...current, page];
	}
	if (comp.pages.length === 0) delete comp.pages;
	markDirty();
}

function setPagesPreset(comp: SidebarWidgetItem, mode: "all" | "home" | "post" | "common") {
	if (mode === "all") delete comp.pages;
	else if (mode === "home") comp.pages = ["home"];
	else if (mode === "post") comp.pages = ["post"];
	else comp.pages = [...COMMON_PAGES];
	markDirty();
}

function pagesSummary(comp: SidebarWidgetItem): string {
	if (!comp.pages || comp.pages.length === 0) return "全部页面";
	if (comp.pages.length === 1) {
		const hit = PAGE_CHOICES.find((p) => p.value === comp.pages?.[0]);
		return `仅${hit?.label || comp.pages[0]}`;
	}
	return `限定 ${comp.pages.length} 个页面`;
}

function applyPreset(preset: "shirone" | "takiyu" | "single") {
	if (preset === "shirone") {
		config.enable = true;
		config.arrangement = "dual";
		config.side = "left";
		config.components = [
			{ type: "profile", enable: true, slot: "top" },
			{ type: "music", enable: true, slot: "top" },
			{ type: "categories", enable: true, slot: "sticky", collapseAfter: 5, pages: [...COMMON_PAGES] },
			{ type: "series", enable: true, slot: "sticky", collapseAfter: 5, pages: [...COMMON_PAGES] },
			{ type: "tags", enable: false, slot: "sticky", collapseAfter: 6, pages: [...COMMON_PAGES] },
			{ type: "announcement", enable: false, slot: "top", pages: ["home"] },
			{ type: "stats", enable: false, slot: "top", column: "secondary", pages: ["home", "archive", "categories", "tags"] },
			{ type: "calendar", enable: true, slot: "top", column: "secondary" },
			{ type: "toc", enable: true, slot: "sticky", column: "secondary", pages: ["post"] },
		];
	} else if (preset === "takiyu") {
		config.enable = true;
		config.arrangement = "dual";
		config.side = "left";
		config.components = [
			{ type: "profile", enable: true, slot: "top" },
			{ type: "music", enable: true, slot: "top" },
			{ type: "announcement", enable: true, slot: "top", pages: ["home"] },
			{ type: "categories", enable: true, slot: "sticky", collapseAfter: 5, pages: [...COMMON_PAGES] },
			{ type: "series", enable: true, slot: "sticky", collapseAfter: 5, pages: [...COMMON_PAGES] },
			{ type: "tags", enable: true, slot: "sticky", collapseAfter: 6, pages: [...COMMON_PAGES] },
			{ type: "stats", enable: true, slot: "top", column: "secondary", pages: ["home", "archive", "categories", "tags"] },
			{ type: "calendar", enable: true, slot: "top", column: "secondary" },
			{ type: "toc", enable: true, slot: "sticky", column: "secondary", pages: ["post"] },
		];
	} else {
		config.enable = true;
		config.arrangement = "single";
		config.side = "left";
		config.components = [
			{ type: "profile", enable: true, slot: "top" },
			{ type: "music", enable: true, slot: "top" },
			{ type: "categories", enable: true, slot: "sticky", collapseAfter: 5, pages: [...COMMON_PAGES] },
			{ type: "series", enable: true, slot: "sticky", collapseAfter: 5, pages: [...COMMON_PAGES] },
			{ type: "calendar", enable: true, slot: "top" },
			{ type: "toc", enable: true, slot: "sticky", pages: ["post"] },
			{ type: "tags", enable: false, slot: "sticky", collapseAfter: 6, pages: [...COMMON_PAGES] },
			{ type: "announcement", enable: false, slot: "top", pages: ["home"] },
			{ type: "stats", enable: false, slot: "top", pages: ["home", "archive"] },
		];
	}
	markDirty();
}
</script>

<div class="sb-editor">
	<!-- Quick Presets Banner -->
	<div class="sb-preset-bar">
		<div class="flex flex-col gap-0.5">
			<div class="flex items-center gap-2 font-bold text-sm text-[var(--on-surface)]">
				<AccentBar size="small" />
				<span>布局预设</span>
			</div>
			<p class="text-xs text-[var(--on-surface-variant)] m-0">
				本页可调整侧边栏开关、单/双栏编排、主栏左右位置，以及各侧栏卡片的启用状态、栏位、吸顶方式与展示页面。
			</p>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<Button
				variant="tonal"
				size="xsmall"
				icon="material-symbols:auto-awesome-outline-rounded"
				label="极简双栏"
				onclick={() => applyPreset("shirone")}
			/>
			<Button
				variant="outlined"
				size="xsmall"
				icon="material-symbols:dashboard-outline-rounded"
				label="完整双栏"
				onclick={() => applyPreset("takiyu")}
			/>
			<Button
				variant="outlined"
				size="xsmall"
				icon="material-symbols:view-sidebar-outline-rounded"
				label="单侧栏"
				onclick={() => applyPreset("single")}
			/>
			<Button
				variant="text"
				size="xsmall"
				icon="material-symbols:menu-rounded"
				label="前往顶栏与菜单 →"
				onclick={onJumpNavBar}
			/>
		</div>
	</div>

	<!-- Live Page Blueprint Preview -->
	<div class="sb-preview-card">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<div class="flex items-center gap-2 font-bold text-sm text-[var(--on-surface)]">
				<AccentBar size="small" />
				<span>页面布局实时预览</span>
			</div>
			<div class="flex flex-wrap items-center gap-1.5">
				{#each [["home", "首页"], ["post", "文章页"], ["archive", "归档"], ["albums", "相册"]] as [pg, label]}
					<button
						type="button"
						class="sb-page-tab"
						class:active={previewPage === pg}
						onclick={() => (previewPage = pg)}
					>
						{label}
					</button>
				{/each}
			</div>
		</div>

		{#if !config.enable}
			<div class="sb-blueprint sb-blueprint--empty">
				<Icon icon="material-symbols:visibility-off-outline-rounded" class="text-2xl opacity-60" />
				<span class="text-xs text-[var(--on-surface-variant)]">侧边栏已全局关闭，所有页面将以单列内容区展示</span>
			</div>
		{:else}
			<div
				class="sb-blueprint"
				class:is-dual={config.arrangement === "dual"}
				class:is-right={config.arrangement === "single" && config.side === "right"}
			>
				{#if config.arrangement === "dual" || config.side === "left"}
					<div class="sb-bp-col">
						<div class="sb-bp-col__head">{config.side === "left" ? "主侧栏（左）" : "副侧栏（左）"}</div>
						{#each leftPreviewItems as item (item.type)}
							{@const meta = WIDGET_MAP[item.type]}
							<div class="sb-bp-widget" class:is-sticky={item.slot === "sticky"}>
								<Icon icon={meta?.icon || "material-symbols:widgets-outline-rounded"} class="text-sm text-[var(--primary)] shrink-0" />
								<span class="truncate">{meta?.label || item.type}</span>
								{#if item.slot === "sticky"}
									<span class="sb-bp-pin">吸顶</span>
								{/if}
							</div>
						{:else}
							<div class="sb-bp-empty">当前页无组件</div>
						{/each}
					</div>
				{/if}

				<div class="sb-bp-main">
					<div class="sb-bp-main__bar">
						<span class="sb-bp-pill"></span>
						<span class="sb-bp-pill short"></span>
					</div>
					<div class="sb-bp-main__card">
						<span class="text-xs font-bold text-[var(--on-surface)]">
							{previewPage === "home" ? "文章列表 / 主内容区" : previewPage === "post" ? "文章正文区" : previewPage === "archive" ? "时间归档区" : "相册 / 功能页主区"}
						</span>
						<span class="text-[11px] text-[var(--on-surface-variant)]">
							{config.arrangement === "dual" ? "桌面宽屏三列（≥1280px）" : "桌面双列紧凑布局"}
						</span>
					</div>
					<div class="sb-bp-main__card subtle"></div>
				</div>

				{#if config.arrangement === "dual" || config.side === "right"}
					<div class="sb-bp-col">
						<div class="sb-bp-col__head">{config.side === "right" ? "主侧栏（右）" : "副侧栏（右）"}</div>
						{#each rightPreviewItems as item (item.type)}
							{@const meta = WIDGET_MAP[item.type]}
							<div class="sb-bp-widget" class:is-sticky={item.slot === "sticky"}>
								<Icon icon={meta?.icon || "material-symbols:widgets-outline-rounded"} class="text-sm text-[var(--primary)] shrink-0" />
								<span class="truncate">{meta?.label || item.type}</span>
								{#if item.slot === "sticky"}
									<span class="sb-bp-pin">吸顶</span>
								{/if}
							</div>
						{:else}
							<div class="sb-bp-empty">当前页无组件</div>
						{/each}
					</div>
				{/if}
			</div>
		{/if}
	</div>

	<!-- Global Arrangement Controls -->
	<div class="sb-controls-grid">
		<div class="sb-control-box">
			<span class="text-sm font-medium">启用侧边栏</span>
			<Switch
				checked={config.enable}
				label="启用侧边栏"
				icons
				onchange={() => {
					config.enable = !config.enable;
					markDirty();
				}}
			/>
		</div>
		<div class="sb-control-box">
			<span class="text-sm font-medium">栏位模式</span>
			<SegmentedButton
				label="侧栏编排模式"
				value={config.arrangement}
				options={[
					{ value: "dual", label: "双侧栏", icon: "material-symbols:view-column-outline-rounded" },
					{ value: "single", label: "单侧栏", icon: "material-symbols:view-sidebar-outline-rounded" },
				]}
				onchange={(val) => {
					config.arrangement = val as "single" | "dual";
					markDirty();
				}}
			/>
		</div>
		<div class="sb-control-box">
			<span class="text-sm font-medium">主栏位置</span>
			<SegmentedButton
				label="主侧栏位置"
				value={config.side}
				options={[
					{ value: "left", label: "左侧", icon: "material-symbols:align-horizontal-left-rounded" },
					{ value: "right", label: "右侧", icon: "material-symbols:align-horizontal-right-rounded" },
				]}
				onchange={(val) => {
					config.side = val as "left" | "right";
					markDirty();
				}}
			/>
		</div>
	</div>

	<!-- Dual / Single Column Drag Boards -->
	<div class="sb-boards" class:is-dual={config.arrangement === "dual"}>
		<!-- Primary Column -->
		<div class="sb-board">
			<div class="sb-board__head">
				<div class="flex items-center gap-2">
					<Icon icon="material-symbols:view-sidebar-rounded" class="text-lg text-[var(--primary)]" />
					<span class="font-bold text-sm">
						主侧栏（{config.side === "left" ? "左侧" : "右侧"} · {primaryItems.length} 个已启用）
					</span>
				</div>
			</div>

			<div class="flex flex-col gap-2.5" class:is-drag-session={dragState?.col === "primary"} data-sb-col="primary">
				{#each primaryItems as comp, idx (comp.type)}
					{@const meta = WIDGET_MAP[comp.type]}
					{@const expanded = Boolean(expandedTypes[comp.type])}
					{@const inPrimaryDrag = dragState?.col === "primary"}
					{@const isDragging = inPrimaryDrag && dragState?.fromIdx === idx}
					{@const isShifted = Boolean(inPrimaryDrag && dragState && isShiftedIndex(dragState.fromIdx, dragState.targetIdx, idx))}
					<div
						class="sb-item"
						class:is-dragging={isDragging}
						class:is-shifted={isShifted}
						data-sb-type={comp.type}
						style={getSbDragStyle("primary", idx)}
					>
						<div class="sb-item__row">
							<button
								type="button"
								class="sb-drag-handle"
								aria-label={`拖拽排序 ${meta?.label || comp.type}`}
								onpointerdown={(e) => startDrag(e, "primary", comp.type)}
								onkeydown={(e) => {
									if (e.key === "ArrowUp") { e.preventDefault(); moveInColumn("primary", comp.type, -1); }
									else if (e.key === "ArrowDown") { e.preventDefault(); moveInColumn("primary", comp.type, 1); }
								}}
							>
								<Icon icon="material-symbols:drag-indicator" class="text-lg" />
							</button>
							<div class="sb-item__icon">
								<Icon icon={meta?.icon || "material-symbols:widgets-outline-rounded"} class="text-lg text-[var(--primary)]" />
							</div>
							<button
								type="button"
								class="sb-item__summary"
								onclick={() => (expandedTypes = { ...expandedTypes, [comp.type]: !expanded })}
							>
								<div class="flex items-center gap-1.5 flex-wrap">
									<span class="font-bold text-sm">{meta?.label || comp.type}</span>
									<code class="text-[11px] opacity-65">{comp.type}</code>
									<span class="sb-mini-badge">{comp.slot === "sticky" ? "吸顶" : "顶部"}</span>
									<span class="sb-mini-badge subtle">{pagesSummary(comp)}</span>
								</div>
								<div class="text-[11px] text-[var(--on-surface-variant)] truncate">{meta?.desc || ""}</div>
							</button>
							<div class="flex items-center gap-1 shrink-0">
								{#if config.arrangement === "dual"}
									<IconButton
										size="xsmall"
										label="移到副侧栏"
										onclick={() => toggleColumn(comp)}
									>
										<Icon icon="material-symbols:arrow-forward-rounded" />
									</IconButton>
								{/if}
								<IconButton
									size="xsmall"
									label="隐藏此组件"
									onclick={() => toggleEnable(comp)}
								>
									<Icon icon="material-symbols:visibility-off-outline-rounded" />
								</IconButton>
								<IconButton
									size="xsmall"
									label={expanded ? "收起设置" : "展开设置"}
									onclick={() => (expandedTypes = { ...expandedTypes, [comp.type]: !expanded })}
								>
									<Icon icon={expanded ? "material-symbols:expand-less-rounded" : "material-symbols:expand-more-rounded"} />
								</IconButton>
							</div>
						</div>

						{#if expanded}
							<div class="sb-item__detail">
								<div class="flex flex-wrap items-center gap-2">
									<button type="button" class="sb-chip-btn" onclick={() => toggleSlot(comp)}>
										停靠定位：{comp.slot === "sticky" ? "吸顶跟随 (sticky)" : "固定顶部 (top)"}
									</button>
									{#if meta?.hasCollapseAfter}
										<label class="sb-inline-num">
											<span>展示上限</span>
											<input
												type="number"
												min="1"
												max="50"
												value={comp.collapseAfter ?? 5}
												oninput={(e) => {
													comp.collapseAfter = Math.max(1, Number((e.currentTarget as HTMLInputElement).value) || 5);
													markDirty();
												}}
											/>
											<span>条</span>
										</label>
									{/if}
									{#if meta?.hasStartOfWeek}
										<button
											type="button"
											class="sb-chip-btn"
											onclick={() => {
												comp.startOfWeek = comp.startOfWeek === "sun" ? "mon" : "sun";
												markDirty();
											}}
										>
											周起始日：{comp.startOfWeek === "sun" ? "周日" : "周一"}
										</button>
									{/if}
								</div>
								<div class="flex flex-col gap-1.5">
									<div class="flex flex-wrap items-center justify-between gap-2">
										<span class="text-xs font-medium text-[var(--on-surface-variant)]">显示页面范围：</span>
										<div class="flex flex-wrap gap-1">
											<button type="button" class="sb-quick-link" onclick={() => setPagesPreset(comp, "all")}>全部页面</button>
											<button type="button" class="sb-quick-link" onclick={() => setPagesPreset(comp, "home")}>仅首页</button>
											<button type="button" class="sb-quick-link" onclick={() => setPagesPreset(comp, "post")}>仅文章页</button>
											<button type="button" class="sb-quick-link" onclick={() => setPagesPreset(comp, "common")}>常用页面</button>
										</div>
									</div>
									<div class="flex flex-wrap gap-1.5">
										{#each PAGE_CHOICES as pg (pg.value)}
											{@const active = !comp.pages || comp.pages.length === 0 || comp.pages.includes(pg.value)}
											<button
												type="button"
												class="sb-page-chip"
												class:selected={Boolean(comp.pages?.includes(pg.value))}
												class:inherited={!comp.pages || comp.pages.length === 0}
												onclick={() => togglePage(comp, pg.value)}
											>
												{pg.label}
											</button>
										{/each}
									</div>
								</div>
							</div>
						{/if}
					</div>
				{:else}
					<div class="sb-board-empty">主侧栏暂无已启用组件，可从下方「已隐藏组件」开启或从副侧栏移入。</div>
				{/each}
			</div>
		</div>

		<!-- Secondary Column (Dual Mode) -->
		{#if config.arrangement === "dual"}
			<div class="sb-board">
				<div class="sb-board__head">
					<div class="flex items-center gap-2">
						<Icon icon="material-symbols:view-sidebar-outline-rounded" class="text-lg text-[var(--primary)]" />
						<span class="font-bold text-sm">
							副侧栏（{config.side === "left" ? "右侧" : "左侧"} · {secondaryItems.length} 个已启用）
						</span>
					</div>
					<span class="text-[11px] text-[var(--on-surface-variant)]">≥1280px 展开</span>
				</div>

				<div class="flex flex-col gap-2.5" class:is-drag-session={dragState?.col === "secondary"} data-sb-col="secondary">
					{#each secondaryItems as comp, idx (comp.type)}
						{@const meta = WIDGET_MAP[comp.type]}
						{@const expanded = Boolean(expandedTypes[comp.type])}
						{@const inSecondaryDrag = dragState?.col === "secondary"}
						{@const isDragging = inSecondaryDrag && dragState?.fromIdx === idx}
						{@const isShifted = Boolean(inSecondaryDrag && dragState && isShiftedIndex(dragState.fromIdx, dragState.targetIdx, idx))}
						<div
							class="sb-item"
							class:is-dragging={isDragging}
							class:is-shifted={isShifted}
							data-sb-type={comp.type}
							style={getSbDragStyle("secondary", idx)}
						>
							<div class="sb-item__row">
								<button
									type="button"
									class="sb-drag-handle"
									aria-label={`拖拽排序 ${meta?.label || comp.type}`}
									onpointerdown={(e) => startDrag(e, "secondary", comp.type)}
									onkeydown={(e) => {
										if (e.key === "ArrowUp") { e.preventDefault(); moveInColumn("secondary", comp.type, -1); }
										else if (e.key === "ArrowDown") { e.preventDefault(); moveInColumn("secondary", comp.type, 1); }
									}}
								>
									<Icon icon="material-symbols:drag-indicator" class="text-lg" />
								</button>
								<div class="sb-item__icon">
									<Icon icon={meta?.icon || "material-symbols:widgets-outline-rounded"} class="text-lg text-[var(--primary)]" />
								</div>
								<button
									type="button"
									class="sb-item__summary"
									onclick={() => (expandedTypes = { ...expandedTypes, [comp.type]: !expanded })}
								>
									<div class="flex items-center gap-1.5 flex-wrap">
										<span class="font-bold text-sm">{meta?.label || comp.type}</span>
										<code class="text-[11px] opacity-65">{comp.type}</code>
										<span class="sb-mini-badge">{comp.slot === "sticky" ? "吸顶" : "顶部"}</span>
										<span class="sb-mini-badge subtle">{pagesSummary(comp)}</span>
									</div>
									<div class="text-[11px] text-[var(--on-surface-variant)] truncate">{meta?.desc || ""}</div>
								</button>
								<div class="flex items-center gap-1 shrink-0">
									<IconButton
										size="xsmall"
										label="移到主侧栏"
										onclick={() => toggleColumn(comp)}
									>
										<Icon icon="material-symbols:arrow-back-rounded" />
									</IconButton>
									<IconButton
										size="xsmall"
										label="隐藏此组件"
										onclick={() => toggleEnable(comp)}
									>
										<Icon icon="material-symbols:visibility-off-outline-rounded" />
									</IconButton>
									<IconButton
										size="xsmall"
										label={expanded ? "收起设置" : "展开设置"}
										onclick={() => (expandedTypes = { ...expandedTypes, [comp.type]: !expanded })}
									>
										<Icon icon={expanded ? "material-symbols:expand-less-rounded" : "material-symbols:expand-more-rounded"} />
									</IconButton>
								</div>
							</div>

							{#if expanded}
								<div class="sb-item__detail">
									<div class="flex flex-wrap items-center gap-2">
										<button type="button" class="sb-chip-btn" onclick={() => toggleSlot(comp)}>
											停靠定位：{comp.slot === "sticky" ? "吸顶跟随 (sticky)" : "固定顶部 (top)"}
										</button>
										{#if meta?.hasCollapseAfter}
											<label class="sb-inline-num">
												<span>展示上限</span>
												<input
													type="number"
													min="1"
													max="50"
													value={comp.collapseAfter ?? 5}
													oninput={(e) => {
														comp.collapseAfter = Math.max(1, Number((e.currentTarget as HTMLInputElement).value) || 5);
														markDirty();
													}}
												/>
												<span>条</span>
											</label>
										{/if}
										{#if meta?.hasStartOfWeek}
											<button
												type="button"
												class="sb-chip-btn"
												onclick={() => {
													comp.startOfWeek = comp.startOfWeek === "sun" ? "mon" : "sun";
													markDirty();
												}}
											>
												周起始日：{comp.startOfWeek === "sun" ? "周日" : "周一"}
											</button>
										{/if}
									</div>
									<div class="flex flex-col gap-1.5">
										<div class="flex flex-wrap items-center justify-between gap-2">
											<span class="text-xs font-medium text-[var(--on-surface-variant)]">显示页面范围：</span>
											<div class="flex flex-wrap gap-1">
												<button type="button" class="sb-quick-link" onclick={() => setPagesPreset(comp, "all")}>全部页面</button>
												<button type="button" class="sb-quick-link" onclick={() => setPagesPreset(comp, "home")}>仅首页</button>
												<button type="button" class="sb-quick-link" onclick={() => setPagesPreset(comp, "post")}>仅文章页</button>
												<button type="button" class="sb-quick-link" onclick={() => setPagesPreset(comp, "common")}>常用页面</button>
											</div>
										</div>
										<div class="flex flex-wrap gap-1.5">
											{#each PAGE_CHOICES as pg (pg.value)}
												<button
													type="button"
													class="sb-page-chip"
													class:selected={Boolean(comp.pages?.includes(pg.value))}
													class:inherited={!comp.pages || comp.pages.length === 0}
													onclick={() => togglePage(comp, pg.value)}
												>
													{pg.label}
												</button>
											{/each}
										</div>
									</div>
								</div>
							{/if}
						</div>
					{:else}
						<div class="sb-board-empty">副侧栏暂无组件，可点下方组件「加入副栏」或从主侧栏右移。</div>
					{/each}
				</div>
			</div>
		{/if}
	</div>

	<!-- Hidden / Disabled Widgets Tray -->
	<Divider />
	<div class="flex flex-col gap-2.5">
		<div class="flex items-center justify-between gap-2">
			<div class="flex items-center gap-2 font-bold text-sm text-[var(--on-surface)]">
				<AccentBar size="small" />
				<span>已隐藏的侧栏组件（{hiddenItems.length}）</span>
			</div>
			<span class="text-xs text-[var(--on-surface-variant)]">隐藏只不在侧栏渲染，随时可一键重新开启</span>
		</div>

		{#if hiddenItems.length === 0}
			<div class="sb-board-empty">所有内置侧栏组件均已启用。点击任一卡片右侧的隐藏图标即可关闭不需要的模块（如 Stats、公告）。</div>
		{:else}
			<div class="sb-hidden-grid">
				{#each hiddenItems as comp (comp.type)}
					{@const meta = WIDGET_MAP[comp.type]}
					<div class="sb-hidden-card">
						<div class="flex items-center gap-2.5 min-w-0">
							<Icon icon={meta?.icon || "material-symbols:widgets-outline-rounded"} class="text-lg text-[var(--on-surface-variant)] shrink-0" />
							<div class="min-w-0">
								<div class="font-bold text-xs truncate">{meta?.label || comp.type} <code class="opacity-60 font-normal">{comp.type}</code></div>
								<div class="text-[11px] text-[var(--on-surface-variant)] truncate">{meta?.desc || ""}</div>
							</div>
						</div>
						<div class="flex items-center gap-1 shrink-0">
							<Button variant="tonal" size="xsmall" label="加入主栏" onclick={() => toggleEnable(comp, "primary")} />
							{#if config.arrangement === "dual"}
								<Button variant="outlined" size="xsmall" label="加入副栏" onclick={() => toggleEnable(comp, "secondary")} />
							{/if}
						</div>
					</div>
				{/each}
			</div>
		{/if}
	</div>
</div>

<style>
.sb-editor {
	display: flex;
	flex-direction: column;
	gap: 1.15rem;
}

.sb-preset-bar,
.sb-preview-card {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	padding: 1rem 1.15rem;
	border-radius: var(--radius-large, 1rem);
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
}

.sb-page-tab {
	padding: 0.25rem 0.7rem;
	border-radius: 999px;
	border: 1px solid var(--outline-variant);
	background: transparent;
	color: var(--on-surface-variant);
	font-size: 0.75rem;
	font-weight: 500;
	cursor: pointer;
	transition: all 160ms ease;
}

.sb-page-tab.active,
.sb-page-tab:hover {
	background: var(--secondary-container);
	color: var(--on-secondary-container);
	border-color: transparent;
}

.sb-blueprint {
	display: grid;
	grid-template-columns: 10.5rem minmax(0, 1fr);
	gap: 0.75rem;
	padding: 0.85rem;
	border-radius: 0.85rem;
	background: var(--surface-container-lowest, var(--page-bg));
	border: 1px dashed var(--outline-variant);
}

.sb-blueprint.is-dual {
	grid-template-columns: 9.5rem minmax(0, 1fr) 9.5rem;
}

.sb-blueprint.is-right {
	grid-template-columns: minmax(0, 1fr) 10.5rem;
}

.sb-blueprint--empty {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 0.5rem;
	min-height: 5.5rem;
}

.sb-bp-col {
	display: flex;
	flex-direction: column;
	gap: 0.4rem;
}

.sb-bp-col__head {
	font-size: 0.7rem;
	font-weight: 600;
	color: var(--on-surface-variant);
	padding: 0 0.2rem;
}

.sb-bp-widget {
	display: flex;
	align-items: center;
	gap: 0.4rem;
	padding: 0.4rem 0.55rem;
	border-radius: 0.55rem;
	background: var(--surface-container);
	border: 1px solid var(--outline-variant);
	font-size: 0.75rem;
	font-weight: 500;
	color: var(--on-surface);
}

.sb-bp-widget.is-sticky {
	border-color: color-mix(in oklab, var(--primary) 40%, var(--outline-variant));
}

.sb-bp-pin {
	margin-left: auto;
	font-size: 0.625rem;
	padding: 0.05rem 0.35rem;
	border-radius: 999px;
	background: color-mix(in oklab, var(--primary) 16%, transparent);
	color: var(--primary);
	shrink: 0;
}

.sb-bp-empty {
	padding: 0.75rem 0.5rem;
	border-radius: 0.55rem;
	border: 1px dashed var(--outline-variant);
	text-align: center;
	font-size: 0.7rem;
	color: var(--on-surface-variant);
}

.sb-bp-main {
	display: flex;
	flex-direction: column;
	gap: 0.5rem;
}

.sb-bp-main__bar {
	display: flex;
	gap: 0.4rem;
}

.sb-bp-pill {
	height: 0.9rem;
	width: 3.5rem;
	border-radius: 999px;
	background: var(--surface-container-high);
}

.sb-bp-pill.short {
	width: 2.2rem;
}

.sb-bp-main__card {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 0.2rem;
	min-height: 4.5rem;
	border-radius: 0.75rem;
	background: var(--surface-container);
	border: 1px solid var(--outline-variant);
	text-align: center;
	padding: 0.6rem;
}

.sb-bp-main__card.subtle {
	min-height: 2.5rem;
	opacity: 0.55;
}

.sb-controls-grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
	gap: 0.75rem;
}

.sb-control-box {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.75rem;
	padding: 0.75rem 1rem;
	border-radius: 0.85rem;
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
}

.sb-boards {
	display: grid;
	grid-template-columns: 1fr;
	gap: 1rem;
}

.sb-boards.is-dual {
	grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr));
}

.sb-board {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	padding: 0.9rem;
	border-radius: var(--radius-large, 1rem);
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
}

.sb-board__head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
	padding-bottom: 0.25rem;
}

.sb-item {
	border-radius: 0.85rem;
	background: var(--card-bg, var(--surface-container));
	border: 1px solid var(--outline-variant);
	transition: box-shadow 180ms ease, border-color 180ms ease;
}

.is-drag-session > .sb-item:not(.is-dragging) {
	transition:
		transform 240ms cubic-bezier(0.22, 1, 0.36, 1),
		border-color 180ms ease,
		background-color 180ms ease;
	will-change: transform;
}

.sb-item.is-dragging {
	position: relative;
	z-index: 30;
	border-color: var(--primary);
	background: color-mix(in oklab, var(--primary) 10%, var(--card-bg, var(--surface-container)));
	box-shadow: 0 10px 28px color-mix(in oklab, var(--primary) 24%, rgba(0, 0, 0, 0.28)), 0 0 0 2px color-mix(in oklab, var(--primary) 42%, transparent);
	transition: box-shadow 160ms ease, border-color 160ms ease, background-color 160ms ease;
	will-change: transform;
}

.sb-item.is-shifted {
	border-color: color-mix(in oklab, var(--primary) 42%, var(--outline-variant));
}

.sb-item__row {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	padding: 0.65rem 0.75rem;
}

.sb-drag-handle {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 1.75rem;
	height: 2rem;
	border: none;
	border-radius: 0.5rem;
	background: transparent;
	color: var(--on-surface-variant);
	cursor: grab;
	touch-action: none;
	flex-shrink: 0;
}

.sb-drag-handle:hover {
	background: var(--btn-plain-bg-hover);
	color: var(--primary);
}

.sb-item__icon {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 2rem;
	height: 2rem;
	border-radius: 0.6rem;
	background: color-mix(in oklab, var(--primary) 12%, transparent);
	flex-shrink: 0;
}

.sb-item__summary {
	flex: 1;
	min-width: 0;
	text-align: left;
	border: none;
	background: transparent;
	padding: 0;
	color: inherit;
	cursor: pointer;
}

.sb-mini-badge {
	font-size: 0.68rem;
	padding: 0.08rem 0.45rem;
	border-radius: 999px;
	background: color-mix(in oklab, var(--primary) 14%, transparent);
	color: var(--primary);
	font-weight: 500;
}

.sb-mini-badge.subtle {
	background: var(--surface-container-high);
	color: var(--on-surface-variant);
}

.sb-item__detail {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	padding: 0.75rem 0.9rem 0.9rem;
	border-top: 1px dashed var(--outline-variant);
}

.sb-chip-btn {
	padding: 0.3rem 0.7rem;
	border-radius: 999px;
	border: 1px solid var(--outline-variant);
	background: var(--surface-container-high);
	color: var(--on-surface);
	font-size: 0.75rem;
	cursor: pointer;
}

.sb-chip-btn:hover {
	border-color: var(--primary);
	color: var(--primary);
}

.sb-inline-num {
	display: inline-flex;
	align-items: center;
	gap: 0.35rem;
	padding: 0.2rem 0.6rem;
	border-radius: 999px;
	border: 1px solid var(--outline-variant);
	background: var(--surface-container-high);
	font-size: 0.75rem;
}

.sb-inline-num input {
	width: 3rem;
	border: none;
	background: transparent;
	text-align: center;
	color: var(--primary);
	font-weight: 600;
	outline: none;
}

.sb-quick-link {
	border: none;
	background: transparent;
	color: var(--primary);
	font-size: 0.72rem;
	font-weight: 500;
	cursor: pointer;
	padding: 0.1rem 0.35rem;
	border-radius: 0.4rem;
}

.sb-quick-link:hover {
	background: color-mix(in oklab, var(--primary) 12%, transparent);
}

.sb-page-chip {
	padding: 0.2rem 0.55rem;
	border-radius: 999px;
	border: 1px solid var(--outline-variant);
	background: transparent;
	color: var(--on-surface-variant);
	font-size: 0.72rem;
	cursor: pointer;
	transition: all 150ms ease;
}

.sb-page-chip.inherited {
	opacity: 0.78;
	border-style: dashed;
}

.sb-page-chip.selected {
	background: var(--secondary-container);
	color: var(--on-secondary-container);
	border-color: transparent;
	font-weight: 600;
}

.sb-board-empty {
	padding: 1rem;
	border-radius: 0.75rem;
	border: 1px dashed var(--outline-variant);
	text-align: center;
	font-size: 0.78rem;
	color: var(--on-surface-variant);
}

.sb-hidden-grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr));
	gap: 0.75rem;
}

.sb-hidden-card {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.75rem;
	padding: 0.7rem 0.85rem;
	border-radius: 0.85rem;
	background: var(--surface-container-low);
	border: 1px dashed var(--outline-variant);
}

@media (max-width: 760px) {
	.sb-blueprint,
	.sb-blueprint.is-dual,
	.sb-blueprint.is-right {
		grid-template-columns: 1fr;
	}
}
</style>
