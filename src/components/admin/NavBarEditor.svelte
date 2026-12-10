<script lang="ts">
import Button from "@components/atoms/action/Button.svelte";
import IconButton from "@components/atoms/action/IconButton.svelte";
import AccentBar from "@components/atoms/display/AccentBar.svelte";
import Divider from "@components/atoms/display/Divider.svelte";
import TextField from "@components/atoms/input/TextField.svelte";
import SegmentedButton from "@components/atoms/selection/SegmentedButton.svelte";
import Switch from "@components/atoms/selection/Switch.svelte";
import Icon from "@iconify/svelte";
import { onDestroy } from "svelte";
import {
	INTERNAL_NAV_PAGES,
	NAV_I18N_DISPLAY,
	NAV_ICON_CHOICES,
	type NavBarMenuItem,
} from "./adminApi";

let {
	links = $bindable<NavBarMenuItem[]>([]),
	siteTitle = "TakiyuUI",
	featureFlags = {},
	onChange = () => {},
	onJumpSiteSettings = () => {},
}: {
	links: NavBarMenuItem[];
	siteTitle?: string;
	featureFlags?: Record<string, boolean>;
	onChange?: () => void;
	onJumpSiteSettings?: () => void;
} = $props();

type ItemKind = "internal" | "external" | "group";

let previewMode = $state<"desktop" | "mobile">("desktop");
let previewOpenGroup = $state<string | null>(null);
let previewMobileGroups = $state<Record<string, boolean>>({});
let expandedIds = $state<Record<string, boolean>>({});
let expandedChildIds = $state<Record<string, boolean>>({});
let iconPickerFor = $state<string | null>(null);
let iconSearch = $state("");

// Smooth sequential shift-reorder drag state (Level-1 & Level-2)
interface DragRect {
	id: string;
	top: number;
	height: number;
	centerY: number;
}

interface DragState {
	scope: "top" | "child";
	parentIdx: number;
	activeId: string;
	fromIdx: number;
	targetIdx: number;
	pointerId: number;
	startY: number;
	offsetY: number;
	gap: number;
	rects: DragRect[];
	moved: boolean;
}

let dragState = $state<DragState | null>(null);

function reorderTopItems(fromIdx: number, targetIdx: number) {
	if (
		fromIdx === targetIdx ||
		fromIdx < 0 ||
		targetIdx < 0 ||
		fromIdx >= links.length ||
		targetIdx >= links.length
	) {
		return;
	}
	const next = [...links];
	const [moved] = next.splice(fromIdx, 1);
	next.splice(targetIdx, 0, moved);
	links = next;
	onChange();
}

function reorderChildItems(parentIdx: number, fromIdx: number, targetIdx: number) {
	const parent = links[parentIdx];
	if (!parent?.children) return;
	if (
		fromIdx === targetIdx ||
		fromIdx < 0 ||
		targetIdx < 0 ||
		fromIdx >= parent.children.length ||
		targetIdx >= parent.children.length
	) {
		return;
	}
	const next = [...parent.children];
	const [moved] = next.splice(fromIdx, 1);
	next.splice(targetIdx, 0, moved);
	parent.children = next;
	markDirty();
}

function startDrag(
	event: PointerEvent,
	scope: "top" | "child",
	parentIdx: number,
	activeId: string,
) {
	if (event.button !== 0 && event.pointerType === "mouse") return;
	const handle = event.currentTarget as HTMLElement | null;
	const container = handle?.closest<HTMLElement>(
		scope === "top" ? "[data-drag-list='top']" : "[data-drag-list='child']",
	);
	if (!container) return;
	const itemEls = Array.from(
		container.querySelectorAll<HTMLElement>(`:scope > [data-drag-item='${scope}']`),
	);
	const rects: DragRect[] = itemEls.map((el) => {
		const r = el.getBoundingClientRect();
		return {
			id: el.dataset.dragId || "",
			top: r.top,
			height: r.height,
			centerY: r.top + r.height / 2,
		};
	});
	const fromIdx = rects.findIndex((r) => r.id === activeId);
	if (fromIdx < 0 || rects.length < 2) return;
	const gap = Math.max(0, rects[1].top - (rects[0].top + rects[0].height));
	event.preventDefault();
	dragState = {
		scope,
		parentIdx,
		activeId,
		fromIdx,
		targetIdx: fromIdx,
		pointerId: event.pointerId,
		startY: event.clientY,
		offsetY: 0,
		gap,
		rects,
		moved: false,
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
	const moved = current.moved || Math.abs(offsetY) > 3;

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

	dragState = { ...current, offsetY, targetIdx: nextTarget, moved };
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
		if (finished.scope === "top") reorderTopItems(finished.fromIdx, finished.targetIdx);
		else reorderChildItems(finished.parentIdx, finished.fromIdx, finished.targetIdx);
	}
}

function isShiftedIndex(fromIdx: number, targetIdx: number, idx: number): boolean {
	if (targetIdx > fromIdx) return idx > fromIdx && idx <= targetIdx;
	if (targetIdx < fromIdx) return idx >= targetIdx && idx < fromIdx;
	return false;
}

