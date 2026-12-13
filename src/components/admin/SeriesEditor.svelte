<script lang="ts">
import AccentBar from "@components/atoms/display/AccentBar.svelte";
import Divider from "@components/atoms/display/Divider.svelte";
import TextField from "@components/atoms/input/TextField.svelte";
import Icon from "@iconify/svelte";
import RichMarkdownEditor from "./RichMarkdownEditor.svelte";
import { suggestSeriesSlug, validateSeriesSlug, type SeriesStatus } from "./adminApi";

export interface SeriesEditorModel {
	path: string;
	slug: string;
	sha: string | null;
	isNew: boolean;
	slugTouched?: boolean;
	original: string;
	prevData: Record<string, any>;
	prevBody: string;
	data: {
		title: string;
		status: SeriesStatus;
		defaultCategory: string;
	};
	body: string;
}

export interface SeriesAssignedPost {
	path: string;
	title: string;
	published: string;
	draft: boolean;
	hidden: boolean;
	seriesOrder?: number;
}

let {
	model = $bindable<SeriesEditorModel>(),
	documentKey = "",
	existingSlugs = [],
	assignedPosts = [],
	busy = false,
	resolveImage,
	onUploadImages,
	onNotify,
	onChange = () => {},
	onOpenPost = () => {},
}: {
	model: SeriesEditorModel;
	documentKey?: string;
	existingSlugs?: string[];
	assignedPosts?: SeriesAssignedPost[];
	busy?: boolean;
	resolveImage?: (src: string) => string;
	onUploadImages?: (files: File[]) => Promise<string[]>;
	onNotify?: (message: string, isError?: boolean) => void;
	onChange?: () => void;
	onOpenPost?: (path: string) => void;
} = $props();

const slugError = $derived(
	model.isNew && (model.slugTouched || Boolean(model.slug.trim()))
		? validateSeriesSlug(model.slug, existingSlugs)
		: "",
);

const targetPathPreview = $derived(
	model.isNew
		? `shirones/content/series/${model.slug.trim() || "<slug>"}.md`
		: model.path,
);

const sortedAssignedPosts = $derived.by(() => {
	return [...assignedPosts].sort((a, b) => {
		const aHas = typeof a.seriesOrder === "number";
		const bHas = typeof b.seriesOrder === "number";
		if (aHas && bHas && a.seriesOrder !== b.seriesOrder) {
			return (a.seriesOrder as number) - (b.seriesOrder as number);
		}
		if (aHas !== bHas) return aHas ? -1 : 1;
		return String(b.published || "").localeCompare(String(a.published || ""));
	});
});

function handleTitleInput() {
	if (model.isNew && !model.slugTouched) {
		const suggested = suggestSeriesSlug(model.data.title);
		if (suggested) model.slug = suggested;
	}
	onChange();
}

function handleSlugInput() {
	model.slugTouched = true;
	onChange();
}
</script>

