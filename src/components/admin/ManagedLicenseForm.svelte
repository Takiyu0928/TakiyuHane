<script lang="ts">
import AccentBar from "@components/atoms/display/AccentBar.svelte";
import TextField from "@components/atoms/input/TextField.svelte";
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

const LICENSE_PRESETS = [
	{
		name: "CC BY-NC-SA 4.0",
		url: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
		desc: "署名-非商业性使用-相同方式共享",
	},
	{
		name: "CC BY 4.0",
		url: "https://creativecommons.org/licenses/by/4.0/",
		desc: "署名",
	},
	{
		name: "CC BY-SA 4.0",
		url: "https://creativecommons.org/licenses/by-sa/4.0/",
		desc: "署名-相同方式共享",
	},
	{
		name: "CC BY-NC 4.0",
		url: "https://creativecommons.org/licenses/by-nc/4.0/",
		desc: "署名-非商业性使用",
	},
	{
		name: "CC0 1.0",
		url: "https://creativecommons.org/publicdomain/zero/1.0/",
		desc: "放弃版权（公有领域）",
	},
] as const;

const safe = $derived(
	value && typeof value === "object" && !Array.isArray(value) ? value : {},
);

const enable = $derived(Boolean(safe.enable ?? true));
const name = $derived(typeof safe.name === "string" ? safe.name : "");
const url = $derived(typeof safe.url === "string" ? safe.url : "");

const nameError = $derived(
	enable && !name.trim() ? "启用版权声明时，协议名称为必填项。" : "",
);

const urlError = $derived.by(() => {
	const trimmed = url.trim();
	if (enable && !trimmed) {
		return "启用版权声明时，协议链接为必填项。";
	}
	if (trimmed && !/^https?:\/\/\S+$/i.test(trimmed)) {
		return "请输入以 http:// 或 https:// 开头的完整链接。";
	}
	return "";
});

function patch(updates: Record<string, any>) {
	if (disabled) return;
	value = {
		enable,
		name,
		url,
		...safe,
		...updates,
	};
	onChange();
}

function applyPreset(presetName: string, presetUrl: string) {
	patch({ name: presetName, url: presetUrl });
}
</script>

