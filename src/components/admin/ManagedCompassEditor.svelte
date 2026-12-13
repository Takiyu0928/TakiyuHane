<script lang="ts">
import Button from "@components/atoms/action/Button.svelte";
import IconButton from "@components/atoms/action/IconButton.svelte";
import AccentBar from "@components/atoms/display/AccentBar.svelte";
import Select from "@components/atoms/input/Select.svelte";
import TextField from "@components/atoms/input/TextField.svelte";
import Icon from "@iconify/svelte";

let {
	value = $bindable<any>([]),
	onChange = () => {},
	disabled = false,
}: {
	value: any;
	onChange?: () => void;
	disabled?: boolean;
} = $props();

type AIToolCategory =
	| "chat"
	| "coding"
	| "image"
	| "audio"
	| "video"
	| "writing"
	| "search"
	| "other";

type AIToolFrequency = "daily" | "weekly" | "occasional" | "experimental";
type LocaleKey = "en" | "zh_CN" | "zh_TW" | "ja";

const CATEGORY_ITEMS: Array<{ value: AIToolCategory; label: string }> = [
	{ value: "chat", label: "AI · 对话 (chat)" },
	{ value: "coding", label: "AI · 编程 (coding)" },
	{ value: "image", label: "AI · 图像 (image)" },
	{ value: "audio", label: "AI · 音频 (audio)" },
	{ value: "video", label: "AI · 视频 (video)" },
	{ value: "writing", label: "AI · 写作 (writing)" },
	{ value: "search", label: "AI · 搜索 (search)" },
	{ value: "other", label: "AI · 其他 (other)" },
];

const CATEGORY_SHORT: Record<string, string> = {
	chat: "对话",
	coding: "编程",
	image: "图像",
	audio: "音频",
	video: "视频",
	writing: "写作",
	search: "搜索",
	other: "其他",
};

const FREQUENCY_ITEMS: Array<{ value: AIToolFrequency; label: string }> = [
	{ value: "daily", label: "每日高频 (daily)" },
	{ value: "weekly", label: "每周常用 (weekly)" },
	{ value: "occasional", label: "偶尔使用 (occasional)" },
	{ value: "experimental", label: "尝鲜探索 (experimental)" },
];

const FREQUENCY_SHORT: Record<string, string> = {
	daily: "每日",
	weekly: "每周",
	occasional: "偶尔",
	experimental: "尝鲜",
};

const VALID_CATEGORIES = new Set<string>(CATEGORY_ITEMS.map((c) => c.value));
const VALID_FREQUENCIES = new Set<string>(FREQUENCY_ITEMS.map((f) => f.value));

const list = $derived<Record<string, any>[]>(
	Array.isArray(value)
		? value.filter((item: unknown): item is Record<string, any> =>
				Boolean(item && typeof item === "object"),
			)
		: [],
);

let selectedIndex = $state(0);
let searchQuery = $state("");
let tagDraft = $state("");
let confirmDeleteIdx = $state<number | null>(null);
let showExtraLocales = $state(false);
let lastEmittedRef: unknown = null;
let lastSyncedSelection = -1;

$effect(() => {
	const currentRef = value;
	const len = list.length;
	const isExternal = currentRef !== lastEmittedRef;

	if (len === 0) {
		selectedIndex = -1;
		confirmDeleteIdx = null;
		if (isExternal) tagDraft = "";
		lastSyncedSelection = -1;
		return;
	}

	if (selectedIndex < 0 || selectedIndex >= len) {
		selectedIndex = Math.min(Math.max(selectedIndex, 0), len - 1);
	}

	if (isExternal || lastSyncedSelection !== selectedIndex) {
		tagDraft = "";
		confirmDeleteIdx = null;
		const cur = list[selectedIndex];
		const hasExtraDesc = Boolean(cur?.description?.zh_TW || cur?.description?.ja);
		const hasExtraUsage = Boolean(cur?.usage?.zh_TW || cur?.usage?.ja);
		if (hasExtraDesc || hasExtraUsage) {
			showExtraLocales = true;
		}
		lastSyncedSelection = selectedIndex;
	}
});

const selectedItem = $derived<Record<string, any> | null>(
	selectedIndex >= 0 && selectedIndex < list.length ? list[selectedIndex] : null,
);

function hasValidHttpUrl(raw: unknown): boolean {
	if (typeof raw !== "string") return false;
	const trimmed = raw.trim();
	// Matches shirones/config/data/compass.ts: /^https?:\/\//
	return /^https?:\/\/\S+/.test(trimmed);
}