<div class="se-root">
	<div class="se-info-banner">
		<Icon icon="material-symbols:info-outline-rounded" class="text-lg text-[var(--primary)] shrink-0 mt-0.5" />
		<div class="text-xs leading-relaxed text-[var(--on-surface-variant)]">
			<span>专栏对应仓库文件</span>
			<code class="se-code">{targetPathPreview}</code>
			<span>。为避免已归属文章的专栏引用失效，暂不支持删除或重命名已有专栏。</span>
		</div>
	</div>

	<div class="se-form-grid">
		<div class="se-field-block">
			<TextField
				label="专栏标题"
				placeholder="例如：前端架构笔记"
				bind:value={model.data.title}
				oninput={handleTitleInput}
				disabled={busy}
			/>
		</div>

		<div class="se-field-block">
			{#if model.isNew}
				<TextField
					label="专栏标识（slug）"
					placeholder="例如：frontend-notes"
					bind:value={model.slug}
					error={slugError}
					oninput={handleSlugInput}
					disabled={busy}
				/>
				{#if !slugError}
					<span class="se-field-hint">仅支持小写字母、数字和短横线，创建后不可重命名。</span>
				{/if}
			{:else}
				<TextField
					label="专栏标识（只读）"
					value={model.slug}
					disabled={true}
				/>
				<span class="se-field-hint">已有专栏禁止重命名与删除，以保持文章归属稳定。</span>
			{/if}
		</div>

		<label class="se-field">
			<span class="se-field__label">专栏状态</span>
			<select
				class="se-select"
				bind:value={model.data.status}
				onchange={() => onChange()}
				disabled={busy}
			>
				<option value="ongoing">连载中（ongoing）</option>
				<option value="completed">已完结（completed）</option>
			</select>
		</label>

		<div class="se-field-block">
			<TextField
				label="默认文章分类（可选）"
				placeholder="留空则不指定默认分类"
				bind:value={model.data.defaultCategory}
				oninput={() => onChange()}
				disabled={busy}
			/>
			<span class="se-field-hint">归属此专栏的文章未单独设置分类时可参考此默认分类。</span>
		</div>
	</div>

	<div class="se-field">
		<span class="se-field__label">专栏简介正文（Markdown）</span>
		<RichMarkdownEditor
			compact={true}
			placeholder="编写专栏介绍、阅读路线或背景说明，支持 Markdown 排版与插图…"
			bind:value={model.body}
			{documentKey}
			{resolveImage}
			{onUploadImages}
			{onNotify}
			{onChange}
			disabled={busy}
		/>
	</div>

	{#if !model.isNew}
		<Divider />
		<div class="se-posts-section">
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="flex items-center gap-2 font-bold text-sm text-[var(--on-surface)]">
					<AccentBar size="small" />
					<span>归属此专栏的文章</span>
					<span class="se-count-pill">{sortedAssignedPosts.length}</span>
				</div>
				<span class="text-xs text-[var(--on-surface-variant)]">可在「文章管理 → 发布设置」中调整文章归属与排序</span>
			</div>

			{#if sortedAssignedPosts.length > 0}
				<div class="se-post-list">
					{#each sortedAssignedPosts as post (post.path)}
						<button
							type="button"
							class="se-post-row"
							onclick={() => onOpenPost(post.path)}
							disabled={busy}
						>
							<span class="flex items-center gap-2 min-w-0 flex-1">
								{#if typeof post.seriesOrder === "number"}
									<span class="se-order-badge">#{post.seriesOrder}</span>
								{:else}
									<span class="se-order-badge se-order-badge--auto">—</span>
								{/if}
								<span class="min-w-0 flex-1 text-left">
									<span class="block text-sm font-semibold text-[var(--on-surface)] truncate">{post.title}</span>
									<span class="block text-xs text-[var(--on-surface-variant)] truncate">{post.published || "未设日期"}</span>
								</span>
							</span>
							<span class="flex items-center gap-1.5 shrink-0">
								{#if post.hidden}
									<span class="se-status-tag se-status-tag--muted">仅直链</span>
								{/if}
								{#if post.draft}
									<span class="se-status-tag se-status-tag--draft">草稿</span>
								{/if}
								<Icon icon="material-symbols:chevron-right-rounded" class="text-lg opacity-60" />
							</span>
						</button>
					{/each}
				</div>
			{:else}
				<p class="text-sm text-[var(--on-surface-variant)] m-0">暂无文章归属此专栏，可在「文章管理 → 发布设置」中将文章关联到此专栏。</p>
			{/if}
		</div>
	{/if}
</div>

<style>
.se-root {
	display: flex;
	flex-direction: column;
	gap: 1.1rem;
}
.se-info-banner {
	display: flex;
	align-items: flex-start;
	gap: 0.65rem;
	padding: 0.75rem 0.9rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
}
.se-code {
	font-family: var(--m3e-font-mono-family, var(--font-mono));
	font-size: 0.75rem;
	padding: 0.08rem 0.35rem;
	border-radius: var(--shape-corner-xs, 4px);
	background: var(--surface-container-high);
	color: var(--on-surface);
	word-break: break-all;
}
.se-form-grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 0.95rem;
}
.se-field-block,
.se-field {
	display: flex;
	flex-direction: column;
	gap: 0.35rem;
	min-width: 0;
}
.se-field__label {
	font: var(--m3e-type-label-large);
	color: var(--on-surface-variant);
}
.se-field-hint {
	font-size: 0.75rem;
	line-height: 1.45;
	color: var(--on-surface-variant);
}
.se-select {
	width: 100%;
	height: 3rem;
	padding: 0 0.9rem;
	border-radius: var(--shape-corner-m);
	border: 1px solid var(--outline-variant);
	background: var(--field-filled-bg);
	color: var(--on-surface);
	font: var(--m3e-type-body-large);
}
.se-select:focus {
	outline: 2px solid var(--primary);
	outline-offset: 1px;
}
.se-posts-section {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
}
.se-count-pill {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	min-width: 1.5rem;
	height: 1.35rem;
	padding: 0 0.45rem;
	border-radius: var(--shape-corner-full);
	background: var(--surface-container-high);
	color: var(--on-surface-variant);
	font-size: 0.72rem;
	font-weight: 700;
}
.se-post-list {
	display: flex;
	flex-direction: column;
	gap: 0.4rem;
}
.se-post-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.75rem;
	width: 100%;
	padding: 0.65rem 0.8rem;
	border-radius: var(--shape-corner-m);
	border: 1px solid var(--outline-variant);
	background: var(--surface-container-low);
	color: var(--on-surface);
	cursor: pointer;
	transition: background-color 150ms ease, border-color 150ms ease;
}
.se-post-row:hover {
	border-color: var(--primary);
	background: var(--surface-container);
}
.se-order-badge {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	min-width: 2.1rem;
	height: 1.65rem;
	padding: 0 0.45rem;
	border-radius: var(--shape-corner-s);
	background: var(--primary-container);
	color: var(--on-primary-container);
	font-family: var(--m3e-font-mono-family, var(--font-mono));
	font-size: 0.75rem;
	font-weight: 700;
	flex-shrink: 0;
}
.se-order-badge--auto {
	background: var(--surface-container-high);
	color: var(--on-surface-variant);
}
.se-status-tag {
	display: inline-flex;
	align-items: center;
	padding: 0.1rem 0.5rem;
	border-radius: var(--shape-corner-full);
	font-size: 0.7rem;
	font-weight: 700;
}
.se-status-tag--draft {
	background: var(--secondary-container);
	color: var(--on-secondary-container);
}
.se-status-tag--muted {
	background: var(--surface-container-high);
	color: var(--on-surface-variant);
}

@media (max-width: 768px) {
	.se-form-grid {
		grid-template-columns: 1fr;
	}
}
</style>
