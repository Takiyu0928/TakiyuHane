<script lang="ts">
import Button from "@components/atoms/action/Button.svelte";
import IconButton from "@components/atoms/action/IconButton.svelte";
import TextField from "@components/atoms/input/TextField.svelte";
import Icon from "@iconify/svelte";

let {
	label,
	value = $bindable(""),
	multiple = false,
	showPreview = true,
	disabled = false,
	placeholder = "输入图片路径、外链 URL，或点击右侧上传",
	resolvePreview,
	onUploadFiles,
	onNotify,
	onChange = () => {},
	class: className = "",
}: {
	label: string;
	value: string;
	multiple?: boolean;
	showPreview?: boolean;
	disabled?: boolean;
	placeholder?: string;
	resolvePreview: (src: string) => string;
	onUploadFiles: (files: File[]) => Promise<string[]>;
	onNotify: (msg: string, isError?: boolean) => void;
	onChange?: () => void;
	class?: string;
} = $props();

let fileInput = $state<HTMLInputElement | null>(null);
let urlPanelOpen = $state(false);
let remoteUrl = $state("");
let uploading = $state(false);

const items = $derived(
	multiple
		? String(value || "")
				.split(",")
				.map((s) => s.trim())
				.filter(Boolean)
		: String(value || "").trim()
			? [String(value || "").trim()]
			: [],
);

function setValueFromList(list: string[]) {
	value = multiple ? list.join(", ") : list[0] || "";
	onChange();
}

function appendOrReplace(added: string[]) {
	if (!added.length) return;
	if (multiple) {
		setValueFromList([...items, ...added]);
	} else {
		setValueFromList([added[0]]);
	}
}

function removeItem(idx: number) {
	if (multiple) {
		setValueFromList(items.filter((_, i) => i !== idx));
	} else {
		setValueFromList([]);
	}
}

function openFilePicker() {
	if (disabled || uploading || !fileInput) return;
	fileInput.value = "";
	fileInput.click();
}

async function handleFileChange(event: Event) {
	const input = event.currentTarget as HTMLInputElement;
	const picked = [...(input.files || [])];
	input.value = "";
	if (!picked.length) return;
	uploading = true;
	try {
		const paths = await onUploadFiles(picked);
		appendOrReplace(paths);
		onNotify(`已上传 ${paths.length} 张图片并自动填入地址。`);
	} catch (err: any) {
		onNotify(err?.message || "图片上传失败", true);
	} finally {
		uploading = false;
	}
}

function applyExternalUrl() {
	const clean = remoteUrl.trim();
	if (!/^https?:\/\/\S+$/i.test(clean)) {
		onNotify("请输入以 http:// 或 https:// 开头的有效图片 URL。", true);
		return;
	}
	appendOrReplace([clean]);
	remoteUrl = "";
	urlPanelOpen = false;
	onNotify("已填入图片 URL。");
}

async function fetchAndUploadUrl() {
	const clean = remoteUrl.trim();
	if (!/^https?:\/\/\S+$/i.test(clean)) {
		onNotify("请输入以 http:// 或 https:// 开头的有效图片 URL。", true);
		return;
	}
	uploading = true;
	try {
		const response = await fetch(clean, { mode: "cors" });
		if (!response.ok) throw new Error(`远端返回状态码 ${response.status}`);
		const blob = await response.blob();
		if (!blob.type.startsWith("image/") && !/\.(avif|webp|png|jpe?g|gif|svg)(?:$|\?)/i.test(clean)) {
			throw new Error("该 URL 返回的不是受支持的图片格式。");
		}
		const extFromType = blob.type.split("/")[1]?.split("+")[0]?.replace("jpeg", "jpg");
		const extFromUrl = clean.split("?")[0].match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
		const ext = extFromType || extFromUrl || "png";
		const baseName = clean.split("?")[0].split("/").pop()?.replace(/\.[^.]+$/, "") || "remote-image";
		const file = new File([blob], `${baseName}.${ext}`, { type: blob.type || `image/${ext}` });
		const paths = await onUploadFiles([file]);
		appendOrReplace(paths);
		remoteUrl = "";
		urlPanelOpen = false;
		onNotify("已从 URL 拉取图片并上传到仓库。");
	} catch (err: any) {
		onNotify(`拉取失败（目标站点可能禁止跨域访问）：${err?.message || ""}。可直接点击「直接使用外链」。`, true);
	} finally {
		uploading = false;
	}
}
</script>

