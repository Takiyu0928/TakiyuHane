<script lang="ts">
/**
 * 月度文章历交互视图（覆盖 shirones 默认 CalendarView.svelte）。
 * 增强：
 * 1. 允许点击任意日期格子进行选中（有文章则同时展开当日文章列表）；
 * 2. 点击其他日期或切换到其他月份时，标题栏出现「重置 / 回到当天」按钮（material-symbols:restart-alt-rounded），
 *    一键跳转回当天所在月份并高亮今天（与旧版 Takiyu-blog 体验一致）。
 */
import IconButton from "@components/atoms/action/IconButton.svelte";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import type { CalendarData, CalendarPost } from "@utils/calendar-data";
import { createGregorianDateFormatter } from "@utils/locale-utils";
import { collapse, reveal } from "@utils/motion";

interface Props {
	/** BCP47 locale（由 siteConfig.lang 换算，Intl 用） */
	locale: string;
	startOfWeek: "mon" | "sun";
	/** 日历数据 JSON 的地址；提供时在水合后拉取并替换下面两项 */
	dataUrl?: string;
	/** dateKey（YYYY-MM-DD）→ 当日文章（未提供 dataUrl 时的直传数据） */
	postsByDate?: Record<string, CalendarPost[]>;
	/** 有文章月份列表（升序 YYYY-MM），跳月导航用 */
	activeMonths?: string[];
	backTodayLabel: string;
	prevMonthLabel: string;
	nextMonthLabel: string;
}

let {
	locale,
	startOfWeek = "mon",
	dataUrl,
	postsByDate: initialPostsByDate = {},
	activeMonths: initialActiveMonths = [],
	backTodayLabel,
	prevMonthLabel,
	nextMonthLabel,
}: Props = $props();

const DATA_TIMEOUT_MS = 8000;

let loaded = $state<CalendarData | null>(null);
const postsByDate = $derived(loaded?.postsByDate ?? initialPostsByDate);
const activeMonths = $derived(loaded?.activeMonths ?? initialActiveMonths);
let dataState = $state<"idle" | "loading" | "ready" | "error">("idle");

$effect(() => {
	if (!dataUrl) {
		dataState = "ready";
		return;
	}
	const controller = new AbortController();
	let timedOut = false;
	const timer = setTimeout(() => {
		timedOut = true;
		controller.abort();
	}, DATA_TIMEOUT_MS);
	dataState = "loading";
	fetch(dataUrl, { cache: "no-cache", signal: controller.signal })
		.then((response) => {
			if (!response.ok) throw new Error(`HTTP ${response.status}`);
			return response.json() as Promise<CalendarData>;
		})
		.then((data) => {
			loaded = data;
			dataState = "ready";
		})
		.catch((error: unknown) => {
			if (controller.signal.aborted && !timedOut) return;
			dataState = "error";
			console.warn(
				"[calendar] failed to load post data:",
				timedOut ? `no answer within ${DATA_TIMEOUT_MS} ms` : error,
			);
		})
		.finally(() => clearTimeout(timer));
	return () => {
		clearTimeout(timer);
		controller.abort();
	};
});

const initialNow = new Date();
let todayYear = $state(initialNow.getFullYear());
let todayMonth = $state(initialNow.getMonth());
let todayDate = $state(initialNow.getDate());

let year = $state(initialNow.getFullYear());
let month = $state(initialNow.getMonth());
let selectedDate = $state<string | null>(null);

$effect(() => {
	const timer = setInterval(() => {
		const now = new Date();
		if (
			now.getFullYear() !== todayYear ||
			now.getMonth() !== todayMonth ||
			now.getDate() !== todayDate
		) {
			todayYear = now.getFullYear();
			todayMonth = now.getMonth();
			todayDate = now.getDate();
		}
	}, 60_000);
	return () => clearInterval(timer);
});

const monthTitle = $derived(
	createGregorianDateFormatter(locale, {
		year: "numeric",
		month: "long",
	}).format(new Date(year, month, 1)),
);

const dateLabelFormatter = $derived(
	createGregorianDateFormatter(locale, { dateStyle: "full" }),
);

function formatDateLabel(key: string): string {
	const [dateYear, dateMonth, day] = key.split("-").map(Number);
	return dateLabelFormatter.format(new Date(dateYear, dateMonth - 1, day, 12));
}

const weekStartOffset = $derived(startOfWeek === "mon" ? 1 : 0);
const weekdays = $derived(
	Array.from({ length: 7 }, (_, i) => {
		const day = (i + weekStartOffset) % 7;
		return createGregorianDateFormatter(locale, { weekday: "short" }).format(
			new Date(2021, 0, 3 + day),
		);
	}),
);

const pad = (n: number) => String(n).padStart(2, "0");
const dateKey = (y: number, m: number, d: number) =>
	`${y}-${pad(m + 1)}-${pad(d)}`;

interface DayCell {
	day: number;
	key: string;
	posts: CalendarPost[];
}