const visibleOnCompassCount = $derived(
	list.filter((item) => hasValidHttpUrl(item.url)).length,
);

const idCounts = $derived.by(() => {
	const map = new Map<string, number>();
	for (const item of list) {
		const id = String(item.id || "").trim();
		if (id) map.set(id, (map.get(id) ?? 0) + 1);
	}
	return map;
});

function getItemIssues(item: Record<string, any>): string[] {
	const issues: string[] = [];
	const id = String(item.id || "").trim();
	if (!id) issues.push("缺少 id");
	else if ((idCounts.get(id) ?? 0) > 1) issues.push("id 重复");
	if (!String(item.name || "").trim()) issues.push("缺少名称");
	if (!String(item.icon || "").trim()) issues.push("缺少图标");
	if (!VALID_CATEGORIES.has(String(item.category || ""))) issues.push("分类无效");
	if (!VALID_FREQUENCIES.has(String(item.frequency || ""))) issues.push("频率无效");
	if (!String(item.description?.en || "").trim()) issues.push("缺少英文简介");
	return issues;
}

const filteredEntries = $derived.by(() => {
	const q = searchQuery.trim().toLowerCase();
	return list
		.map((item, index) => ({ item, index }))
		.filter(({ item }) => {
			if (!q) return true;
			const descObj =
				item.description && typeof item.description === "object"
					? Object.values(item.description)
					: [];
			const haystack = [
				item.id,
				item.name,
				item.url,
				item.category,
				item.frequency,
				...descObj,
				...(Array.isArray(item.tags) ? item.tags : []),
			]
				.filter(Boolean)
				.join(" ")
				.toLowerCase();
			return haystack.includes(q);
		});
});

function commit(nextList: Record<string, any>[]) {
	if (disabled) return;
	lastEmittedRef = nextList;
	value = nextList;
	onChange();
}

function updateSelected(updater: (cur: Record<string, any>) => Record<string, any>) {
	if (disabled || selectedIndex < 0 || selectedIndex >= list.length) return;
	const next = list.map((item, idx) => (idx === selectedIndex ? updater({ ...item }) : item));
	commit(next);
}

function setLocaleField(
	groupKey: "description" | "usage",
	locale: LocaleKey,
	val: string,
) {
	updateSelected((cur) => {
		const existing =
			cur[groupKey] && typeof cur[groupKey] === "object" && !Array.isArray(cur[groupKey])
				? { ...cur[groupKey] }
				: {};

		if (val === "") {
			delete existing[locale];
		} else {
			existing[locale] = val;
		}

		if (groupKey === "usage") {
			if (Object.keys(existing).length === 0) {
				delete cur.usage;
			} else {
				cur.usage = existing;
			}
		} else {
			// description is a required LocaleString object on AITool
			cur.description = existing;
		}
		return cur;
	});
}

function setOptionalString(field: string, raw: string) {
	updateSelected((cur) => {
		if (raw.trim() === "") {
			delete cur[field];
		} else {
			cur[field] = raw;
		}
		return cur;
	});
}

function makeUniqueId(): string {
	const used = new Set(list.map((i) => String(i.id || "")));
	let n = list.length + 1;
	while (used.has(`ai-tool-${n}`)) n += 1;
	return `ai-tool-${n}`;
}

function addTool() {
	if (disabled) return;
	const newItem: Record<string, any> = {
		id: makeUniqueId(),
		name: "",
		description: { en: "" },
		icon: "material-symbols:smart-toy",
		category: "chat",
		frequency: "occasional",
		url: "https://",
	};
	const next = [...list, newItem];
	searchQuery = "";
	selectedIndex = next.length - 1;
	lastSyncedSelection = -1;
	commit(next);
}

function moveTool(index: number, delta: number) {
	if (disabled) return;
	const target = index + delta;
	if (index < 0 || target < 0 || target >= list.length) return;
	const next = [...list];
	[next[index], next[target]] = [next[target], next[index]];
	if (selectedIndex === index) {
		selectedIndex = target;
		lastSyncedSelection = target;
	} else if (selectedIndex === target) {
		selectedIndex = index;
		lastSyncedSelection = index;
	}
	confirmDeleteIdx = null;
	commit(next);
}

function removeTool(index: number) {
	if (disabled || index < 0 || index >= list.length) return;
	const next = list.filter((_, idx) => idx !== index);
	confirmDeleteIdx = null;
	if (next.length === 0) {
		selectedIndex = -1;
	} else if (index < selectedIndex) {
		selectedIndex -= 1;
	} else if (selectedIndex >= next.length) {
		selectedIndex = next.length - 1;
	}
	lastSyncedSelection = -1;
	commit(next);
}

