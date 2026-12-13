<script lang="ts">
import Button from "@components/atoms/action/Button.svelte";
import IconButton from "@components/atoms/action/IconButton.svelte";
import AccentBar from "@components/atoms/display/AccentBar.svelte";
import Select from "@components/atoms/input/Select.svelte";
import TextField from "@components/atoms/input/TextField.svelte";
import Switch from "@components/atoms/selection/Switch.svelte";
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

type GameStatus = "playing" | "completed" | "backlog" | "wishlist";

const STATUS_ITEMS: Array<{ value: GameStatus; label: string }> = [
	{ value: "playing", label: "游玩中 (playing)" },
	{ value: "completed", label: "已通关 (completed)" },
	{ value: "backlog", label: "待玩 (backlog)" },
	{ value: "wishlist", label: "愿望单 (wishlist)" },
];

const STATUS_SHORT: Record<string, string> = {
	playing: "游玩中",
	completed: "已通关",
	backlog: "待玩",
	wishlist: "愿望单",
};

const CATEGORY_PRESETS = [
	{ key: "open-world", label: "开放世界" },
	{ key: "sandbox", label: "沙盒" },
	{ key: "rpg", label: "角色扮演" },
	{ key: "action", label: "动作" },
	{ key: "casual", label: "休闲" },
] as const;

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
let ratingDraft = $state("");
let hoursDraft = $state("");
let lastEmittedRef: unknown = null;
let lastSyncedSelection = -1;

// Sync selection and numeric drafts on external reload or selection change
$effect(() => {
	const currentRef = value;
	const len = list.length;
	const isExternal = currentRef !== lastEmittedRef;

	if (len === 0) {
		selectedIndex = -1;
		confirmDeleteIdx = null;
		if (isExternal) {
			tagDraft = "";
			ratingDraft = "";
			hoursDraft = "";
		}
		lastSyncedSelection = -1;
		return;
	}

	if (selectedIndex < 0 || selectedIndex >= len) {
		selectedIndex = Math.min(Math.max(selectedIndex, 0), len - 1);
	}

	const cur = list[selectedIndex];
	if (isExternal || lastSyncedSelection !== selectedIndex) {
		ratingDraft =
			typeof cur?.rating === "number" && Number.isFinite(cur.rating)
				? String(cur.rating)
				: "";
		hoursDraft =
			typeof cur?.hours === "number" && Number.isFinite(cur.hours)
				? String(cur.hours)
				: "";
		tagDraft = "";
		confirmDeleteIdx = null;
		lastSyncedSelection = selectedIndex;
	}
});

const selectedItem = $derived<Record<string, any> | null>(
	selectedIndex >= 0 && selectedIndex < list.length ? list[selectedIndex] : null,
);

const filteredEntries = $derived.by(() => {
	const q = searchQuery.trim().toLowerCase();
	return list
		.map((item, index) => ({ item, index }))
		.filter(({ item }) => {
			if (!q) return true;
			const haystack = [
				item.id,
				item.name,
				item.developer,
				item.category,
				item.platform,
				...(Array.isArray(item.tags) ? item.tags : []),
			]
				.filter(Boolean)
				.join(" ")
				.toLowerCase();
			return haystack.includes(q);
		});
});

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
	if (!String(item.developer || "").trim()) issues.push("缺少开发商");
	if (!String(item.category || "").trim()) issues.push("缺少分类");
	if (
		item.status !== "playing" &&
		item.status !== "completed" &&
		item.status !== "backlog" &&
		item.status !== "wishlist"
	) {
		issues.push("状态无效");
	}
	if (!String(item.description || "").trim()) issues.push("缺少简评");
	return issues;
}

const ratingError = $derived.by(() => {
	const t = ratingDraft.trim();
	if (t === "") return "";
	const n = Number(t);
	if (!Number.isFinite(n)) return "评分须为数字（0–5，支持 0.5 步进）。";
	if (n < 0 || n > 5) return "评分范围须在 0 到 5 之间。";
	return "";
});

