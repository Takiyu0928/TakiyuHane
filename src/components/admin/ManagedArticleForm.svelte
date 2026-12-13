<script lang="ts">
import AccentBar from "@components/atoms/display/AccentBar.svelte";
import Divider from "@components/atoms/display/Divider.svelte";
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

const MAX_DISCOVERY_COUNT = 6;

const safe = $derived(
	value && typeof value === "object" && !Array.isArray(value) ? value : {},
);

const lastUpdatedEnable = $derived(Boolean(safe.lastUpdated?.enable ?? true));
const minimumAgeDaysValue = $derived(
	typeof safe.lastUpdated?.minimumAgeDays === "number" &&
		Number.isFinite(safe.lastUpdated.minimumAgeDays)
		? safe.lastUpdated.minimumAgeDays
		: 90,
);

const discoveryEnable = $derived(Boolean(safe.discovery?.enable ?? true));
const relatedEnable = $derived(Boolean(safe.discovery?.related?.enable ?? true));
const relatedCountValue = $derived(
	typeof safe.discovery?.related?.count === "number" &&
		Number.isFinite(safe.discovery.related.count)
		? safe.discovery.related.count
		: 3,
);
const randomEnable = $derived(Boolean(safe.discovery?.random?.enable ?? true));
const randomCountValue = $derived(
	typeof safe.discovery?.random?.count === "number" &&
		Number.isFinite(safe.discovery.random.count)
		? safe.discovery.random.count
		: 2,
);

const shareEnable = $derived(Boolean(safe.share?.enable ?? true));
const shareIncludeCover = $derived(Boolean(safe.share?.includeCover ?? true));

// Local text drafts so users can clear & retype numbers without ever writing strings into config
let minAgeText = $state("90");
let relatedCountText = $state("3");
let randomCountText = $state("2");
let lastEmittedRef: unknown = null;

$effect(() => {
	const currentRef = value;
	if (currentRef !== lastEmittedRef) {
		minAgeText = String(minimumAgeDaysValue);
		relatedCountText = String(relatedCountValue);
		randomCountText = String(randomCountValue);
	}
});

function validateNonNegInt(raw: string, max?: number): string {
	const trimmed = raw.trim();
	if (trimmed === "") return "必填项，请输入整数。";
	const n = Number(trimmed);
	if (!Number.isFinite(n) || !Number.isInteger(n)) {
		return "请输入整数，不支持小数或非数字内容。";
	}
	if (n < 0) return "不能小于 0。";
	if (max !== undefined && n > max) {
		return `超出上限：最大允许 ${max}（超过会被截断为 ${max}）。`;
	}
	return "";
}

const minAgeError = $derived(validateNonNegInt(minAgeText));
const relatedCountError = $derived(
	validateNonNegInt(relatedCountText, MAX_DISCOVERY_COUNT),
);
const randomCountError = $derived(
	validateNonNegInt(randomCountText, MAX_DISCOVERY_COUNT),
);

const effectiveRelated = $derived(
	relatedEnable ? Math.min(MAX_DISCOVERY_COUNT, Math.max(0, Math.floor(relatedCountValue))) : 0,
);
const effectiveRandom = $derived(
	randomEnable ? Math.min(MAX_DISCOVERY_COUNT, Math.max(0, Math.floor(randomCountValue))) : 0,
);
const discoveryEmptyWarn = $derived(
	discoveryEnable && effectiveRelated + effectiveRandom === 0,
);

function commit(next: Record<string, any>) {
	if (disabled) return;
	lastEmittedRef = next;
	value = next;
	onChange();
}

function patchLastUpdated(patch: Record<string, any>) {
	commit({
		...safe,
		lastUpdated: {
			enable: lastUpdatedEnable,
			minimumAgeDays: minimumAgeDaysValue,
			...(safe.lastUpdated && typeof safe.lastUpdated === "object" ? safe.lastUpdated : {}),
			...patch,
		},
	});
}

function patchDiscovery(patch: Record<string, any>) {
	commit({
		...safe,
		discovery: {
			enable: discoveryEnable,
			related: {
				enable: relatedEnable,
				count: relatedCountValue,
				...(safe.discovery?.related && typeof safe.discovery.related === "object"
					? safe.discovery.related
					: {}),
			},
			random: {
				enable: randomEnable,
				count: randomCountValue,
				...(safe.discovery?.random && typeof safe.discovery.random === "object"
					? safe.discovery.random
					: {}),
			},
			...(safe.discovery && typeof safe.discovery === "object" ? safe.discovery : {}),
			...patch,
		},
	});
}

function patchRelated(patch: Record<string, any>) {
	patchDiscovery({
		related: {
			enable: relatedEnable,
			count: relatedCountValue,
			...(safe.discovery?.related && typeof safe.discovery.related === "object"
				? safe.discovery.related
				: {}),
			...patch,
		},
	});
}

