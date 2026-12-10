<!-- Preserve Shirone's calendar hierarchy: month controls and date grid first,
     published posts next, and a small status for an empty selection. -->
<script lang="ts">
	import { onMount } from "svelte";
	import IconButton from "@components/atoms/action/IconButton.svelte";
	import I18nKey from "@i18n/i18nKey";
	import { en } from "@i18n/languages/en";
	import { zh_CN } from "@i18n/languages/zh_CN";
	import type { CalendarData } from "@utils/calendar-data";
	import { createGregorianDateFormatter } from "@utils/locale-utils";
	import { reveal } from "@utils/motion";
	import { readLanguage } from "../../scripts/site-language";

	let { dataUrl, locale, startOfWeek, backTodayLabel, prevMonthLabel, nextMonthLabel }: {
		dataUrl: string;
		locale: string;
		startOfWeek: "mon" | "sun";
		backTodayLabel: string;
		prevMonthLabel: string;
		nextMonthLabel: string;
	} = $props();

	let postsByDate = $state<CalendarData["postsByDate"]>({});
	let dataState = $state<"loading" | "ready" | "error">("loading");
	let language = $state(locale.startsWith("zh") ? "zh_CN" : "en");
	const messages = $derived(language === "zh_CN" ? zh_CN : en);
	const calendarLocale = $derived(language === "zh_CN" ? "zh-CN" : "en");
	let today = $state(new Date());
	let year = $state(new Date().getFullYear());
	let month = $state(new Date().getMonth());
	let selectedDate = $state<string | null>(null);

	const pad = (value: number) => String(value).padStart(2, "0");
	const monthKey = $derived(`${year}-${pad(month + 1)}`);
	const todayKey = $derived(`${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`);
	const monthTitle = $derived(createGregorianDateFormatter(calendarLocale, {
		year: "numeric", month: "long",
	}).format(new Date(year, month, 1)));
	const dayFormatter = $derived(createGregorianDateFormatter(calendarLocale, { dateStyle: "full" }));
	const weekOffset = $derived(startOfWeek === "mon" ? 1 : 0);
	const weekdays = $derived(Array.from({ length: 7 }, (_, index) =>
		createGregorianDateFormatter(calendarLocale, { weekday: "short" })
			.format(new Date(2021, 0, 3 + ((index + weekOffset) % 7))),
	));
	const leadingDays = $derived((new Date(year, month, 1).getDay() - weekOffset + 7) % 7);
	const days = $derived(Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, index) => {
		const day = index + 1;
		const key = `${monthKey}-${pad(day)}`;
		const count = postsByDate[key]?.length ?? 0;
		const dateLabel = dayFormatter.format(new Date(year, month, day, 12));
		const label = [day, dateLabel, count && `${count} ${messages[count === 1 ? I18nKey.postCount : I18nKey.postsCount]}`]
			.filter(Boolean).join(", ");
		return { day, key, count, label };
	}));
	const isCurrentMonth = $derived(year === today.getFullYear() && month === today.getMonth());
	const isBackToTodayVisible = $derived(
		!isCurrentMonth || (selectedDate !== null && selectedDate !== todayKey),
	);
	const backTodayText = $derived(messages[I18nKey.calendarBackToday] || backTodayLabel);
	const monthlyPosts = $derived(Object.keys(postsByDate)
		.filter((date) => date.startsWith(`${monthKey}-`))
		.sort((a, b) => b.localeCompare(a))
		.flatMap((date) => postsByDate[date]));
	const selectedPosts = $derived(selectedDate ? (postsByDate[selectedDate] ?? []) : []);
	const displayedPosts = $derived(selectedPosts.length ? selectedPosts : monthlyPosts);
	const statusText = $derived.by(() => {
		if (!selectedDate) return "";
		const zh = language === "zh_CN";
		if (dataState === "loading") return zh ? "正在加载文章…" : "Loading posts…";
		if (dataState === "error") return zh ? "暂时无法加载文章。" : "Could not load posts.";
		return selectedPosts.length ? "" : zh ? "当天没有文章。" : "No posts on this day.";
	});

	function changeMonth(nextDate: Date) {
		year = nextDate.getFullYear();
		month = nextDate.getMonth();
		selectedDate = null;
	}

	function backToToday() {
		today = new Date();
		year = today.getFullYear();
		month = today.getMonth();
		selectedDate = null;
	}

	onMount(() => {
		today = new Date();
		changeMonth(today);
		const syncLanguage = () => { language = readLanguage(); };
		syncLanguage();
		window.addEventListener("takiyuhane:language", syncLanguage);

		const dateTick = window.setInterval(() => {
			const now = new Date();
			if (
				now.getFullYear() !== today.getFullYear() ||
				now.getMonth() !== today.getMonth() ||
				now.getDate() !== today.getDate()
			) {
				today = now;
			}
		}, 60_000);

		const controller = new AbortController();
		const timeout = window.setTimeout(() => {
			dataState = "error";
			controller.abort();
		}, 8_000);
		void fetch(dataUrl, { cache: "no-cache", signal: controller.signal })
			.then((response) => {
				if (!response.ok) throw new Error(`HTTP ${response.status}`);
				return response.json() as Promise<CalendarData>;
			})
			.then((data) => {
				if (controller.signal.aborted) return;
				postsByDate = data.postsByDate ?? {};
				dataState = "ready";
			})
			.catch((error) => {
				if (!controller.signal.aborted) {
					dataState = "error";
					console.warn("[calendar] Could not load post dates:", error);
				}
			})
			.finally(() => window.clearTimeout(timeout));
		return () => {
			window.removeEventListener("takiyuhane:language", syncLanguage);
			window.clearInterval(dateTick);
			window.clearTimeout(timeout);
			controller.abort();
		};
	});
