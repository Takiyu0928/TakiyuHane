<script lang="ts">
import Button from "@components/atoms/action/Button.svelte";
import IconButton from "@components/atoms/action/IconButton.svelte";
import AccentBar from "@components/atoms/display/AccentBar.svelte";
import Divider from "@components/atoms/display/Divider.svelte";
import TextField from "@components/atoms/input/TextField.svelte";
import Switch from "@components/atoms/selection/Switch.svelte";
import Icon from "@iconify/svelte";
import {
	buildBilingualOutputs,
	CONTEXT_MENU_ACTION_OPTIONS,
	DEFAULT_IMAGE_BLOOM_CONFIG,
	SPECIAL_FEATURE_CONFIGS,
	validateImageBloomConfig,
	validateLlmsConfig,
	validateUmamiConfig,
	type ContextMenuActionId,
	type SpecialFeatureKey,
} from "./adminApi";

export interface FeatureGroupState {
	path: string;
	variable: string;
	sha: string;
	value: any;
	error?: string;
}

export interface SpecialFeaturesModel {
	siteUrl: string;
	contextMenu: FeatureGroupState;
	imageBloom: FeatureGroupState;
	umami: FeatureGroupState;
	llms: FeatureGroupState & {
		excludeTagsText: string;
		excludeCategoriesText: string;
	};
	savedLlmsStatus: {
		enable: boolean;
		generateFull: boolean;
	};
	groupDirty: Record<SpecialFeatureKey, boolean>;
}

let {
	model = $bindable<SpecialFeaturesModel>(),
	busy = false,
	savingGroup = null,
	demo = false,
	onMarkDirty = () => {},
	onSaveGroup = async () => {},
	onReloadGroup = async () => {},
	onNotify = () => {},
}: {
	model: SpecialFeaturesModel;
	busy?: boolean;
	savingGroup?: SpecialFeatureKey | "all" | null;
	demo?: boolean;
	onMarkDirty?: (key: SpecialFeatureKey) => void;
	onSaveGroup?: (key: SpecialFeatureKey) => Promise<void>;
	onReloadGroup?: (key: SpecialFeatureKey) => Promise<void>;
	onNotify?: (message: string, isError?: boolean) => void;
} = $props();

const navItems: Array<{ id: string; key?: SpecialFeatureKey; label: string; icon: string }> = [
	{ id: "feature-context-menu", key: "contextMenu", label: "桌面右键菜单", icon: "material-symbols:mouse-outline-rounded" },
	{ id: "feature-image-bloom", key: "imageBloom", label: "图片辉光占位", icon: "material-symbols:blur-on-rounded" },
	{ id: "feature-umami", key: "umami", label: "Umami 访问统计", icon: "material-symbols:analytics-outline-rounded" },
	{ id: "feature-llms", key: "llms", label: "LLMs.txt 与 AI 检索", icon: "material-symbols:auto-awesome-outline-rounded" },
	{ id: "feature-feeds", label: "订阅与机器可读输出", icon: "material-symbols:rss-feed-rounded" },
];

const actionMetaMap = Object.fromEntries(
	CONTEXT_MENU_ACTION_OPTIONS.map((item) => [item.id, item]),
) as Record<ContextMenuActionId, (typeof CONTEXT_MENU_ACTION_OPTIONS)[number]>;

const siteOrigin = $derived.by(() => {
	const raw = String(model.siteUrl || "").trim();
	if (raw) {
		try {
			return new URL(raw).origin;
		} catch {}
	}
	return typeof window !== "undefined" ? window.location.origin : "https://takiyu-wiki.ccwu.cc";
});

const imageBloomError = $derived(
	model.imageBloom.error ? "" : validateImageBloomConfig(model.imageBloom.value || {}) || "",
);

const umamiValidation = $derived(
	model.umami.error
		? { valid: false, shareUrlError: "", websiteIdError: "", scriptUrlError: "", formError: "" }
		: validateUmamiConfig(model.umami.value || {}),
);

const umamiModeLabel = $derived.by(() => {
	const v = model.umami.value || {};
	if (!v.enable) return "未启用";
	const hasShare = Boolean(String(v.shareUrl || "").trim());
	const hasTrack = Boolean(String(v.websiteId || "").trim() && String(v.scriptUrl || "").trim());
	if (hasShare && hasTrack) return "公开统计展示 + 访问采集";
	if (hasShare) return "仅公开统计展示";
	if (hasTrack) return "仅访问采集";
	return "待完善公开参数";
});

const llmsError = $derived(
	model.llms.error ? "" : validateLlmsConfig(model.llms.value || {}) || "",
);

const bilingualOutputs = $derived(
	buildBilingualOutputs(
		Boolean(model.savedLlmsStatus?.enable),
		Boolean(model.savedLlmsStatus?.generateFull),
	),
);

const enabledContextActions = $derived.by<ContextMenuActionId[]>(() => {
	const raw = Array.isArray(model.contextMenu.value?.actions) ? model.contextMenu.value.actions : [];
	return raw.filter((id: string): id is ContextMenuActionId => id in actionMetaMap);
});