function formatDayAccessibleName(cell: DayCell): string {
	const parts = [String(cell.day), formatDateLabel(cell.key)];
	if (cell.posts.length > 0) {
		const countLabel =
			cell.posts.length === 1 ? I18nKey.postCount : I18nKey.postsCount;
		parts.push(`${cell.posts.length} ${i18n(countLabel)}`);
	}
	return parts.join(", ");
}

const cells = $derived.by(() => {
	const first = new Date(year, month, 1).getDay();
	const daysInMonth = new Date(year, month + 1, 0).getDate();
	const leading = (first - weekStartOffset + 7) % 7;
	const result: (DayCell | null)[] = Array.from(
		{ length: leading },
		() => null,
	);
	for (let d = 1; d <= daysInMonth; d++) {
		const key = dateKey(year, month, d);
		result.push({ day: d, key, posts: postsByDate[key] ?? [] });
	}
	return result;
});

const selectedPosts = $derived(
	selectedDate ? (postsByDate[selectedDate] ?? []) : [],
);
const listOpen = $derived(selectedPosts.length > 0);

const todayKey = $derived(dateKey(todayYear, todayMonth, todayDate));
const isCurrentMonth = $derived(year === todayYear && month === todayMonth);
const isBackToTodayVisible = $derived(
	!isCurrentMonth || (selectedDate !== null && selectedDate !== todayKey),
);

function isTodayCell(cell: DayCell): boolean {
	return cell.key === todayKey;
}

const currentMonthKey = $derived(`${year}-${pad(month + 1)}`);

const prevMonthKey = $derived.by(() => {
	let best: string | null = null;
	for (const key of activeMonths) {
		if (key < currentMonthKey) best = key;
		else break;
	}
	return best;
});
const nextMonthKey = $derived.by(() => {
	for (const key of activeMonths) {
		if (key > currentMonthKey) return key;
	}
	return null;
});

const dataPending = $derived(
	Boolean(dataUrl) && (dataState === "idle" || dataState === "loading"),
);
const canPrev = $derived(
	!dataPending && (activeMonths.length === 0 || prevMonthKey !== null),
);
const canNext = $derived(
	!dataPending && (activeMonths.length === 0 || nextMonthKey !== null),
);

function shiftMonth(delta: number) {
	if (activeMonths.length > 0) {
		const target = delta < 0 ? prevMonthKey : nextMonthKey;
		if (!target) return;
		const [y, m] = target.split("-").map(Number);
		year = y;
		month = m - 1;
		selectedDate = null;
		return;
	}
	const next = new Date(year, month + delta, 1);
	year = next.getFullYear();
	month = next.getMonth();
	selectedDate = null;
}

function backToToday() {
	const now = new Date();
	todayYear = now.getFullYear();
	todayMonth = now.getMonth();
	todayDate = now.getDate();
	year = todayYear;
	month = todayMonth;
	selectedDate = null;
}

function toggleDay(cell: DayCell) {
	selectedDate = selectedDate === cell.key ? null : cell.key;
}
</script>

