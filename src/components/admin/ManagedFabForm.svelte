<script lang="ts">
import Button from "@components/atoms/action/Button.svelte";
import IconButton from "@components/atoms/action/IconButton.svelte";
import AccentBar from "@components/atoms/display/AccentBar.svelte";
import SegmentedButton from "@components/atoms/selection/SegmentedButton.svelte";
import Switch from "@components/atoms/selection/Switch.svelte";
import Icon from "@iconify/svelte";

let {
	value = $bindable<any>({}),
	onChange = () => {},
	disabled = false,
}: {
	value: any;
	onChange?: () => void;
	disabled?: boolean;
} = $props();

type FabItemType = "top" | "toc" | "comment" | "home";
type FabDevice = "mobile" | "tablet" | "desktop";

interface FabItemMeta {
	type: FabItemType;
	label: string;
	icon: string;
	desc: string;
	defaultItem: Record<string, any>;
}

const FAB_CATALOG: FabItemMeta[] = [
	{
		type: "top",
		label: "返回顶部",
		icon: "material-symbols:keyboard-arrow-up-rounded",
		desc: "滚动越过首屏横幅后浮现，点击平滑回到页面顶部。",
		defaultItem: {
			type: "top",
			enable: true,
			devices: ["mobile", "tablet", "desktop"],
		},
	},
	{
		type: "toc",
		label: "悬浮目录",
		icon: "material-symbols:format-list-bulleted-rounded",
		desc: "弹窗式文章目录导航；桌面端已有侧栏目录，默认限移动端与平板文章页。",
		defaultItem: {
			type: "toc",
			enable: true,
			devices: ["mobile", "tablet"],
			pages: ["post"],
			depth: 3,
			closeOnSelect: true,
		},
	},
	{
		type: "comment",
		label: "直达评论区",
		icon: "material-symbols:chat-bubble-outline-rounded",
		desc: "平滑滚动至评论区；仅在站点已开启评论系统且当前页支持评论时渲染。",
		defaultItem: {
			type: "comment",
			enable: true,
			devices: ["mobile", "tablet"],
			pages: ["post"],
		},
	},
	{
		type: "home",
		label: "返回首页",
		icon: "material-symbols:home-outline-rounded",
		desc: "在非首页子路由快速返回站点首页。",
		defaultItem: {
			type: "home",
			enable: true,
			onlySubPages: true,
		},
	},
];

const FAB_META_MAP: Record<string, FabItemMeta> = Object.fromEntries(
	FAB_CATALOG.map((item) => [item.type, item]),
);

const DEVICE_LABELS: Record<FabDevice, string> = {
	mobile: "移动端",
	tablet: "平板",
	desktop: "桌面端",
};

const ALL_DEVICES: FabDevice[] = ["mobile", "tablet", "desktop"];

const PAGE_LABELS: Record<string, string> = {
	home: "首页",
	post: "文章页",
	archive: "归档",
	friends: "友链",
	moments: "动态",
	anime: "番剧",
	compass: "探索",
	skills: "技能",
	projects: "项目",
	devices: "设备",
	games: "游戏",
	timeline: "时间线",
	albums: "相册",
	about: "关于",
	categories: "分类",
	tags: "标签",
	series: "专栏",
	rss: "RSS",
	atom: "Atom",
	notFound: "404",
};

const safe = $derived(
	value && typeof value === "object" && !Array.isArray(value) ? value : {},
);

const enable = $derived(Boolean(safe.enable ?? true));
const align = $derived<"start" | "end">(safe.align === "start" ? "start" : "end");
const size = $derived<"small" | "regular">(safe.size === "small" ? "small" : "regular");
const hasUnsupportedSize = $derived(
	typeof safe.size === "string" && safe.size !== "small" && safe.size !== "regular",
);

const items = $derived<Record<string, any>[]>(
	Array.isArray(safe.items)
		? safe.items.filter((item: unknown): item is Record<string, any> =>
				Boolean(item && typeof item === "object"),
			)
		: [],
);

const missingBuiltins = $derived.by(() => {
	const present = new Set(items.map((item) => String(item.type || "")));
	return FAB_CATALOG.filter((meta) => !present.has(meta.type));
});