<div class="ms-stack">
	<section class="ms-card">
		<div class="ms-card__head">
			<AccentBar size="small" />
			<div class="min-w-0">
				<h3 class="ms-card__title">全站文章版权声明</h3>
				<p class="ms-card__desc">
					文章页默认展示此知识共享或自定义许可协议；单篇文章可通过 frontmatter 单独覆写。
				</p>
			</div>
		</div>

		<div class="ms-switch-row">
			<div class="min-w-0">
				<div class="ms-switch-row__title">启用文章版权声明</div>
				<div class="ms-switch-row__desc">关闭后默认不显示文章底部版权声明卡片。</div>
			</div>
			<Switch
				bind:checked={
					() => enable,
					(v) => patch({ enable: v })
				}
				label="启用文章版权声明"
				{disabled}
				icons
			/>
		</div>

		<div class="ms-presets" class:ms-dimmed={!enable}>
			<div class="ms-presets__label">常用协议快捷填充</div>
			<div class="ms-presets__list">
				{#each LICENSE_PRESETS as preset (preset.name)}
					{@const active = name.trim() === preset.name && url.trim() === preset.url}
					<button
						type="button"
						class="ms-preset-chip"
						class:ms-preset-chip--active={active}
						disabled={disabled || !enable}
						title={preset.desc}
						onclick={() => applyPreset(preset.name, preset.url)}
					>
						<span>{preset.name}</span>
					</button>
				{/each}
			</div>
		</div>

		<div class="ms-grid ms-grid--2" class:ms-dimmed={!enable}>
			<div class="ms-field-block">
				<TextField
					label="协议名称（必填）"
					placeholder="CC BY-NC-SA 4.0"
					{disabled}
					bind:value={
						() => name,
						(v) => patch({ name: v })
					}
				/>
				{#if nameError}
					<span class="ms-field-error">{nameError}</span>
				{:else}
					<span class="ms-field-hint">显示在版权卡片中的许可协议标题。</span>
				{/if}
			</div>

			<div class="ms-field-block">
				<TextField
					type="url"
					label="协议详情链接（必填）"
					placeholder="https://creativecommons.org/licenses/by-nc-sa/4.0/"
					{disabled}
					bind:value={
						() => url,
						(v) => patch({ url: v })
					}
				/>
				{#if urlError}
					<span class="ms-field-error">{urlError}</span>
				{:else}
					<span class="ms-field-hint">点击协议名称后跳转的官方许可说明地址。</span>
				{/if}
			</div>
		</div>

		<div class="ms-preview" class:ms-dimmed={!enable}>
			<div class="ms-preview__head">
				<Icon icon="material-symbols:copyright-outline-rounded" class="text-base text-[var(--primary)]" />
				<span>展示预览</span>
				<span class="ms-status-pill" data-enabled={enable ? "true" : "false"}>
					{enable ? "已启用" : "已关闭"}
				</span>
			</div>
			<div class="ms-preview__body">
				<span class="font-semibold text-[var(--on-surface)]">{name.trim() || "未填写协议名称"}</span>
				{#if url.trim()}
					<code class="ms-preview__url">{url.trim()}</code>
				{:else}
					<span class="text-xs text-[var(--on-surface-variant)]">未填写协议链接</span>
				{/if}
			</div>
		</div>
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
}

.ms-presets {
	display: flex;
	flex-direction: column;
	gap: 0.45rem;
}

.ms-presets__label {
	font-size: 0.75rem;
	font-weight: 600;
	color: var(--on-surface-variant);
}

.ms-presets__list {
	display: flex;
	flex-wrap: wrap;
	gap: 0.45rem;
}

.ms-preset-chip {
	display: inline-flex;
	align-items: center;
	height: 2rem;
	padding: 0 0.75rem;
	border-radius: var(--shape-corner-full);
	border: 1px solid var(--outline-variant);
	background: var(--surface);
	color: var(--on-surface);
	font-size: 0.78rem;
	font-weight: 600;
	cursor: pointer;
	transition: background-color 150ms ease, border-color 150ms ease, color 150ms ease;
}

.ms-preset-chip:hover:not(:disabled) {
	background: var(--btn-regular-bg-hover);
	border-color: var(--primary);
}

.ms-preset-chip--active {
	background: var(--secondary-container);
	color: var(--on-secondary-container);
	border-color: transparent;
}

.ms-preset-chip:disabled {
	opacity: 0.45;
	cursor: not-allowed;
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

.ms-field-hint {
	font-size: 0.74rem;
	color: var(--on-surface-variant);
	padding-left: 0.25rem;
}

.ms-field-error {
	font-size: 0.74rem;
	font-weight: 600;
	color: var(--error);
	padding-left: 0.25rem;
}

.ms-preview {
	display: flex;
	flex-direction: column;
	gap: 0.4rem;
	padding: 0.75rem 0.9rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px dashed var(--outline-variant);
}

.ms-preview__head {
	display: flex;
	align-items: center;
	gap: 0.45rem;
	font-size: 0.76rem;
	font-weight: 600;
	color: var(--on-surface-variant);
}

.ms-preview__body {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.5rem;
	font-size: 0.84rem;
}

.ms-preview__url {
	font-size: 0.74rem;
	color: var(--primary);
	word-break: break-all;
	font-family: var(--m3e-font-mono-family, var(--font-mono));
}

.ms-status-pill {
	margin-left: auto;
	padding: 0.08rem 0.5rem;
	border-radius: var(--shape-corner-full);
	font-size: 0.7rem;
	font-weight: 700;
	background: var(--surface-container-high);
	color: var(--on-surface-variant);
}

.ms-status-pill[data-enabled="true"] {
	background: var(--tertiary-container);
	color: var(--on-tertiary-container);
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
}
</style>