function getDragItemStyle(
	scope: "top" | "child",
	parentIdx: number,
	idx: number,
): string | undefined {
	if (!dragState || dragState.scope !== scope || dragState.parentIdx !== parentIdx) return undefined;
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

function onHandleKeydown(
	event: KeyboardEvent,
	scope: "top" | "child",
	parentIdx: number,
	idx: number,
) {
	if (event.key === "ArrowUp") {
		event.preventDefault();
		if (scope === "top") moveTopItem(idx, -1);
		else moveChildItem(parentIdx, idx, -1);
	} else if (event.key === "ArrowDown") {
		event.preventDefault();
		if (scope === "top") moveTopItem(idx, 1);
		else moveChildItem(parentIdx, idx, 1);
	}
}

function uid(prefix = "nav"): string {
	return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function displayLabel(item: NavBarMenuItem): string {
	const raw = String(item.name || "").trim();
	if (raw.startsWith("$t:")) return NAV_I18N_DISPLAY[raw] || raw.slice(3);
	return raw || "未命名菜单";
}

function getKind(item: NavBarMenuItem, allowGroup = true): ItemKind {
	if (allowGroup && Array.isArray(item.children)) return "group";
	if (item.external || /^https?:\/\//i.test(String(item.url || ""))) return "external";
	return "internal";
}

function normalizeRoute(url: string | undefined): string {
	if (!url || !url.startsWith("/")) return "";
	const path = url.split(/[?#]/)[0].replace(/\/+$/, "");
	return path === "" ? "/" : path;
}

function matchInternalPage(item: NavBarMenuItem) {
	const route = normalizeRoute(item.url);
	if (route) {
		const hit = INTERNAL_NAV_PAGES.find((p) => normalizeRoute(p.url) === route);
		if (hit) return hit;
	}
	if (item.preset) {
		const hit = INTERNAL_NAV_PAGES.find((p) => p.preset === item.preset);
		if (hit) return hit;
	}
	return null;
}

function isFeatureDisabled(featureKey: string | undefined): boolean {
	if (!featureKey) return false;
	if (featureKey === "moments") {
		if (featureFlags.moments === false) return true;
		if (featureFlags.moments === undefined && featureFlags.diary === false) return true;
		return false;
	}
	return featureFlags[featureKey] === false;
}

function getDisabledFeatureInfo(item: NavBarMenuItem): { featureKey: string; pageLabel: string; route: string } | null {
	if (getKind(item) !== "internal") return null;
	const page = matchInternalPage(item);
	if (!page?.featureKey) return null;
	if (!isFeatureDisabled(page.featureKey)) return null;
	return { featureKey: page.featureKey, pageLabel: page.label, route: page.url };
}

function hasDisabledChildren(item: NavBarMenuItem): boolean {
	return Boolean(item.children?.some((c) => !c.hidden && getDisabledFeatureInfo(c)));
}

interface DisabledWarning {
	id: string;
	parentIdx: number;
	childIdx: number | null;
	menuLabel: string;
	pageLabel: string;
	route: string;
}

const disabledWarnings = $derived.by<DisabledWarning[]>(() => {
	const out: DisabledWarning[] = [];
	links.forEach((item, pIdx) => {
		if (item.hidden) return;
		const own = getDisabledFeatureInfo(item);
		if (own) {
			out.push({
				id: item.id,
				parentIdx: pIdx,
				childIdx: null,
				menuLabel: displayLabel(item),
				pageLabel: own.pageLabel,
				route: own.route,
			});
		}
		if (Array.isArray(item.children)) {
			item.children.forEach((child, cIdx) => {
				if (child.hidden) return;
				const cWarn = getDisabledFeatureInfo(child);
				if (cWarn) {
					out.push({
						id: child.id,
						parentIdx: pIdx,
						childIdx: cIdx,
						menuLabel: `${displayLabel(item)} / ${displayLabel(child)}`,
						pageLabel: cWarn.pageLabel,
						route: cWarn.route,
					});
				}
			});
		}
	});
	return out;
});

const previewLinks = $derived.by(() => {
	const visible: Array<NavBarMenuItem & { resolvedName: string; visibleChildren?: Array<NavBarMenuItem & { resolvedName: string }> }> = [];
	for (const item of links) {
		if (item.hidden) continue;
		if (getDisabledFeatureInfo(item)) continue;
		if (Array.isArray(item.children)) {
			const children = item.children
				.filter((c) => !c.hidden && !getDisabledFeatureInfo(c))
				.map((c) => ({ ...c, resolvedName: displayLabel(c) }));
			if (children.length === 0 && !item.url) continue;
			visible.push({ ...item, resolvedName: displayLabel(item), visibleChildren: children });
		} else {
			visible.push({ ...item, resolvedName: displayLabel(item) });
		}
	}
	return visible;
});

const filteredIcons = $derived.by(() => {
	const q = iconSearch.trim().toLowerCase();
	if (!q) return NAV_ICON_CHOICES;
	return NAV_ICON_CHOICES.filter(
		(c) => c.label.toLowerCase().includes(q) || c.keywords.toLowerCase().includes(q) || c.icon.toLowerCase().includes(q),
	);
});

function markDirty() {
	links = [...links];
	onChange();
}

function toggleExpand(id: string) {
	expandedIds = { ...expandedIds, [id]: !expandedIds[id] };
}

function toggleChildExpand(id: string) {
	expandedChildIds = { ...expandedChildIds, [id]: !expandedChildIds[id] };
}

function addTopItem(kind: ItemKind) {
	const id = uid("nav");
	let item: NavBarMenuItem;
	if (kind === "group") {
		item = {
			id,
			name: "新分组",
			icon: "material-symbols:apps-rounded",
			hidden: false,
			children: [
				{
					id: uid("sub"),
					preset: "Albums",
					name: "相册",
					url: "/albums/",
					icon: "material-symbols:photo-library-outline-rounded",
					pageKey: "albums",
					external: false,
					hidden: false,
				},
			],
		};
	} else if (kind === "external") {
		item = {
			id,
			name: "新外链",
			url: "https://",
			icon: "material-symbols:open-in-new-rounded",
			external: true,
			hidden: false,
		};
	} else {
		item = {
			id,
			preset: "Albums",
			name: "相册",
			url: "/albums/",
			icon: "material-symbols:photo-library-outline-rounded",
			pageKey: "albums",
			external: false,
			hidden: false,
		};
	}
	links = [...links, item];
	expandedIds = { ...expandedIds, [id]: true };
	onChange();
}

function removeTopItem(idx: number) {
	links = links.filter((_, i) => i !== idx);
	onChange();
}

function moveTopItem(idx: number, delta: number) {
	const next = idx + delta;
	if (next < 0 || next >= links.length) return;
	const copy = [...links];
	[copy[idx], copy[next]] = [copy[next], copy[idx]];
	links = copy;
	onChange();
}

function addChildItem(parentIdx: number, kind: "internal" | "external") {
	const parent = links[parentIdx];
	if (!parent) return;
	const id = uid("sub");
	const child: NavBarMenuItem =
		kind === "external"
			? {
					id,
					name: "新外部链接",
					url: "https://",
					icon: "material-symbols:open-in-new-rounded",
					external: true,
					hidden: false,
				}
			: {
					id,
					preset: "Albums",
					name: "相册",
					url: "/albums/",
					icon: "material-symbols:photo-library-outline-rounded",
					pageKey: "albums",
					external: false,
					hidden: false,
				};
	parent.children = [...(parent.children || []), child];
	expandedIds = { ...expandedIds, [parent.id]: true };
	expandedChildIds = { ...expandedChildIds, [id]: true };
	markDirty();
}

function removeChildItem(parentIdx: number, childIdx: number) {
	const parent = links[parentIdx];
	if (!parent?.children) return;
	parent.children = parent.children.filter((_, i) => i !== childIdx);
	markDirty();
}

function moveChildItem(parentIdx: number, childIdx: number, delta: number) {
	const parent = links[parentIdx];
	if (!parent?.children) return;
	const next = childIdx + delta;
	if (next < 0 || next >= parent.children.length) return;
	const copy = [...parent.children];
	[copy[childIdx], copy[next]] = [copy[next], copy[childIdx]];
	parent.children = copy;
	markDirty();
}

function switchItemKind(item: NavBarMenuItem, nextKind: ItemKind) {
	if (nextKind === "group") {
		delete item.url;
		delete item.preset;
		delete item.pageKey;
		item.external = false;
		item.children = item.children || [];
	} else if (nextKind === "external") {
		delete item.children;
		delete item.preset;
		delete item.pageKey;
		if (!item.url || item.url.startsWith("/")) item.url = "https://";
		item.external = true;
		if (!item.icon) item.icon = "material-symbols:open-in-new-rounded";
	} else {
		delete item.children;
		item.external = false;
		const matched = matchInternalPage(item) || INTERNAL_NAV_PAGES[0];
		item.url = matched.url;
		item.preset = matched.preset;
		item.pageKey = matched.key;
		if (!item.icon) item.icon = matched.icon;
	}
	markDirty();
}

function selectInternalPage(item: NavBarMenuItem, selectedKey: string) {
	if (selectedKey === "__custom__") {
		delete item.preset;
		delete item.pageKey;
		if (!item.url || /^https?:\/\//i.test(item.url)) item.url = "/";
		markDirty();
		return;
	}
	const spec = INTERNAL_NAV_PAGES.find((p) => p.key === selectedKey);
	if (!spec) return;
	const prevMatched = matchInternalPage(item);
	const currentLabel = displayLabel(item);
	const shouldSyncName =
		!item.name ||
		item.name.startsWith("$t:") ||
		(prevMatched && currentLabel === prevMatched.label);
	item.preset = spec.preset;
	item.pageKey = spec.key;
	item.url = spec.url;
	item.external = false;
	item.icon = spec.icon;
	if (shouldSyncName) item.name = spec.label;
	markDirty();
}

function hideWarningItem(w: DisabledWarning) {
	if (w.childIdx === null) {
		if (links[w.parentIdx]) links[w.parentIdx].hidden = true;
	} else if (links[w.parentIdx]?.children?.[w.childIdx]) {
		links[w.parentIdx].children![w.childIdx].hidden = true;
	}
	markDirty();
}
</script>

<div class="nav-editor">
	<!-- Info bar -->
	<div class="nav-info-banner">
		<Icon icon="material-symbols:info-outline-rounded" class="text-lg text-[var(--primary)] shrink-0 mt-0.5" />
		<div class="text-xs text-[var(--on-surface-variant)] leading-relaxed">
			菜单数据将保存至 <code class="font-mono">shirones/settings/nav-bar.json</code>，不会修改 <code>navBarConfig.ts</code> 源码；隐藏菜单项仅影响导航显示，不会删除对应页面。网站名称「<strong class="text-[var(--on-surface)]">{siteTitle}</strong>」请继续在
			<button type="button" class="nav-inline-link" onclick={onJumpSiteSettings}>网站信息</button> 中单独编辑。
		</div>
	</div>

	<!-- Live Preview Stage (Desktop TopAppBar & Mobile Drawer) -->
	<div class="nav-preview-card">
		<div class="flex flex-wrap items-center justify-between gap-3 mb-3">
			<div class="flex items-center gap-2 font-bold text-sm text-[var(--on-surface)]">
				<AccentBar size="small" />
				<span>实时导航预览（先预览再发布）</span>
			</div>
			<div class="w-56">
				<SegmentedButton
					label="预览模式"
					options={[
						{ value: "desktop", label: "桌面顶栏" },
						{ value: "mobile", label: "手机菜单" },
					]}
					bind:value={previewMode}
				/>
			</div>
		</div>

		{#if previewMode === "desktop"}
			<div class="nav-preview-desktop" data-no-ui-translate>
				<div class="nav-preview-brand">
					<span class="nav-preview-brand-bar"></span>
					<span class="font-bold text-sm">{siteTitle}</span>
				</div>
				<div class="nav-preview-links">
					{#each previewLinks as item (item.id)}
						<div class="nav-preview-group">
							{#if item.visibleChildren && item.visibleChildren.length > 0}
								<button
									type="button"
									class="nav-preview-link"
									class:active={previewOpenGroup === item.id}
									onclick={() => (previewOpenGroup = previewOpenGroup === item.id ? null : item.id)}
								>
									{#if item.icon}<Icon icon={item.icon} class="text-base" />{/if}
									<span>{item.resolvedName}</span>
									<Icon icon="material-symbols:keyboard-arrow-down-rounded" class="text-base" />
								</button>
								{#if previewOpenGroup === item.id}
									<div class="nav-preview-dropdown">
										{#each item.visibleChildren as child (child.id)}
											<div class="nav-preview-dropdown-item">
												{#if child.icon}<Icon icon={child.icon} class="text-base text-[var(--primary)]" />{/if}
												<span>{child.resolvedName}</span>
												{#if child.external}
													<Icon icon="material-symbols:arrow-outward-rounded" class="text-xs ml-auto opacity-70" />
												{/if}
											</div>
										{/each}
									</div>
								{/if}
							{:else}
								<span class="nav-preview-link">
									{#if item.icon}<Icon icon={item.icon} class="text-base" />{/if}
									<span>{item.resolvedName}</span>
									{#if item.external}
										<Icon icon="material-symbols:arrow-outward-rounded" class="text-xs opacity-70" />
									{/if}
								</span>
							{/if}
						</div>
					{:else}
						<span class="text-xs text-[var(--on-surface-variant)]">当前没有可显示的导航项</span>
					{/each}
				</div>
				<div class="flex items-center gap-1.5 opacity-60 shrink-0" aria-hidden="true">
					<Icon icon="material-symbols:palette-outline" class="text-base" />
					<Icon icon="material-symbols:dark-mode-outline-rounded" class="text-base" />
				</div>
			</div>
		{:else}
			<div class="nav-preview-mobile" data-no-ui-translate>
				<div class="nav-preview-mobile__head">
					<span class="nav-preview-brand-bar"></span>
					<span class="font-bold text-sm">{siteTitle}</span>
					<Icon icon="material-symbols:close-rounded" class="ml-auto text-base opacity-60" />
				</div>
				<div class="nav-preview-mobile__list">
					{#each previewLinks as item (item.id)}
						{#if item.visibleChildren && item.visibleChildren.length > 0}
							<button
								type="button"
								class="nav-preview-mobile__item"
								onclick={() => (previewMobileGroups = { ...previewMobileGroups, [item.id]: !previewMobileGroups[item.id] })}
							>
								{#if item.icon}<Icon icon={item.icon} class="text-base text-[var(--primary)]" />{/if}
								<span class="flex-1 text-left font-medium">{item.resolvedName}</span>
								<Icon
									icon={previewMobileGroups[item.id] ? "material-symbols:expand-less-rounded" : "material-symbols:expand-more-rounded"}
									class="text-base opacity-70"
								/>
							</button>
							{#if previewMobileGroups[item.id] !== false}
								<div class="nav-preview-mobile__sub">
									{#each item.visibleChildren as child (child.id)}
										<div class="nav-preview-mobile__subitem">
											{#if child.icon}<Icon icon={child.icon} class="text-sm text-[var(--primary)]" />{/if}
											<span>{child.resolvedName}</span>
											{#if child.external}
												<Icon icon="material-symbols:arrow-outward-rounded" class="text-xs ml-auto opacity-65" />
											{/if}
										</div>
									{/each}
								</div>
							{/if}
						{:else}
							<div class="nav-preview-mobile__item">
								{#if item.icon}<Icon icon={item.icon} class="text-base text-[var(--primary)]" />{/if}
								<span class="flex-1 font-medium">{item.resolvedName}</span>
								{#if item.external}
									<Icon icon="material-symbols:arrow-outward-rounded" class="text-xs opacity-65" />
								{/if}
							</div>
						{/if}
					{:else}
						<p class="text-xs text-[var(--on-surface-variant)] m-0 p-2">当前没有可显示的导航项</p>
					{/each}
				</div>
			</div>
		{/if}
	</div>

	<!-- Disabled Feature Page Preflight Warning -->
	{#if disabledWarnings.length > 0}
		<div class="nav-warning-box" role="alert">
			<div class="flex items-center gap-2 font-bold text-sm">
				<Icon icon="material-symbols:warning-outline-rounded" class="text-xl shrink-0" />
				<span>检测到 {disabledWarnings.length} 个菜单指向已关闭的功能页面</span>
			</div>
			<p class="text-xs m-0 opacity-90">
				以下页面目前在站点配置中处于关闭状态，即使现在保存，博客构建时也会自动裁掉这些入口（防止 404）。你可以先在导航中隐藏，或前往「网站信息」开启对应页面：
			</p>
			<div class="flex flex-col gap-1.5">
				{#each disabledWarnings as w (w.id)}
					<div class="nav-warning-row">
						<span class="text-xs">
							<strong>{w.menuLabel}</strong> → <code>{w.route}</code>（{w.pageLabel}页面已关闭）
						</span>
						<div class="flex items-center gap-1.5">
							<Button variant="tonal" size="xsmall" icon="material-symbols:visibility-off-outline-rounded" label="在导航中隐藏" onclick={() => hideWarningItem(w)} />
							<Button variant="text" size="xsmall" label="去开启页面" onclick={onJumpSiteSettings} />
						</div>
					</div>
				{/each}
			</div>
		</div>
	{/if}

	<!-- Toolbar: Add Top-Level Items -->
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div class="flex items-center gap-2 font-bold text-sm text-[var(--on-surface)]">
			<AccentBar size="small" />
			<span>菜单结构（共 {links.length} 项一级菜单）</span>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<Button variant="tonal" size="xsmall" icon="material-symbols:add-rounded" label="新增站内页面" onclick={() => addTopItem("internal")} />
			<Button variant="tonal" size="xsmall" icon="material-symbols:folder-copy-outline-rounded" label="新增下拉分组" onclick={() => addTopItem("group")} />
			<Button variant="outlined" size="xsmall" icon="material-symbols:open-in-new-rounded" label="新增外部链接" onclick={() => addTopItem("external")} />
		</div>
	</div>

	<!-- Accordion Tree of Level-1 & Level-2 Items -->
	<div
		class="flex flex-col gap-3"
		class:is-drag-session={dragState?.scope === "top"}
		data-drag-list="top"
	>
		{#each links as item, idx (item.id)}
			{@const kind = getKind(item)}
			{@const expanded = Boolean(expandedIds[item.id])}
			{@const ownWarn = !item.hidden ? getDisabledFeatureInfo(item) : null}
			{@const childWarn = !item.hidden && hasDisabledChildren(item)}
			{@const matchedPage = matchInternalPage(item)}
			{@const inTopDrag = dragState?.scope === "top"}
			{@const isDraggingTop = inTopDrag && dragState?.fromIdx === idx}
			{@const isShiftedTop = Boolean(inTopDrag && dragState && isShiftedIndex(dragState.fromIdx, dragState.targetIdx, idx))}

			<div
				class="nav-item-card"
				class:is-hidden-item={Boolean(item.hidden)}
				class:is-warn={Boolean(ownWarn || childWarn)}
				class:is-dragging={isDraggingTop}
				class:is-shifted={isShiftedTop}
				data-drag-item="top"
				data-drag-id={item.id}
				style={getDragItemStyle("top", -1, idx)}
			>
				<!-- Card Header -->
				<div class="nav-item-head">
					<button
						type="button"
						class="nav-drag-handle"
						aria-label={`拖动排序：${displayLabel(item)}（也可用键盘上下方向键）`}
						title="按住上下拖动排序（支持方向键）"
						onpointerdown={(e) => startDrag(e, "top", -1, item.id)}
						onkeydown={(e) => onHandleKeydown(e, "top", -1, idx)}
					>
						<Icon icon="material-symbols:drag-indicator" class="text-xl" />
					</button>
					<button
						type="button"
						class="nav-item-toggle"
						aria-expanded={expanded}
						onclick={() => toggleExpand(item.id)}
					>
						<Icon
							icon={expanded ? "material-symbols:expand-more-rounded" : "material-symbols:chevron-right-rounded"}
							class="text-xl text-[var(--on-surface-variant)] shrink-0"
						/>
						<span class="nav-item-icon-box">
							<Icon icon={item.icon || "material-symbols:link"} class="text-lg" />
						</span>
						<span class="min-w-0 flex-1 text-left">
							<span class="block text-sm font-bold text-[var(--on-surface)] truncate">{displayLabel(item)}</span>
							<span class="block text-xs text-[var(--on-surface-variant)] truncate">
								{#if kind === "group"}
									下拉分组 · {(item.children || []).length} 个子项（{(item.children || []).filter((c) => !c.hidden).length} 个显示）
								{:else if kind === "external"}
									外部链接 · {item.url || "未填网址"}
								{:else}
									站内页面 · {item.url || "/"}
								{/if}
							</span>
						</span>
					</button>

					<div class="flex flex-wrap items-center gap-1 shrink-0">
						{#if item.hidden}
							<span class="nav-pill nav-pill--muted">已隐藏</span>
						{:else if ownWarn}
							<span class="nav-pill nav-pill--warn">页面已关闭</span>
						{:else if childWarn}
							<span class="nav-pill nav-pill--warn">含关闭页面</span>
						{/if}
						<IconButton
							label={item.hidden ? "在导航中显示" : "在导航中隐藏"}
							onclick={() => { item.hidden = !item.hidden; markDirty(); }}
						>
							<Icon icon={item.hidden ? "material-symbols:visibility-off-outline-rounded" : "material-symbols:visibility-outline-rounded"} class="text-lg" />
						</IconButton>
						<IconButton label="删除此菜单" onclick={() => removeTopItem(idx)}>
							<Icon icon="material-symbols:delete-outline-rounded" class="text-lg" />
						</IconButton>
					</div>
				</div>

				<!-- Expanded Body -->
				{#if expanded}
					<div class="nav-item-body">
						<div class="flex flex-wrap items-center justify-between gap-3">
							<div class="w-full sm:w-72">
								<SegmentedButton
									label={`链接类型-${item.id}`}
									options={[
										{ value: "internal", label: "站内页面" },
										{ value: "group", label: "下拉分组" },
										{ value: "external", label: "外部链接" },
									]}
									bind:value={() => kind, (v) => switchItemKind(item, v as ItemKind)}
								/>
							</div>
							<div class="nav-switch-inline">
								<span class="text-xs font-medium text-[var(--on-surface-variant)]">在导航栏中显示</span>
								<Switch
									bind:checked={() => !item.hidden, (checked) => { item.hidden = !checked; markDirty(); }}
									label="在导航栏中显示"
									icons
								/>
							</div>
						</div>

						<div class="nav-form-grid">
							<TextField
								label="菜单显示名称"
								placeholder="例如：个人空间"
								bind:value={
									() => displayLabel(item),
									(v) => { item.name = v; markDirty(); }
								}
							/>

							{#if kind === "internal"}
								<label class="nav-select-field">
									<span class="nav-select-field__label">选择站内页面</span>
									<select
										class="nav-select"
										value={matchedPage ? matchedPage.key : "__custom__"}
										onchange={(e) => selectInternalPage(item, (e.currentTarget as HTMLSelectElement).value)}
									>
										{#each INTERNAL_NAV_PAGES as page (page.key)}
											<option value={page.key}>
												{page.label}（{page.url}）{isFeatureDisabled(page.featureKey) ? " · 页面已关闭" : ""}
											</option>
										{/each}
										<option value="__custom__">自定义站内路径…</option>
									</select>
								</label>

								{#if !matchedPage}
									<TextField
										class="nav-span-full"
										label="自定义站内路径"
										placeholder="/custom-page/"
										bind:value={
											() => item.url || "",
											(v) => { item.url = v; markDirty(); }
										}
									/>
								{/if}
							{:else if kind === "external"}
								<TextField
									type="url"
									label="外部网址"
									placeholder="https://example.com"
									bind:value={
										() => item.url || "",
										(v) => { item.url = v; markDirty(); }
									}
								/>
								<div class="nav-switch-box nav-span-full">
									<span class="text-sm">在新标签页打开</span>
									<Switch
										bind:checked={() => item.external !== false, (checked) => { item.external = checked; markDirty(); }}
										label="在新标签页打开"
										icons
									/>
								</div>
							{/if}

							<!-- Visual Icon Picker Trigger -->
							<div class="nav-icon-row nav-span-full">
								<div class="flex items-center gap-2.5 min-w-0">
									<span class="nav-item-icon-box">
										<Icon icon={item.icon || "material-symbols:link"} class="text-xl" />
									</span>
									<div class="min-w-0">
										<div class="text-xs text-[var(--on-surface-variant)]">菜单图标</div>
										<div class="text-xs font-mono text-[var(--on-surface)] truncate">
											{NAV_ICON_CHOICES.find((c) => c.icon === item.icon)?.label || item.icon || "未设置"}
										</div>
									</div>
								</div>
								<Button
									variant={iconPickerFor === item.id ? "filled" : "tonal"}
									size="xsmall"
									icon="material-symbols:mood-outline-rounded"
									label={iconPickerFor === item.id ? "收起图标列表" : "选择图标"}
									onclick={() => { iconPickerFor = iconPickerFor === item.id ? null : item.id; iconSearch = ""; }}
								/>
							</div>

							{#if iconPickerFor === item.id}
								<div class="nav-icon-picker nav-span-full">
									<TextField placeholder="搜索图标（如：相册、番剧、GitHub、音乐）…" label="搜索图标" hideLabel bind:value={iconSearch} />
									<div class="nav-icon-grid">
										{#each filteredIcons as choice (choice.icon)}
											<button
												type="button"
												class="nav-icon-choice"
												class:selected={item.icon === choice.icon}
												onclick={() => { item.icon = choice.icon; iconPickerFor = null; markDirty(); }}
											>
												<Icon icon={choice.icon} class="text-xl" />
												<span>{choice.label}</span>
											</button>
										{/each}
									</div>
								</div>
							{/if}
						</div>

						<!-- Level-2 Children Editor -->
						{#if kind === "group"}
							<Divider />
							<div class="flex flex-wrap items-center justify-between gap-2">
								<span class="text-xs font-bold text-[var(--on-surface)]">二级子菜单（{(item.children || []).length} 项）</span>
								<div class="flex flex-wrap items-center gap-1.5">
									<Button variant="tonal" size="xsmall" icon="material-symbols:add-rounded" label="添加站内子页" onclick={() => addChildItem(idx, "internal")} />
									<Button variant="outlined" size="xsmall" icon="material-symbols:open-in-new-rounded" label="添加外部链接" onclick={() => addChildItem(idx, "external")} />
								</div>
							</div>

							<div
								class="flex flex-col gap-2"
								class:is-drag-session={dragState?.scope === "child" && dragState?.parentIdx === idx}
								data-drag-list="child"
							>
								{#each item.children || [] as child, cIdx (child.id)}
									{@const childKind = getKind(child, false)}
									{@const childExpanded = Boolean(expandedChildIds[child.id])}
									{@const cWarn = !child.hidden ? getDisabledFeatureInfo(child) : null}
									{@const cPage = matchInternalPage(child)}
									{@const inChildDrag = dragState?.scope === "child" && dragState?.parentIdx === idx}
									{@const isDraggingChild = inChildDrag && dragState?.fromIdx === cIdx}
									{@const isShiftedChild = Boolean(inChildDrag && dragState && isShiftedIndex(dragState.fromIdx, dragState.targetIdx, cIdx))}

									<div
										class="nav-child-card"
										class:is-hidden-item={Boolean(child.hidden)}
										class:is-warn={Boolean(cWarn)}
										class:is-dragging={isDraggingChild}
										class:is-shifted={isShiftedChild}
										data-drag-item="child"
										data-drag-id={child.id}
										style={getDragItemStyle("child", idx, cIdx)}
									>
										<div class="nav-child-head">
											<button
												type="button"
												class="nav-drag-handle nav-drag-handle--sm"
												aria-label={`拖动排序：${displayLabel(child)}（也可用键盘上下方向键）`}
												title="按住上下拖动排序（支持方向键）"
												onpointerdown={(e) => startDrag(e, "child", idx, child.id)}
												onkeydown={(e) => onHandleKeydown(e, "child", idx, cIdx)}
											>
												<Icon icon="material-symbols:drag-indicator" class="text-lg" />
											</button>
											<button type="button" class="nav-item-toggle" onclick={() => toggleChildExpand(child.id)}>
												<Icon
													icon={childExpanded ? "material-symbols:expand-more-rounded" : "material-symbols:chevron-right-rounded"}
													class="text-lg text-[var(--on-surface-variant)] shrink-0"
												/>
												<Icon icon={child.icon || "material-symbols:link"} class="text-lg text-[var(--primary)] shrink-0" />
												<span class="min-w-0 flex-1 text-left">
													<span class="block text-sm font-medium text-[var(--on-surface)] truncate">{displayLabel(child)}</span>
													<span class="block text-xs text-[var(--on-surface-variant)] truncate">{child.url || "/"}</span>
												</span>
											</button>

											<div class="flex items-center gap-1 shrink-0">
												{#if child.hidden}
													<span class="nav-pill nav-pill--muted">已隐藏</span>
												{:else if cWarn}
													<span class="nav-pill nav-pill--warn">页面已关闭</span>
												{/if}
												<IconButton
													label={child.hidden ? "显示子菜单" : "隐藏子菜单"}
													onclick={() => { child.hidden = !child.hidden; markDirty(); }}
												>
													<Icon icon={child.hidden ? "material-symbols:visibility-off-outline-rounded" : "material-symbols:visibility-outline-rounded"} class="text-base" />
												</IconButton>
												<IconButton label="删除子菜单" onclick={() => removeChildItem(idx, cIdx)}>
													<Icon icon="material-symbols:close-rounded" class="text-base" />
												</IconButton>
											</div>
										</div>

										{#if childExpanded}
											<div class="nav-child-body">
												<div class="flex flex-wrap items-center justify-between gap-2">
													<div class="w-48">
														<SegmentedButton
															label={`子菜单类型-${child.id}`}
															options={[
																{ value: "internal", label: "站内页面" },
																{ value: "external", label: "外部链接" },
															]}
															bind:value={() => childKind, (v) => switchItemKind(child, v as ItemKind)}
														/>
													</div>
													<div class="nav-switch-inline">
														<span class="text-xs text-[var(--on-surface-variant)]">显示此入口</span>
														<Switch
															bind:checked={() => !child.hidden, (checked) => { child.hidden = !checked; markDirty(); }}
															label="显示此入口"
															icons
														/>
													</div>
												</div>

												<div class="nav-form-grid">
													<TextField
														label="子菜单名称"
														bind:value={
															() => displayLabel(child),
															(v) => { child.name = v; markDirty(); }
														}
													/>

													{#if childKind === "internal"}
														<label class="nav-select-field">
															<span class="nav-select-field__label">站内页面</span>
															<select
																class="nav-select"
																value={cPage ? cPage.key : "__custom__"}
																onchange={(e) => selectInternalPage(child, (e.currentTarget as HTMLSelectElement).value)}
															>
																{#each INTERNAL_NAV_PAGES as page (page.key)}
																	<option value={page.key}>
																		{page.label}（{page.url}）{isFeatureDisabled(page.featureKey) ? " · 页面已关闭" : ""}
																	</option>
																{/each}
																<option value="__custom__">自定义站内路径…</option>
															</select>
														</label>
														{#if !cPage}
															<TextField
																class="nav-span-full"
																label="自定义站内路径"
																placeholder="/custom/"
																bind:value={
																	() => child.url || "",
																	(v) => { child.url = v; markDirty(); }
																}
															/>
														{/if}
													{:else}
														<TextField
															type="url"
															label="外部网址"
															placeholder="https://example.com"
															bind:value={
																() => child.url || "",
																(v) => { child.url = v; markDirty(); }
															}
														/>
														<div class="nav-switch-box nav-span-full">
															<span class="text-sm">在新标签页打开</span>
															<Switch
																bind:checked={() => child.external !== false, (checked) => { child.external = checked; markDirty(); }}
																label="在新标签页打开"
																icons
															/>
														</div>
													{/if}

													<div class="nav-icon-row nav-span-full">
														<div class="flex items-center gap-2 min-w-0">
															<span class="nav-item-icon-box">
																<Icon icon={child.icon || "material-symbols:link"} class="text-lg" />
															</span>
															<span class="text-xs text-[var(--on-surface)] truncate">
																{NAV_ICON_CHOICES.find((c) => c.icon === child.icon)?.label || child.icon || "未选图标"}
															</span>
														</div>
														<Button
															variant={iconPickerFor === child.id ? "filled" : "tonal"}
															size="xsmall"
															icon="material-symbols:mood-outline-rounded"
															label={iconPickerFor === child.id ? "收起图标" : "选择图标"}
															onclick={() => { iconPickerFor = iconPickerFor === child.id ? null : child.id; iconSearch = ""; }}
														/>
													</div>

													{#if iconPickerFor === child.id}
														<div class="nav-icon-picker nav-span-full">
															<TextField placeholder="搜索图标…" label="搜索图标" hideLabel bind:value={iconSearch} />
															<div class="nav-icon-grid">
																{#each filteredIcons as choice (choice.icon)}
																	<button
																		type="button"
																		class="nav-icon-choice"
																		class:selected={child.icon === choice.icon}
																		onclick={() => { child.icon = choice.icon; iconPickerFor = null; markDirty(); }}
																	>
																		<Icon icon={choice.icon} class="text-xl" />
																		<span>{choice.label}</span>
																	</button>
																{/each}
															</div>
														</div>
													{/if}
												</div>
											</div>
										{/if}
									</div>
								{:else}
									<p class="text-xs text-[var(--on-surface-variant)] m-0">该分组暂无子菜单，点击上方按钮添加。</p>
								{/each}
							</div>
						{/if}
					</div>
				{/if}
			</div>
		{/each}
	</div>
</div>

<style>
.nav-editor {
	display: flex;
	flex-direction: column;
	gap: 1.125rem;
}

.nav-info-banner {
	display: flex;
	align-items: flex-start;
	gap: 0.625rem;
	padding: 0.75rem 1rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
}

.nav-inline-link {
	border: none;
	background: transparent;
	padding: 0 0.15rem;
	color: var(--primary);
	font-weight: 700;
	cursor: pointer;
	text-decoration: underline;
}

.nav-preview-card {
	padding: 1rem;
	border-radius: var(--shape-corner-l);
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
}

.nav-preview-desktop {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 1rem;
	padding: 0.625rem 1rem;
	border-radius: var(--shape-corner-l);
	background: var(--card-bg);
	box-shadow: var(--m3e-elevation-1);
	border: 1px solid var(--outline-variant);
	min-height: 3.5rem;
	flex-wrap: wrap;
}

.nav-preview-brand {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	color: var(--on-surface);
	white-space: nowrap;
}

.nav-preview-brand-bar {
	width: 0.25rem;
	height: 1.15rem;
	border-radius: 999px;
	background: var(--primary);
	display: inline-block;
}

.nav-preview-links {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.25rem;
}

.nav-preview-group {
	position: relative;
}

.nav-preview-link {
	display: inline-flex;
	align-items: center;
	gap: 0.3rem;
	padding: 0.375rem 0.65rem;
	border-radius: var(--shape-corner-full);
	border: none;
	background: transparent;
	color: var(--on-surface);
	font-size: 0.84rem;
	font-weight: 700;
	cursor: pointer;
	transition: background-color 150ms ease, color 150ms ease;
}

.nav-preview-link:hover,
.nav-preview-link.active {
	background: var(--primary-container);
	color: var(--on-primary-container);
}

.nav-preview-dropdown {
	position: absolute;
	top: calc(100% + 0.35rem);
	left: 0;
	min-width: 10.5rem;
	padding: 0.375rem;
	border-radius: var(--shape-corner-m);
	background: var(--float-panel-bg);
	border: 1px solid var(--outline-variant);
	box-shadow: var(--m3e-elevation-3);
	z-index: 20;
	display: flex;
	flex-direction: column;
	gap: 0.15rem;
}

.nav-preview-dropdown-item {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	padding: 0.45rem 0.65rem;
	border-radius: var(--shape-corner-s);
	font-size: 0.82rem;
	color: var(--on-surface);
}

.nav-preview-dropdown-item:hover {
	background: var(--surface-container-high);
}

.nav-preview-mobile {
	max-width: 19rem;
	margin: 0 auto;
	border-radius: var(--shape-corner-l);
	background: var(--card-bg);
	border: 1px solid var(--outline-variant);
	box-shadow: var(--m3e-elevation-2);
	overflow: hidden;
}

.nav-preview-mobile__head {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	padding: 0.75rem 1rem;
	border-bottom: 1px solid var(--outline-variant);
}

.nav-preview-mobile__list {
	padding: 0.5rem;
	display: flex;
	flex-direction: column;
	gap: 0.2rem;
}

.nav-preview-mobile__item {
	display: flex;
	align-items: center;
	gap: 0.6rem;
	width: 100%;
	padding: 0.55rem 0.75rem;
	border: none;
	border-radius: var(--shape-corner-m);
	background: transparent;
	color: var(--on-surface);
	font-size: 0.85rem;
	cursor: pointer;
}

.nav-preview-mobile__item:hover {
	background: var(--surface-container);
}

.nav-preview-mobile__sub {
	padding-left: 1.75rem;
	display: flex;
	flex-direction: column;
	gap: 0.15rem;
}

.nav-preview-mobile__subitem {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	padding: 0.4rem 0.65rem;
	border-radius: var(--shape-corner-s);
	font-size: 0.82rem;
	color: var(--on-surface-variant);
}

.nav-warning-box {
	display: flex;
	flex-direction: column;
	gap: 0.5rem;
	padding: 0.9rem 1rem;
	border-radius: var(--shape-corner-l);
	background: color-mix(in oklab, var(--admonitions-color-warning, #b45309) 12%, var(--card-bg));
	border: 1px solid color-mix(in oklab, var(--admonitions-color-warning, #b45309) 40%, transparent);
	color: var(--on-surface);
}

.nav-warning-row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
	padding: 0.45rem 0.7rem;
	border-radius: var(--shape-corner-s);
	background: var(--card-bg);
}

.nav-item-card {
	border-radius: var(--shape-corner-l);
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
	overflow: hidden;
	transition: opacity 150ms ease, border-color 150ms ease;
}

.nav-item-card.is-hidden-item,
.nav-child-card.is-hidden-item {
	opacity: 0.65;
	border-style: dashed;
}

.nav-item-card.is-warn,
.nav-child-card.is-warn {
	border-color: color-mix(in oklab, var(--admonitions-color-warning, #b45309) 55%, var(--outline-variant));
}

.is-drag-session > .nav-item-card:not(.is-dragging),
.is-drag-session > .nav-child-card:not(.is-dragging) {
	transition:
		transform 240ms cubic-bezier(0.22, 1, 0.36, 1),
		border-color 180ms ease,
		background-color 180ms ease;
	will-change: transform;
}

.nav-item-card.is-dragging,
.nav-child-card.is-dragging {
	position: relative;
	z-index: 30;
	border-color: var(--primary);
	background: color-mix(in oklab, var(--primary) 10%, var(--card-bg, var(--surface-container)));
	box-shadow: var(--m3e-elevation-4), 0 0 0 2px color-mix(in oklab, var(--primary) 45%, transparent);
	transition: box-shadow 160ms ease, border-color 160ms ease, background-color 160ms ease;
	will-change: transform;
}

.nav-item-card.is-shifted,
.nav-child-card.is-shifted {
	border-color: color-mix(in oklab, var(--primary) 42%, var(--outline-variant));
}

.nav-drag-handle {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 2rem;
	height: 2.25rem;
	border: none;
	border-radius: var(--shape-corner-s);
	background: transparent;
	color: var(--on-surface-variant);
	cursor: grab;
	touch-action: none;
	flex-shrink: 0;
	transition: background-color 120ms ease, color 120ms ease;
}

.nav-drag-handle:hover {
	background: color-mix(in oklab, var(--on-surface) 8%, transparent);
	color: var(--primary);
}

.nav-drag-handle:active {
	cursor: grabbing;
	background: var(--primary-container);
	color: var(--on-primary-container);
}

.nav-drag-handle:focus-visible {
	outline: 2px solid var(--primary);
	outline-offset: 2px;
}

.nav-drag-handle--sm {
	width: 1.75rem;
	height: 2rem;
}

.nav-item-head {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
	padding: 0.65rem 0.85rem;
}

.nav-item-toggle {
	display: flex;
	align-items: center;
	gap: 0.625rem;
	flex: 1 1 200px;
	min-width: 0;
	border: none;
	background: transparent;
	padding: 0.15rem 0;
	cursor: pointer;
	color: inherit;
}

.nav-item-icon-box {
	width: 2.1rem;
	height: 2.1rem;
	border-radius: var(--shape-corner-m);
	background: var(--primary-container);
	color: var(--on-primary-container);
	display: grid;
	place-items: center;
	flex-shrink: 0;
}

.nav-item-body {
	padding: 0.9rem 1rem 1rem;
	border-top: 1px solid var(--outline-variant);
	background: var(--card-bg);
	display: flex;
	flex-direction: column;
	gap: 0.9rem;
}

.nav-form-grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 0.75rem;
}

.nav-span-full {
	grid-column: 1 / -1;
}

.nav-select-field {
	display: flex;
	flex-direction: column;
	gap: 0.35rem;
}

.nav-select-field__label {
	font-size: 0.78rem;
	font-weight: 600;
	color: var(--on-surface-variant);
}

.nav-select {
	width: 100%;
	min-height: 3.1rem;
	padding: 0.6rem 0.85rem;
	border-radius: var(--shape-corner-s);
	border: 1px solid var(--outline-variant);
	background: var(--field-filled-bg, var(--surface-container-high));
	color: var(--on-surface);
	font-size: 0.9rem;
}

.nav-switch-inline {
	display: inline-flex;
	align-items: center;
	gap: 0.5rem;
}

.nav-switch-box {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.75rem;
	padding: 0.6rem 0.85rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface-container-low);
}

.nav-icon-row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 0.625rem;
	padding: 0.55rem 0.75rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface-container-low);
}

.nav-icon-picker {
	display: flex;
	flex-direction: column;
	gap: 0.625rem;
	padding: 0.75rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface-container-low);
	border: 1px dashed var(--outline-variant);
}

.nav-icon-grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(5.2rem, 1fr));
	gap: 0.4rem;
	max-height: 13rem;
	overflow-y: auto;
}

.nav-icon-choice {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 0.25rem;
	padding: 0.5rem 0.35rem;
	border-radius: var(--shape-corner-s);
	border: 1px solid transparent;
	background: var(--card-bg);
	color: var(--on-surface);
	font-size: 0.72rem;
	cursor: pointer;
}

.nav-icon-choice:hover {
	background: var(--surface-container-high);
}

.nav-icon-choice.selected {
	background: var(--primary-container);
	color: var(--on-primary-container);
	border-color: var(--primary);
	font-weight: 700;
}

.nav-child-card {
	border-radius: var(--shape-corner-m);
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
	overflow: hidden;
}

.nav-child-head {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 0.4rem;
	padding: 0.5rem 0.7rem;
}

.nav-child-body {
	padding: 0.75rem;
	border-top: 1px solid var(--outline-variant);
	background: var(--card-bg);
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
}

.nav-pill {
	display: inline-flex;
	align-items: center;
	padding: 0.15rem 0.55rem;
	border-radius: var(--shape-corner-full);
	font-size: 0.72rem;
	font-weight: 700;
}

.nav-pill--muted {
	background: var(--surface-container-highest);
	color: var(--on-surface-variant);
}

.nav-pill--warn {
	background: color-mix(in oklab, var(--admonitions-color-warning, #b45309) 18%, transparent);
	color: var(--admonitions-color-warning, #b45309);
}

@media (max-width: 768px) {
	.nav-form-grid {
		grid-template-columns: 1fr;
	}
}
</style>