let expandedKey = $state<string | null>(null);

function commit(next: Record<string, any>) {
	if (disabled) return;
	value = next;
	onChange();
}

function patchRoot(updates: Record<string, any>) {
	commit({
		...safe,
		enable,
		align,
		size,
		items,
		...updates,
	});
}

function updateItemAt(index: number, updater: (item: Record<string, any>) => Record<string, any>) {
	if (disabled || index < 0 || index >= items.length) return;
	const nextItems = items.map((item, idx) => (idx === index ? updater({ ...item }) : item));
	patchRoot({ items: nextItems });
}

function moveItem(index: number, delta: number) {
	if (disabled) return;
	const target = index + delta;
	if (index < 0 || target < 0 || target >= items.length) return;
	const nextItems = [...items];
	[nextItems[index], nextItems[target]] = [nextItems[target], nextItems[index]];
	patchRoot({ items: nextItems });
}

function addMissingBuiltin(meta: FabItemMeta) {
	if (disabled) return;
	const clone = JSON.parse(JSON.stringify(meta.defaultItem));
	patchRoot({ items: [...items, clone] });
}

function toggleDevice(index: number, device: FabDevice) {
	updateItemAt(index, (item) => {
		const rawDevices = Array.isArray(item.devices) ? item.devices : [];
		const current: FabDevice[] =
			rawDevices.length === 0
				? [...ALL_DEVICES]
				: rawDevices.filter(
						(d: unknown): d is FabDevice =>
							d === "mobile" || d === "tablet" || d === "desktop",
					);
		const exists = current.includes(device);
		if (exists && current.length <= 1) {
			// Keep at least one device target so the item does not accidentally drop into empty/all-device ambiguity
			return item;
		}
		const nextDevices = exists
			? current.filter((d) => d !== device)
			: ALL_DEVICES.filter((d) => d === device || current.includes(d));
		return { ...item, devices: nextDevices };
	});
}

function formatDevicesSummary(raw: unknown): string {
	if (!Array.isArray(raw) || raw.length === 0 || raw.length === 3) {
		return "全设备";
	}
	const labels = raw
		.filter((d): d is FabDevice => d === "mobile" || d === "tablet" || d === "desktop")
		.map((d) => DEVICE_LABELS[d]);
	return labels.length ? labels.join(" / ") : "全设备";
}

function formatPagesSummary(raw: unknown): string {
	if (!Array.isArray(raw) || raw.length === 0) {
		return "全部页面";
	}
	return raw.map((p) => PAGE_LABELS[String(p)] ?? String(p)).join("、");
}

function itemRowKey(item: Record<string, any>, idx: number): string {
	return `${String(item.type || "unknown")}-${idx}`;
}
</script>

