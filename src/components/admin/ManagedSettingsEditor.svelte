<script lang="ts">
import Icon from "@iconify/svelte";
import ManagedArticleForm from "./ManagedArticleForm.svelte";
import ManagedCompassEditor from "./ManagedCompassEditor.svelte";
import ManagedCommentForm from "./ManagedCommentForm.svelte";
import ManagedFabForm from "./ManagedFabForm.svelte";
import ManagedGamesEditor from "./ManagedGamesEditor.svelte";
import ManagedLicenseForm from "./ManagedLicenseForm.svelte";

let {
	section,
	value = $bindable<any>(),
	onChange = () => {},
	disabled = false,
}: {
	section: string;
	value: any;
	onChange: () => void;
	disabled: boolean;
} = $props();
</script>

<div class="ms-editor-root" data-managed-section={section}>
	{#if value == null && disabled}
		<div class="ms-placeholder">
			<Icon icon="material-symbols:hourglass-top-rounded" class="text-2xl opacity-70" />
			<span>正在加载当前配置…</span>
		</div>
	{:else if section === "article"}
		<ManagedArticleForm bind:value {onChange} {disabled} />
	{:else if section === "license"}
		<ManagedLicenseForm bind:value {onChange} {disabled} />
	{:else if section === "comment"}
		<ManagedCommentForm bind:value {onChange} {disabled} />
	{:else if section === "fab"}
		<ManagedFabForm bind:value {onChange} {disabled} />
	{:else if section === "games"}
		<ManagedGamesEditor bind:value {onChange} {disabled} />
	{:else if section === "compass"}
		<ManagedCompassEditor bind:value {onChange} {disabled} />
	{:else}
		<div class="ms-placeholder">
			<Icon icon="material-symbols:help-outline-rounded" class="text-2xl opacity-70" />
			<span>暂不支持的配置分组：<code>{section || "(空)"}</code></span>
		</div>
	{/if}
</div>

<style>
.ms-editor-root {
	display: block;
	width: 100%;
	min-width: 0;
}

.ms-placeholder {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 0.45rem;
	min-height: 10rem;
	padding: 1.5rem;
	border-radius: var(--shape-corner-l);
	background: var(--surface-container-low);
	border: 1px dashed var(--outline-variant);
	color: var(--on-surface-variant);
	font-size: 0.85rem;
	text-align: center;
}

.ms-placeholder code {
	padding: 0.08rem 0.4rem;
	border-radius: 0.35rem;
	background: var(--surface-container-high);
	font-family: var(--m3e-font-mono-family, var(--font-mono));
}
</style>
