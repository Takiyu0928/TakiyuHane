<script lang="ts">
import AccentBar from "@components/atoms/display/AccentBar.svelte";
import Select from "@components/atoms/input/Select.svelte";
import TextField from "@components/atoms/input/TextField.svelte";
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

type ProviderId = "none" | "twikoo" | "giscus" | "waline";
type WalineMetaKey = "nick" | "mail" | "link";

const PROVIDER_OPTIONS: Array<{ value: ProviderId; label: string; desc: string }> = [
	{ value: "none", label: "关闭（none）", desc: "不挂载任何评论系统" },
	{ value: "twikoo", label: "Twikoo", desc: "轻量无服务评论，填写公开 envId" },
	{ value: "giscus", label: "Giscus", desc: "基于 GitHub Discussions" },
	{ value: "waline", label: "Waline", desc: "独立服务端评论，填写公开 serverURL" },
];

const GISCUS_MAPPING_ITEMS = [
	{ value: "pathname", label: "pathname（按文章路径，推荐）" },
	{ value: "url", label: "url（按完整 URL）" },
	{ value: "title", label: "title（按页面标题）" },
	{ value: "og:title", label: "og:title（按 OpenGraph 标题）" },
	{ value: "specific", label: "specific（按文章稳定标识）" },
	{ value: "number", label: "number（按 Discussion 编号）" },
];

const WALINE_SORT_OPTIONS = [
	{ value: "latest", label: "最新" },
	{ value: "oldest", label: "最早" },
	{ value: "hottest", label: "最热" },
];

const WALINE_LOGIN_OPTIONS = [
	{ value: "enable", label: "允许登录" },
	{ value: "disable", label: "禁用登录" },
	{ value: "force", label: "强制登录" },
];

const WALINE_META_CHOICES: Array<{ key: WalineMetaKey; label: string }> = [
	{ key: "nick", label: "昵称 (nick)" },
	{ key: "mail", label: "邮箱 (mail)" },
	{ key: "link", label: "网址 (link)" },
];

const LANG_PRESETS = ["auto", "zh-CN", "zh-TW", "en", "ja"] as const;

const DEFAULT_TWIKOO = {
	envId: "",
	scriptUrl: "https://cdn.jsdelivr.net/npm/twikoo@1.7.20/dist/twikoo.min.js",
	lang: "auto",
	placeholder: "Share your thoughts...",
};

const DEFAULT_GISCUS = {
	repo: "",
	repoId: "",
	category: "Announcements",
	categoryId: "",
	mapping: "pathname",
	strict: false,
	reactionsEnabled: true,
	emitMetadata: false,
	inputPosition: "bottom",
	theme: { light: "light", dark: "dark" },
	lang: "auto",
	scriptUrl: "https://giscus.app/client.js",
};

const DEFAULT_WALINE = {
	serverURL: "",
	scriptUrl: "https://cdn.jsdelivr.net/npm/@waline/client@3.16.1/dist/waline.umd.js",
	styleUrl: "https://cdn.jsdelivr.net/npm/@waline/client@3.16.1/dist/waline.css",
	lang: "auto",
	locale: { placeholder: "Share your thoughts..." },
	emoji: true,
	commentSorting: "latest",
	meta: ["nick", "mail", "link"],
	requiredMeta: [] as string[],
	login: "enable",
	wordLimit: 0,
	pageSize: 10,
	imageUploader: true,
	highlighter: true,
	texRenderer: false,
	noCopyright: false,
	noRss: true,
	recaptchaV3Key: "",
	turnstileKey: "",
	reaction: true,
};

const safe = $derived(
	value && typeof value === "object" && !Array.isArray(value) ? value : {},
);

const enable = $derived(Boolean(safe.enable ?? false));
const provider = $derived<ProviderId>(
	safe.provider === "twikoo" || safe.provider === "giscus" || safe.provider === "waline"
		? safe.provider
		: "none",
);
const lazy = $derived(Boolean(safe.lazy ?? true));