<div class="ms-stack">
	<!-- 1. 全局外观与停靠 -->
	<section class="ms-card">
		<div class="ms-card__head">
			<AccentBar size="small" />
			<div class="min-w-0">
				<h3 class="ms-card__title">悬浮按钮栏（FAB）总控</h3>
				<p class="ms-card__desc">控制角落悬浮控制流的整体开关、停靠侧与按钮尺寸；现有偏移边距配置将原样保留。</p>
			</div>
		</div>

		<div class="ms-switch-row">
			<div class="min-w-0">
				<div class="ms-switch-row__title">启用悬浮按钮栏</div>
				<div class="ms-switch-row__desc">关闭后零 DOM 与零悬浮脚本输出。</div>
			</div>
			<Switch
				bind:checked={
					() => enable,
					(v) => patchRoot({ enable: v })
				}
				label="启用悬浮按钮栏"
				{disabled}
				icons
			/>
		</div>

		<div class="ms-grid ms-grid--2" class:ms-dimmed={!enable}>
			<div class="ms-field-block">
				<span class="ms-label">停靠位置（align）</span>
				<div class:ms-disabled-wrap={disabled || !enable}>
					<SegmentedButton
						label="悬浮按钮停靠位置"
						options={[
							{ value: "start", label: "左下角 (start)" },
							{ value: "end", label: "右下角 (end)" },
						]}
						disabled={disabled || !enable}
						bind:value={
							() => align,
							(v) => patchRoot({ align: v === "start" ? "start" : "end" })
						}
					/>
				</div>
				<span class="ms-field-hint">默认停靠右下角（end）。</span>
			</div>

			<div class="ms-field-block">
				<span class="ms-label">按钮尺寸（size）</span>
				<div class:ms-disabled-wrap={disabled || !enable}>
					<SegmentedButton
						label="悬浮按钮尺寸"
						options={[
							{ value: "small", label: "紧凑 40px (small)" },
							{ value: "regular", label: "标准 56px (regular)" },
						]}
						disabled={disabled || !enable}
						bind:value={
							() => size,
							(v) => patchRoot({ size: v === "small" ? "small" : "regular" })
						}
					/>
				</div>
				<span class="ms-field-hint">
					{#if hasUnsupportedSize}
						原配置值为 "{safe.size}"，实际类型仅支持 small / regular，修改后将保存为标准枚举值。
					{:else}
						仅支持 M3E 规范中的 small（40px）与 regular（56px）。
					{/if}
				</span>
			</div>
		</div>

		{#if safe.offset && typeof safe.offset === "object"}
			<div class="ms-preserved-bar">
				<Icon icon="material-symbols:straighten-rounded" class="text-base text-[var(--primary)] shrink-0" />
				<span>已保留视口边距配置：</span>
				{#if safe.offset.bottom}
					<code class="ms-code">bottom: {safe.offset.bottom}</code>
				{/if}
				{#if safe.offset.right}
					<code class="ms-code">right: {safe.offset.right}</code>
				{/if}
			</div>
		{/if}
	</section>

	<!-- 2. 逐项开关、排序与保留限制 -->
	<section class="ms-card" class:ms-dimmed={!enable}>
		<div class="ms-card__head">
			<AccentBar size="small" />
			<div class="min-w-0 flex-1">
				<div class="flex flex-wrap items-center gap-2">
					<h3 class="ms-card__title">按钮项开关与顺序</h3>
					<span class="ms-count-pill">
						{items.filter((i) => i.enable).length} / {items.length} 已启用
					</span>
				</div>
				<p class="ms-card__desc">
					调整每一项的启用状态与数组顺序；各按钮的设备限制、页面范围及专属参数将完整保留。
				</p>
			</div>
		</div>

		<div class="ms-info-note">
			<Icon icon="material-symbols:info-outline-rounded" class="text-base text-[var(--primary)] shrink-0 mt-0.5" />
			<span>
				提示：主题当前仅内置 4 类标准按钮（top / toc / comment / home），其中直达评论按钮仅在站点已开启有效评论系统时才会显示。
			</span>
		</div>

		{#if items.length === 0}
			<div class="ms-empty">当前未配置任何 FAB 按钮项，可从下方添加内置按钮。</div>
		{:else}
			<div class="ms-item-list">
				{#each items as item, idx (itemRowKey(item, idx))}
					{@const rowKey = itemRowKey(item, idx)}
					{@const meta = FAB_META_MAP[String(item.type || "")]}
					{@const isExpanded = expandedKey === rowKey}
					{@const activeDevices =
						Array.isArray(item.devices) && item.devices.length > 0
							? item.devices
							: ALL_DEVICES}
					<div class="ms-fab-item" class:ms-fab-item--enabled={Boolean(item.enable)}>
						<div class="ms-fab-item__main">
							<div class="ms-fab-item__left">
								<span class="ms-order-badge">{idx + 1}</span>
								<span class="ms-icon-badge">
									<Icon
										icon={meta?.icon ?? "material-symbols:smart-button-rounded"}
										class="text-lg"
									/>
								</span>
								<div class="min-w-0">
									<div class="flex flex-wrap items-center gap-2">
										<span class="ms-switch-row__title">
											{meta?.label ?? `自定义项 (${String(item.type || "unknown")})`}
										</span>
										<code class="ms-code">{String(item.type || "unknown")}</code>
									</div>
									<div class="ms-switch-row__desc">
										{meta?.desc ?? "保留原始未知类型项及其字段。"}
									</div>
									<div class="ms-constraint-badges">
										<span class="ms-badge">设备：{formatDevicesSummary(item.devices)}</span>
										<span class="ms-badge">页面：{formatPagesSummary(item.pages)}</span>
										{#if item.type === "toc"}
											<span class="ms-badge">深度：{item.depth ?? 3} 级</span>
											<span class="ms-badge">
												{item.closeOnSelect === false ? "点击后保持展开" : "点击后自动收起"}
											</span>
										{:else if item.type === "home"}
											<span class="ms-badge">
												{item.onlySubPages === false ? "含首页均显示" : "仅子页面显示"}
											</span>
										{:else if item.type === "top" && item.scrollThresholdRatio !== undefined}
											<span class="ms-badge">滚动阈值：{item.scrollThresholdRatio}</span>
										{:else if item.type === "comment" && item.targetSelector}
											<span class="ms-badge">目标：{item.targetSelector}</span>
										{/if}
									</div>
								</div>
							</div>

							<div class="ms-fab-item__controls">
								<IconButton
									size="xsmall"
									label="上移"
									disabled={disabled || idx === 0}
									onclick={() => moveItem(idx, -1)}
								>
									<Icon icon="material-symbols:arrow-upward-rounded" class="text-base" />
								</IconButton>
								<IconButton
									size="xsmall"
									label="下移"
									disabled={disabled || idx === items.length - 1}
									onclick={() => moveItem(idx, 1)}
								>
									<Icon icon="material-symbols:arrow-downward-rounded" class="text-base" />
								</IconButton>
								<IconButton
									size="xsmall"
									label={isExpanded ? "收起限制详情" : "展开限制详情"}
									ariaExpanded={isExpanded}
									onclick={() => (expandedKey = isExpanded ? null : rowKey)}
								>
									<Icon
										icon={isExpanded
											? "material-symbols:expand-less-rounded"
											: "material-symbols:tune-rounded"}
										class="text-base"
									/>
								</IconButton>
								<Switch
									bind:checked={
										() => Boolean(item.enable),
										(v) => updateItemAt(idx, (cur) => ({ ...cur, enable: v }))
									}
									label={`启用 ${meta?.label ?? item.type}`}
									{disabled}
									icons
								/>
							</div>
						</div>

						{#if isExpanded}
							<div class="ms-fab-item__detail">
								<div class="ms-field-block">
									<span class="ms-label">允许显示的设备范围（devices，至少保留一项）</span>
									<div class="ms-inline-chips">
										{#each ALL_DEVICES as dev (dev)}
											{@const checked = activeDevices.includes(dev)}
											<button
												type="button"
												class="ms-toggle-chip"
												class:ms-toggle-chip--active={checked}
												disabled={disabled || (checked && activeDevices.length <= 1)}
												onclick={() => toggleDevice(idx, dev)}
											>
												{#if checked}
													<Icon icon="material-symbols:check-rounded" class="text-sm" />
												{/if}
												<span>{DEVICE_LABELS[dev]}</span>
											</button>
										{/each}
									</div>
								</div>

								{#if item.type === "toc"}
									<div class="ms-grid ms-grid--2">
										<div class="ms-field-block">
											<span class="ms-label">目录抓取深度（depth）</span>
											<div class:ms-disabled-wrap={disabled}>
												<SegmentedButton
													label="目录抓取深度"
													options={[
														{ value: "1", label: "1 级" },
														{ value: "2", label: "2 级" },
														{ value: "3", label: "3 级" },
													]}
													{disabled}
													bind:value={
														() => String(item.depth === 1 || item.depth === 2 ? item.depth : 3),
														(v) =>
															updateItemAt(idx, (cur) => ({
																...cur,
																depth: Number(v) as 1 | 2 | 3,
															}))
													}
												/>
											</div>
										</div>
										<div class="ms-switch-row">
											<div class="min-w-0">
												<div class="ms-switch-row__title">点击标题后自动收起</div>
												<div class="ms-switch-row__desc">对应 closeOnSelect。</div>
											</div>
											<Switch
												bind:checked={
													() => item.closeOnSelect !== false,
													(v) => updateItemAt(idx, (cur) => ({ ...cur, closeOnSelect: v }))
												}
												label="点击标题后自动收起"
												{disabled}
												icons
											/>
										</div>
									</div>
								{:else if item.type === "home"}
									<div class="ms-switch-row">
										<div class="min-w-0">
											<div class="ms-switch-row__title">仅在非首页路由显示（onlySubPages）</div>
											<div class="ms-switch-row__desc">开启后在站点首页自动隐藏返回首页按钮。</div>
										</div>
										<Switch
											bind:checked={
												() => item.onlySubPages !== false,
												(v) => updateItemAt(idx, (cur) => ({ ...cur, onlySubPages: v }))
											}
											label="仅在非首页路由显示"
											{disabled}
											icons
										/>
									</div>
								{/if}

								<div class="ms-preserved-meta">
									<span>页面限制（pages）：<strong>{formatPagesSummary(item.pages)}</strong></span>
									{#if item.type === "top" && item.scrollThresholdRatio !== undefined}
										<span>· 滚动触发阈值（保留）：<code class="ms-code">{item.scrollThresholdRatio}</code></span>
									{/if}
									{#if item.type === "comment" && item.targetSelector}
										<span>· 评论容器选择器（保留）：<code class="ms-code">{item.targetSelector}</code></span>
									{/if}
								</div>
							</div>
						{/if}
					</div>
				{/each}
			</div>
		{/if}

		{#if missingBuiltins.length > 0}
			<div class="ms-missing-bar">
				<span class="text-xs text-[var(--on-surface-variant)]">补齐缺失的内置按钮：</span>
				<div class="flex flex-wrap gap-1.5">
					{#each missingBuiltins as meta (meta.type)}
						<Button
							variant="tonal"
							size="xsmall"
							icon={meta.icon}
							label={`添加 ${meta.label}`}
							{disabled}
							onclick={() => addMissingBuiltin(meta)}
						/>
					{/each}
				</div>
			</div>
		{/if}
	</section>
</div>

<style>
.ms-stack {
	display: flex;
	flex-direction: column;
	gap: 1rem;
	min-width: 0;
}

.ms-card {
	display: flex;
	flex-direction: column;
	gap: 0.9rem;
	padding: 1.1rem;
	border-radius: var(--shape-corner-l);
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
	min-width: 0;
}

.ms-card__head {
	display: flex;
	align-items: flex-start;
	gap: 0.6rem;
}

.ms-card__title {
	margin: 0;
	font-size: 1rem;
	font-weight: 700;
	color: var(--on-surface);
	line-height: 1.35;
}

.ms-card__desc {
	margin: 0.2rem 0 0;
	font-size: 0.78rem;
	color: var(--on-surface-variant);
	line-height: 1.45;
}

.ms-switch-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.75rem;
	padding: 0.7rem 0.9rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px solid var(--outline-variant);
}

.ms-switch-row__title {
	font-size: 0.875rem;
	font-weight: 600;
	color: var(--on-surface);
}

.ms-switch-row__desc {
	font-size: 0.75rem;
	color: var(--on-surface-variant);
	margin-top: 0.15rem;
	line-height: 1.4;
}

.ms-grid {
	display: grid;
	gap: 0.85rem;
	min-width: 0;
}

.ms-grid--2 {
	grid-template-columns: repeat(2, minmax(0, 1fr));
}

.ms-field-block {
	display: flex;
	flex-direction: column;
	gap: 0.35rem;
	min-width: 0;
}

.ms-label {
	font-size: 0.78rem;
	font-weight: 600;
	color: var(--on-surface-variant);
}

.ms-field-hint {
	font-size: 0.74rem;
	color: var(--on-surface-variant);
	padding-left: 0.25rem;
}

.ms-preserved-bar {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.4rem;
	padding: 0.55rem 0.8rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px dashed var(--outline-variant);
	font-size: 0.75rem;
	color: var(--on-surface-variant);
}

.ms-info-note {
	display: flex;
	align-items: flex-start;
	gap: 0.45rem;
	padding: 0.6rem 0.8rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px solid var(--outline-variant);
	font-size: 0.76rem;
	line-height: 1.45;
	color: var(--on-surface-variant);
}

.ms-count-pill {
	display: inline-flex;
	align-items: center;
	padding: 0.08rem 0.5rem;
	border-radius: var(--shape-corner-s);
	background: var(--surface-container-high);
	color: var(--on-surface-variant);
	font-size: 0.72rem;
	font-weight: 700;
}

.ms-code {
	padding: 0.06rem 0.38rem;
	border-radius: 0.35rem;
	background: var(--surface-container-high);
	color: var(--on-surface-variant);
	font-size: 0.72rem;
	font-family: var(--m3e-font-mono-family, var(--font-mono));
}

.ms-item-list {
	display: flex;
	flex-direction: column;
	gap: 0.65rem;
}

.ms-fab-item {
	display: flex;
	flex-direction: column;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px solid var(--outline-variant);
	overflow: hidden;
	transition: border-color 150ms ease;
}

.ms-fab-item--enabled {
	border-color: color-mix(in oklab, var(--primary) 50%, var(--outline-variant));
}

.ms-fab-item__main {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.75rem;
	padding: 0.8rem 0.9rem;
}

.ms-fab-item__left {
	display: flex;
	align-items: flex-start;
	gap: 0.65rem;
	min-width: 0;
	flex: 1;
}

.ms-fab-item__controls {
	display: flex;
	align-items: center;
	gap: 0.25rem;
	flex-shrink: 0;
}

.ms-order-badge {
	display: inline-grid;
	place-items: center;
	width: 1.4rem;
	height: 1.4rem;
	margin-top: 0.3rem;
	border-radius: 9999px;
	background: var(--primary-container);
	color: var(--on-primary-container);
	font-size: 0.72rem;
	font-weight: 700;
	flex-shrink: 0;
}

.ms-icon-badge {
	display: grid;
	place-items: center;
	width: 2rem;
	height: 2rem;
	border-radius: var(--shape-corner-s);
	background: var(--btn-regular-bg);
	color: var(--primary);
	flex-shrink: 0;
}

.ms-constraint-badges {
	display: flex;
	flex-wrap: wrap;
	gap: 0.35rem;
	margin-top: 0.45rem;
}

.ms-badge {
	display: inline-flex;
	align-items: center;
	padding: 0.08rem 0.48rem;
	border-radius: var(--shape-corner-s);
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
	color: var(--on-surface-variant);
	font-size: 0.7rem;
	font-weight: 600;
}

.ms-fab-item__detail {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	padding: 0.8rem 0.9rem;
	border-top: 1px dashed var(--outline-variant);
	background: var(--surface-container-lowest, var(--surface-container-low));
}

.ms-inline-chips {
	display: flex;
	flex-wrap: wrap;
	gap: 0.4rem;
}

.ms-toggle-chip {
	display: inline-flex;
	align-items: center;
	gap: 0.25rem;
	height: 1.95rem;
	padding: 0 0.7rem;
	border-radius: var(--shape-corner-full);
	border: 1px solid var(--outline-variant);
	background: var(--surface);
	color: var(--on-surface-variant);
	font-size: 0.76rem;
	font-weight: 600;
	cursor: pointer;
}

.ms-toggle-chip--active {
	background: var(--secondary-container);
	color: var(--on-secondary-container);
	border-color: transparent;
}

.ms-toggle-chip:disabled {
	opacity: 0.5;
	cursor: not-allowed;
}

.ms-preserved-meta {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.35rem;
	font-size: 0.74rem;
	color: var(--on-surface-variant);
}

.ms-missing-bar {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
	padding: 0.65rem 0.85rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px dashed var(--outline-variant);
}

.ms-empty {
	padding: 1.25rem;
	text-align: center;
	font-size: 0.82rem;
	color: var(--on-surface-variant);
	border-radius: var(--shape-corner-m);
	border: 1px dashed var(--outline-variant);
	background: var(--surface);
}

.ms-disabled-wrap {
	opacity: 0.5;
	pointer-events: none;
}

.ms-dimmed {
	opacity: 0.65;
}

@media (max-width: 768px) {
	.ms-card {
		padding: 0.9rem;
	}
	.ms-grid--2 {
		grid-template-columns: 1fr;
	}
	.ms-fab-item__main {
		flex-direction: column;
		align-items: stretch;
	}
	.ms-fab-item__controls {
		justify-content: flex-end;
	}
}
</style>