function addTagsFromDraft() {
	if (disabled || !selectedItem) return;
	const parts = tagDraft
		.split(/[,，\n]/)
		.map((s) => s.trim())
		.filter(Boolean);
	if (parts.length === 0) return;
	const current = Array.isArray(selectedItem.tags)
		? selectedItem.tags.map((t: unknown) => String(t))
		: [];
	const merged = [...current];
	for (const part of parts) {
		if (!merged.includes(part)) merged.push(part);
	}
	tagDraft = "";
	updateSelected((cur) => ({ ...cur, tags: merged }));
}

function removeTag(tagIndex: number) {
	if (disabled || !selectedItem) return;
	const current = Array.isArray(selectedItem.tags) ? [...selectedItem.tags] : [];
	current.splice(tagIndex, 1);
	updateSelected((cur) => {
		if (current.length === 0) {
			delete cur.tags;
		} else {
			cur.tags = current;
		}
		return cur;
	});
}

function isHexColor(raw: string): boolean {
	return /^#[0-9a-fA-F]{6}$/.test(raw.trim());
}
</script>

<div class="ms-stack">
	<div class="ms-alert ms-alert--info">
		<Icon icon="material-symbols:explore-outline-rounded" class="text-lg text-[var(--primary)] shrink-0 mt-0.5" />
		<div class="text-xs leading-relaxed">
			<strong class="block mb-0.5">探索页展示规则（对应 shirones/settings/ai-tools.ts）</strong>
			<span>
				当前共 {list.length} 条记录，其中 <strong>{visibleOnCompassCount}</strong> 条将在探索页展示。
				实际探索页（/compass/ 与 /zh-cn/compass/）<strong>仅展示填写了有效小写 http:// 或 https:// 链接的条目</strong>；中文页副文案使用 <code>description.zh_CN</code>（留空回退 <code>description.en</code>），英文页使用 <code>description.en</code>，繁体/日文等其他语种及原始字段会完整保留。
			</span>
		</div>
	</div>

	<div class="ms-master-detail">
		<!-- 左侧：条目列表 -->
		<aside class="ms-list-panel">
			<div class="ms-list-panel__head">
				<div class="flex items-center gap-2 min-w-0">
					<AccentBar size="small" />
					<h3 class="ms-card__title truncate">工具与导航列表</h3>
					<span class="ms-count-pill">{list.length}</span>
				</div>
				<Button
					variant="filled"
					size="xsmall"
					icon="material-symbols:add-rounded"
					label="新增条目"
					{disabled}
					onclick={addTool}
				/>
			</div>

			{#if list.length > 3}
				<TextField
					label="筛选条目"
					hideLabel
					placeholder="按名称、分类、URL 或简介搜索…"
					bind:value={searchQuery}
				/>
			{/if}

			{#if filteredEntries.length === 0}
				<div class="ms-empty">
					{#if list.length === 0}
						暂无条目，点击上方“新增条目”开始配置探索页导航。
					{:else}
						没有匹配 “{searchQuery}” 的条目。
					{/if}
				</div>
			{:else}
				<div class="ms-entry-list" role="listbox" aria-label="探索条目列表">
					{#each filteredEntries as entry (entry.index)}
						{@const item = entry.item}
						{@const idx = entry.index}
						{@const active = idx === selectedIndex}
						{@const issues = getItemIssues(item)}
						{@const visible = hasValidHttpUrl(item.url)}
						<div class="ms-entry-card" class:ms-entry-card--active={active}>
							<button
								type="button"
								class="ms-entry-card__body"
								role="option"
								aria-selected={active}
								onclick={() => (selectedIndex = idx)}
							>
								<div class="flex items-center gap-2 min-w-0">
									<span class="ms-order-badge">{idx + 1}</span>
									{#if item.color}
										<span
											class="ms-color-dot"
											style={`background:${String(item.color)}`}
											aria-hidden="true"
										></span>
									{/if}
									<span class="ms-entry-card__title">
										{String(item.name || "").trim() || "未命名条目"}
									</span>
								</div>
								<div class="ms-entry-card__meta">
									<span>{CATEGORY_SHORT[String(item.category)] ?? String(item.category || "未知")}</span>
									<span>·</span>
									<span>{FREQUENCY_SHORT[String(item.frequency)] ?? String(item.frequency || "未知")}</span>
									{#if visible}
										<span class="ms-tag-pill ms-tag-pill--ok">探索页可见</span>
									{:else}
										<span class="ms-tag-pill ms-tag-pill--warn">未展示（缺有效 URL）</span>
									{/if}
									{#if issues.length > 0}
										<span class="ms-tag-pill ms-tag-pill--error" title={issues.join("、")}>
											待完善 ({issues.length})
										</span>
									{/if}
								</div>
							</button>

							<div class="ms-entry-card__actions">
								<IconButton
									size="xsmall"
									label="上移"
									disabled={disabled || Boolean(searchQuery.trim()) || idx === 0}
									onclick={() => moveTool(idx, -1)}
								>
									<Icon icon="material-symbols:arrow-upward-rounded" class="text-base" />
								</IconButton>
								<IconButton
									size="xsmall"
									label="下移"
									disabled={disabled || Boolean(searchQuery.trim()) || idx === list.length - 1}
									onclick={() => moveTool(idx, 1)}
								>
									<Icon icon="material-symbols:arrow-downward-rounded" class="text-base" />
								</IconButton>
								{#if confirmDeleteIdx === idx}
									<Button
										variant="filled"
										size="xsmall"
										label="确认删"
										{disabled}
										onclick={() => removeTool(idx)}
									/>
									<Button
										variant="text"
										size="xsmall"
										label="取消"
										onclick={() => (confirmDeleteIdx = null)}
									/>
								{:else}
									<IconButton
										size="xsmall"
										label="删除条目"
										{disabled}
										onclick={() => (confirmDeleteIdx = idx)}
									>
										<Icon icon="material-symbols:delete-outline-rounded" class="text-base" />
									</IconButton>
								{/if}
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</aside>

		<!-- 右侧：字段与多语编辑 -->
		<section class="ms-detail-panel">
			{#if !selectedItem}
				<div class="ms-empty ms-empty--tall">
					<Icon icon="material-symbols:explore-outline-rounded" class="text-3xl opacity-60 mb-2" />
					<div>请从左侧选择一个条目进行编辑，或点击“新增条目”。</div>
				</div>
			{:else}
				{@const selIssues = getItemIssues(selectedItem)}
				{@const idVal = String(selectedItem.id ?? "")}
				{@const idDup = Boolean(idVal.trim()) && (idCounts.get(idVal.trim()) ?? 0) > 1}
				{@const urlVal = String(selectedItem.url ?? "")}
				{@const urlValid = hasValidHttpUrl(urlVal)}
				{@const descObj =
					selectedItem.description && typeof selectedItem.description === "object"
						? selectedItem.description
						: {}}
				{@const usageObj =
					selectedItem.usage && typeof selectedItem.usage === "object"
						? selectedItem.usage
						: {}}
				{@const tagsList = Array.isArray(selectedItem.tags)
					? selectedItem.tags.map((t: unknown) => String(t))
					: []}
				{@const colorVal = String(selectedItem.color ?? "")}

				<div class="ms-detail-panel__head">
					<div class="flex flex-wrap items-center gap-2 min-w-0">
						<AccentBar size="small" />
						<h3 class="ms-card__title truncate">
							{String(selectedItem.name || "").trim() || `第 ${selectedIndex + 1} 项`}
						</h3>
						{#if urlValid}
							<span class="ms-tag-pill ms-tag-pill--ok">探索页可见</span>
						{:else}
							<span class="ms-tag-pill ms-tag-pill--warn">探索页不展示（需有效 HTTP(S) URL）</span>
						{/if}
						{#if selIssues.length > 0}
							<span class="ms-tag-pill ms-tag-pill--error">{selIssues.join(" · ")}</span>
						{/if}
					</div>
				</div>

				<!-- 核心必填字段 -->
				<div class="ms-grid ms-grid--2">
					<div class="ms-field-block">
						<TextField
							label="唯一标识（id，必填）"
							placeholder="如 example-chat"
							{disabled}
							bind:value={
								() => idVal,
								(v) => updateSelected((cur) => ({ ...cur, id: v }))
							}
						/>
						{#if !idVal.trim()}
							<span class="ms-field-error">必填项：条目唯一标识。</span>
						{:else if idDup}
							<span class="ms-field-error">该 id 与列表中其他条目重复，请保持唯一。</span>
						{/if}
					</div>

					<div class="ms-field-block">
						<TextField
							label="工具 / 站点名称（name，必填）"
							placeholder="如 Claude / ChatGPT"
							{disabled}
							bind:value={
								() => String(selectedItem.name ?? ""),
								(v) => updateSelected((cur) => ({ ...cur, name: v }))
							}
						/>
						{#if !String(selectedItem.name ?? "").trim()}
							<span class="ms-field-error">必填项：展示在探索页瓷砖标题。</span>
						{/if}
					</div>

					<div class="ms-field-block ms-span-full">
						<TextField
							type="url"
							label="访问链接（url，探索页展示必需）"
							placeholder="https://example.com"
							{disabled}
							bind:value={
								() => urlVal,
								(v) => setOptionalString("url", v)
							}
						/>
						{#if !urlVal.trim()}
							<span class="ms-field-warn">未填写 URL：数据可保存，但不会显示在探索页（/compass/）。</span>
						{:else if !urlValid}
							<span class="ms-field-error">必须以小写 http:// 或 https:// 开头且包含有效地址，否则探索页会跳过此项。</span>
						{:else}
							<span class="ms-field-hint">有效 HTTP(S) 地址，将按分组渲染到探索页。</span>
						{/if}
					</div>

					<div class="ms-field-block">
						<Select
							label="工具分类（category）"
							required
							items={CATEGORY_ITEMS}
							value={
								VALID_CATEGORIES.has(String(selectedItem.category))
									? String(selectedItem.category)
									: "other"
							}
							{disabled}
							onchange={(v) => updateSelected((cur) => ({ ...cur, category: v }))}
						/>
					</div>

					<div class="ms-field-block">
						<Select
							label="使用频率（frequency）"
							required
							items={FREQUENCY_ITEMS}
							value={
								VALID_FREQUENCIES.has(String(selectedItem.frequency))
									? String(selectedItem.frequency)
									: "occasional"
							}
							{disabled}
							onchange={(v) => updateSelected((cur) => ({ ...cur, frequency: v }))}
						/>
					</div>

					<div class="ms-field-block">
						<div class="flex items-center gap-2">
							<div class="flex-1 min-w-0">
								<TextField
									label="Iconify 图标（icon，必填）"
									placeholder="material-symbols:smart-toy"
									{disabled}
									bind:value={
										() => String(selectedItem.icon ?? ""),
										(v) => updateSelected((cur) => ({ ...cur, icon: v }))
									}
								/>
							</div>
							<span class="ms-icon-preview" title="图标预览">
								<Icon
									icon={
										String(selectedItem.icon || "").trim() ||
										"material-symbols:smart-toy"
									}
									class="text-xl"
								/>
							</span>
						</div>
						{#if !String(selectedItem.icon ?? "").trim()}
							<span class="ms-field-error">必填项：用于分组图标及瓷砖图标。</span>
						{/if}
					</div>

					<div class="ms-field-block">
						<div class="flex items-center gap-2">
							<div class="flex-1 min-w-0">
								<TextField
									label="主题色（color，可选）"
									placeholder="#1A73E8"
									{disabled}
									bind:value={
										() => colorVal,
										(v) => setOptionalString("color", v)
									}
								/>
							</div>
							<input
								type="color"
								class="ms-color-picker"
								aria-label="选择主题色"
								{disabled}
								value={isHexColor(colorVal) ? colorVal : "#1A73E8"}
								oninput={(e) =>
									setOptionalString(
										"color",
										(e.currentTarget as HTMLInputElement).value.toUpperCase(),
									)
								}
							/>
						</div>
						<span class="ms-field-hint">可选十六进制色值，留空则省略该字段。</span>
					</div>
				</div>

				<!-- 多语简介 description -->
				<div class="ms-locale-box">
					<div class="ms-locale-box__head">
						<span class="ms-label">多语简介（description，必填）</span>
						<button
							type="button"
							class="ms-link-btn"
							onclick={() => (showExtraLocales = !showExtraLocales)}
						>
							{showExtraLocales ? "收起繁中 / 日文" : "展开繁中 / 日文"}
						</button>
					</div>

					<div class="ms-grid ms-grid--2">
						<div class="ms-field-block">
							<label class="ms-sublabel" for="ms-compass-desc-en">
								英文简介（description.en · 英文页展示及中文页回退，必填）
							</label>
							<textarea
								id="ms-compass-desc-en"
								class="ms-textarea"
								rows="2"
								placeholder="A concise English description shown on the Compass page..."
								{disabled}
								value={String(descObj.en ?? "")}
								oninput={(e) =>
									setLocaleField(
										"description",
										"en",
										(e.currentTarget as HTMLTextAreaElement).value,
									)
								}
							></textarea>
							{#if !String(descObj.en ?? "").trim()}
								<span class="ms-field-error">英文探索页读取 description.en，中文页在 description.zh_CN 留空时也会回退至此，建议务必填写。</span>
							{/if}
						</div>

						<div class="ms-field-block">
							<label class="ms-sublabel" for="ms-compass-desc-zh">
								简体中文简介（description.zh_CN · 中文页优先展示，留空回退 en）
							</label>
							<textarea
								id="ms-compass-desc-zh"
								class="ms-textarea"
								rows="2"
								placeholder="中文探索页展示的简体中文说明（留空时回退英文简介）…"
								{disabled}
								value={String(descObj.zh_CN ?? "")}
								oninput={(e) =>
									setLocaleField(
										"description",
										"zh_CN",
										(e.currentTarget as HTMLTextAreaElement).value,
									)
								}
							></textarea>
						</div>

						{#if showExtraLocales}
							<div class="ms-field-block">
								<label class="ms-sublabel" for="ms-compass-desc-zhtw">
									繁体中文简介（description.zh_TW，可选）
								</label>
								<textarea
									id="ms-compass-desc-zhtw"
									class="ms-textarea"
									rows="2"
									placeholder="繁體中文簡介…"
									{disabled}
									value={String(descObj.zh_TW ?? "")}
									oninput={(e) =>
										setLocaleField(
											"description",
											"zh_TW",
											(e.currentTarget as HTMLTextAreaElement).value,
										)
									}
								></textarea>
							</div>

							<div class="ms-field-block">
								<label class="ms-sublabel" for="ms-compass-desc-ja">
									日文简介（description.ja，可选）
								</label>
								<textarea
									id="ms-compass-desc-ja"
									class="ms-textarea"
									rows="2"
									placeholder="日本語の説明…"
									{disabled}
									value={String(descObj.ja ?? "")}
									oninput={(e) =>
										setLocaleField(
											"description",
											"ja",
											(e.currentTarget as HTMLTextAreaElement).value,
										)
									}
								></textarea>
							</div>
						{/if}
					</div>
				</div>

				<!-- 多语使用场景 usage（可选） -->
				<div class="ms-locale-box">
					<div class="ms-locale-box__head">
						<span class="ms-label">使用场景备注（usage，可选多语）</span>
						<span class="text-xs text-[var(--on-surface-variant)]">全空时自动省略</span>
					</div>

					<div class="ms-grid ms-grid--2">
						<TextField
							label="英文使用场景（usage.en）"
							placeholder="Daily: writing, brainstorming"
							{disabled}
							bind:value={
								() => String(usageObj.en ?? ""),
								(v) => setLocaleField("usage", "en", v)
							}
						/>
						<TextField
							label="简体中文使用场景（usage.zh_CN）"
							placeholder="每天：写作、思路梳理"
							{disabled}
							bind:value={
								() => String(usageObj.zh_CN ?? ""),
								(v) => setLocaleField("usage", "zh_CN", v)
							}
						/>
						{#if showExtraLocales}
							<TextField
								label="繁体中文使用场景（usage.zh_TW）"
								placeholder="每日：寫作、整理思路"
								{disabled}
								bind:value={
									() => String(usageObj.zh_TW ?? ""),
									(v) => setLocaleField("usage", "zh_TW", v)
								}
							/>
							<TextField
								label="日文使用场景（usage.ja）"
								placeholder="毎日：執筆・アイデア出し"
								{disabled}
								bind:value={
									() => String(usageObj.ja ?? ""),
									(v) => setLocaleField("usage", "ja", v)
								}
							/>
						{/if}
					</div>
				</div>

				<!-- 标签数组 -->
				<div class="ms-field-block">
					<span class="ms-label">标签（tags，可选）</span>
					{#if tagsList.length > 0}
						<div class="ms-inline-chips">
							{#each tagsList as tag, tagIdx (`${tag}-${tagIdx}`)}
								<span class="ms-removable-chip">
									<span>{tag}</span>
									<button
										type="button"
										class="ms-removable-chip__btn"
										aria-label={`移除标签 ${tag}`}
										{disabled}
										onclick={() => removeTag(tagIdx)}
									>
										<Icon icon="material-symbols:close-rounded" class="text-sm" />
									</button>
								</span>
							{/each}
						</div>
					{/if}
					<div class="ms-tag-adder">
						<input
							type="text"
							class="ms-native-input"
							placeholder="输入标签后按回车或点击添加（支持逗号分隔）"
							{disabled}
							bind:value={tagDraft}
							onkeydown={(e) => {
								if (e.key === "Enter") {
									e.preventDefault();
									addTagsFromDraft();
								}
							}}
						/>
						<Button
							variant="tonal"
							size="xsmall"
							icon="material-symbols:add-rounded"
							label="添加标签"
							disabled={disabled || !tagDraft.trim()}
							onclick={addTagsFromDraft}
						/>
					</div>
				</div>
			{/if}
		</section>
	</div>
</div>

<style>
.ms-stack {
	display: flex;
	flex-direction: column;
	gap: 0.9rem;
	min-width: 0;
}

.ms-alert {
	display: flex;
	align-items: flex-start;
	gap: 0.55rem;
	padding: 0.7rem 0.9rem;
	border-radius: var(--shape-corner-m);
	font-size: 0.78rem;
	line-height: 1.5;
}

.ms-alert--info {
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
	color: var(--on-surface-variant);
}

.ms-alert--info code {
	padding: 0.04rem 0.32rem;
	border-radius: 0.3rem;
	background: var(--surface-container-high);
	font-family: var(--m3e-font-mono-family, var(--font-mono));
	font-size: 0.72rem;
}

.ms-master-detail {
	display: grid;
	grid-template-columns: minmax(15rem, 19.5rem) minmax(0, 1fr);
	gap: 1rem;
	align-items: start;
	min-width: 0;
}

.ms-list-panel,
.ms-detail-panel {
	display: flex;
	flex-direction: column;
	gap: 0.85rem;
	padding: 1rem;
	border-radius: var(--shape-corner-l);
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
	min-width: 0;
}

.ms-list-panel__head,
.ms-detail-panel__head {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
}

.ms-card__title {
	margin: 0;
	font-size: 0.98rem;
	font-weight: 700;
	color: var(--on-surface);
}

.ms-count-pill {
	display: inline-flex;
	align-items: center;
	padding: 0.08rem 0.45rem;
	border-radius: var(--shape-corner-s);
	background: var(--surface-container-high);
	color: var(--on-surface-variant);
	font-size: 0.72rem;
	font-weight: 700;
}

.ms-entry-list {
	display: flex;
	flex-direction: column;
	gap: 0.5rem;
	max-height: 40rem;
	overflow-y: auto;
	padding-right: 0.15rem;
}

.ms-entry-card {
	display: flex;
	flex-direction: column;
	gap: 0.4rem;
	padding: 0.65rem 0.75rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px solid var(--outline-variant);
	transition: border-color 150ms ease, background-color 150ms ease;
}

.ms-entry-card--active {
	border-color: var(--primary);
	background: color-mix(in oklab, var(--secondary-container) 55%, var(--surface));
}

.ms-entry-card__body {
	display: flex;
	flex-direction: column;
	gap: 0.3rem;
	padding: 0;
	border: 0;
	background: transparent;
	text-align: left;
	cursor: pointer;
	width: 100%;
	min-width: 0;
}

.ms-entry-card__title {
	font-size: 0.86rem;
	font-weight: 700;
	color: var(--on-surface);
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.ms-entry-card__meta {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.3rem;
	font-size: 0.72rem;
	color: var(--on-surface-variant);
}

.ms-entry-card__actions {
	display: flex;
	align-items: center;
	justify-content: flex-end;
	gap: 0.15rem;
	padding-top: 0.25rem;
	border-top: 1px dashed var(--outline-variant);
}

.ms-order-badge {
	display: inline-grid;
	place-items: center;
	width: 1.3rem;
	height: 1.3rem;
	border-radius: 9999px;
	background: var(--primary-container);
	color: var(--on-primary-container);
	font-size: 0.7rem;
	font-weight: 700;
	flex-shrink: 0;
}

.ms-color-dot {
	width: 0.65rem;
	height: 0.65rem;
	border-radius: 9999px;
	border: 1px solid var(--outline-variant);
	flex-shrink: 0;
}

.ms-tag-pill {
	display: inline-flex;
	align-items: center;
	padding: 0.05rem 0.42rem;
	border-radius: var(--shape-corner-full);
	font-size: 0.68rem;
	font-weight: 700;
}

.ms-tag-pill--ok {
	background: var(--tertiary-container);
	color: var(--on-tertiary-container);
}

.ms-tag-pill--warn {
	background: var(--secondary-container);
	color: var(--on-secondary-container);
}

.ms-tag-pill--error {
	background: var(--error-container);
	color: var(--on-error-container);
}

.ms-grid {
	display: grid;
	gap: 0.8rem;
	min-width: 0;
}

.ms-grid--2 {
	grid-template-columns: repeat(2, minmax(0, 1fr));
}

.ms-span-full {
	grid-column: 1 / -1;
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

.ms-sublabel {
	font-size: 0.74rem;
	font-weight: 600;
	color: var(--on-surface-variant);
}

.ms-field-hint {
	font-size: 0.73rem;
	color: var(--on-surface-variant);
	padding-left: 0.2rem;
}

.ms-field-warn {
	font-size: 0.73rem;
	font-weight: 600;
	color: var(--on-secondary-container);
	padding-left: 0.2rem;
}

.ms-field-error {
	font-size: 0.73rem;
	font-weight: 600;
	color: var(--error);
	padding-left: 0.2rem;
}

.ms-locale-box {
	display: flex;
	flex-direction: column;
	gap: 0.65rem;
	padding: 0.85rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px solid var(--outline-variant);
}

.ms-locale-box__head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
}

.ms-link-btn {
	border: 0;
	background: transparent;
	color: var(--primary);
	font-size: 0.74rem;
	font-weight: 600;
	cursor: pointer;
	padding: 0.1rem 0.25rem;
}

.ms-link-btn:hover {
	text-decoration: underline;
}

.ms-textarea {
	width: 100%;
	padding: 0.65rem 0.85rem;
	border-radius: var(--shape-corner-m);
	border: 1px solid var(--outline-variant);
	background: var(--field-filled-bg);
	color: var(--on-surface);
	font: var(--m3e-type-body-medium);
	resize: vertical;
	box-sizing: border-box;
}

.ms-textarea:focus {
	outline: 2px solid var(--primary);
	outline-offset: 1px;
}

.ms-textarea:disabled {
	opacity: 0.45;
}

.ms-icon-preview {
	display: grid;
	place-items: center;
	width: 3rem;
	height: 3rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px solid var(--outline-variant);
	color: var(--primary);
	flex-shrink: 0;
}

.ms-color-picker {
	width: 3rem;
	height: 3rem;
	padding: 0.2rem;
	border-radius: var(--shape-corner-m);
	border: 1px solid var(--outline-variant);
	background: var(--surface);
	cursor: pointer;
	flex-shrink: 0;
}

.ms-color-picker:disabled {
	opacity: 0.45;
	cursor: not-allowed;
}

.ms-inline-chips {
	display: flex;
	flex-wrap: wrap;
	gap: 0.35rem;
}

.ms-removable-chip {
	display: inline-flex;
	align-items: center;
	gap: 0.25rem;
	height: 1.75rem;
	padding: 0 0.4rem 0 0.65rem;
	border-radius: var(--shape-corner-full);
	background: var(--secondary-container);
	color: var(--on-secondary-container);
	font-size: 0.75rem;
	font-weight: 600;
}

.ms-removable-chip__btn {
	display: inline-grid;
	place-items: center;
	width: 1.25rem;
	height: 1.25rem;
	border: 0;
	border-radius: 9999px;
	background: transparent;
	color: inherit;
	cursor: pointer;
}

.ms-removable-chip__btn:hover:not(:disabled) {
	background: color-mix(in oklab, var(--on-secondary-container) 14%, transparent);
}

.ms-tag-adder {
	display: flex;
	align-items: center;
	gap: 0.5rem;
}

.ms-native-input {
	flex: 1;
	min-width: 0;
	height: 2.35rem;
	padding: 0 0.8rem;
	border-radius: var(--shape-corner-m);
	border: 1px solid var(--outline-variant);
	background: var(--field-filled-bg);
	color: var(--on-surface);
	font-size: 0.84rem;
}

.ms-native-input:focus {
	outline: 2px solid var(--primary);
	outline-offset: 1px;
}

.ms-empty {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	padding: 1.5rem 1rem;
	text-align: center;
	font-size: 0.82rem;
	color: var(--on-surface-variant);
	border-radius: var(--shape-corner-m);
	border: 1px dashed var(--outline-variant);
	background: var(--surface);
}

.ms-empty--tall {
	min-height: 14rem;
}

@media (max-width: 920px) {
	.ms-master-detail {
		grid-template-columns: 1fr;
	}
	.ms-entry-list {
		max-height: 18rem;
	}
}

@media (max-width: 640px) {
	.ms-grid--2 {
		grid-template-columns: 1fr;
	}
	.ms-list-panel,
	.ms-detail-panel {
		padding: 0.85rem;
	}
}
</style>