const twikoo = $derived(
	safe.twikoo && typeof safe.twikoo === "object" ? safe.twikoo : DEFAULT_TWIKOO,
);
const giscus = $derived(
	safe.giscus && typeof safe.giscus === "object" ? safe.giscus : DEFAULT_GISCUS,
);
const waline = $derived(
	safe.waline && typeof safe.waline === "object" ? safe.waline : DEFAULT_WALINE,
);

const walinePageSizeNum = $derived(
	typeof waline.pageSize === "number" && Number.isFinite(waline.pageSize)
		? waline.pageSize
		: 10,
);
const walineMeta = $derived<WalineMetaKey[]>(
	Array.isArray(waline.meta)
		? waline.meta.filter(
				(k: unknown): k is WalineMetaKey => k === "nick" || k === "mail" || k === "link",
			)
		: ["nick", "mail", "link"],
);
const walineRequiredMeta = $derived<WalineMetaKey[]>(
	Array.isArray(waline.requiredMeta)
		? waline.requiredMeta.filter(
				(k: unknown): k is WalineMetaKey => k === "nick" || k === "mail" || k === "link",
			)
		: [],
);
const walineReactionIsArray = $derived(Array.isArray(waline.reaction));

let walinePageSizeText = $state("10");
let lastEmittedRef: unknown = null;

$effect(() => {
	const currentRef = value;
	if (currentRef !== lastEmittedRef) {
		walinePageSizeText = String(walinePageSizeNum);
	}
});

// Validation hints
const twikooEnvError = $derived(
	enable && provider === "twikoo" && !String(twikoo.envId || "").trim()
		? "启用 Twikoo 时，环境 ID（envId）为必填项。"
		: "",
);

const giscusRepoError = $derived.by(() => {
	const r = String(giscus.repo || "").trim();
	if (enable && provider === "giscus" && !r) {
		return "启用 Giscus 时，公开仓库（owner/repo）为必填项。";
	}
	if (r && !/^[^/\s]+\/[^/\s]+$/.test(r)) {
		return "格式应为 owner/repo（例如 user/blog-comments）。";
	}
	return "";
});

const giscusRepoIdError = $derived(
	enable && provider === "giscus" && !String(giscus.repoId || "").trim()
		? "启用 Giscus 时，仓库 ID（repoId）为必填项。"
		: "",
);

const giscusCategoryIdError = $derived(
	enable && provider === "giscus" && !String(giscus.categoryId || "").trim()
		? "启用 Giscus 时，分类 ID（categoryId）为必填项。"
		: "",
);

const walineServerError = $derived.by(() => {
	const raw = String(waline.serverURL || "").trim();
	if (enable && provider === "waline" && !raw) {
		return "启用 Waline 时，服务端公开地址（serverURL）为必填项。";
	}
	if (raw) {
		try {
			const parsed = new URL(raw);
			if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
				return "仅支持 http:// 或 https:// 协议地址。";
			}
		} catch {
			return "请输入有效的 HTTP(S) 服务端 URL（如 https://comments.example.com）。";
		}
	}
	return "";
});

const walinePageSizeError = $derived.by(() => {
	const trimmed = walinePageSizeText.trim();
	if (!trimmed) return "请输入每页评论条数（正整数）。";
	const n = Number(trimmed);
	if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1 || n > 100) {
		return "请输入 1–100 之间的整数。";
	}
	return "";
});

function commit(next: Record<string, any>) {
	if (disabled) return;
	lastEmittedRef = next;
	value = next;
	onChange();
}

function patchRoot(updates: Record<string, any>) {
	commit({
		enable,
		provider,
		lazy,
		...safe,
		...updates,
	});
}

function patchTwikoo(updates: Record<string, any>) {
	patchRoot({
		twikoo: {
			...DEFAULT_TWIKOO,
			...(safe.twikoo && typeof safe.twikoo === "object" ? safe.twikoo : {}),
			...updates,
		},
	});
}