</script>

<div class="post-calendar">
	<header>
		<IconButton variant="standard" size="xsmall" icon="material-symbols:chevron-left-rounded"
			label={messages[I18nKey.calendarPrevMonth] || prevMonthLabel}
			onclick={() => changeMonth(new Date(year, month - 1, 1))} />
		<button type="button" class="month" class:can-reset={isBackToTodayVisible}
			disabled={!isBackToTodayVisible}
			title={isBackToTodayVisible ? backTodayText : undefined}
			onclick={backToToday}>{monthTitle}</button>
		{#if isBackToTodayVisible}
			<span class="reset-today">
				<IconButton variant="standard" size="xsmall" icon="material-symbols:restart-alt-rounded"
					label={backTodayText}
					onclick={backToToday} />
			</span>
		{/if}
		<IconButton variant="standard" size="xsmall" icon="material-symbols:chevron-right-rounded"
			label={messages[I18nKey.calendarNextMonth] || nextMonthLabel}
			onclick={() => changeMonth(new Date(year, month + 1, 1))} />
	</header>

	<div class="date-grid weekdays" aria-hidden="true">
		{#each weekdays as weekday, index (index)}<span>{weekday}</span>{/each}
	</div>
	{#key monthKey}
		<div class="date-grid" use:reveal={{ duration: 200 }}>
			{#each { length: leadingDays } as _, index (index)}<span aria-hidden="true"></span>{/each}
			{#each days as cell (cell.key)}
				{@const isToday = isCurrentMonth && cell.day === today.getDate()}
				<button type="button" class="day" class:has-posts={cell.count > 0} class:today={isToday}
					aria-label={cell.label}
					aria-current={isToday ? "date" : undefined}
					aria-pressed={selectedDate === cell.key}
					onclick={() => { selectedDate = selectedDate === cell.key ? null : cell.key; }}>{cell.day}</button>
			{/each}
		</div>
	{/key}
	<p class="status" role="status" class:is-empty={!statusText}>{statusText}</p>
	{#if displayedPosts.length}
		<ul class="posts">
			{#each displayedPosts as post (post.id)}
				<li><a href={post.url}>{post.title}<time datetime={post.date}>{post.date.slice(5)}</time></a></li>
			{/each}
		</ul>
	{/if}
</div>

<style>
	.post-calendar { display: grid; gap: 0.5rem; }
	header { display: flex; align-items: center; gap: 0.15rem; }
	.month {
		flex: 1;
		min-width: 0;
		border-radius: var(--shape-corner-s);
		color: var(--on-surface);
		font: var(--m3e-type-title-small);
		font-weight: 600;
		padding: 0.25rem 0.35rem;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.can-reset { color: var(--primary); cursor: pointer; }
	.reset-today { display: inline-flex; flex-shrink: 0; color: var(--primary); }
	.reset-today :global(button) { color: var(--primary); }
	.date-grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 0.25rem; }
	.weekdays { text-align: center; color: var(--on-surface-variant); font: var(--m3e-type-label-medium); }
	.day {
		aspect-ratio: 1;
		display: grid;
		place-items: center;
		border-radius: var(--shape-corner-s);
		color: var(--on-surface-variant);
		font: var(--m3e-type-label-large);
		font-variant-numeric: tabular-nums;
		cursor: pointer;
	}
	.has-posts { background: color-mix(in oklab, var(--primary) 12%, transparent); color: var(--on-surface); font-weight: 600; }
	.day:not(.today):hover, .can-reset:hover, .posts a:hover { background: var(--btn-plain-bg-hover); }
	.today { background: var(--primary); color: var(--on-primary); font-weight: 700; }
	.day[aria-pressed="true"] { box-shadow: inset 0 0 0 2px var(--primary); color: var(--on-surface); font-weight: 600; }
	.day.today[aria-pressed="true"] { color: var(--on-primary); box-shadow: inset 0 0 0 2px var(--on-primary); }
	.status { color: var(--on-surface-variant); font: var(--m3e-type-label-medium); }
	.status.is-empty { position: absolute; width: 1px; height: 1px; overflow: hidden; }
	.posts { list-style: none; max-height: 9.5rem; overflow-y: auto; overscroll-behavior: contain; }
	.posts a {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.5rem;
		border-radius: var(--shape-corner-s);
		padding: 0.25rem 0.5rem;
		color: var(--on-surface);
		font: var(--m3e-type-body-medium);
	}
	time { flex-shrink: 0; color: var(--on-surface-variant); font: var(--m3e-type-label-medium); }
</style>