<div class="m3-calendar" data-calendar-state={dataState}>
	<header class="m3-calendar__bar">
		<IconButton
			variant="standard"
			size="xsmall"
			icon="material-symbols:chevron-left-rounded"
			label={prevMonthLabel}
			disabled={!canPrev}
			onclick={() => shiftMonth(-1)}
		/>
		<button
			type="button"
			class="m3-calendar__title"
			class:m3-calendar__title--clickable={isBackToTodayVisible}
			title={isBackToTodayVisible ? backTodayLabel : undefined}
			aria-label={isBackToTodayVisible ? `${monthTitle}（${backTodayLabel}）` : monthTitle}
			onclick={() => {
				if (isBackToTodayVisible) backToToday();
			}}
		>
			{monthTitle}
		</button>
		{#if isBackToTodayVisible}
			<span class="m3-calendar__reset">
				<IconButton
					variant="standard"
					size="xsmall"
					icon="material-symbols:restart-alt-rounded"
					label={backTodayLabel}
					onclick={backToToday}
				/>
			</span>
		{/if}
		<IconButton
			variant="standard"
			size="xsmall"
			icon="material-symbols:chevron-right-rounded"
			label={nextMonthLabel}
			disabled={!canNext}
			onclick={() => shiftMonth(1)}
		/>
	</header>

	<div class="m3-calendar__weekdays" aria-hidden="true">
		{#each weekdays as weekday}
			<span class="m3-calendar__weekday">{weekday}</span>
		{/each}
	</div>

	{#key `${year}-${month}`}
		<div class="m3-calendar__grid" use:reveal={{ duration: 200 }}>
			{#each cells as cell}
				{#if cell === null}
					<span class="m3-calendar__blank" aria-hidden="true"></span>
				{:else}
					<button
						type="button"
						class={`m3-calendar__day${cell.posts.length > 0 ? " m3-calendar__day--has-posts" : ""}${isTodayCell(cell) ? " m3-calendar__day--today" : ""}${cell.key === selectedDate ? " m3-calendar__day--selected" : ""}`}
						aria-current={isTodayCell(cell) ? "date" : undefined}
						aria-pressed={cell.key === selectedDate}
						aria-label={formatDayAccessibleName(cell)}
						onclick={() => toggleDay(cell)}
					>
						{cell.day}
					</button>
				{/if}
			{/each}
		</div>
	{/key}

	<div class="m3-calendar__panel" use:collapse={{ open: listOpen }}>
		<ul class="m3-calendar__posts">
			{#each selectedPosts as post}
				<li class="m3-calendar__post">
					<a href={post.url}>{post.title}</a>
					<span class="m3-calendar__post-date">{post.date.slice(5)}</span>
				</li>
			{/each}
		</ul>
	</div>
</div>

<style lang="stylus">
	.m3-calendar
		display: flex
		flex-direction: column
		gap: 0.5rem

		&__bar
			display: flex
			align-items: center
			gap: 0.15rem

		&__reset
			display: inline-flex
			flex-shrink: 0
			color: var(--primary)

			:global(button)
				color: var(--primary)

		&__title
			flex: 1
			min-width: 0
			margin: 0
			padding: 0.25rem 0.35rem
			border: none
			border-radius: var(--shape-corner-s)
			background: transparent
			text-align: center
			font: var(--m3e-type-title-small)
			font-weight: 600
			color: var(--on-surface)
			white-space: nowrap
			overflow: hidden
			text-overflow: ellipsis
			transition:
				color var(--m3e-duration-short) var(--m3e-easing-standard),
				background-color var(--m3e-duration-short) var(--m3e-easing-standard)

			&--clickable
				color: var(--primary)
				cursor: pointer

				&:hover
					background: var(--btn-plain-bg-hover)

		&__weekdays
			display: grid
			grid-template-columns: repeat(7, 1fr)
			gap: 0.25rem

		&__weekday
			text-align: center
			font: var(--m3e-type-label-medium)
			color: var(--on-surface-variant)

		&__grid
			display: grid
			grid-template-columns: repeat(7, 1fr)
			gap: 0.25rem

		&__blank
			aspect-ratio: 1

		&__day
			aspect-ratio: 1
			display: flex
			align-items: center
			justify-content: center
			border: none
			border-radius: var(--shape-corner-s)
			background: transparent
			font: var(--m3e-type-label-large)
			font-variant-numeric: tabular-nums
			color: var(--on-surface-variant)
			cursor: pointer
			transition: background-color var(--m3e-duration-short) var(--m3e-easing-standard)

			&:hover
				background: var(--btn-plain-bg-hover)

			&--has-posts
				background: unquote("color-mix(in oklab, var(--primary) 12%, transparent)")
				color: var(--on-surface)
				font-weight: 600
				cursor: pointer

				&:hover
					background: unquote("color-mix(in oklab, var(--primary) 20%, transparent)")

			&--today
				background: var(--primary)
				color: var(--on-primary)
				font-weight: 700

				&:hover
					background: var(--primary)
					filter: brightness(1.06)

			&--selected
				box-shadow: inset 0 0 0 2px var(--primary)
				color: var(--on-surface)
				font-weight: 600

			&--today&--selected
				color: var(--on-primary)
				box-shadow: inset 0 0 0 2px var(--on-primary)

		&__panel
			overflow: hidden

		&__posts
			list-style: none
			margin: 0
			padding: 0.25rem 0 0
			display: flex
			flex-direction: column
			gap: 0.125rem
			max-height: 9.5rem
			overflow-y: auto
			overscroll-behavior: contain
			scrollbar-width: thin
			scrollbar-color: var(--scrollbar-bg) transparent

			&::-webkit-scrollbar
				width: var(--m3e-space-2)

			&::-webkit-scrollbar-track
				background: transparent

			&::-webkit-scrollbar-thumb
				background: var(--scrollbar-bg)
				border-radius: var(--shape-corner-full)

				&:hover
					background: var(--scrollbar-bg-hover)

				&:active
					background: var(--scrollbar-bg-active)

		&__post
			display: flex
			align-items: baseline
			gap: 0.5rem
			padding: 0.25rem 0.5rem
			border-radius: var(--shape-corner-s)
			transition: background-color var(--m3e-duration-short) var(--m3e-easing-standard)

			&:hover
				background: var(--btn-plain-bg-hover)

			a
				min-width: 0
				flex: 1
				overflow: hidden
				text-overflow: ellipsis
				white-space: nowrap
				font: var(--m3e-type-body-medium)
				color: var(--on-surface)
				text-decoration: none
				transition: color var(--m3e-duration-short) var(--m3e-easing-standard)

			&:hover a
				color: var(--primary)

		&__post-date
			flex-shrink: 0
			font: var(--m3e-type-label-medium)
			color: var(--on-surface-variant)
			font-variant-numeric: tabular-nums
</style>