function patchGiscus(updates: Record<string, any>) {
	patchRoot({
		giscus: {
			...DEFAULT_GISCUS,
			...(safe.giscus && typeof safe.giscus === "object" ? safe.giscus : {}),
			...updates,
		},
	});
}

function patchGiscusTheme(side: "light" | "dark", themeVal: string) {
	const baseTheme =
		giscus.theme && typeof giscus.theme === "object"
			? giscus.theme
			: { light: "light", dark: "dark" };
	patchGiscus({
		theme: {
			light: String(baseTheme.light ?? "light"),
			dark: String(baseTheme.dark ?? "dark"),
			...baseTheme,
			[side]: themeVal,
		},
	});
}

function patchWaline(updates: Record<string, any>) {
	patchRoot({
		waline: {
			...DEFAULT_WALINE,
			...(safe.waline && typeof safe.waline === "object" ? safe.waline : {}),
			...updates,
		},
	});
}

function patchWalineLocale(placeholderVal: string) {
	const existingLocale =
		waline.locale && typeof waline.locale === "object" ? waline.locale : {};
	patchWaline({
		locale: {
			...existingLocale,
			placeholder: placeholderVal,
		},
	});
}

function toggleWalineMeta(key: WalineMetaKey) {
	if (disabled) return;
	const exists = walineMeta.includes(key);
	const nextMeta = exists
		? walineMeta.filter((item) => item !== key)
		: [...walineMeta, key];
	const nextReq = walineRequiredMeta.filter((item) => nextMeta.includes(item));
	patchWaline({ meta: nextMeta, requiredMeta: nextReq });
}

function toggleWalineRequiredMeta(key: WalineMetaKey) {
	if (disabled) return;
	const exists = walineRequiredMeta.includes(key);
	const nextReq = exists
		? walineRequiredMeta.filter((item) => item !== key)
		: [...walineRequiredMeta, key];
	const nextMeta = walineMeta.includes(key) ? walineMeta : [...walineMeta, key];
	patchWaline({ meta: nextMeta, requiredMeta: nextReq });
}

function handleWalinePageSizeInput(raw: string) {
	if (disabled) return;
	walinePageSizeText = raw;
	const trimmed = raw.trim();
	if (!trimmed) return;
	const n = Number(trimmed);
	if (Number.isFinite(n) && Number.isInteger(n) && n >= 1 && n <= 100) {
		patchWaline({ pageSize: n });
	}
}

function handleWalinePageSizeBlur() {
	if (walinePageSizeError) {
		const n = Number(walinePageSizeText.trim());
		const normalized = Number.isFinite(n)
			? Math.min(100, Math.max(1, Math.floor(n)))
			: walinePageSizeNum;
		walinePageSizeText = String(normalized);
		if (normalized !== walinePageSizeNum) {
			patchWaline({ pageSize: normalized });
		}
	}
}
</script>