<div class="m3-image-field {className}">
	<input
		bind:this={fileInput}
		type="file"
		accept="image/*"
		{multiple}
		hidden
		onchange={handleFileChange}
	/>

	<div class="m3-image-field__row">
		<div class="m3-image-field__input">
			<TextField
				{label}
				{placeholder}
				bind:value
				disabled={disabled || uploading}
				oninput={onChange}
			/>
		</div>
		<div class="m3-image-field__actions">
			<Button
				variant="tonal"
				size="small"
				icon="material-symbols:upload-file-outline-rounded"
				label={uploading ? "上传中…" : "本地上传"}
				onclick={openFilePicker}
				disabled={disabled || uploading}
			/>
			<Button
				variant={urlPanelOpen ? "filled" : "outlined"}
				size="small"
				icon="material-symbols:link-rounded"
				label="URL 上传"
				onclick={() => (urlPanelOpen = !urlPanelOpen)}
				disabled={disabled || uploading}
			/>
		</div>
	</div>

	{#if urlPanelOpen}
		<div class="m3-image-field__url-bar">
			<div class="flex-1 min-w-[200px]">
				<TextField
					type="url"
					label="输入远程图片 URL"
					placeholder="https://example.com/cover.jpg"
					bind:value={remoteUrl}
					disabled={uploading}
				/>
			</div>
			<div class="flex flex-wrap items-center gap-2">
				<Button
					variant="filled"
					size="xsmall"
					icon="material-symbols:check-rounded"
					label="直接使用外链"
					onclick={applyExternalUrl}
					disabled={uploading}
				/>
				<Button
					variant="tonal"
					size="xsmall"
					icon="material-symbols:cloud-download-outline-rounded"
					label={uploading ? "拉取中…" : "拉取并上传到仓库"}
					onclick={fetchAndUploadUrl}
					disabled={uploading}
				/>
				<IconButton label="收起" onclick={() => (urlPanelOpen = false)}>
					<Icon icon="material-symbols:close-rounded" class="text-base" />
				</IconButton>
			</div>
		</div>
	{/if}

	{#if showPreview && items.length > 0}
		<div class="m3-image-field__previews">
			{#each items as src, idx (`${src}-${idx}`)}
				<div class="m3-image-field__thumb">
					<img src={resolvePreview(src)} alt={label} loading="lazy" />
					<button
						type="button"
						class="m3-image-field__remove"
						aria-label="移除图片"
						title="移除图片"
						onclick={() => removeItem(idx)}
					>
						<Icon icon="material-symbols:close-rounded" class="text-sm" />
					</button>
				</div>
			{/each}
		</div>
	{/if}
</div>

<style>
.m3-image-field {
	display: flex;
	flex-direction: column;
	gap: 0.625rem;
}

.m3-image-field__row {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-start;
	gap: 0.625rem;
}

.m3-image-field__input {
	flex: 1 1 240px;
	min-width: 0;
}

.m3-image-field__actions {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.5rem;
	padding-top: 0.25rem;
}

.m3-image-field__url-bar {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.625rem;
	padding: 0.75rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface-container-low);
	border: 1px dashed var(--outline-variant);
}

.m3-image-field__previews {
	display: flex;
	flex-wrap: wrap;
	gap: 0.625rem;
}

.m3-image-field__thumb {
	position: relative;
	width: 5.5rem;
	height: 3.75rem;
	border-radius: var(--shape-corner-s);
	overflow: hidden;
	background: var(--surface-container);
	border: 1px solid var(--outline-variant);
}

.m3-image-field__thumb img {
	width: 100%;
	height: 100%;
	object-fit: cover;
	display: block;
}

.m3-image-field__remove {
	position: absolute;
	top: 0.2rem;
	right: 0.2rem;
	width: 1.35rem;
	height: 1.35rem;
	border: none;
	border-radius: var(--shape-corner-full);
	background: color-mix(in oklab, var(--inverse-surface) 78%, transparent);
	color: var(--inverse-on-surface);
	display: grid;
	place-items: center;
	cursor: pointer;
	padding: 0;
}

.m3-image-field__remove:hover {
	background: var(--error);
	color: var(--on-error);
}
</style>