function patchRandom(patch: Record<string, any>) {
	patchDiscovery({
		random: {
			enable: randomEnable,
			count: randomCountValue,
			...(safe.discovery?.random && typeof safe.discovery.random === "object"
				? safe.discovery.random
				: {}),
			...patch,
		},
	});
}

function patchShare(patch: Record<string, any>) {
	commit({
		...safe,
		share: {
			enable: shareEnable,
			includeCover: shareIncludeCover,
			...(safe.share && typeof safe.share === "object" ? safe.share : {}),
			...patch,
		},
	});
}

function handleMinAgeInput(raw: string) {
	if (disabled) return;
	minAgeText = raw;
	const trimmed = raw.trim();
	if (trimmed === "") return;
	const n = Number(trimmed);
	if (Number.isFinite(n) && Number.isInteger(n) && n >= 0) {
		patchLastUpdated({ minimumAgeDays: n });
	}
}

function handleMinAgeBlur() {
	if (minAgeError) {
		const n = Number(minAgeText.trim());
		const normalized = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : minimumAgeDaysValue;
		minAgeText = String(normalized);
		if (normalized !== minimumAgeDaysValue) {
			patchLastUpdated({ minimumAgeDays: normalized });
		}
	}
}

function handleDiscoveryCountInput(target: "related" | "random", raw: string) {
	if (disabled) return;
	if (target === "related") relatedCountText = raw;
	else randomCountText = raw;
	const trimmed = raw.trim();
	if (trimmed === "") return;
	const n = Number(trimmed);
	if (Number.isFinite(n) && Number.isInteger(n) && n >= 0 && n <= MAX_DISCOVERY_COUNT) {
		if (target === "related") patchRelated({ count: n });
		else patchRandom({ count: n });
	}
}

function handleDiscoveryCountBlur(target: "related" | "random") {
	const text = target === "related" ? relatedCountText : randomCountText;
	const current = target === "related" ? relatedCountValue : randomCountValue;
	const err = validateNonNegInt(text, MAX_DISCOVERY_COUNT);
	if (err) {
		const n = Number(text.trim());
		const normalized = Number.isFinite(n)
			? Math.min(MAX_DISCOVERY_COUNT, Math.max(0, Math.floor(n)))
			: current;
		if (target === "related") {
			relatedCountText = String(normalized);
			if (normalized !== current) patchRelated({ count: normalized });
		} else {
			randomCountText = String(normalized);
			if (normalized !== current) patchRandom({ count: normalized });
		}
	}
}
</script>