<div class="ms-stack">
	<!-- 安全提示：严禁填写密钥 -->
	<div class="ms-alert ms-alert--security">
		<Icon icon="material-symbols:shield-lock-outline-rounded" class="text-lg shrink-0 mt-0.5" />
		<div class="text-xs leading-relaxed">
			<strong class="block mb-0.5">安全提示：仅填写公开前端参数，切勿填写任何密钥</strong>
			<span>
				评论配置会直接输出到公开静态页面与仓库源码。请仅填写公开服务地址、公开仓库/ID 等非敏感信息，严禁填入
				API Secret、管理密码、Private Token 或人机验证密钥；脚本 CDN 地址、样式链接等高级项已隐藏并保留原配置值。
			</span>
		</div>
	</div>

	<!-- 通用设置 -->
	<section class="ms-card">
		<div class="ms-card__head">
			<AccentBar size="small" />
			<div class="min-w-0">
				<h3 class="ms-card__title">评论系统总控</h3>
				<p class="ms-card__desc">关闭或选择 none 时不产生外部网络请求与额外 DOM 占位。</p>
			</div>
		</div>

		<div class="ms-switch-row">
			<div class="min-w-0">
				<div class="ms-switch-row__title">全局启用评论功能</div>
				<div class="ms-switch-row__desc">单篇文章仍可通过 frontmatter 的 comment: false 单独关闭。</div>
			</div>
			<Switch
				bind:checked={
					() => enable,
					(v) => patchRoot({ enable: v })
				}
				label="全局启用评论功能"
				{disabled}
				icons
			/>
		</div>

		<div class="ms-field-block">
			<span class="ms-label">评论提供商</span>
			<div class="ms-provider-grid" role="radiogroup" aria-label="评论提供商">
				{#each PROVIDER_OPTIONS as opt (opt.value)}
					<button
						type="button"
						class="ms-provider-card"
						class:ms-provider-card--active={provider === opt.value}
						role="radio"
						aria-checked={provider === opt.value}
						{disabled}
						onclick={() => patchRoot({ provider: opt.value })}
					>
						<div class="ms-provider-card__top">
							<span class="ms-provider-card__name">{opt.label}</span>
							{#if provider === opt.value}
								<Icon icon="material-symbols:check-circle-rounded" class="text-base text-[var(--primary)] shrink-0" />
							{/if}
						</div>
						<div class="ms-provider-card__desc">{opt.desc}</div>
					</button>
				{/each}
			</div>
		</div>

		<div class="ms-switch-row" class:ms-dimmed={!enable || provider === "none"}>
			<div class="min-w-0">
				<div class="ms-switch-row__title">视口懒加载（推荐开启）</div>
				<div class="ms-switch-row__desc">读者滚动接近评论区时才动态加载评论组件，减少首屏开销。</div>
			</div>
			<Switch
				bind:checked={
					() => lazy,
					(v) => patchRoot({ lazy: v })
				}
				label="视口懒加载"
				{disabled}
				icons
			/>
		</div>

		{#if enable && provider === "none"}
			<div class="ms-alert ms-alert--warn">
				<Icon icon="material-symbols:warning-outline-rounded" class="text-lg shrink-0 mt-0.5" />
				<span>已开启全局评论开关，但提供商仍为 none，文章页不会渲染评论区；请选择 Twikoo、Giscus 或 Waline。</span>
			</div>
		{/if}
	</section>

	<!-- 提供商专属参数 -->
	{#if provider === "none"}
		<section class="ms-card ms-card--muted">
			<div class="flex items-center gap-2.5 text-sm text-[var(--on-surface-variant)]">
				<Icon icon="material-symbols:comments-disabled-outline-rounded" class="text-xl shrink-0" />
				<span>当前未启用任何评论提供商（provider: none），无需配置额外参数。已有的其他提供商配置会在后台保留。</span>
			</div>
		</section>
	{:else if provider === "twikoo"}
		<section class="ms-card">
			<div class="ms-card__head">
				<AccentBar size="small" />
				<div class="min-w-0">
					<h3 class="ms-card__title">Twikoo 公开参数</h3>
					<p class="ms-card__desc">填写 Twikoo 公开环境 ID 或服务端地址；客户端脚本 CDN 地址保持配置文件默认设置。</p>
				</div>
			</div>

			<div class="ms-grid ms-grid--2">
				<div class="ms-field-block ms-span-full">
					<TextField
						label="环境 ID / 服务端公开地址（envId，必填）"
						placeholder="https://your-twikoo.vercel.app 或腾讯云环境 ID"
						{disabled}
						bind:value={
							() => String(twikoo.envId ?? ""),
							(v) => patchTwikoo({ envId: v })
						}
					/>
					{#if twikooEnvError}
						<span class="ms-field-error">{twikooEnvError}</span>
					{:else}
						<span class="ms-field-hint">仅填写 Twikoo 前端连接所需的公开环境 ID 或公开 URL，勿填管理密码。</span>
					{/if}
				</div>

				<div class="ms-field-block">
					<TextField
						label="评论语言（lang）"
						placeholder="auto"
						{disabled}
						bind:value={
							() => String(twikoo.lang ?? "auto"),
							(v) => patchTwikoo({ lang: v })
						}
					/>
					<div class="ms-inline-chips">
						{#each LANG_PRESETS as code}
							<button
								type="button"
								class="ms-mini-chip"
								class:ms-mini-chip--active={String(twikoo.lang ?? "auto") === code}
								{disabled}
								onclick={() => patchTwikoo({ lang: code })}
							>
								{code === "auto" ? "auto（跟随站点）" : code}
							</button>
						{/each}
					</div>
				</div>

				<div class="ms-field-block">
					<TextField
						label="输入框占位提示（placeholder，可选）"
						placeholder="Share your thoughts..."
						{disabled}
						bind:value={
							() => String(twikoo.placeholder ?? ""),
							(v) => patchTwikoo({ placeholder: v })
						}
					/>
					<span class="ms-field-hint">留空则不显示自定义占位提示。</span>
				</div>
			</div>
		</section>
	{:else if provider === "giscus"}
		<section class="ms-card">
			<div class="ms-card__head">
				<AccentBar size="small" />
				<div class="min-w-0">
					<h3 class="ms-card__title">Giscus 公开参数</h3>
					<p class="ms-card__desc">
						前往 giscus.app 为已开启 Discussions 的公开 GitHub 仓库生成以下公开标识；client.js 脚本地址等高级项不在此暴露。
					</p>
				</div>
			</div>

			<div class="ms-grid ms-grid--2">
				<div class="ms-field-block">
					<TextField
						label="公开 GitHub 仓库（repo，必填）"
						placeholder="owner/repo"
						{disabled}
						bind:value={
							() => String(giscus.repo ?? ""),
							(v) => patchGiscus({ repo: v })
						}
					/>
					{#if giscusRepoError}
						<span class="ms-field-error">{giscusRepoError}</span>
					{:else}
						<span class="ms-field-hint">必须为公开仓库，格式 owner/repo。</span>
					{/if}
				</div>

				<div class="ms-field-block">
					<TextField
						label="仓库 ID（repoId，必填）"
						placeholder="R_kgDO..."
						{disabled}
						bind:value={
							() => String(giscus.repoId ?? ""),
							(v) => patchGiscus({ repoId: v })
						}
					/>
					{#if giscusRepoIdError}
						<span class="ms-field-error">{giscusRepoIdError}</span>
					{:else}
						<span class="ms-field-hint">对应 giscus.app 的 data-repo-id。</span>
					{/if}
				</div>

				<div class="ms-field-block">
					<TextField
						label="Discussion 分类名（category，可选）"
						placeholder="Announcements"
						{disabled}
						bind:value={
							() => String(giscus.category ?? ""),
							(v) => patchGiscus({ category: v })
						}
					/>
					<span class="ms-field-hint">推荐使用 Announcements；留空不限制分类名。</span>
				</div>

				<div class="ms-field-block">
					<TextField
						label="Discussion 分类 ID（categoryId，必填）"
						placeholder="DIC_kwDO..."
						{disabled}
						bind:value={
							() => String(giscus.categoryId ?? ""),
							(v) => patchGiscus({ categoryId: v })
						}
					/>
					{#if giscusCategoryIdError}
						<span class="ms-field-error">{giscusCategoryIdError}</span>
					{:else}
						<span class="ms-field-hint">对应 giscus.app 的 data-category-id。</span>
					{/if}
				</div>

				<div class="ms-field-block">
					<Select
						label="页面映射方式（mapping）"
						items={GISCUS_MAPPING_ITEMS}
						value={String(giscus.mapping ?? "pathname")}
						{disabled}
						onchange={(v) => patchGiscus({ mapping: v })}
					/>
				</div>

				<div class="ms-field-block">
					<span class="ms-label">评论输入框位置（inputPosition）</span>
					<div class:ms-disabled-wrap={disabled}>
						<SegmentedButton
							label="评论输入框位置"
							options={[
								{ value: "bottom", label: "列表下方 (bottom)" },
								{ value: "top", label: "列表上方 (top)" },
							]}
							{disabled}
							bind:value={
								() => (giscus.inputPosition === "top" ? "top" : "bottom"),
								(v) => patchGiscus({ inputPosition: v })
							}
						/>
					</div>
				</div>

				<div class="ms-field-block">
					<TextField
						label="亮色主题名（theme.light）"
						placeholder="light"
						{disabled}
						bind:value={
							() => String(giscus.theme?.light ?? "light"),
							(v) => patchGiscusTheme("light", v)
						}
					/>
					<span class="ms-field-hint">填写 giscus 内置主题键（如 light、noborder_light）。</span>
				</div>

				<div class="ms-field-block">
					<TextField
						label="暗色主题名（theme.dark）"
						placeholder="dark"
						{disabled}
						bind:value={
							() => String(giscus.theme?.dark ?? "dark"),
							(v) => patchGiscusTheme("dark", v)
						}
					/>
					<span class="ms-field-hint">填写 giscus 内置主题键（如 dark、noborder_dark）。</span>
				</div>

				<div class="ms-field-block">
					<TextField
						label="评论语言（lang）"
						placeholder="auto"
						{disabled}
						bind:value={
							() => String(giscus.lang ?? "auto"),
							(v) => patchGiscus({ lang: v })
						}
					/>
					<div class="ms-inline-chips">
						{#each LANG_PRESETS as code}
							<button
								type="button"
								class="ms-mini-chip"
								class:ms-mini-chip--active={String(giscus.lang ?? "auto") === code}
								{disabled}
								onclick={() => patchGiscus({ lang: code })}
							>
								{code === "auto" ? "auto（跟随站点）" : code}
							</button>
						{/each}
					</div>
				</div>

				<div class="ms-switch-row">
					<div class="min-w-0">
						<div class="ms-switch-row__title">显示主贴表情反应</div>
						<div class="ms-switch-row__desc">对应 reactionsEnabled。</div>
					</div>
					<Switch
						bind:checked={
							() => Boolean(giscus.reactionsEnabled ?? true),
							(v) => patchGiscus({ reactionsEnabled: v })
						}
						label="显示主贴表情反应"
						{disabled}
						icons
					/>
				</div>
			</div>
		</section>
	{:else if provider === "waline"}
		<section class="ms-card">
			<div class="ms-card__head">
				<AccentBar size="small" />
				<div class="min-w-0">
					<h3 class="ms-card__title">Waline 公开参数</h3>
					<p class="ms-card__desc">
						仅暴露公开连接与展示参数；客户端脚本/样式链接、验证码密钥及高级回调项已隐藏并自动保留原值。
					</p>
				</div>
			</div>

			<div class="ms-grid ms-grid--2">
				<div class="ms-field-block ms-span-full">
					<TextField
						type="url"
						label="服务端公开地址（serverURL，必填）"
						placeholder="https://comments.example.com"
						{disabled}
						bind:value={
							() => String(waline.serverURL ?? ""),
							(v) => patchWaline({ serverURL: v })
						}
					/>
					{#if walineServerError}
						<span class="ms-field-error">{walineServerError}</span>
					{:else}
						<span class="ms-field-hint">须为以 http:// 或 https:// 开头的公开服务地址；请勿填写任何密钥或管理员凭据。</span>
					{/if}
				</div>

				<div class="ms-field-block">
					<TextField
						label="评论语言（lang）"
						placeholder="auto"
						{disabled}
						bind:value={
							() => String(waline.lang ?? "auto"),
							(v) => patchWaline({ lang: v })
						}
					/>
					<div class="ms-inline-chips">
						{#each ["auto", "zh-CN", "zh-TW", "en", "jp"] as code}
							<button
								type="button"
								class="ms-mini-chip"
								class:ms-mini-chip--active={String(waline.lang ?? "auto") === code}
								{disabled}
								onclick={() => patchWaline({ lang: code })}
							>
								{code === "auto" ? "auto（跟随站点）" : code}
							</button>
						{/each}
					</div>
				</div>

				<div class="ms-field-block">
					<TextField
						label="输入框占位提示（locale.placeholder）"
						placeholder="Share your thoughts..."
						{disabled}
						bind:value={
							() => String(waline.locale?.placeholder ?? ""),
							(v) => patchWalineLocale(v)
						}
					/>
					<span class="ms-field-hint">保留 locale 中其他自定义文案字段。</span>
				</div>

				<div class="ms-field-block">
					<span class="ms-label">评论排序（commentSorting）</span>
					<div class:ms-disabled-wrap={disabled}>
						<SegmentedButton
							label="评论排序"
							options={WALINE_SORT_OPTIONS}
							{disabled}
							bind:value={
								() =>
									waline.commentSorting === "oldest" || waline.commentSorting === "hottest"
										? waline.commentSorting
										: "latest",
								(v) => patchWaline({ commentSorting: v })
							}
						/>
					</div>
				</div>

				<div class="ms-field-block">
					<span class="ms-label">登录模式（login）</span>
					<div class:ms-disabled-wrap={disabled}>
						<SegmentedButton
							label="登录模式"
							options={WALINE_LOGIN_OPTIONS}
							{disabled}
							bind:value={
								() =>
									waline.login === "disable" || waline.login === "force"
										? waline.login
										: "enable",
								(v) => patchWaline({ login: v })
							}
						/>
					</div>
				</div>

				<div class="ms-field-block">
					<TextField
						type="number"
						label="每页评论条数（pageSize，1–100）"
						placeholder="10"
						{disabled}
						bind:value={
							() => walinePageSizeText,
							(v) => handleWalinePageSizeInput(v)
						}
						onblur={handleWalinePageSizeBlur}
					/>
					{#if walinePageSizeError}
						<span class="ms-field-error">{walinePageSizeError}</span>
					{:else}
						<span class="ms-field-hint">严格正整数，默认 10 条。</span>
					{/if}
				</div>

				<div class="ms-switch-row">
					<div class="min-w-0">
						<div class="ms-switch-row__title">文章表情反应（reaction）</div>
						<div class="ms-switch-row__desc">
							{#if walineReactionIsArray}
								当前使用自定义表情图标数组（共 {waline.reaction.length} 项），已原样保留。
							{:else}
								在评论区上方展示文章表情互动按钮。
							{/if}
						</div>
					</div>
					{#if !walineReactionIsArray}
						<Switch
							bind:checked={
								() => Boolean(waline.reaction ?? true),
								(v) => patchWaline({ reaction: v })
							}
							label="文章表情反应"
							{disabled}
							icons
						/>
					{/if}
				</div>

				<div class="ms-field-block">
					<span class="ms-label">展示身份字段（meta）</span>
					<div class="ms-inline-chips">
						{#each WALINE_META_CHOICES as choice (choice.key)}
							{@const active = walineMeta.includes(choice.key)}
							<button
								type="button"
								class="ms-toggle-chip"
								class:ms-toggle-chip--active={active}
								{disabled}
								onclick={() => toggleWalineMeta(choice.key)}
							>
								{#if active}
									<Icon icon="material-symbols:check-rounded" class="text-sm" />
								{/if}
								<span>{choice.label}</span>
							</button>
						{/each}
					</div>
					<span class="ms-field-hint">选择评论框中向访客展示的资料输入项。</span>
				</div>

				<div class="ms-field-block">
					<span class="ms-label">必填身份字段（requiredMeta）</span>
					<div class="ms-inline-chips">
						{#each WALINE_META_CHOICES as choice (choice.key)}
							{@const active = walineRequiredMeta.includes(choice.key)}
							<button
								type="button"
								class="ms-toggle-chip"
								class:ms-toggle-chip--active={active}
								{disabled}
								onclick={() => toggleWalineRequiredMeta(choice.key)}
							>
								{#if active}
									<Icon icon="material-symbols:check-rounded" class="text-sm" />
								{/if}
								<span>{choice.label}</span>
							</button>
						{/each}
					</div>
					<span class="ms-field-hint">留空则允许匿名评论；勾选必填时会自动启用对应展示字段。</span>
				</div>
			</div>
		</section>
	{/if}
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

.ms-card--muted {
	background: var(--surface);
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

.ms-alert {
	display: flex;
	align-items: flex-start;
	gap: 0.55rem;
	padding: 0.75rem 0.9rem;
	border-radius: var(--shape-corner-m);
	font-size: 0.8rem;
	line-height: 1.5;
}

.ms-alert--security {
	background: color-mix(in oklab, var(--error-container) 45%, var(--surface));
	color: var(--on-surface);
	border: 1px solid color-mix(in oklab, var(--error) 40%, var(--outline-variant));
}

.ms-alert--warn {
	background: var(--secondary-container);
	color: var(--on-secondary-container);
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

.ms-provider-grid {
	display: grid;
	grid-template-columns: repeat(4, minmax(0, 1fr));
	gap: 0.6rem;
}

.ms-provider-card {
	display: flex;
	flex-direction: column;
	align-items: flex-start;
	gap: 0.25rem;
	padding: 0.7rem 0.8rem;
	border-radius: var(--shape-corner-m);
	border: 1px solid var(--outline-variant);
	background: var(--surface);
	color: var(--on-surface);
	text-align: left;
	cursor: pointer;
	transition: border-color 150ms ease, background-color 150ms ease, box-shadow 150ms ease;
}

.ms-provider-card:hover:not(:disabled) {
	border-color: var(--primary);
	background: var(--surface-container);
}

.ms-provider-card--active {
	border-color: var(--primary);
	background: var(--secondary-container);
	color: var(--on-secondary-container);
	box-shadow: 0 0 0 1px var(--primary);
}

.ms-provider-card:disabled {
	opacity: 0.45;
	cursor: not-allowed;
}

.ms-provider-card__top {
	display: flex;
	align-items: center;
	justify-content: space-between;
	width: 100%;
	gap: 0.35rem;
}

.ms-provider-card__name {
	font-size: 0.84rem;
	font-weight: 700;
}

.ms-provider-card__desc {
	font-size: 0.72rem;
	color: var(--on-surface-variant);
	line-height: 1.35;
}

.ms-provider-card--active .ms-provider-card__desc {
	color: var(--on-secondary-container);
	opacity: 0.85;
}

.ms-grid {
	display: grid;
	gap: 0.85rem;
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

.ms-toggle-chip {
	display: inline-flex;
	align-items: center;
	gap: 0.25rem;
	height: 2rem;
	padding: 0 0.75rem;
	border-radius: var(--shape-corner-full);
	border: 1px solid var(--outline-variant);
	background: var(--surface);
	color: var(--on-surface-variant);
	font-size: 0.78rem;
	font-weight: 600;
	cursor: pointer;
}

.ms-toggle-chip--active {
	background: var(--secondary-container);
	color: var(--on-secondary-container);
	border-color: transparent;
}

.ms-toggle-chip:disabled {
	opacity: 0.45;
	cursor: not-allowed;
}

.ms-disabled-wrap {
	opacity: 0.5;
	pointer-events: none;
}

.ms-dimmed {
	opacity: 0.65;
}

@media (max-width: 900px) {
	.ms-provider-grid {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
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