function scrollToSection(id: string) {
	document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function toggleContextAction(id: ContextMenuActionId, checked: boolean) {
	const cur = [...enabledContextActions];
	if (checked) {
		if (!cur.includes(id)) cur.push(id);
	} else {
		const idx = cur.indexOf(id);
		if (idx >= 0) cur.splice(idx, 1);
	}
	model.contextMenu.value.actions = cur;
	onMarkDirty("contextMenu");
}

function moveContextAction(index: number, delta: number) {
	const cur = [...enabledContextActions];
	const next = index + delta;
	if (next < 0 || next >= cur.length) return;
	[cur[index], cur[next]] = [cur[next], cur[index]];
	model.contextMenu.value.actions = cur;
	onMarkDirty("contextMenu");
}

function resetImageBloomDefaults() {
	model.imageBloom.value.blurRadius = DEFAULT_IMAGE_BLOOM_CONFIG.blurRadius;
	model.imageBloom.value.opacity = DEFAULT_IMAGE_BLOOM_CONFIG.opacity;
	model.imageBloom.value.transitionDuration = DEFAULT_IMAGE_BLOOM_CONFIG.transitionDuration;
	onMarkDirty("imageBloom");
}

function addCorePage() {
	model.llms.value.corePages = [
		...(model.llms.value.corePages || []),
		{ title: "", url: "/", description: "" },
	];
	onMarkDirty("llms");
}

function moveCorePage(index: number, delta: number) {
	const list = [...(model.llms.value.corePages || [])];
	const next = index + delta;
	if (next < 0 || next >= list.length) return;
	[list[index], list[next]] = [list[next], list[index]];
	model.llms.value.corePages = list;
	onMarkDirty("llms");
}

function removeCorePage(index: number) {
	model.llms.value.corePages = (model.llms.value.corePages || []).filter((_: unknown, i: number) => i !== index);
	onMarkDirty("llms");
}

function addCustomSection() {
	model.llms.value.customSections = [
		...(model.llms.value.customSections || []),
		{ title: "", description: "", items: [{ title: "", url: "https://", description: "" }] },
	];
	onMarkDirty("llms");
}

function removeCustomSection(index: number) {
	model.llms.value.customSections = (model.llms.value.customSections || []).filter((_: unknown, i: number) => i !== index);
	onMarkDirty("llms");
}

function addCustomSectionItem(secIdx: number) {
	const sections = [...(model.llms.value.customSections || [])];
	const sec = sections[secIdx];
	if (!sec) return;
	sec.items = [...(sec.items || []), { title: "", url: "https://", description: "" }];
	model.llms.value.customSections = sections;
	onMarkDirty("llms");
}

function removeCustomSectionItem(secIdx: number, itemIdx: number) {
	const sections = [...(model.llms.value.customSections || [])];
	const sec = sections[secIdx];
	if (!sec) return;
	sec.items = (sec.items || []).filter((_: unknown, i: number) => i !== itemIdx);
	model.llms.value.customSections = sections;
	onMarkDirty("llms");
}

async function copyEndpointUrl(path: string) {
	const fullUrl = `${siteOrigin}${path}`;
	try {
		if (!navigator.clipboard) throw new Error("Clipboard unavailable");
		await navigator.clipboard.writeText(fullUrl);
		onNotify("已复制链接地址");
	} catch {
		const textarea = document.createElement("textarea");
		textarea.value = fullUrl;
		textarea.setAttribute("readonly", "");
		textarea.style.position = "fixed";
		textarea.style.opacity = "0";
		document.body.append(textarea);
		textarea.select();
		document.execCommand("copy");
		textarea.remove();
		onNotify("已复制链接地址");
	}
}

function isGroupSaving(key: SpecialFeatureKey): boolean {
	return busy && (savingGroup === key || savingGroup === "all");
}
</script>

<div class="sf-root">
	<!-- Quick Jump Navigation Pills -->
	<div class="sf-jump-bar" role="navigation" aria-label="特色功能分组导航">
		{#each navItems as nav (nav.id)}
			<button type="button" class="sf-jump-chip" onclick={() => scrollToSection(nav.id)}>
				<Icon icon={nav.icon} class="text-base text-[var(--primary)] shrink-0" />
				<span>{nav.label}</span>
				{#if nav.key && model.groupDirty[nav.key]}
					<span class="sf-dirty-dot" aria-label="未保存"></span>
				{/if}
			</button>
		{/each}
	</div>

	<div class="sf-info-banner">
		<Icon icon="material-symbols:info-outline-rounded" class="text-lg text-[var(--primary)] shrink-0 mt-0.5" />
		<p class="m-0 text-xs leading-relaxed text-[var(--on-surface-variant)]">
			<span>以下前 4 项分别对应独立配置文件，支持分组单独保存与重新读取，互不覆盖；保存后需重新构建部署生效。</span>
		</p>
	</div>

	<!-- ==================== 1. CONTEXT MENU ==================== -->
	<section id="feature-context-menu" class="sf-card">
		<div class="sf-card__head">
			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-2">
					<AccentBar size="small" />
					<h3 class="sf-card__title">桌面右键菜单</h3>
					<span
						class="sf-pill"
						data-state={model.contextMenu.error ? "error" : model.groupDirty.contextMenu ? "dirty" : "synced"}
					>
						{#if model.contextMenu.error}读取失败{:else if model.groupDirty.contextMenu}未保存{:else}已同步{/if}
					</span>
				</div>
				<div class="sf-card__meta">
					<code class="font-mono">{SPECIAL_FEATURE_CONFIGS.contextMenu.path}</code>
					<span>·</span>
					<code class="font-mono">{SPECIAL_FEATURE_CONFIGS.contextMenu.variable}</code>
				</div>
			</div>
			<div class="sf-card__actions">
				<Button
					variant="outlined"
					size="xsmall"
					icon="material-symbols:refresh-rounded"
					label="重新读取"
					onclick={() => onReloadGroup("contextMenu")}
					disabled={busy}
				/>
				<Button
					variant="filled"
					size="xsmall"
					icon="material-symbols:save-outline-rounded"
					label={isGroupSaving("contextMenu") ? "正在保存…" : demo ? "保存演示" : "保存此项"}
					onclick={() => onSaveGroup("contextMenu")}
					disabled={busy || !model.groupDirty.contextMenu || Boolean(model.contextMenu.error)}
				/>
			</div>
		</div>

		{#if model.contextMenu.error}
			<div class="sf-alert sf-alert--error">
				<Icon icon="material-symbols:error-outline-rounded" class="text-lg shrink-0" />
				<span>{model.contextMenu.error}</span>
			</div>
		{:else}
			<div class="m3-switch-row">
				<div class="min-w-0">
					<div class="font-semibold text-sm text-[var(--on-surface)]">启用桌面右键菜单</div>
					<div class="text-xs text-[var(--on-surface-variant)]">仅在桌面端精细指针设备生效；输入框自动保留原生右键菜单。</div>
				</div>
				<Switch
					bind:checked={
						() => Boolean(model.contextMenu.value.enable),
						(v) => {
							model.contextMenu.value.enable = v;
							onMarkDirty("contextMenu");
						}
					}
					label="启用桌面右键菜单"
					icons
				/>
			</div>

			<div class="sf-subhead">
				<span>可选菜单动作</span>
				<span class="sf-count-pill">{enabledContextActions.length} / {CONTEXT_MENU_ACTION_OPTIONS.length}</span>
			</div>

			<div class="sf-action-list">
				{#each CONTEXT_MENU_ACTION_OPTIONS as act (act.id)}
					{@const active = enabledContextActions.includes(act.id)}
					<div class="sf-action-row" class:sf-action-row--active={active}>
						<div class="flex items-start gap-2.5 min-w-0 flex-1">
							<span class="sf-icon-badge">
								<Icon icon={act.icon} class="text-lg" />
							</span>
							<div class="min-w-0">
								<div class="flex flex-wrap items-center gap-2">
									<span class="text-sm font-semibold text-[var(--on-surface)]">{act.label}</span>
									<code class="sf-inline-code">{act.id}</code>
								</div>
								<div class="text-xs text-[var(--on-surface-variant)] mt-0.5">{act.description}</div>
							</div>
						</div>
						<Switch
							bind:checked={
								() => active,
								(v) => toggleContextAction(act.id, v)
							}
							label={act.label}
							icons
						/>
					</div>
				{/each}
			</div>

			{#if enabledContextActions.length > 1}
				<div class="sf-order-box">
					<div class="text-xs font-semibold text-[var(--on-surface-variant)] mb-2">已启用动作展示顺序</div>
					<div class="flex flex-col gap-1.5">
						{#each enabledContextActions as actionId, idx (actionId)}
							{@const meta = actionMetaMap[actionId]}
							<div class="sf-order-row">
								<span class="flex items-center gap-2 min-w-0">
									<span class="sf-order-index">{idx + 1}</span>
									<Icon icon={meta.icon} class="text-base text-[var(--primary)] shrink-0" />
									<span class="text-sm font-medium text-[var(--on-surface)] truncate">{meta.label}</span>
								</span>
								<span class="flex items-center gap-0.5 shrink-0">
									<IconButton label="上移" disabled={idx === 0} onclick={() => moveContextAction(idx, -1)}>
										<Icon icon="material-symbols:arrow-upward-rounded" class="text-base" />
									</IconButton>
									<IconButton label="下移" disabled={idx === enabledContextActions.length - 1} onclick={() => moveContextAction(idx, 1)}>
										<Icon icon="material-symbols:arrow-downward-rounded" class="text-base" />
									</IconButton>
								</span>
							</div>
						{/each}
					</div>
				</div>
			{:else if model.contextMenu.value.enable && enabledContextActions.length === 0}
				<div class="sf-alert sf-alert--warn">
					<Icon icon="material-symbols:warning-outline-rounded" class="text-lg shrink-0" />
					<span>当前未选择任何动作，启用后右键菜单不会弹出。</span>
				</div>
			{/if}

			{#if Array.isArray(model.contextMenu.value.pages) && model.contextMenu.value.pages.length > 0}
				<div class="text-xs text-[var(--on-surface-variant)] flex flex-wrap items-center gap-1.5">
					<span>已保留页面限定配置：</span>
					{#each model.contextMenu.value.pages as p}
						<code class="sf-inline-code">{p}</code>
					{/each}
				</div>
			{/if}
		{/if}
	</section>

	<!-- ==================== 2. IMAGE BLOOM ==================== -->
	<section id="feature-image-bloom" class="sf-card">
		<div class="sf-card__head">
			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-2">
					<AccentBar size="small" />
					<h3 class="sf-card__title">图片辉光占位</h3>
					<span
						class="sf-pill"
						data-state={model.imageBloom.error ? "error" : model.groupDirty.imageBloom ? "dirty" : "synced"}
					>
						{#if model.imageBloom.error}读取失败{:else if model.groupDirty.imageBloom}未保存{:else}已同步{/if}
					</span>
				</div>
				<div class="sf-card__meta">
					<code class="font-mono">{SPECIAL_FEATURE_CONFIGS.imageBloom.path}</code>
					<span>·</span>
					<code class="font-mono">{SPECIAL_FEATURE_CONFIGS.imageBloom.variable}</code>
				</div>
			</div>
			<div class="sf-card__actions">
				<Button
					variant="outlined"
					size="xsmall"
					icon="material-symbols:refresh-rounded"
					label="重新读取"
					onclick={() => onReloadGroup("imageBloom")}
					disabled={busy}
				/>
				<Button
					variant="filled"
					size="xsmall"
					icon="material-symbols:save-outline-rounded"
					label={isGroupSaving("imageBloom") ? "正在保存…" : demo ? "保存演示" : "保存此项"}
					onclick={() => onSaveGroup("imageBloom")}
					disabled={busy || !model.groupDirty.imageBloom || Boolean(model.imageBloom.error) || Boolean(imageBloomError)}
				/>
			</div>
		</div>

		{#if model.imageBloom.error}
			<div class="sf-alert sf-alert--error">
				<Icon icon="material-symbols:error-outline-rounded" class="text-lg shrink-0" />
				<span>{model.imageBloom.error}</span>
			</div>
		{:else}
			<div class="m3-switch-row">
				<div class="min-w-0">
					<div class="font-semibold text-sm text-[var(--on-surface)]">启用 Tonal Bloom 图片辉光占位</div>
					<div class="text-xs text-[var(--on-surface-variant)]">图片加载前锁定尺寸并展示色调辉光；关闭后零额外 DOM 与开销。</div>
				</div>
				<Switch
					bind:checked={
						() => Boolean(model.imageBloom.value.enable),
						(v) => {
							model.imageBloom.value.enable = v;
							onMarkDirty("imageBloom");
						}
					}
					label="启用 Tonal Bloom 图片辉光占位"
					icons
				/>
			</div>

			<div class="sf-form-grid sf-form-grid--3">
				<div class="sf-field-block">
					<TextField
						type="number"
						label="模糊半径（px，0–100）"
						bind:value={
							() => String(model.imageBloom.value.blurRadius ?? 20),
							(v) => {
								model.imageBloom.value.blurRadius = v === "" ? "" : Number(v);
								onMarkDirty("imageBloom");
							}
						}
					/>
					<span class="sf-field-hint">默认 20 px，控制辉光扩散柔和度。</span>
				</div>
				<div class="sf-field-block">
					<TextField
						type="number"
						label="图层不透明度（0–1）"
						bind:value={
							() => String(model.imageBloom.value.opacity ?? 0.7),
							(v) => {
								model.imageBloom.value.opacity = v === "" ? "" : Number(v);
								onMarkDirty("imageBloom");
							}
						}
					/>
					<span class="sf-field-hint">默认 0.7，支持 0 到 1 之间的小数。</span>
				</div>
				<div class="sf-field-block">
					<TextField
						type="number"
						label="淡入过渡时长（ms，0–3000）"
						bind:value={
							() => String(model.imageBloom.value.transitionDuration ?? 300),
							(v) => {
								model.imageBloom.value.transitionDuration = v === "" ? "" : Number(v);
								onMarkDirty("imageBloom");
							}
						}
					/>
					<span class="sf-field-hint">默认 300 ms，图片就绪后的渐显时长。</span>
				</div>
			</div>

			<div class="flex flex-wrap items-center justify-between gap-2">
				<span class="text-xs text-[var(--on-surface-variant)]">推荐默认值：20 px · 0.7 · 300 ms</span>
				<Button
					variant="tonal"
					size="xsmall"
					icon="material-symbols:restart-alt-rounded"
					label="恢复默认参数"
					onclick={resetImageBloomDefaults}
					disabled={busy}
				/>
			</div>

			{#if imageBloomError}
				<div class="sf-alert sf-alert--error">
					<Icon icon="material-symbols:error-outline-rounded" class="text-lg shrink-0" />
					<span>{imageBloomError}</span>
				</div>
			{/if}
		{/if}
	</section>

	<!-- ==================== 3. UMAMI ANALYTICS ==================== -->
	<section id="feature-umami" class="sf-card">
		<div class="sf-card__head">
			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-2">
					<AccentBar size="small" />
					<h3 class="sf-card__title">Umami 访问统计</h3>
					<span
						class="sf-pill"
						data-state={model.umami.error ? "error" : model.groupDirty.umami ? "dirty" : "synced"}
					>
						{#if model.umami.error}读取失败{:else if model.groupDirty.umami}未保存{:else}已同步{/if}
					</span>
				</div>
				<div class="sf-card__meta">
					<code class="font-mono">{SPECIAL_FEATURE_CONFIGS.umami.path}</code>
					<span>·</span>
					<code class="font-mono">{SPECIAL_FEATURE_CONFIGS.umami.variable}</code>
				</div>
			</div>
			<div class="sf-card__actions">
				<Button
					variant="outlined"
					size="xsmall"
					icon="material-symbols:refresh-rounded"
					label="重新读取"
					onclick={() => onReloadGroup("umami")}
					disabled={busy}
				/>
				<Button
					variant="filled"
					size="xsmall"
					icon="material-symbols:save-outline-rounded"
					label={isGroupSaving("umami") ? "正在保存…" : demo ? "保存演示" : "保存此项"}
					onclick={() => onSaveGroup("umami")}
					disabled={busy || !model.groupDirty.umami || Boolean(model.umami.error) || !umamiValidation.valid}
				/>
			</div>
		</div>

		{#if model.umami.error}
			<div class="sf-alert sf-alert--error">
				<Icon icon="material-symbols:error-outline-rounded" class="text-lg shrink-0" />
				<span>{model.umami.error}</span>
			</div>
		{:else}
			<div class="sf-alert sf-alert--security">
				<Icon icon="material-symbols:shield-lock-outline-rounded" class="text-lg shrink-0 mt-0.5" />
				<div class="text-xs leading-relaxed">
					<strong class="block mb-0.5">安全提示：仅填写公开信息，禁止填写密钥</strong>
					<span>此配置会直接写入公开静态页面与仓库源码。仅可填写公开分享链接、公开 Website ID 与采集脚本 URL，严禁填写 API Key、Bearer Token、密码或任何私密凭据。</span>
				</div>
			</div>

			<div class="m3-switch-row">
				<div class="min-w-0">
					<div class="flex flex-wrap items-center gap-2">
						<span class="font-semibold text-sm text-[var(--on-surface)]">启用 Umami 访问统计</span>
						<span class="sf-mode-badge">{umamiModeLabel}</span>
					</div>
					<div class="text-xs text-[var(--on-surface-variant)]">关闭时不加载任何外部统计脚本与 DOM，保持零额外负担。</div>
				</div>
				<Switch
					bind:checked={
						() => Boolean(model.umami.value.enable),
						(v) => {
							model.umami.value.enable = v;
							onMarkDirty("umami");
						}
					}
					label="启用 Umami 访问统计"
					icons
				/>
			</div>

			<div class="sf-form-grid">
				<div class="sf-field-block sf-span-full">
					<TextField
						type="url"
						label="公开分享链接（shareUrl，可选）"
						placeholder="https://cloud.umami.is/share/xxxxxxxx/example.com"
						bind:value={model.umami.value.shareUrl}
						oninput={() => onMarkDirty("umami")}
					/>
					{#if umamiValidation.shareUrlError}
						<span class="sf-field-error">{umamiValidation.shareUrlError}</span>
					{:else}
						<span class="sf-field-hint">用于在前台读取公开访问量展示；仅需采集时可留空。</span>
					{/if}
				</div>

				<div class="sf-field-block">
					<TextField
						label="网站公开 ID（websiteId，UUID）"
						placeholder="12345678-1234-1234-1234-1234567890ab"
						bind:value={model.umami.value.websiteId}
						oninput={() => onMarkDirty("umami")}
					/>
					{#if umamiValidation.websiteIdError}
						<span class="sf-field-error">{umamiValidation.websiteIdError}</span>
					{:else}
						<span class="sf-field-hint">Umami 后台提供的公开 UUID，需与采集脚本 URL 成对填写。</span>
					{/if}
				</div>

				<div class="sf-field-block">
					<TextField
						type="url"
						label="采集脚本链接（scriptUrl）"
						placeholder="https://cloud.umami.is/script.js"
						bind:value={model.umami.value.scriptUrl}
						oninput={() => onMarkDirty("umami")}
					/>
					{#if umamiValidation.scriptUrlError}
						<span class="sf-field-error">{umamiValidation.scriptUrlError}</span>
					{:else}
						<span class="sf-field-hint">以 https:// 开头的 Umami 公开采集脚本地址。</span>
					{/if}
				</div>
			</div>

			{#if umamiValidation.formError}
				<div class="sf-alert sf-alert--error">
					<Icon icon="material-symbols:error-outline-rounded" class="text-lg shrink-0" />
					<span>{umamiValidation.formError}</span>
				</div>
			{/if}
		{/if}
	</section>

	<!-- ==================== 4. LLMS.TXT ==================== -->
	<section id="feature-llms" class="sf-card">
		<div class="sf-card__head">
			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-2">
					<AccentBar size="small" />
					<h3 class="sf-card__title">LLMs.txt 与 AI 检索</h3>
					<span
						class="sf-pill"
						data-state={model.llms.error ? "error" : model.groupDirty.llms ? "dirty" : "synced"}
					>
						{#if model.llms.error}读取失败{:else if model.groupDirty.llms}未保存{:else}已同步{/if}
					</span>
				</div>
				<div class="sf-card__meta">
					<code class="font-mono">{SPECIAL_FEATURE_CONFIGS.llms.path}</code>
					<span>·</span>
					<code class="font-mono">{SPECIAL_FEATURE_CONFIGS.llms.variable}</code>
				</div>
			</div>
			<div class="sf-card__actions">
				<Button
					variant="outlined"
					size="xsmall"
					icon="material-symbols:refresh-rounded"
					label="重新读取"
					onclick={() => onReloadGroup("llms")}
					disabled={busy}
				/>
				<Button
					variant="filled"
					size="xsmall"
					icon="material-symbols:save-outline-rounded"
					label={isGroupSaving("llms") ? "正在保存…" : demo ? "保存演示" : "保存此项"}
					onclick={() => onSaveGroup("llms")}
					disabled={busy || !model.groupDirty.llms || Boolean(model.llms.error) || Boolean(llmsError)}
				/>
			</div>
		</div>

		{#if model.llms.error}
			<div class="sf-alert sf-alert--error">
				<Icon icon="material-symbols:error-outline-rounded" class="text-lg shrink-0" />
				<span>{model.llms.error}</span>
			</div>
		{:else}
			<div class="sf-form-grid">
				<div class="m3-switch-row">
					<div class="min-w-0">
						<div class="font-semibold text-sm text-[var(--on-surface)]">启用 LLMs.txt 端点</div>
						<div class="text-xs text-[var(--on-surface-variant)]">关闭后不输出静态文件，访问返回 404。</div>
					</div>
					<Switch
						bind:checked={
							() => Boolean(model.llms.value.enable),
							(v) => {
								model.llms.value.enable = v;
								onMarkDirty("llms");
							}
						}
						label="启用 LLMs.txt 端点"
						icons
					/>
				</div>

				<div class="m3-switch-row">
					<div class="min-w-0">
						<div class="font-semibold text-sm text-[var(--on-surface)]">生成全量正文（llms-full.txt）</div>
						<div class="text-xs text-[var(--on-surface-variant)]">关闭时仅生成目录索引 /llms.txt。</div>
					</div>
					<Switch
						bind:checked={
							() => Boolean(model.llms.value.generateFull),
							(v) => {
								model.llms.value.generateFull = v;
								onMarkDirty("llms");
							}
						}
						disabled={!model.llms.value.enable}
						label="生成全量正文（llms-full.txt）"
						icons
					/>
				</div>

				<div class="sf-field-block">
					<TextField
						type="number"
						label="单篇摘要最大字数（20–2000）"
						bind:value={
							() => String(model.llms.value.descriptionMaxLength ?? 200),
							(v) => {
								model.llms.value.descriptionMaxLength = v === "" ? "" : Number(v);
								onMarkDirty("llms");
							}
						}
					/>
					<span class="sf-field-hint">仅作用于 /llms.txt 目录摘要，不影响全文输出。</span>
				</div>

				<div class="sf-field-block">
					<TextField
						label="敏感标签黑名单（逗号分隔）"
						placeholder="secret, private"
						bind:value={model.llms.excludeTagsText}
						oninput={() => onMarkDirty("llms")}
					/>
					<span class="sf-field-hint">命中任意标签的文章将从 LLM 索引与全文中剔除。</span>
				</div>

				<div class="sf-field-block sf-span-full">
					<TextField
						label="敏感分类黑名单（逗号分隔）"
						placeholder="diary, internal"
						bind:value={model.llms.excludeCategoriesText}
						oninput={() => onMarkDirty("llms")}
					/>
					<span class="sf-field-hint">加密文章、草稿与未列出文章已自动隔离，此处可追加按分类排除。</span>
				</div>

				<label class="m3-field sf-span-full">
					<span class="m3-field__label">站点 AI 自我介绍（可选）</span>
					<textarea
						class="m3-textarea"
						rows="3"
						placeholder="留空时自动回退为站点副标题或站长简介"
						bind:value={model.llms.value.siteSummary}
						oninput={() => onMarkDirty("llms")}
					></textarea>
				</label>
			</div>

			<Divider />

			<!-- Core Pages -->
			<div class="flex flex-wrap items-center justify-between gap-2">
				<div class="sf-subhead">
					<span>核心引导页面（corePages）</span>
					<span class="sf-count-pill">{(model.llms.value.corePages || []).length}</span>
				</div>
				<Button
					variant="tonal"
					size="xsmall"
					icon="material-symbols:add-rounded"
					label="添加核心页面"
					onclick={addCorePage}
					disabled={busy}
				/>
			</div>

			<div class="flex flex-col gap-2.5">
				{#each model.llms.value.corePages || [] as page, idx (idx)}
					<div class="sf-subitem">
						<div class="sf-form-grid flex-1">
							<TextField label="页面标题" placeholder="Home" bind:value={page.title} oninput={() => onMarkDirty("llms")} />
							<TextField label="页面路径或链接" placeholder="/about/" bind:value={page.url} oninput={() => onMarkDirty("llms")} />
							<div class="sf-span-full">
								<TextField label="页面说明（可选）" placeholder="简短介绍该页面用途" bind:value={page.description} oninput={() => onMarkDirty("llms")} />
							</div>
						</div>
						<div class="sf-subitem__controls">
							<IconButton label="上移" disabled={idx === 0} onclick={() => moveCorePage(idx, -1)}>
								<Icon icon="material-symbols:arrow-upward-rounded" class="text-base" />
							</IconButton>
							<IconButton label="下移" disabled={idx === (model.llms.value.corePages || []).length - 1} onclick={() => moveCorePage(idx, 1)}>
								<Icon icon="material-symbols:arrow-downward-rounded" class="text-base" />
							</IconButton>
							<IconButton label="移除" onclick={() => removeCorePage(idx)}>
								<Icon icon="material-symbols:close-rounded" class="text-base" />
							</IconButton>
						</div>
					</div>
				{:else}
					<p class="text-xs text-[var(--on-surface-variant)] m-0">核心引导页面为空时，构建期将不输出 Core Pages 段落。</p>
				{/each}
			</div>

			<!-- Collapsible Custom Sections -->
			<details class="m3-advanced">
				<summary class="flex items-center justify-between gap-2">
					<span>自定义扩展章节（customSections）</span>
					<span class="sf-count-pill">{(model.llms.value.customSections || []).length}</span>
				</summary>
				<div class="flex flex-col gap-3 mt-3">
					<div class="flex flex-wrap items-center justify-between gap-2">
						<span class="text-xs text-[var(--on-surface-variant)]">可选向 AI 额外推荐开源项目、文档或外部链接章节。</span>
						<Button
							variant="tonal"
							size="xsmall"
							icon="material-symbols:add-rounded"
							label="添加扩展章节"
							onclick={addCustomSection}
							disabled={busy}
						/>
					</div>

					{#each model.llms.value.customSections || [] as sec, secIdx (secIdx)}
						<div class="sf-section-box">
							<div class="flex flex-wrap items-center justify-between gap-2">
								<span class="text-xs font-bold text-[var(--primary)]"><span>扩展章节</span> #{secIdx + 1}</span>
								<Button
									variant="outlined"
									size="xsmall"
									icon="material-symbols:delete-outline-rounded"
									label="移除章节"
									onclick={() => removeCustomSection(secIdx)}
								/>
							</div>
							<div class="sf-form-grid">
								<TextField label="章节标题" placeholder="Open Source Projects" bind:value={sec.title} oninput={() => onMarkDirty("llms")} />
								<TextField label="章节说明（可选）" placeholder="章节简介" bind:value={sec.description} oninput={() => onMarkDirty("llms")} />
							</div>
							<div class="flex flex-col gap-2">
								{#each sec.items || [] as item, itemIdx (itemIdx)}
									<div class="sf-subitem">
										<div class="sf-form-grid flex-1">
											<TextField label="条目标题" bind:value={item.title} oninput={() => onMarkDirty("llms")} />
											<TextField label="条目链接" bind:value={item.url} oninput={() => onMarkDirty("llms")} />
											<div class="sf-span-full">
												<TextField label="条目说明（可选）" bind:value={item.description} oninput={() => onMarkDirty("llms")} />
											</div>
										</div>
										<div class="sf-subitem__controls">
											<IconButton label="移除" onclick={() => removeCustomSectionItem(secIdx, itemIdx)}>
												<Icon icon="material-symbols:close-rounded" class="text-base" />
											</IconButton>
										</div>
									</div>
								{/each}
							</div>
							<div>
								<Button
									variant="text"
									size="xsmall"
									icon="material-symbols:add-rounded"
									label="添加条目"
									onclick={() => addCustomSectionItem(secIdx)}
								/>
							</div>
						</div>
					{/each}
				</div>
			</details>

			{#if llmsError}
				<div class="sf-alert sf-alert--error">
					<Icon icon="material-symbols:error-outline-rounded" class="text-lg shrink-0" />
					<span>{llmsError}</span>
				</div>
			{/if}
		{/if}
	</section>

	<!-- ==================== 5. FEEDS & MACHINE-READABLE OUTPUTS (READ-ONLY) ==================== -->
	<section id="feature-feeds" class="sf-card">
		<div class="sf-card__head">
			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-2">
					<AccentBar size="small" />
					<h3 class="sf-card__title">订阅与机器可读输出</h3>
					<span class="sf-pill" data-state="readonly">只读状态</span>
				</div>
				<div class="sf-card__meta">
					<span>站点基准域名：</span>
					<code class="font-mono">{siteOrigin}</code>
				</div>
			</div>
		</div>

		<div class="sf-info-banner">
			<Icon icon="material-symbols:verified-outline-rounded" class="text-lg text-[var(--primary)] shrink-0 mt-0.5" />
			<p class="m-0 text-xs leading-relaxed text-[var(--on-surface-variant)]">
				<span>RSS、Atom、Sitemap 与 robots.txt 在双语构建期始终自动生成且不可关闭；LLMs 端点状态跟随上方已保存的 LLMs.txt 配置。</span>
			</p>
		</div>

		{#if model.groupDirty.llms}
			<div class="sf-alert sf-alert--warn">
				<Icon icon="material-symbols:schedule-rounded" class="text-lg shrink-0" />
				<span>上方 LLMs.txt 配置有未保存修改，下方状态仍展示当前已保存配置；保存并重新部署后生效。</span>
			</div>
		{/if}

		<div class="sf-output-grid">
			{#each bilingualOutputs as item (item.id)}
				<div class="sf-output-card" class:sf-output-card--disabled={!item.enabled}>
					<div class="flex flex-wrap items-start justify-between gap-2">
						<div class="flex items-start gap-2.5 min-w-0">
							<span class="sf-icon-badge">
								<Icon icon={item.icon} class="text-lg" />
							</span>
							<div class="min-w-0">
								<div class="text-sm font-bold text-[var(--on-surface)]">{item.label}</div>
								<div class="text-xs text-[var(--on-surface-variant)] mt-0.5">{item.description}</div>
							</div>
						</div>
						<span
							class="sf-pill"
							data-state={item.alwaysOn ? "always" : item.enabled ? "synced" : "off"}
						>
							{#if item.alwaysOn}始终生成{:else if item.enabled}已启用{:else}已关闭{/if}
						</span>
					</div>

					<div class="sf-endpoint-list">
						<div class="sf-endpoint-row">
							<span class="sf-lang-tag" data-no-ui-translate>EN</span>
							<a
								class="sf-endpoint-link"
								href={`${siteOrigin}${item.enPath}`}
								target="_blank"
								rel="noopener noreferrer"
								data-no-ui-translate
							>
								<code>{item.enPath}</code>
								<Icon icon="material-symbols:open-in-new-rounded" class="text-sm shrink-0" />
							</a>
							<IconButton label="复制链接" onclick={() => copyEndpointUrl(item.enPath)}>
								<Icon icon="material-symbols:content-copy-rounded" class="text-base" />
							</IconButton>
						</div>

						<div class="sf-endpoint-row">
							<span class="sf-lang-tag sf-lang-tag--zh" data-no-ui-translate>ZH</span>
							<a
								class="sf-endpoint-link"
								href={`${siteOrigin}${item.zhPath}`}
								target="_blank"
								rel="noopener noreferrer"
								data-no-ui-translate
							>
								<code>{item.zhPath}</code>
								<Icon icon="material-symbols:open-in-new-rounded" class="text-sm shrink-0" />
							</a>
							<IconButton label="复制链接" onclick={() => copyEndpointUrl(item.zhPath)}>
								<Icon icon="material-symbols:content-copy-rounded" class="text-base" />
							</IconButton>
						</div>
					</div>
				</div>
			{/each}
		</div>
	</section>
</div>

<style>
.sf-root {
	display: flex;
	flex-direction: column;
	gap: 1.15rem;
	min-width: 0;
}

.sf-jump-bar {
	display: flex;
	flex-wrap: wrap;
	gap: 0.5rem;
}

.sf-jump-chip {
	display: inline-flex;
	align-items: center;
	gap: 0.4rem;
	padding: 0.4rem 0.8rem;
	border-radius: var(--shape-corner-full);
	border: 1px solid var(--outline-variant);
	background: var(--surface-container-low);
	color: var(--on-surface);
	font: var(--m3e-type-label-medium);
	font-weight: 600;
	cursor: pointer;
	transition: background-color 150ms ease, border-color 150ms ease;
}

.sf-jump-chip:hover {
	background: var(--surface-container);
	border-color: var(--primary);
}

.sf-dirty-dot {
	width: 0.45rem;
	height: 0.45rem;
	border-radius: 9999px;
	background: var(--primary);
	flex-shrink: 0;
}

.sf-info-banner {
	display: flex;
	align-items: flex-start;
	gap: 0.6rem;
	padding: 0.75rem 0.9rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
}

.sf-card {
	display: flex;
	flex-direction: column;
	gap: 0.95rem;
	padding: 1.1rem;
	border-radius: var(--shape-corner-l);
	background: var(--surface-container-low);
	border: 1px solid var(--outline-variant);
	scroll-margin-top: 5.5rem;
	min-width: 0;
}

.sf-card__head {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-start;
	justify-content: space-between;
	gap: 0.75rem;
}

.sf-card__title {
	margin: 0;
	font-size: 1.05rem;
	font-weight: 700;
	color: var(--on-surface);
}

.sf-card__meta {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.35rem;
	margin-top: 0.3rem;
	font-size: 0.74rem;
	color: var(--on-surface-variant);
	word-break: break-all;
}

.sf-card__actions {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.45rem;
	flex-shrink: 0;
}

.sf-pill {
	display: inline-flex;
	align-items: center;
	padding: 0.12rem 0.55rem;
	border-radius: var(--shape-corner-full);
	font-size: 0.72rem;
	font-weight: 700;
	white-space: nowrap;
}

.sf-pill[data-state="synced"],
.sf-pill[data-state="always"] {
	background: var(--tertiary-container);
	color: var(--on-tertiary-container);
}

.sf-pill[data-state="dirty"] {
	background: var(--secondary-container);
	color: var(--on-secondary-container);
}

.sf-pill[data-state="error"] {
	background: var(--error-container);
	color: var(--on-error-container);
}

.sf-pill[data-state="readonly"],
.sf-pill[data-state="off"] {
	background: var(--surface-container-high);
	color: var(--on-surface-variant);
}

.sf-mode-badge {
	display: inline-flex;
	align-items: center;
	padding: 0.1rem 0.5rem;
	border-radius: var(--shape-corner-s);
	background: var(--primary-container);
	color: var(--on-primary-container);
	font-size: 0.72rem;
	font-weight: 600;
}

.sf-subhead {
	display: flex;
	align-items: center;
	gap: 0.5rem;
	font-size: 0.85rem;
	font-weight: 700;
	color: var(--on-surface);
}

.sf-count-pill {
	display: inline-flex;
	align-items: center;
	padding: 0.08rem 0.45rem;
	border-radius: var(--shape-corner-s);
	background: var(--surface-container-high);
	color: var(--on-surface-variant);
	font-size: 0.72rem;
	font-weight: 700;
}

.sf-action-list {
	display: flex;
	flex-direction: column;
	gap: 0.6rem;
}

.sf-action-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.75rem;
	padding: 0.75rem 0.85rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px solid var(--outline-variant);
	transition: border-color 150ms ease;
}

.sf-action-row--active {
	border-color: color-mix(in oklab, var(--primary) 55%, var(--outline-variant));
}

.sf-icon-badge {
	display: grid;
	place-items: center;
	width: 2rem;
	height: 2rem;
	border-radius: var(--shape-corner-s);
	background: var(--btn-regular-bg);
	color: var(--primary);
	flex-shrink: 0;
}

.sf-inline-code {
	padding: 0.05rem 0.35rem;
	border-radius: 0.35rem;
	background: var(--surface-container-high);
	color: var(--on-surface-variant);
	font-size: 0.72rem;
	font-family: var(--m3e-font-mono-family, var(--font-mono));
}

.sf-order-box {
	padding: 0.75rem 0.85rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px dashed var(--outline-variant);
}

.sf-order-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
	padding: 0.3rem 0.45rem;
	border-radius: var(--shape-corner-s);
	background: var(--surface-container-low);
}

.sf-order-index {
	display: inline-grid;
	place-items: center;
	width: 1.35rem;
	height: 1.35rem;
	border-radius: 9999px;
	background: var(--primary-container);
	color: var(--on-primary-container);
	font-size: 0.72rem;
	font-weight: 700;
	flex-shrink: 0;
}

.sf-form-grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 0.85rem;
}

.sf-form-grid--3 {
	grid-template-columns: repeat(3, minmax(0, 1fr));
}

.sf-span-full {
	grid-column: 1 / -1;
}

.sf-field-block {
	display: flex;
	flex-direction: column;
	gap: 0.35rem;
	min-width: 0;
}

.sf-field-hint {
	font-size: 0.74rem;
	color: var(--on-surface-variant);
	padding-left: 0.25rem;
}

.sf-field-error {
	font-size: 0.74rem;
	font-weight: 600;
	color: var(--error);
	padding-left: 0.25rem;
}

.sf-alert {
	display: flex;
	align-items: flex-start;
	gap: 0.55rem;
	padding: 0.7rem 0.85rem;
	border-radius: var(--shape-corner-m);
	font-size: 0.8rem;
	line-height: 1.5;
}

.sf-alert--error {
	background: var(--error-container);
	color: var(--on-error-container);
}

.sf-alert--warn {
	background: var(--secondary-container);
	color: var(--on-secondary-container);
}

.sf-alert--security {
	background: color-mix(in oklab, var(--error-container) 45%, var(--surface));
	color: var(--on-surface);
	border: 1px solid color-mix(in oklab, var(--error) 40%, var(--outline-variant));
}

.sf-subitem {
	display: flex;
	align-items: flex-start;
	gap: 0.65rem;
	padding: 0.85rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px solid var(--outline-variant);
}

.sf-subitem__controls {
	display: flex;
	flex-direction: column;
	gap: 0.15rem;
	flex-shrink: 0;
}

.sf-section-box {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	padding: 0.85rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px solid var(--outline-variant);
}

.sf-output-grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 0.85rem;
}

.sf-output-card {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	padding: 0.9rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px solid var(--outline-variant);
	min-width: 0;
}

.sf-output-card--disabled {
	opacity: 0.76;
}

.sf-endpoint-list {
	display: flex;
	flex-direction: column;
	gap: 0.45rem;
}

.sf-endpoint-row {
	display: flex;
	align-items: center;
	gap: 0.45rem;
	padding: 0.25rem 0.35rem 0.25rem 0.55rem;
	border-radius: var(--shape-corner-s);
	background: var(--surface-container-low);
	min-width: 0;
}

.sf-lang-tag {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	min-width: 2rem;
	padding: 0.12rem 0.35rem;
	border-radius: 0.35rem;
	background: var(--primary-container);
	color: var(--on-primary-container);
	font-size: 0.7rem;
	font-weight: 700;
	flex-shrink: 0;
}

.sf-lang-tag--zh {
	background: var(--secondary-container);
	color: var(--on-secondary-container);
}

.sf-endpoint-link {
	display: inline-flex;
	align-items: center;
	gap: 0.3rem;
	flex: 1;
	min-width: 0;
	color: var(--on-surface);
	text-decoration: none;
	font-size: 0.78rem;
}

.sf-endpoint-link code {
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	font-family: var(--m3e-font-mono-family, var(--font-mono));
}

.sf-endpoint-link:hover {
	color: var(--primary);
	text-decoration: underline;
}

.m3-switch-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.75rem;
	padding: 0.65rem 0.9rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px solid var(--outline-variant);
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

.m3-textarea {
	width: 100%;
	padding: 0.7rem 0.9rem;
	border-radius: var(--shape-corner-m);
	border: 1px solid var(--outline-variant);
	background: var(--field-filled-bg);
	color: var(--on-surface);
	font: var(--m3e-type-body-large);
	resize: vertical;
}

.m3-textarea:focus {
	outline: 2px solid var(--primary);
	outline-offset: 1px;
}

.m3-advanced {
	padding: 0.8rem 0.95rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px dashed var(--outline-variant);
}

.m3-advanced summary {
	cursor: pointer;
	font: var(--m3e-type-label-large);
	color: var(--on-surface);
	list-style: none;
}

@media (max-width: 960px) {
	.sf-form-grid--3,
	.sf-output-grid {
		grid-template-columns: 1fr;
	}
}

@media (max-width: 768px) {
	.sf-card {
		padding: 0.9rem;
	}
	.sf-form-grid {
		grid-template-columns: 1fr;
	}
	.sf-subitem {
		flex-direction: column;
	}
	.sf-subitem__controls {
		flex-direction: row;
		align-self: flex-end;
	}
	.sf-card__actions {
		width: 100%;
		justify-content: flex-end;
	}
}
</style>