<div class="ms-stack">
	<!-- 1. 最后更新提示 -->
	<section class="ms-card">
		<div class="ms-card__head">
			<AccentBar size="small" />
			<div class="min-w-0">
				<h3 class="ms-card__title">最后更新提示</h3>
				<p class="ms-card__desc">控制文章页顶部“最后更新于”时效提醒的显示条件。</p>
			</div>
		</div>

		<div class="ms-switch-row">
			<div class="min-w-0">
				<div class="ms-switch-row__title">启用最后更新提示</div>
				<div class="ms-switch-row__desc">关闭后文章页不渲染最后更新提示横幅。</div>
			</div>
			<Switch
				bind:checked={
					() => lastUpdatedEnable,
					(v) => patchLastUpdated({ enable: v })
				}
				label="启用最后更新提示"
				{disabled}
				icons
			/>
		</div>

		<div class="ms-grid ms-grid--2">
			<div class="ms-field-block">
				<TextField
					type="number"
					label="最少间隔天数（天，必填）"
					placeholder="90"
					disabled={disabled || !lastUpdatedEnable}
					bind:value={
						() => minAgeText,
						(v) => handleMinAgeInput(v)
					}
					onblur={handleMinAgeBlur}
				/>
				{#if minAgeError}
					<span class="ms-field-error">{minAgeError}</span>
				{:else}
					<span class="ms-field-hint">按 UTC 日历日计算；0 表示立即显示，默认 90 天。</span>
				{/if}
			</div>
		</div>
	</section>

	<!-- 2. 延伸阅读推荐 -->
	<section class="ms-card">
		<div class="ms-card__head">
			<AccentBar size="small" />
			<div class="min-w-0">
				<h3 class="ms-card__title">文末延伸阅读</h3>
				<p class="ms-card__desc">配置文章底部的相关文章与随机推荐数量（单项上限 6 篇）。</p>
			</div>
		</div>

		<div class="ms-switch-row">
			<div class="min-w-0">
				<div class="ms-switch-row__title">启用延伸阅读区域</div>
				<div class="ms-switch-row__desc">总开关关闭后，构建阶段不计算且不渲染文末推荐区块。</div>
			</div>
			<Switch
				bind:checked={
					() => discoveryEnable,
					(v) => patchDiscovery({ enable: v })
				}
				label="启用延伸阅读区域"
				{disabled}
				icons
			/>
		</div>

		<div class="ms-grid ms-grid--2" class:ms-dimmed={!discoveryEnable}>
			<div class="ms-subpanel">
				<div class="ms-subpanel__head">
					<div>
						<div class="ms-switch-row__title">相关文章推荐</div>
						<div class="ms-switch-row__desc">仅展示至少共享一个标签或分类的文章。</div>
					</div>
					<Switch
						bind:checked={
							() => relatedEnable,
							(v) => patchRelated({ enable: v })
						}
						label="启用相关文章推荐"
						disabled={disabled || !discoveryEnable}
						icons
					/>
				</div>
				<Divider />
				<div class="ms-field-block">
					<TextField
						type="number"
						label="最多显示数量（0–6，必填）"
						placeholder="3"
						disabled={disabled || !discoveryEnable || !relatedEnable}
						bind:value={
							() => relatedCountText,
							(v) => handleDiscoveryCountInput("related", v)
						}
						onblur={() => handleDiscoveryCountBlur("related")}
					/>
					{#if relatedCountError}
						<span class="ms-field-error">{relatedCountError}</span>
					{:else}
						<span class="ms-field-hint">整数 0–6，默认 3 篇。</span>
					{/if}
				</div>
			</div>

			<div class="ms-subpanel">
				<div class="ms-subpanel__head">
					<div>
						<div class="ms-switch-row__title">随机文章推荐</div>
						<div class="ms-switch-row__desc">按当前文章稳定抽样，同一构建中结果固定。</div>
					</div>
					<Switch
						bind:checked={
							() => randomEnable,
							(v) => patchRandom({ enable: v })
						}
						label="启用随机文章推荐"
						disabled={disabled || !discoveryEnable}
						icons
					/>
				</div>
				<Divider />
				<div class="ms-field-block">
					<TextField
						type="number"
						label="最多显示数量（0–6，必填）"
						placeholder="2"
						disabled={disabled || !discoveryEnable || !randomEnable}
						bind:value={
							() => randomCountText,
							(v) => handleDiscoveryCountInput("random", v)
						}
						onblur={() => handleDiscoveryCountBlur("random")}
					/>
					{#if randomCountError}
						<span class="ms-field-error">{randomCountError}</span>
					{:else}
						<span class="ms-field-hint">整数 0–6，默认 2 篇。</span>
					{/if}
				</div>
			</div>
		</div>

		{#if discoveryEmptyWarn}
			<div class="ms-alert ms-alert--warn">
				<Icon icon="material-symbols:warning-outline-rounded" class="text-lg shrink-0 mt-0.5" />
				<span>当前相关推荐与随机推荐均未启用或数量均为 0，文章页将不会渲染延伸阅读区块。</span>
			</div>
		{/if}
	</section>

	<!-- 3. 文章分享与海报 -->
	<section class="ms-card">
		<div class="ms-card__head">
			<AccentBar size="small" />
			<div class="min-w-0">
				<h3 class="ms-card__title">文章分享与海报</h3>
				<p class="ms-card__desc">控制文章末尾的分享工具条及分享海报默认排版选项。</p>
			</div>
		</div>

		<div class="ms-switch-row">
			<div class="min-w-0">
				<div class="ms-switch-row__title">启用文章分享区块</div>
				<div class="ms-switch-row__desc">关闭后不渲染分享按钮与海报工具，不引入客户端脚本水合。</div>
			</div>
			<Switch
				bind:checked={
					() => shareEnable,
					(v) => patchShare({ enable: v })
				}
				label="启用文章分享区块"
				{disabled}
				icons
			/>
		</div>

		<div class="ms-switch-row" class:ms-dimmed={!shareEnable}>
			<div class="min-w-0">
				<div class="ms-switch-row__title">海报默认包含文章封面</div>
				<div class="ms-switch-row__desc">封面缺失或不可用时会自动降级为无封面排版。</div>
			</div>
			<Switch
				bind:checked={
					() => shareIncludeCover,
					(v) => patchShare({ includeCover: v })
				}
				label="海报默认包含文章封面"
				disabled={disabled || !shareEnable}
				icons
			/>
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

.ms-subpanel {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	padding: 0.9rem;
	border-radius: var(--shape-corner-m);
	background: var(--surface);
	border: 1px solid var(--outline-variant);
	min-width: 0;
}

.ms-subpanel__head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 0.65rem;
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

.ms-alert {
	display: flex;
	align-items: flex-start;
	gap: 0.55rem;
	padding: 0.7rem 0.85rem;
	border-radius: var(--shape-corner-m);
	font-size: 0.8rem;
	line-height: 1.5;
}

.ms-alert--warn {
	background: var(--secondary-container);
	color: var(--on-secondary-container);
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