const hoursError = $derived.by(() => {
	const t = hoursDraft.trim();
	if (t === "") return "";
	const n = Number(t);
	if (!Number.isFinite(n)) return "游玩时长须为非负数值。";
	if (n < 0) return "游玩时长不能为负数。";
	return "";
});

const linkError = $derived.by(() => {
	const raw = String(selectedItem?.link ?? "").trim();
	if (!raw) return "";
	if (!/^https?:\/\/\S+$/i.test(raw)) {
		return "链接须以 http:// 或 https:// 开头。";
	}
	return "";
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

function handleRatingInput(raw: string) {
	if (disabled) return;
	ratingDraft = raw;
	const trimmed = raw.trim();
	if (trimmed === "") {
		updateSelected((cur) => {
			delete cur.rating;
			return cur;
		});
		return;
	}
	const n = Number(trimmed);
	if (Number.isFinite(n) && n >= 0 && n <= 5) {
		updateSelected((cur) => ({ ...cur, rating: n }));
	}
}

function handleRatingBlur() {
	const trimmed = ratingDraft.trim();
	if (trimmed === "") return;
	const n = Number(trimmed);
	if (!Number.isFinite(n)) {
		ratingDraft =
			typeof selectedItem?.rating === "number" ? String(selectedItem.rating) : "";
	} else {
		const clamped = Math.min(5, Math.max(0, Math.round(n * 2) / 2));
		ratingDraft = String(clamped);
		if (selectedItem?.rating !== clamped) {
			updateSelected((cur) => ({ ...cur, rating: clamped }));
		}
	}
}

function handleHoursInput(raw: string) {
	if (disabled) return;
	hoursDraft = raw;
	const trimmed = raw.trim();
	if (trimmed === "") {
		updateSelected((cur) => {
			delete cur.hours;
			return cur;
		});
		return;
	}
	const n = Number(trimmed);
	if (Number.isFinite(n) && n >= 0) {
		updateSelected((cur) => ({ ...cur, hours: n }));
	}
}

function handleHoursBlur() {
	const trimmed = hoursDraft.trim();
	if (trimmed === "") return;
	const n = Number(trimmed);
	if (!Number.isFinite(n)) {
		hoursDraft =
			typeof selectedItem?.hours === "number" ? String(selectedItem.hours) : "";
	} else {
		const clamped = Math.max(0, n);
		hoursDraft = String(clamped);
		if (selectedItem?.hours !== clamped) {
			updateSelected((cur) => ({ ...cur, hours: clamped }));
		}
	}
}

function makeUniqueId(): string {
	const used = new Set(list.map((i) => String(i.id || "")));
	let n = list.length + 1;
	while (used.has(`new-game-${n}`)) n += 1;
	return `new-game-${n}`;
}

function addGame() {
	if (disabled) return;
	const newItem: Record<string, any> = {
		id: makeUniqueId(),
		name: "",
		developer: "",
		category: "open-world",
		status: "playing",
		description: "",
	};
	const next = [...list, newItem];
	searchQuery = "";
	selectedIndex = next.length - 1;
	lastSyncedSelection = -1;
	commit(next);
}

function moveGame(index: number, delta: number) {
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

function removeGame(index: number) {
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
</script>

<div class="ms-stack">
	<div class="ms-info-note">
		<Icon icon="material-symbols:sports-esports-outline-rounded" class="text-lg text-[var(--primary)] shrink-0 mt-0.5" />
		<span>
			对应 <code>shirones/config/data/games.ts</code> 的 <code>gamesData</code> 数组。评分（0–5）与时长（小时）按数值保存，发行年份按字符串保存，未展示的原始扩展字段将自动保留。
		</span>
	</div>

	<div class="ms-master-detail">
		<!-- 左侧：条目列表 -->
		<aside class="ms-list-panel">
			<div class="ms-list-panel__head">
				<div class="flex items-center gap-2 min-w-0">
					<AccentBar size="small" />
					<h3 class="ms-card__title truncate">游戏列表</h3>
					<span class="ms-count-pill">{list.length}</span>
				</div>
				<Button
					variant="filled"
					size="xsmall"
					icon="material-symbols:add-rounded"
					label="新增游戏"
					{disabled}
					onclick={addGame}
				/>
			</div>

			{#if list.length > 3}
				<TextField
					label="筛选游戏"
					hideLabel
					placeholder="按名称、ID、开发商或标签搜索…"
					bind:value={searchQuery}
				/>
			{/if}

			{#if filteredEntries.length === 0}
				<div class="ms-empty">
					{#if list.length === 0}
						暂无游戏条目，点击上方“新增游戏”创建第一条记录。
					{:else}
						没有匹配 “{searchQuery}” 的游戏条目。
					{/if}
				</div>
			{:else}
				<div class="ms-entry-list" role="listbox" aria-label="游戏条目列表">
					{#each filteredEntries as entry (entry.index)}
						{@const item = entry.item}
						{@const idx = entry.index}
						{@const issues = getItemIssues(item)}
						{@const active = idx === selectedIndex}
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
									<span class="ms-entry-card__title">
										{String(item.name || "").trim() || "未命名游戏"}
									</span>
									{#if item.featured}
										<Icon icon="material-symbols:star-rounded" class="text-sm text-[var(--primary)] shrink-0" />
									{/if}
								</div>
								<div class="ms-entry-card__meta">
									<span>{String(item.developer || "").trim() || "未填开发商"}</span>
									<span>·</span>
									<span>{STATUS_SHORT[String(item.status)] ?? String(item.status || "未知")}</span>
									{#if item.enable === false}
										<span class="ms-tag-pill ms-tag-pill--muted">已隐藏</span>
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
									onclick={() => moveGame(idx, -1)}
								>
									<Icon icon="material-symbols:arrow-upward-rounded" class="text-base" />
								</IconButton>
								<IconButton
									size="xsmall"
									label="下移"
									disabled={disabled || Boolean(searchQuery.trim()) || idx === list.length - 1}
									onclick={() => moveGame(idx, 1)}
								>
									<Icon icon="material-symbols:arrow-downward-rounded" class="text-base" />
								</IconButton>
								{#if confirmDeleteIdx === idx}
									<Button
										variant="filled"
										size="xsmall"
										label="确认删"
										{disabled}
										onclick={() => removeGame(idx)}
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

		<!-- 右侧：条目字段编辑 -->
		<section class="ms-detail-panel">
			{#if !selectedItem}
				<div class="ms-empty ms-empty--tall">
					<Icon icon="material-symbols:sports-esports-outline-rounded" class="text-3xl opacity-60 mb-2" />
					<div>请从左侧选择一个游戏条目进行编辑，或点击“新增游戏”。</div>
				</div>
			{:else}
				{@const selIssues = getItemIssues(selectedItem)}
				{@const idVal = String(selectedItem.id ?? "")}
				{@const idDup = Boolean(idVal.trim()) && (idCounts.get(idVal.trim()) ?? 0) > 1}
				{@const tagsList = Array.isArray(selectedItem.tags)
					? selectedItem.tags.map((t: unknown) => String(t))
					: []}

				<div class="ms-detail-panel__head">
					<div class="min-w-0">
						<div class="flex flex-wrap items-center gap-2">
							<AccentBar size="small" />
							<h3 class="ms-card__title truncate">
								{String(selectedItem.name || "").trim() || `第 ${selectedIndex + 1} 项`}
							</h3>
							{#if selIssues.length > 0}
								<span class="ms-tag-pill ms-tag-pill--error">{selIssues.join(" · ")}</span>
							{:else}
								<span class="ms-tag-pill ms-tag-pill--ok">必填项完整</span>
							{/if}
						</div>
					</div>
				</div>

				<!-- 基础必填字段 -->
				<div class="ms-grid ms-grid--2">
					<div class="ms-field-block">
						<TextField
							label="唯一标识（id，必填）"
							placeholder="如 minecraft"
							{disabled}
							bind:value={
								() => idVal,
								(v) => updateSelected((cur) => ({ ...cur, id: v }))
							}
						/>
						{#if !idVal.trim()}
							<span class="ms-field-error">必填项：用于 URL 片段与禁用列表匹配。</span>
						{:else if idDup}
							<span class="ms-field-error">该 id 与列表中其他条目重复，请保持唯一。</span>
						{:else}
							<span class="ms-field-hint">建议使用小写字母、数字和短横线。</span>
						{/if}
					</div>

					<div class="ms-field-block">
						<TextField
							label="游戏名称（name，必填）"
							placeholder="如 Minecraft"
							{disabled}
							bind:value={
								() => String(selectedItem.name ?? ""),
								(v) => updateSelected((cur) => ({ ...cur, name: v }))
							}
						/>
						{#if !String(selectedItem.name ?? "").trim()}
							<span class="ms-field-error">必填项：展示在游戏卡片主标题。</span>
						{/if}
					</div>

					<div class="ms-field-block">
						<TextField
							label="开发商 / 工作室（developer，必填）"
							placeholder="如 Mojang Studios"
							{disabled}
							bind:value={
								() => String(selectedItem.developer ?? ""),
								(v) => updateSelected((cur) => ({ ...cur, developer: v }))
							}
						/>
						{#if !String(selectedItem.developer ?? "").trim()}
							<span class="ms-field-error">必填项：展示在游戏卡片副标题。</span>
						{/if}
					</div>

					<div class="ms-field-block">
						<Select
							label="游玩状态（status）"
							required
							items={STATUS_ITEMS}
							value={
								selectedItem.status === "completed" ||
								selectedItem.status === "backlog" ||
								selectedItem.status === "wishlist"
									? selectedItem.status
									: "playing"
							}
							{disabled}
							onchange={(v) => updateSelected((cur) => ({ ...cur, status: v }))}
						/>
					</div>

					<div class="ms-field-block ms-span-full">
						<TextField
							label="所属分类键（category，必填）"
							placeholder="open-world / sandbox / rpg / action / casual"
							{disabled}
							bind:value={
								() => String(selectedItem.category ?? ""),
								(v) => updateSelected((cur) => ({ ...cur, category: v }))
							}
						/>
						<div class="ms-inline-chips">
							{#each CATEGORY_PRESETS as preset (preset.key)}
								<button
									type="button"
									class="ms-mini-chip"
									class:ms-mini-chip--active={String(selectedItem.category ?? "") === preset.key}
									{disabled}
									onclick={() => updateSelected((cur) => ({ ...cur, category: preset.key }))}
								>
									{preset.label} ({preset.key})
								</button>
							{/each}
						</div>
						{#if !String(selectedItem.category ?? "").trim()}
							<span class="ms-field-error">必填项：需对应 gamesConfig.categories 中的 key。</span>
						{/if}
					</div>
				</div>

				<!-- 简评（必填） -->
				<div class="ms-field-block">
					<label class="ms-label" for="ms-game-desc">游戏简评 / 感受（description，必填）</label>
					<textarea
						id="ms-game-desc"
						class="ms-textarea"
						rows="3"
						placeholder="写一段对该游戏的简评或游玩感受…"
						{disabled}
						value={String(selectedItem.description ?? "")}
						oninput={(e) =>
							updateSelected((cur) => ({
								...cur,
								description: (e.currentTarget as HTMLTextAreaElement).value,
							}))
						}
					></textarea>
					{#if !String(selectedItem.description ?? "").trim()}
						<span class="ms-field-error">必填项：展示在游戏卡片正文区域。</span>
					{/if}
				</div>

				<!-- 数值与游玩元数据 -->
				<div class="ms-grid ms-grid--4">
					<div class="ms-field-block">
						<TextField
							type="number"
							label="评分（0–5，数值）"
							placeholder="如 4.5"
							{disabled}
							bind:value={
								() => ratingDraft,
								(v) => handleRatingInput(v)
							}
							onblur={handleRatingBlur}
						/>
						{#if ratingError}
							<span class="ms-field-error">{ratingError}</span>
						{:else}
							<span class="ms-field-hint">可选，0.5 步进，留空省略。</span>
						{/if}
					</div>

					<div class="ms-field-block">
						<TextField
							type="number"
							label="游玩时长（小时，数值）"
							placeholder="如 86"
							{disabled}
							bind:value={
								() => hoursDraft,
								(v) => handleHoursInput(v)
							}
							onblur={handleHoursBlur}
						/>
						{#if hoursError}
							<span class="ms-field-error">{hoursError}</span>
						{:else}
							<span class="ms-field-hint">可选非负数，留空省略。</span>
						{/if}
					</div>

					<div class="ms-field-block">
						<TextField
							label="游玩平台（platform）"
							placeholder="PC / Switch / PS5"
							{disabled}
							bind:value={
								() => String(selectedItem.platform ?? ""),
								(v) => setOptionalString("platform", v)
							}
						/>
					</div>

					<div class="ms-field-block">
						<TextField
							label="发行年份（year，文本）"
							placeholder="2026"
							{disabled}
							bind:value={
								() => String(selectedItem.year ?? ""),
								(v) => setOptionalString("year", v)
							}
						/>
						<span class="ms-field-hint">按字符串保存，如 "2026"。</span>
					</div>
				</div>

				<!-- 封面、图标与链接 -->
				<div class="ms-grid ms-grid--2">
					<div class="ms-field-block">
						<TextField
							label="横屏封面（cover，可选）"
							placeholder="assets/games/xxx.jpg 或 https://..."
							{disabled}
							bind:value={
								() => String(selectedItem.cover ?? ""),
								(v) => setOptionalString("cover", v)
							}
						/>
						<span class="ms-field-hint">支持 src/assets 相对路径、/public 绝对路径或远程 URL。</span>
					</div>

					<div class="ms-field-block">
						<div class="flex items-center gap-2">
							<div class="flex-1 min-w-0">
								<TextField
									label="回退图标（icon，可选）"
									placeholder="material-symbols:sports-esports-outline-rounded"
									{disabled}
									bind:value={
										() => String(selectedItem.icon ?? ""),
										(v) => setOptionalString("icon", v)
									}
								/>
							</div>
							<span class="ms-icon-preview" title="图标预览">
								<Icon
									icon={
										String(selectedItem.icon || "").trim() ||
										"material-symbols:sports-esports-outline-rounded"
									}
									class="text-xl"
								/>
							</span>
						</div>
						<span class="ms-field-hint">无封面或封面加载失败时展示的 Iconify 图标。</span>
					</div>

					<div class="ms-field-block ms-span-full">
						<TextField
							type="url"
							label="官网 / 商店链接（link，可选）"
							placeholder="https://store.steampowered.com/..."
							{disabled}
							bind:value={
								() => String(selectedItem.link ?? ""),
								(v) => setOptionalString("link", v)
							}
						/>
						{#if linkError}
							<span class="ms-field-error">{linkError}</span>
						{/if}
					</div>
				</div>

				<!-- 标签数组 -->
				<div class="ms-field-block">
					<span class="ms-label">类型标签（tags，可选）</span>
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

				<!-- 开关：启用与特别推荐 -->
				<div class="ms-grid ms-grid--2">
					<div class="ms-switch-row">
						<div class="min-w-0">
							<div class="ms-switch-row__title">展示该游戏（enable）</div>
							<div class="ms-switch-row__desc">关闭后不参与渲染与计数。</div>
						</div>
						<Switch
							bind:checked={
								() => selectedItem.enable !== false,
								(v) =>
									updateSelected((cur) => {
										if (v) {
											if ("enable" in cur) cur.enable = true;
										} else {
											cur.enable = false;
										}
										return cur;
									})
							}
							label="展示该游戏"
							{disabled}
							icons
						/>
					</div>

					<div class="ms-switch-row">
						<div class="min-w-0">
							<div class="ms-switch-row__title">特别推荐徽章（featured）</div>
							<div class="ms-switch-row__desc">开启后卡片左上角显示 Featured 徽章。</div>
						</div>
						<Switch
							bind:checked={
								() => Boolean(selectedItem.featured),
								(v) =>
									updateSelected((cur) => {
										if (v) cur.featured = true;
										else delete cur.featured;
										return cur;
									})
							}
							label="特别推荐徽章"
							{disabled}
							icons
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

.ms-info-note {
	display: flex;
	align-items: flex-start;
	gap: 0.5rem;
	padding: 0.65rem 0.85rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
	font-size: 0.77rem;
	line-height: 1.5;
	color: var(--on-surface-variant);
}

.ms-info-note code {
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

.ms-tag-pill {
	display: inline-flex;
	align-items: center;
	padding: 0.05rem 0.42rem;
	border-radius: var(--shape-corner-full);
	font-size: 0.68rem;
	font-weight: 700;
}

.ms-tag-pill--error {
	background: var(--error-container);
	color: var(--on-error-container);
}

.ms-tag-pill--ok {
	background: var(--tertiary-container);
	color: var(--on-tertiary-container);
}

.ms-tag-pill--muted {
	background: var(--surface-container-high);
	color: var(--on-surface-variant);
}

.ms-grid {
	display: grid;
	gap: 0.8rem;
	min-width: 0;
}

.ms-grid--2 {
	grid-template-columns: repeat(2, minmax(0, 1fr));
}

.ms-grid--4 {
	grid-template-columns: repeat(4, minmax(0, 1fr));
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

.ms-field-hint {
	font-size: 0.73rem;
	color: var(--on-surface-variant);
	padding-left: 0.2rem;
}

.ms-field-error {
	font-size: 0.73rem;
	font-weight: 600;
	color: var(--error);
	padding-left: 0.2rem;
}

.ms-textarea {
	width: 100%;
	padding: 0.7rem 0.9rem;
	border-radius: var(--shape-corner-m);
	border: 1px solid var(--outline-variant);
	background: var(--field-filled-bg);
	color: var(--on-surface);
	font: var(--m3e-type-body-large);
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

.ms-inline-chips {
	display: flex;
	flex-wrap: wrap;
	gap: 0.35rem;
}

.ms-mini-chip {
	height: 1.65rem;
	padding: 0 0.55rem;
	border-radius: var(--shape-corner-full);
	border: 1px solid var(--outline-variant);
	background: var(--surface);
	color: var(--on-surface-variant);
	font-size: 0.72rem;
	font-weight: 600;
	cursor: pointer;
}

.ms-mini-chip--active {
	background: var(--primary-container);
	color: var(--on-primary-container);
	border-color: transparent;
}

.ms-mini-chip:disabled {
	opacity: 0.45;
	cursor: not-allowed;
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

.ms-switch-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.75rem;
	padding: 0.65rem 0.85rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px solid var(--outline-variant);
}

.ms-switch-row__title {
	font-size: 0.84rem;
	font-weight: 600;
	color: var(--on-surface);
}

.ms-switch-row__desc {
	font-size: 0.73rem;
	color: var(--on-surface-variant);
	margin-top: 0.1rem;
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

@media (max-width: 1100px) {
	.ms-grid--4 {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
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
	.ms-grid--2,
	.ms-grid--4 {
		grid-template-columns: 1fr;
	}
	.ms-list-panel,
	.ms-detail-panel {
		padding: 0.85rem;
	}
}
</style>
