<script lang="ts">
import Button from "@components/atoms/action/Button.svelte";
import IconButton from "@components/atoms/action/IconButton.svelte";
import TextField from "@components/atoms/input/TextField.svelte";
import Icon from "@iconify/svelte";
import { Editor } from "@tiptap/core";
import Placeholder from "@tiptap/extension-placeholder";
import { TableKit } from "@tiptap/extension-table";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import StarterKit from "@tiptap/starter-kit";
import { onDestroy, onMount, tick } from "svelte";
import { BlogImage, CALLOUT_META, Callout } from "./editorExtensions";
import { countMarkdownWords, markdownToEditorHtml, tiptapJsonToMarkdown, type CalloutKind } from "./markdownCodec";

interface Props {
	value?: string;
	documentKey?: string;
	placeholder?: string;
	compact?: boolean;
	disabled?: boolean;
	resolveImage?: (src: string) => string;
	onUploadImages?: (files: File[]) => Promise<string[]>;
	onNotify?: (message: string, isError?: boolean) => void;
	onChange?: () => void;
}

let {
	value = $bindable(""),
	documentKey = "",
	placeholder = "从这里开始写作，输入 / 可快速插入标题、列表、代码块、表格或图片…",
	compact = false,
	disabled = false,
	resolveImage,
	onUploadImages,
	onNotify,
	onChange,
}: Props = $props();

interface SlashCommandItem {
	id: string;
	label: string;
	desc: string;
	icon: string;
	keywords: string;
	run: () => void;
}

const CODE_LANGUAGES = [
	{ value: "", label: "纯文本" },
	{ value: "text", label: "text" },
	{ value: "ts", label: "TypeScript" },
	{ value: "js", label: "JavaScript" },
	{ value: "html", label: "HTML" },
	{ value: "css", label: "CSS" },
	{ value: "bash", label: "Bash / Shell" },
	{ value: "json", label: "JSON" },
	{ value: "yaml", label: "YAML" },
	{ value: "markdown", label: "Markdown" },
	{ value: "python", label: "Python" },
	{ value: "rust", label: "Rust" },
	{ value: "go", label: "Go" },
	{ value: "sql", label: "SQL" },
];

let mode = $state<"visual" | "source">("visual");
let wrapperEl = $state<HTMLDivElement | null>(null);
let editorMountEl = $state<HTMLDivElement | null>(null);
let fileInputEl = $state<HTMLInputElement | null>(null);

let editor: Editor | null = null;
let editorVersion = $state(0);
let syncingFromEditor = false;
let lastLoadedKey = "";
let uploading = $state(false);
let draggingFiles = $state(false);

// Inline popovers (Link / Image URL)
let activePopover = $state<"none" | "link" | "image">("none");
let linkUrlInput = $state("");
let imageUrlInput = $state("");
let imageAltInput = $state("");

// Selection floating bubble menu
let bubbleOpen = $state(false);
let bubbleTop = $state(0);
let bubbleLeft = $state(0);

// Slash command menu
let slashOpen = $state(false);
let slashQuery = $state("");
let slashIndex = $state(0);
let slashTop = $state(0);
let slashLeft = $state(0);
let slashRange = $state<{ from: number; to: number } | null>(null);

const stats = $derived(countMarkdownWords(value));

// Reactive toolbar state snapshots (triggered whenever editorVersion updates)
const activeMarks = $derived.by(() => {
	void editorVersion;
	if (!editor) {
		return {
			h1: false,
			h2: false,
			h3: false,
			bold: false,
			italic: false,
			strike: false,
			code: false,
			link: false,
			bulletList: false,
			orderedList: false,
			taskList: false,
			blockquote: false,
			callout: false,
			calloutType: "tip" as CalloutKind,
			codeBlock: false,
			codeLang: "",
			table: false,
			canUndo: false,
			canRedo: false,
		};
	}
	return {
		h1: editor.isActive("heading", { level: 1 }),
		h2: editor.isActive("heading", { level: 2 }),
		h3: editor.isActive("heading", { level: 3 }),
		bold: editor.isActive("bold"),
		italic: editor.isActive("italic"),
		strike: editor.isActive("strike"),
		code: editor.isActive("code"),
		link: editor.isActive("link"),
		bulletList: editor.isActive("bulletList"),
		orderedList: editor.isActive("orderedList"),
		taskList: editor.isActive("taskList"),
		blockquote: editor.isActive("blockquote"),
		callout: editor.isActive("callout"),
		calloutType: (editor.getAttributes("callout").type || "tip") as CalloutKind,
		codeBlock: editor.isActive("codeBlock"),
		codeLang: String(editor.getAttributes("codeBlock").language || ""),
		table: editor.isActive("table"),
		canUndo: editor.can().undo(),
		canRedo: editor.can().redo(),
	};
});

const allSlashCommands: SlashCommandItem[] = [
	{
		id: "h1",
		label: "一级标题",
		desc: "大章节标题",
		icon: "material-symbols:format-h1-rounded",
		keywords: "h1 heading 1 标题 一级",
		run: () => editor?.chain().focus().setHeading({ level: 1 }).run(),
	},
	{
		id: "h2",
		label: "二级标题",
		desc: "常用小节标题",
		icon: "material-symbols:format-h2-rounded",
		keywords: "h2 heading 2 标题 二级",
		run: () => editor?.chain().focus().setHeading({ level: 2 }).run(),
	},
	{
		id: "h3",
		label: "三级标题",
		desc: "子标题",
		icon: "material-symbols:format-h3-rounded",
		keywords: "h3 heading 3 标题 三级",
		run: () => editor?.chain().focus().setHeading({ level: 3 }).run(),
	},
	{
		id: "bullet",
		label: "无序列表",
		desc: "圆点条目列表",
		icon: "material-symbols:format-list-bulleted-rounded",
		keywords: "ul bullet list 列表 无序",
		run: () => editor?.chain().focus().toggleBulletList().run(),
	},
	{
		id: "ordered",
		label: "有序列表",
		desc: "数字编号列表",
		icon: "material-symbols:format-list-numbered-rounded",
		keywords: "ol ordered number list 列表 有序 编号",
		run: () => editor?.chain().focus().toggleOrderedList().run(),
	},
	{
		id: "task",
		label: "待办清单",
		desc: "可勾选的任务列表",
		icon: "material-symbols:checklist-rounded",
		keywords: "todo task checklist 待办 清单 任务",
		run: () => editor?.chain().focus().toggleTaskList().run(),
	},
	{
		id: "quote",
		label: "引用块",
		desc: "摘录或强调段落",
		icon: "material-symbols:format-quote-rounded",
		keywords: "quote blockquote 引用",
		run: () => editor?.chain().focus().toggleBlockquote().run(),
	},
	{
		id: "callout-tip",
		label: "提示框（Tip）",
		desc: "高亮技巧或小贴士",
		icon: "material-symbols:lightbulb-outline-rounded",
		keywords: "tip callout alert note 提示 贴士",
		run: () => editor?.chain().focus().setCallout("tip").run(),
	},
	{
		id: "callout-warning",
		label: "警告框（Warning）",
		desc: "提醒注意事项",
		icon: "material-symbols:warning-outline-rounded",
		keywords: "warning caution alert 警告 注意",
		run: () => editor?.chain().focus().setCallout("warning").run(),
	},
	{
		id: "code",
		label: "代码块",
		desc: "支持选择编程语言",
		icon: "material-symbols:code-blocks-outline-rounded",
		keywords: "code block pre 代码",
		run: () => editor?.chain().focus().toggleCodeBlock().run(),
	},
	{
		id: "table",
		label: "表格",
		desc: "插入 3×3 数据表格",
		icon: "material-symbols:table-chart-outline-rounded",
		keywords: "table grid 表格",
		run: () => editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run(),
	},
	{
		id: "hr",
		label: "分割线",
		desc: "分隔不同章节",
		icon: "material-symbols:horizontal-rule-rounded",
		keywords: "hr divider line 分割线",
		run: () => editor?.chain().focus().setHorizontalRule().run(),
	},
	{
		id: "img-upload",
		label: "上传本地图片",
		desc: "选择图片并自动插入正文",
		icon: "material-symbols:add-photo-alternate-outline-rounded",
		keywords: "image photo upload picture 图片 上传 插图",
		run: () => triggerImagePicker(),
	},
	{
		id: "img-url",
		label: "插入图片外链",
		desc: "通过 URL 插入网络图片",
		icon: "material-symbols:link-rounded",
		keywords: "image url link 外链 网络图片",
		run: () => openImagePopover(),
	},
];

const filteredSlashCommands = $derived.by(() => {
	const pool = compact
		? allSlashCommands.filter((c) => !["h1", "table"].includes(c.id))
		: allSlashCommands;
	const q = slashQuery.trim().toLowerCase();
	if (!q) return pool;
	return pool.filter((item) => `${item.label} ${item.desc} ${item.keywords}`.toLowerCase().includes(q));
});

function closeSlash() {
	slashOpen = false;
	slashQuery = "";
	slashRange = null;
	slashIndex = 0;
}

function executeSlashCommand(item: SlashCommandItem) {
	if (!editor) return;
	const range = slashRange;
	closeSlash();
	if (range) {
		editor.chain().focus().deleteRange(range).run();
	}
	item.run();
	editorVersion += 1;
}

function updateFloatingMenus() {
	if (!editor || !wrapperEl || mode !== "visual") {
		bubbleOpen = false;
		closeSlash();
		return;
	}

	const { state, view } = editor;
	const { selection } = state;
	const wrapRect = wrapperEl.getBoundingClientRect();

	// 1. Slash command detection (collapsed cursor inside a paragraph, not inside codeBlock)
	if (selection.empty && !editor.isActive("codeBlock") && selection.$from.parent.type.name === "paragraph") {
		const textBefore = selection.$from.parent.textBetween(0, selection.$from.parentOffset, "\n", "\0");
		const match = textBefore.match(/(?:^|\s)\/([^\s/]{0,20})$/);
		if (match) {
			const query = match[1] || "";
			const from = selection.from - query.length - 1;
			const to = selection.from;
			try {
				const coords = view.coordsAtPos(selection.from);
				slashTop = Math.max(8, coords.bottom - wrapRect.top + 6);
				slashLeft = Math.min(Math.max(12, coords.left - wrapRect.left), Math.max(12, wrapRect.width - 270));
				slashRange = { from, to };
				if (slashQuery !== query) slashIndex = 0;
				slashQuery = query;
				slashOpen = true;
				bubbleOpen = false;
				return;
			} catch {
				// Ignore transient DOM layout coordinates
			}
		}
	}
	if (slashOpen) closeSlash();

	// 2. Floating bubble menu on non-empty text selection
	if (!selection.empty && !editor.isActive("codeBlock") && !editor.isActive("image")) {
		const selectedText = state.doc.textBetween(selection.from, selection.to, " ").trim();
		if (selectedText.length > 0) {
			try {
				const startCoords = view.coordsAtPos(selection.from);
				const endCoords = view.coordsAtPos(selection.to);
				const midX = (startCoords.left + endCoords.right) / 2 - wrapRect.left;
				const topY = Math.min(startCoords.top, endCoords.top) - wrapRect.top - 48;
				bubbleTop = Math.max(8, topY);
				bubbleLeft = Math.min(Math.max(150, midX), Math.max(150, wrapRect.width - 150));
				bubbleOpen = true;
				return;
			} catch {
				// Ignore transient coords
			}
		}
	}
	bubbleOpen = false;
}

async function uploadAndInsertImages(files: File[], dropPos?: number) {
	const images = files.filter((f) => f.type.startsWith("image/"));
	if (!images.length) return;
	if (!onUploadImages) {
		onNotify?.("当前编辑器未配置图片上传服务。", true);
		return;
	}
	uploading = true;
	try {
		const paths = await onUploadImages(images);
		if (!paths.length) return;
		if (mode === "visual" && editor) {
			if (!editor.isEditable) editor.setEditable(true);
			const chain = editor.chain().focus();
			if (typeof dropPos === "number") {
				chain.setTextSelection(dropPos);
			}
			for (const rawPath of paths) {
				const preview = resolveImage ? resolveImage(rawPath) : rawPath;
				chain.insertContent({
					type: "image",
					attrs: { src: preview || rawPath, mdSrc: rawPath, alt: "图片" },
				});
			}
			chain.run();
		} else {
			const prefix = value && !value.endsWith("\n") ? "\n\n" : "";
			const mdLines = paths.map((p) => `![图片](${p})`).join("\n\n");
			value = `${value}${prefix}${mdLines}\n`;
			onChange?.();
		}
		onNotify?.(`已上传并插入 ${paths.length} 张图片。`);
	} catch (err: any) {
		onNotify?.(err?.message || "图片上传失败", true);
	} finally {
		uploading = false;
	}
}

function triggerImagePicker() {
	if (disabled || uploading) return;
	activePopover = "none";
	fileInputEl?.click();
}

async function handleFileInputChange(e: Event) {
	const input = e.currentTarget as HTMLInputElement;
	const picked = [...(input.files || [])];
	input.value = "";
	if (picked.length) await uploadAndInsertImages(picked);
}

function openLinkPopover() {
	if (!editor) return;
	if (activePopover === "link") {
		activePopover = "none";
		return;
	}
	linkUrlInput = String(editor.getAttributes("link").href || "");
	activePopover = "link";
}

function applyLink() {
	if (!editor) return;
	const href = linkUrlInput.trim();
	if (!href) {
		editor.chain().focus().unsetLink().run();
	} else {
		const normalized = /^(?:https?:\/\/|mailto:|\/|#)/i.test(href) ? href : `https://${href}`;
		const { empty } = editor.state.selection;
		if (empty) {
			editor
				.chain()
				.focus()
				.insertContent(`<a href="${normalized.replace(/"/g, "&quot;")}">${normalized}</a>`)
				.run();
		} else {
			editor.chain().focus().extendMarkRange("link").setLink({ href: normalized }).run();
		}
	}
	activePopover = "none";
	linkUrlInput = "";
	editorVersion += 1;
}

function removeLink() {
	editor?.chain().focus().extendMarkRange("link").unsetLink().run();
	activePopover = "none";
	linkUrlInput = "";
	editorVersion += 1;
}

function openImagePopover() {
	if (activePopover === "image") {
		activePopover = "none";
		return;
	}
	imageUrlInput = "";
	imageAltInput = "";
	activePopover = "image";
}

function applyImageUrl() {
	const raw = imageUrlInput.trim();
	if (!raw) {
		onNotify?.("请输入图片路径或 URL。", true);
		return;
	}
	const alt = imageAltInput.trim() || "图片";
	if (mode === "visual" && editor) {
		const preview = resolveImage ? resolveImage(raw) : raw;
		editor
			.chain()
			.focus()
			.insertContent({
				type: "image",
				attrs: { src: preview || raw, mdSrc: raw, alt },
			})
			.run();
	} else {
		const prefix = value && !value.endsWith("\n") ? "\n\n" : "";
		value = `${value}${prefix}![${alt}](${raw})\n`;
		onChange?.();
	}
	activePopover = "none";
	imageUrlInput = "";
	imageAltInput = "";
	editorVersion += 1;
}

function setCodeLanguage(lang: string) {
	editor?.chain().focus().updateAttributes("codeBlock", { language: lang || null }).run();
	editorVersion += 1;
}

function setCalloutKind(kind: CalloutKind) {
	editor?.chain().focus().updateAttributes("callout", { type: kind }).run();
	editorVersion += 1;
}

async function switchMode(next: "visual" | "source") {
	if (mode === next) return;
	activePopover = "none";
	bubbleOpen = false;
	closeSlash();
	if (next === "source") {
		if (editor) {
			value = tiptapJsonToMarkdown(editor.getJSON());
		}
		mode = "source";
	} else {
		mode = "visual";
		await tick();
		if (editor) {
			syncingFromEditor = true;
			editor.commands.setContent(markdownToEditorHtml(value, resolveImage), { emitUpdate: false });
			syncingFromEditor = false;
			editorVersion += 1;
		}
	}
}

function keepFocus(e: MouseEvent) {
	e.preventDefault();
}

function loadMarkdownIntoEditor(markdown: string) {
	if (!editor) return;
	syncingFromEditor = true;
	editor.commands.setContent(markdownToEditorHtml(markdown, resolveImage), { emitUpdate: false });
	syncingFromEditor = false;
	editorVersion += 1;
}

onMount(() => {
	if (!editorMountEl) return;
	lastLoadedKey = documentKey;

	editor = new Editor({
		element: editorMountEl,
		editable: !disabled,
		content: markdownToEditorHtml(value, resolveImage),
		extensions: [
			StarterKit.configure({
				heading: { levels: [1, 2, 3, 4] },
				link: {
					openOnClick: false,
					autolink: true,
					HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" },
				},
			}),
			BlogImage.configure({
				inline: false,
				allowBase64: false,
			}),
			Callout,
			TaskList,
			TaskItem.configure({ nested: true }),
			TableKit.configure({
				table: { resizable: false },
			}),
			Placeholder.configure({
				placeholder,
			}),
		],
		editorProps: {
			attributes: {
				class: "rich-editor__prose",
				spellcheck: "false",
			},
			handleKeyDown: (_view, event) => {
				if (slashOpen) {
					const items = filteredSlashCommands;
					if (event.key === "ArrowDown") {
						event.preventDefault();
						if (items.length) slashIndex = (slashIndex + 1) % items.length;
						return true;
					}
					if (event.key === "ArrowUp") {
						event.preventDefault();
						if (items.length) slashIndex = (slashIndex - 1 + items.length) % items.length;
						return true;
					}
					if (event.key === "Enter") {
						event.preventDefault();
						if (items.length) executeSlashCommand(items[Math.min(slashIndex, items.length - 1)]);
						else closeSlash();
						return true;
					}
					if (event.key === "Escape") {
						event.preventDefault();
						closeSlash();
						return true;
					}
				}
				return false;
			},
			handlePaste: (_view, event) => {
				const files = [...(event.clipboardData?.files || [])].filter((f) => f.type.startsWith("image/"));
				if (!files.length) return false;
				event.preventDefault();
				void uploadAndInsertImages(files);
				return true;
			},
			handleDrop: (view, event, _slice, moved) => {
				if (moved) return false;
				const files = [...(event.dataTransfer?.files || [])].filter((f) => f.type.startsWith("image/"));
				if (!files.length) return false;
				event.preventDefault();
				draggingFiles = false;
				const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
				void uploadAndInsertImages(files, coords?.pos);
				return true;
			},
		},
		onUpdate: ({ editor: ed }) => {
			if (syncingFromEditor) return;
			syncingFromEditor = true;
			value = tiptapJsonToMarkdown(ed.getJSON());
			syncingFromEditor = false;
			editorVersion += 1;
			onChange?.();
			updateFloatingMenus();
		},
		onSelectionUpdate: () => {
			editorVersion += 1;
			updateFloatingMenus();
		},
		onTransaction: () => {
			editorVersion += 1;
		},
		onBlur: () => {
			setTimeout(() => {
				if (document.activeElement && wrapperEl?.contains(document.activeElement)) return;
				bubbleOpen = false;
				closeSlash();
			}, 120);
		},
	});
});

// Reload content when switching between different posts/documents
$effect(() => {
	const key = documentKey;
	if (!editor) return;
	if (key !== lastLoadedKey) {
		lastLoadedKey = key;
		activePopover = "none";
		bubbleOpen = false;
		closeSlash();
		loadMarkdownIntoEditor(value);
	}
});

$effect(() => {
	if (editor) {
		editor.setEditable(!disabled);
	}
});

onDestroy(() => {
	editor?.destroy();
	editor = null;
});
</script>

<input bind:this={fileInputEl} type="file" accept="image/*" multiple hidden onchange={handleFileInputChange} />

<div
	bind:this={wrapperEl}
	class="rich-editor"
	class:rich-editor--compact={compact}
	class:rich-editor--dragging={draggingFiles}
	role="region"
	aria-label="可视化文章编辑器"
	ondragover={(e) => {
		if (e.dataTransfer?.types?.includes("Files")) {
			e.preventDefault();
			draggingFiles = true;
		}
	}}
	ondragleave={(e) => {
		if (e.currentTarget === e.target) draggingFiles = false;
	}}
	ondrop={() => {
		draggingFiles = false;
	}}
>
	<!-- Top Mode & Status Bar -->
	<div class="rich-editor__head">
		<div class="rich-editor__mode-switch" role="tablist" aria-label="编辑模式">
			<button
				type="button"
				role="tab"
				aria-selected={mode === "visual"}
				class="rich-editor__mode-btn"
				class:active={mode === "visual"}
				onclick={() => switchMode("visual")}
			>
				<Icon icon="material-symbols:wysiwyg-rounded" class="text-base" />
				<span>可视化编辑</span>
			</button>
			<button
				type="button"
				role="tab"
				aria-selected={mode === "source"}
				class="rich-editor__mode-btn"
				class:active={mode === "source"}
				onclick={() => switchMode("source")}
			>
				<Icon icon="material-symbols:code-rounded" class="text-base" />
				<span>Markdown 源码</span>
			</button>
		</div>

		<div class="rich-editor__meta">
			{#if uploading}
				<span class="rich-editor__pill rich-editor__pill--accent">
					<Icon icon="material-symbols:cloud-upload-outline-rounded" class="text-sm animate-pulse" />
					<span>正在上传图片…</span>
				</span>
			{:else if mode === "visual" && !compact}
				<span class="rich-editor__hint">输入 <code>/</code> 插入模块 · 支持 <code>Ctrl+V</code> 贴图</span>
			{/if}
			<span class="rich-editor__pill">{stats.words} 字</span>
		</div>
	</div>

	<!-- Sticky Visual Toolbar -->
	{#if mode === "visual"}
		<div class="rich-editor__toolbar" role="toolbar" aria-label="格式工具栏">
			<div class="rich-tb-group">
				<button
					type="button"
					class="rich-tb-btn"
					title="撤销 (Ctrl+Z)"
					aria-label="撤销"
					disabled={disabled || !activeMarks.canUndo}
					onmousedown={keepFocus}
					onclick={() => editor?.chain().focus().undo().run()}
				>
					<Icon icon="material-symbols:undo-rounded" />
				</button>
				<button
					type="button"
					class="rich-tb-btn"
					title="重做 (Ctrl+Y)"
					aria-label="重做"
					disabled={disabled || !activeMarks.canRedo}
					onmousedown={keepFocus}
					onclick={() => editor?.chain().focus().redo().run()}
				>
					<Icon icon="material-symbols:redo-rounded" />
				</button>
			</div>

			{#if !compact}
				<span class="rich-tb-sep" aria-hidden="true"></span>
				<div class="rich-tb-group">
					<button
						type="button"
						class="rich-tb-btn rich-tb-btn--text"
						class:active={!activeMarks.h1 && !activeMarks.h2 && !activeMarks.h3}
						title="正文段落"
						aria-label="正文段落"
						disabled={disabled}
						onmousedown={keepFocus}
						onclick={() => editor?.chain().focus().setParagraph().run()}
					>
						正文
					</button>
					<button
						type="button"
						class="rich-tb-btn"
						class:active={activeMarks.h1}
						title="一级标题"
						aria-label="一级标题"
						disabled={disabled}
						onmousedown={keepFocus}
						onclick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
					>
						<Icon icon="material-symbols:format-h1-rounded" />
					</button>
					<button
						type="button"
						class="rich-tb-btn"
						class:active={activeMarks.h2}
						title="二级标题"
						aria-label="二级标题"
						disabled={disabled}
						onmousedown={keepFocus}
						onclick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
					>
						<Icon icon="material-symbols:format-h2-rounded" />
					</button>
					<button
						type="button"
						class="rich-tb-btn"
						class:active={activeMarks.h3}
						title="三级标题"
						aria-label="三级标题"
						disabled={disabled}
						onmousedown={keepFocus}
						onclick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
					>
						<Icon icon="material-symbols:format-h3-rounded" />
					</button>
				</div>
			{/if}

			<span class="rich-tb-sep" aria-hidden="true"></span>
			<div class="rich-tb-group">
				<button
					type="button"
					class="rich-tb-btn"
					class:active={activeMarks.bold}
					title="加粗 (Ctrl+B)"
					aria-label="加粗"
					disabled={disabled}
					onmousedown={keepFocus}
					onclick={() => editor?.chain().focus().toggleBold().run()}
				>
					<Icon icon="material-symbols:format-bold-rounded" />
				</button>
				<button
					type="button"
					class="rich-tb-btn"
					class:active={activeMarks.italic}
					title="斜体 (Ctrl+I)"
					aria-label="斜体"
					disabled={disabled}
					onmousedown={keepFocus}
					onclick={() => editor?.chain().focus().toggleItalic().run()}
				>
					<Icon icon="material-symbols:format-italic-rounded" />
				</button>
				<button
					type="button"
					class="rich-tb-btn"
					class:active={activeMarks.strike}
					title="删除线"
					aria-label="删除线"
					disabled={disabled}
					onmousedown={keepFocus}
					onclick={() => editor?.chain().focus().toggleStrike().run()}
				>
					<Icon icon="material-symbols:strikethrough-s-rounded" />
				</button>
				<button
					type="button"
					class="rich-tb-btn"
					class:active={activeMarks.code}
					title="行内代码"
					aria-label="行内代码"
					disabled={disabled}
					onmousedown={keepFocus}
					onclick={() => editor?.chain().focus().toggleCode().run()}
				>
					<Icon icon="material-symbols:code-rounded" />
				</button>
				<button
					type="button"
					class="rich-tb-btn"
					class:active={activeMarks.link || activePopover === "link"}
					title="插入或编辑链接"
					aria-label="插入链接"
					disabled={disabled}
					onmousedown={keepFocus}
					onclick={openLinkPopover}
				>
					<Icon icon="material-symbols:link-rounded" />
				</button>
			</div>

			<span class="rich-tb-sep" aria-hidden="true"></span>
			<div class="rich-tb-group">
				<button
					type="button"
					class="rich-tb-btn"
					class:active={activeMarks.bulletList}
					title="无序列表"
					aria-label="无序列表"
					disabled={disabled}
					onmousedown={keepFocus}
					onclick={() => editor?.chain().focus().toggleBulletList().run()}
				>
					<Icon icon="material-symbols:format-list-bulleted-rounded" />
				</button>
				<button
					type="button"
					class="rich-tb-btn"
					class:active={activeMarks.orderedList}
					title="有序列表"
					aria-label="有序列表"
					disabled={disabled}
					onmousedown={keepFocus}
					onclick={() => editor?.chain().focus().toggleOrderedList().run()}
				>
					<Icon icon="material-symbols:format-list-numbered-rounded" />
				</button>
				<button
					type="button"
					class="rich-tb-btn"
					class:active={activeMarks.taskList}
					title="待办清单"
					aria-label="待办清单"
					disabled={disabled}
					onmousedown={keepFocus}
					onclick={() => editor?.chain().focus().toggleTaskList().run()}
				>
					<Icon icon="material-symbols:checklist-rounded" />
				</button>
			</div>

			<span class="rich-tb-sep" aria-hidden="true"></span>
			<div class="rich-tb-group">
				<button
					type="button"
					class="rich-tb-btn"
					class:active={activeMarks.blockquote}
					title="引用块"
					aria-label="引用块"
					disabled={disabled}
					onmousedown={keepFocus}
					onclick={() => editor?.chain().focus().toggleBlockquote().run()}
				>
					<Icon icon="material-symbols:format-quote-rounded" />
				</button>
				<button
					type="button"
					class="rich-tb-btn"
					class:active={activeMarks.callout}
					title="提示框"
					aria-label="提示框"
					disabled={disabled}
					onmousedown={keepFocus}
					onclick={() => editor?.chain().focus().toggleCallout("tip").run()}
				>
					<Icon icon="material-symbols:lightbulb-outline-rounded" />
				</button>
				<button
					type="button"
					class="rich-tb-btn"
					class:active={activeMarks.codeBlock}
					title="代码块"
					aria-label="代码块"
					disabled={disabled}
					onmousedown={keepFocus}
					onclick={() => editor?.chain().focus().toggleCodeBlock().run()}
				>
					<Icon icon="material-symbols:code-blocks-outline-rounded" />
				</button>
				{#if !compact}
					<button
						type="button"
						class="rich-tb-btn"
						class:active={activeMarks.table}
						title="插入表格"
						aria-label="插入表格"
						disabled={disabled}
						onmousedown={keepFocus}
						onclick={() => editor?.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()}
					>
						<Icon icon="material-symbols:table-chart-outline-rounded" />
					</button>
					<button
						type="button"
						class="rich-tb-btn"
						title="分割线"
						aria-label="分割线"
						disabled={disabled}
						onmousedown={keepFocus}
						onclick={() => editor?.chain().focus().setHorizontalRule().run()}
					>
						<Icon icon="material-symbols:horizontal-rule-rounded" />
					</button>
				{/if}
			</div>

			<span class="rich-tb-sep" aria-hidden="true"></span>
			<div class="rich-tb-group">
				{#if onUploadImages}
					<button
						type="button"
						class="rich-tb-btn rich-tb-btn--text"
						title="上传本地图片到正文"
						aria-label="上传图片"
						disabled={disabled || uploading}
						onmousedown={keepFocus}
						onclick={triggerImagePicker}
					>
						<Icon icon="material-symbols:add-photo-alternate-outline-rounded" class="text-base" />
						<span>传图</span>
					</button>
				{/if}
				<button
					type="button"
					class="rich-tb-btn"
					class:active={activePopover === "image"}
					title="通过外链 URL 插入图片"
					aria-label="图片外链"
					disabled={disabled}
					onmousedown={keepFocus}
					onclick={openImagePopover}
				>
					<Icon icon="material-symbols:image-outline-rounded" />
				</button>
			</div>
		</div>

		<!-- Contextual Bar: Code Block Language / Callout Type / Table Operations -->
		{#if activeMarks.codeBlock}
			<div class="rich-editor__context-bar">
				<span class="rich-ctx-label">
					<Icon icon="material-symbols:code-blocks-outline-rounded" class="text-base" />
					<span>代码块语言</span>
				</span>
				<select
					class="rich-ctx-select"
					value={activeMarks.codeLang}
					onchange={(e) => setCodeLanguage((e.currentTarget as HTMLSelectElement).value)}
				>
					{#each CODE_LANGUAGES as lang (lang.value)}
						<option value={lang.value}>{lang.label}</option>
					{/each}
				</select>
			</div>
		{:else if activeMarks.callout}
			<div class="rich-editor__context-bar">
				<span class="rich-ctx-label">
					<Icon icon="material-symbols:lightbulb-outline-rounded" class="text-base" />
					<span>提示框样式</span>
				</span>
				<div class="flex flex-wrap items-center gap-1">
					{#each Object.entries(CALLOUT_META) as [kind, meta] (kind)}
						<button
							type="button"
							class="rich-ctx-chip"
							class:active={activeMarks.calloutType === kind}
							onmousedown={keepFocus}
							onclick={() => setCalloutKind(kind as CalloutKind)}
						>
							<Icon icon={meta.icon} class="text-sm" />
							<span>{meta.label}</span>
						</button>
					{/each}
					<button
						type="button"
						class="rich-ctx-chip"
						onmousedown={keepFocus}
						onclick={() => editor?.chain().focus().unsetCallout().run()}
					>
						取消提示框
					</button>
				</div>
			</div>
		{:else if activeMarks.table}
			<div class="rich-editor__context-bar">
				<span class="rich-ctx-label">
					<Icon icon="material-symbols:table-chart-outline-rounded" class="text-base" />
					<span>表格操作</span>
				</span>
				<div class="flex flex-wrap items-center gap-1">
					<button type="button" class="rich-ctx-chip" onmousedown={keepFocus} onclick={() => editor?.chain().focus().addRowAfter().run()}>+ 行</button>
					<button type="button" class="rich-ctx-chip" onmousedown={keepFocus} onclick={() => editor?.chain().focus().deleteRow().run()}>- 行</button>
					<button type="button" class="rich-ctx-chip" onmousedown={keepFocus} onclick={() => editor?.chain().focus().addColumnAfter().run()}>+ 列</button>
					<button type="button" class="rich-ctx-chip" onmousedown={keepFocus} onclick={() => editor?.chain().focus().deleteColumn().run()}>- 列</button>
					<button type="button" class="rich-ctx-chip rich-ctx-chip--danger" onmousedown={keepFocus} onclick={() => editor?.chain().focus().deleteTable().run()}>删除表格</button>
				</div>
			</div>
		{/if}

		<!-- Inline Popover: Link or Image URL -->
		{#if activePopover === "link"}
			<div class="rich-editor__popover">
				<div class="flex-1 min-w-[200px]">
					<TextField
						type="url"
						label="链接地址"
						placeholder="https://example.com"
						bind:value={linkUrlInput}
						onkeydown={(e) => {
							if (e.key === "Enter") {
								e.preventDefault();
								applyLink();
							} else if (e.key === "Escape") {
								activePopover = "none";
							}
						}}
					/>
				</div>
				<Button variant="filled" size="xsmall" icon="material-symbols:check-rounded" label="应用链接" onclick={applyLink} />
				{#if activeMarks.link}
					<Button variant="outlined" size="xsmall" icon="material-symbols:link-off-rounded" label="移除" onclick={removeLink} />
				{/if}
				<IconButton label="关闭" onclick={() => (activePopover = "none")}>
					<Icon icon="material-symbols:close-rounded" class="text-base" />
				</IconButton>
			</div>
		{:else if activePopover === "image"}
			<div class="rich-editor__popover">
				<div class="flex-1 min-w-[200px]">
					<TextField
						type="url"
						label="图片地址或外链 URL"
						placeholder="https://example.com/photo.webp 或 ./cover.webp"
						bind:value={imageUrlInput}
						onkeydown={(e) => {
							if (e.key === "Enter") {
								e.preventDefault();
								applyImageUrl();
							} else if (e.key === "Escape") {
								activePopover = "none";
							}
						}}
					/>
				</div>
				<div class="w-36 min-w-[120px]">
					<TextField label="图片说明（可选）" placeholder="图片" bind:value={imageAltInput} />
				</div>
				<Button variant="filled" size="xsmall" icon="material-symbols:add-photo-alternate-outline-rounded" label="插入图片" onclick={applyImageUrl} />
				<IconButton label="关闭" onclick={() => (activePopover = "none")}>
					<Icon icon="material-symbols:close-rounded" class="text-base" />
				</IconButton>
			</div>
		{/if}
	{/if}

	<!-- Editor Canvas (Visual) + Raw Markdown Textarea (Source) -->
	<div class="rich-editor__body">
		<!-- Keep mounted when switching to source so ProseMirror state stays alive; hide via CSS -->
		<div
			bind:this={editorMountEl}
			class="rich-editor__canvas"
			class:hidden={mode !== "visual"}
			data-no-ui-translate
		></div>

		{#if mode === "source"}
			<textarea
				class="rich-editor__source"
				rows={compact ? 8 : 18}
				placeholder={placeholder}
				disabled={disabled}
				data-no-ui-translate
				bind:value
				oninput={() => onChange?.()}
			></textarea>
		{/if}

		<!-- Selection Floating Bubble Menu -->
		{#if mode === "visual" && bubbleOpen && !disabled}
			<div
				class="rich-bubble"
				style={`top:${bubbleTop}px;left:${bubbleLeft}px;`}
				role="toolbar"
				aria-label="选区快捷格式"
			>
				<button type="button" class="rich-bubble__btn" class:active={activeMarks.bold} title="加粗" onmousedown={keepFocus} onclick={() => editor?.chain().focus().toggleBold().run()}>
					<Icon icon="material-symbols:format-bold-rounded" />
				</button>
				<button type="button" class="rich-bubble__btn" class:active={activeMarks.italic} title="斜体" onmousedown={keepFocus} onclick={() => editor?.chain().focus().toggleItalic().run()}>
					<Icon icon="material-symbols:format-italic-rounded" />
				</button>
				<button type="button" class="rich-bubble__btn" class:active={activeMarks.strike} title="删除线" onmousedown={keepFocus} onclick={() => editor?.chain().focus().toggleStrike().run()}>
					<Icon icon="material-symbols:strikethrough-s-rounded" />
				</button>
				<button type="button" class="rich-bubble__btn" class:active={activeMarks.code} title="行内代码" onmousedown={keepFocus} onclick={() => editor?.chain().focus().toggleCode().run()}>
					<Icon icon="material-symbols:code-rounded" />
				</button>
				<span class="rich-bubble__sep"></span>
				<button type="button" class="rich-bubble__btn" class:active={activeMarks.link} title="链接" onmousedown={keepFocus} onclick={openLinkPopover}>
					<Icon icon="material-symbols:link-rounded" />
				</button>
				{#if !compact}
					<button type="button" class="rich-bubble__btn" class:active={activeMarks.h2} title="二级标题" onmousedown={keepFocus} onclick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}>
						<Icon icon="material-symbols:format-h2-rounded" />
					</button>
					<button type="button" class="rich-bubble__btn" class:active={activeMarks.h3} title="三级标题" onmousedown={keepFocus} onclick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}>
						<Icon icon="material-symbols:format-h3-rounded" />
					</button>
				{/if}
				<button type="button" class="rich-bubble__btn" title="清除格式" onmousedown={keepFocus} onclick={() => editor?.chain().focus().unsetAllMarks().run()}>
					<Icon icon="material-symbols:format-clear-rounded" />
				</button>
			</div>
		{/if}

		<!-- Slash Command Menu -->
		{#if mode === "visual" && slashOpen && !disabled}
			<div
				class="rich-slash"
				style={`top:${slashTop}px;left:${slashLeft}px;`}
				role="listbox"
				aria-label="快捷插入菜单"
			>
				<div class="rich-slash__head">插入模块{slashQuery ? ` · /${slashQuery}` : ""}</div>
				{#if filteredSlashCommands.length > 0}
					{#each filteredSlashCommands as item, idx (item.id)}
						<button
							type="button"
							role="option"
							aria-selected={idx === slashIndex}
							class="rich-slash__item"
							class:active={idx === slashIndex}
							onmousedown={keepFocus}
							onmouseenter={() => (slashIndex = idx)}
							onclick={() => executeSlashCommand(item)}
						>
							<span class="rich-slash__icon">
								<Icon icon={item.icon} class="text-lg" />
							</span>
							<span class="min-w-0 flex-1 text-left">
								<span class="block text-sm font-bold leading-tight">{item.label}</span>
								<span class="block text-xs text-[var(--on-surface-variant)] truncate">{item.desc}</span>
							</span>
						</button>
					{/each}
				{:else}
					<div class="px-3 py-2 text-xs text-[var(--on-surface-variant)]">没有匹配的模块，按 Esc 关闭</div>
				{/if}
			</div>
		{/if}

		{#if draggingFiles}
			<div class="rich-editor__drop-hint">
				<Icon icon="material-symbols:cloud-upload-outline-rounded" class="text-3xl" />
				<span>松开鼠标即可上传并插入图片</span>
			</div>
		{/if}
	</div>
</div>

<style>
.rich-editor {
	position: relative;
	display: flex;
	flex-direction: column;
	min-width: 0;
	max-width: 100%;
	border-radius: var(--shape-corner-l);
	border: 1px solid var(--outline-variant);
	background: var(--surface-container-lowest, var(--card-bg));
	transition: border-color 180ms ease, box-shadow 180ms ease;
}

.rich-editor:focus-within {
	border-color: var(--primary);
	box-shadow: 0 0 0 2px color-mix(in oklch, var(--primary) 18%, transparent);
}

.rich-editor--dragging {
	border-color: var(--primary);
	border-style: dashed;
}

.rich-editor__head {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem;
	padding: 0.5rem 0.75rem;
	background: var(--surface-container-low);
	border-bottom: 1px solid var(--outline-variant);
	border-radius: var(--shape-corner-l) var(--shape-corner-l) 0 0;
}

.rich-editor__mode-switch {
	display: inline-flex;
	align-items: center;
	gap: 0.2rem;
	padding: 0.2rem;
	border-radius: var(--shape-corner-full);
	background: var(--surface-container-high);
}

.rich-editor__mode-btn {
	display: inline-flex;
	align-items: center;
	gap: 0.35rem;
	padding: 0.3rem 0.75rem;
	border: 0;
	border-radius: var(--shape-corner-full);
	background: transparent;
	color: var(--on-surface-variant);
	font: var(--m3e-type-label-medium);
	font-weight: 600;
	cursor: pointer;
	transition: background-color 160ms ease, color 160ms ease;
}

.rich-editor__mode-btn:hover {
	color: var(--on-surface);
}

.rich-editor__mode-btn.active {
	background: var(--primary-container);
	color: var(--on-primary-container);
}

.rich-editor__meta {
	display: flex;
	align-items: center;
	gap: 0.5rem;
}

.rich-editor__hint {
	font-size: 0.75rem;
	color: var(--on-surface-variant);
}

.rich-editor__hint code {
	padding: 0.05rem 0.35rem;
	border-radius: var(--shape-corner-xs);
	background: var(--surface-container-high);
	font-family: var(--m3e-font-mono-family, var(--font-mono));
	font-size: 0.72rem;
}

.rich-editor__pill {
	display: inline-flex;
	align-items: center;
	gap: 0.25rem;
	padding: 0.15rem 0.55rem;
	border-radius: var(--shape-corner-full);
	background: var(--surface-container-high);
	color: var(--on-surface-variant);
	font-size: 0.75rem;
	font-weight: 600;
}

.rich-editor__pill--accent {
	background: var(--primary-container);
	color: var(--on-primary-container);
}

/* Sticky Toolbar */
.rich-editor__toolbar {
	position: sticky;
	top: 4rem;
	z-index: 15;
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.2rem;
	padding: 0.4rem 0.65rem;
	background: color-mix(in oklch, var(--surface-container-low) 92%, transparent);
	backdrop-filter: blur(10px);
	border-bottom: 1px solid var(--outline-variant);
}

.rich-tb-group {
	display: inline-flex;
	align-items: center;
	gap: 0.125rem;
}

.rich-tb-sep {
	width: 1px;
	height: 1.2rem;
	margin: 0 0.25rem;
	background: var(--outline-variant);
}

.rich-tb-btn {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 0.25rem;
	min-width: 2rem;
	height: 2rem;
	padding: 0 0.35rem;
	border: 0;
	border-radius: var(--shape-corner-s);
	background: transparent;
	color: var(--on-surface-variant);
	font-size: 1.15rem;
	cursor: pointer;
	transition: background-color 140ms ease, color 140ms ease;
}

.rich-tb-btn--text {
	padding: 0 0.55rem;
	font-size: 0.8rem;
	font-weight: 600;
}

.rich-tb-btn:hover:not(:disabled) {
	background: var(--surface-container-high);
	color: var(--on-surface);
}

.rich-tb-btn.active {
	background: var(--primary-container);
	color: var(--on-primary-container);
}

.rich-tb-btn:disabled {
	opacity: 0.38;
	cursor: not-allowed;
}

/* Contextual Bar & Inline Popover */
.rich-editor__context-bar,
.rich-editor__popover {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.5rem;
	padding: 0.45rem 0.75rem;
	background: var(--surface-container);
	border-bottom: 1px solid var(--outline-variant);
}

.rich-ctx-label {
	display: inline-flex;
	align-items: center;
	gap: 0.3rem;
	font-size: 0.78rem;
	font-weight: 700;
	color: var(--primary);
}

.rich-ctx-select {
	padding: 0.25rem 0.6rem;
	border-radius: var(--shape-corner-s);
	border: 1px solid var(--outline-variant);
	background: var(--card-bg);
	color: var(--on-surface);
	font-size: 0.8rem;
}

.rich-ctx-chip {
	display: inline-flex;
	align-items: center;
	gap: 0.25rem;
	padding: 0.22rem 0.6rem;
	border: 1px solid var(--outline-variant);
	border-radius: var(--shape-corner-full);
	background: var(--card-bg);
	color: var(--on-surface-variant);
	font-size: 0.75rem;
	font-weight: 600;
	cursor: pointer;
}

.rich-ctx-chip:hover {
	color: var(--on-surface);
	border-color: var(--primary);
}

.rich-ctx-chip.active {
	background: var(--primary-container);
	color: var(--on-primary-container);
	border-color: transparent;
}

.rich-ctx-chip--danger {
	color: var(--error);
}

/* Body & Canvas */
.rich-editor__body {
	position: relative;
	min-width: 0;
	max-width: 100%;
}

.rich-editor__canvas {
	min-height: 24rem;
	padding: 1.25rem 1.5rem 2.25rem;
	cursor: text;
	max-width: 100%;
	overflow-x: auto;
}

.rich-editor--compact .rich-editor__canvas {
	min-height: 9.5rem;
	padding: 0.9rem 1.1rem 1.25rem;
}

.rich-editor__canvas.hidden {
	display: none;
}

.rich-editor__source {
	display: block;
	width: 100%;
	min-height: 24rem;
	padding: 1rem 1.25rem;
	border: 0;
	border-radius: 0 0 var(--shape-corner-l) var(--shape-corner-l);
	background: var(--codeblock-bg);
	color: var(--on-surface);
	font-family: var(--m3e-font-mono-family, var(--font-mono));
	font-size: 0.875rem;
	line-height: 1.7;
	resize: vertical;
	outline: none;
}

.rich-editor--compact .rich-editor__source {
	min-height: 9.5rem;
}

/* Floating Bubble Menu */
.rich-bubble {
	position: absolute;
	z-index: 30;
	transform: translateX(-50%);
	display: inline-flex;
	align-items: center;
	gap: 0.15rem;
	padding: 0.25rem 0.35rem;
	border-radius: var(--shape-corner-full);
	background: var(--float-panel-bg, var(--card-bg));
	border: 1px solid var(--outline-variant);
	box-shadow: 0 10px 28px -8px rgba(0, 0, 0, 0.24);
}

.rich-bubble__btn {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	width: 1.85rem;
	height: 1.85rem;
	border: 0;
	border-radius: var(--shape-corner-full);
	background: transparent;
	color: var(--on-surface);
	font-size: 1.05rem;
	cursor: pointer;
}

.rich-bubble__btn:hover {
	background: var(--surface-container-high);
}

.rich-bubble__btn.active {
	background: var(--primary-container);
	color: var(--on-primary-container);
}

.rich-bubble__sep {
	width: 1px;
	height: 1.05rem;
	margin: 0 0.15rem;
	background: var(--outline-variant);
}

/* Slash Command Menu */
.rich-slash {
	position: absolute;
	z-index: 35;
	width: 16rem;
	max-height: 19rem;
	overflow-y: auto;
	padding: 0.35rem;
	border-radius: var(--shape-corner-l);
	background: var(--float-panel-bg, var(--card-bg));
	border: 1px solid var(--outline-variant);
	box-shadow: 0 14px 36px -10px rgba(0, 0, 0, 0.28);
}

.rich-slash__head {
	padding: 0.3rem 0.6rem 0.35rem;
	font-size: 0.72rem;
	font-weight: 700;
	color: var(--on-surface-variant);
}

.rich-slash__item {
	display: flex;
	align-items: center;
	gap: 0.65rem;
	width: 100%;
	padding: 0.45rem 0.55rem;
	border: 0;
	border-radius: var(--shape-corner-m);
	background: transparent;
	color: var(--on-surface);
	cursor: pointer;
}

.rich-slash__item.active,
.rich-slash__item:hover {
	background: var(--secondary-container);
	color: var(--on-secondary-container);
}

.rich-slash__icon {
	display: grid;
	place-items: center;
	width: 2rem;
	height: 2rem;
	border-radius: var(--shape-corner-s);
	background: var(--surface-container-high);
	color: var(--primary);
	flex-shrink: 0;
}

.rich-editor__drop-hint {
	position: absolute;
	inset: 0.5rem;
	z-index: 25;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: 0.5rem;
	border-radius: var(--shape-corner-m);
	background: color-mix(in oklch, var(--primary-container) 86%, transparent);
	color: var(--on-primary-container);
	font-weight: 700;
	pointer-events: none;
}

/* ProseMirror WYSIWYG Typography aligned with Shirone blog */
:global(.rich-editor__prose) {
	outline: none;
	color: var(--on-surface);
	font-family: var(--font-sans);
	font-size: 0.98rem;
	line-height: 1.8;
	min-width: 0;
	overflow-wrap: anywhere;
}

:global(.rich-editor__prose > *:first-child) {
	margin-top: 0;
}

:global(.rich-editor__prose p) {
	margin: 0.7rem 0;
}

:global(.rich-editor__prose p.is-editor-empty:first-child::before) {
	content: attr(data-placeholder);
	float: left;
	height: 0;
	color: var(--on-surface-variant);
	opacity: 0.62;
	pointer-events: none;
}

:global(.rich-editor__prose h1) {
	margin: 1.5rem 0 0.75rem;
	font-size: 1.75rem;
	font-weight: 800;
	line-height: 1.3;
	color: var(--on-surface);
}

:global(.rich-editor__prose h2) {
	margin: 1.35rem 0 0.65rem;
	padding-left: 0.7rem;
	border-left: 4px solid var(--primary);
	font-size: 1.35rem;
	font-weight: 700;
	line-height: 1.35;
	color: var(--on-surface);
}

:global(.rich-editor__prose h3) {
	margin: 1.1rem 0 0.5rem;
	font-size: 1.12rem;
	font-weight: 700;
	line-height: 1.4;
	color: var(--on-surface);
}

:global(.rich-editor__prose h4) {
	margin: 0.95rem 0 0.45rem;
	font-size: 1rem;
	font-weight: 700;
	color: var(--on-surface);
}

:global(.rich-editor__prose a) {
	color: var(--primary);
	text-decoration: underline;
	text-underline-offset: 3px;
}

:global(.rich-editor__prose code) {
	padding: 0.12rem 0.4rem;
	border-radius: var(--shape-corner-xs);
	background: var(--surface-container-high);
	color: var(--primary);
	font-family: var(--m3e-font-mono-family, var(--font-mono));
	font-size: 0.86em;
}

:global(.rich-editor__prose pre) {
	margin: 1rem 0;
	padding: 0.95rem 1.1rem;
	border-radius: var(--shape-corner-m);
	background: var(--codeblock-bg);
	border: 1px solid var(--outline-variant);
	overflow-x: auto;
}

:global(.rich-editor__prose pre code) {
	padding: 0;
	background: transparent;
	color: inherit;
	font-size: 0.85rem;
	line-height: 1.65;
}

:global(.rich-editor__prose blockquote) {
	margin: 0.9rem 0;
	padding: 0.5rem 1rem;
	border-left: 3.5px solid var(--primary);
	border-radius: 0 var(--shape-corner-m) var(--shape-corner-m) 0;
	background: var(--surface-container-low);
	color: var(--on-surface-variant);
}

:global(.rich-editor__prose .rich-callout) {
	position: relative;
	margin: 1rem 0;
	padding: 0.85rem 1.05rem;
	border-radius: var(--shape-corner-m);
	border-left: 4px solid var(--primary);
	background: color-mix(in oklch, var(--primary-container) 45%, var(--surface-container-low));
}

:global(.rich-editor__prose .rich-callout::before) {
	display: block;
	margin-bottom: 0.3rem;
	font-size: 0.72rem;
	font-weight: 800;
	letter-spacing: 0.06em;
	text-transform: uppercase;
	color: var(--primary);
	content: attr(data-callout);
}

:global(.rich-editor__prose .rich-callout--warning),
:global(.rich-editor__prose .rich-callout--caution) {
	border-left-color: #d97706;
	background: color-mix(in oklch, #f59e0b 14%, var(--surface-container-low));
}

:global(.rich-editor__prose .rich-callout--warning::before),
:global(.rich-editor__prose .rich-callout--caution::before) {
	color: #d97706;
}

:global(.rich-editor__prose .rich-callout--tip) {
	border-left-color: #16a34a;
	background: color-mix(in oklch, #22c55e 12%, var(--surface-container-low));
}

:global(.rich-editor__prose .rich-callout--tip::before) {
	color: #16a34a;
}

:global(.rich-editor__prose ul),
:global(.rich-editor__prose ol) {
	margin: 0.65rem 0;
	padding-left: 1.5rem;
}

:global(.rich-editor__prose ul) {
	list-style: disc;
}

:global(.rich-editor__prose ol) {
	list-style: decimal;
}

:global(.rich-editor__prose li) {
	margin: 0.25rem 0;
}

:global(.rich-editor__prose li > p) {
	margin: 0.15rem 0;
}

:global(.rich-editor__prose ul[data-type="taskList"]) {
	list-style: none;
	padding-left: 0.25rem;
}

:global(.rich-editor__prose ul[data-type="taskList"] li) {
	display: flex;
	align-items: flex-start;
	gap: 0.55rem;
}

:global(.rich-editor__prose ul[data-type="taskList"] li > label) {
	margin-top: 0.28rem;
	flex-shrink: 0;
}

:global(.rich-editor__prose ul[data-type="taskList"] li > label input[type="checkbox"]) {
	width: 1rem;
	height: 1rem;
	accent-color: var(--primary);
	cursor: pointer;
}

:global(.rich-editor__prose ul[data-type="taskList"] li[data-checked="true"] > div) {
	text-decoration: line-through;
	opacity: 0.65;
}

:global(.rich-editor__prose hr) {
	margin: 1.4rem 0;
	border: 0;
	border-top: 1px dashed var(--outline-variant);
}

:global(.rich-editor__prose img) {
	display: block;
	max-width: 100%;
	height: auto;
	margin: 1rem auto;
	border-radius: var(--shape-corner-m);
	border: 1px solid var(--outline-variant);
}

:global(.rich-editor__prose img.ProseMirror-selectednode) {
	outline: 3px solid var(--primary);
	outline-offset: 2px;
}

:global(.rich-editor__prose table) {
	width: 100%;
	margin: 1rem 0;
	border-collapse: collapse;
	border-radius: var(--shape-corner-m);
	overflow: hidden;
	border: 1px solid var(--outline-variant);
}

:global(.rich-editor__prose th),
:global(.rich-editor__prose td) {
	padding: 0.55rem 0.75rem;
	border: 1px solid var(--outline-variant);
	text-align: left;
	vertical-align: top;
}

:global(.rich-editor__prose th) {
	background: var(--surface-container-high);
	font-weight: 700;
}

:global(.rich-editor__prose .selectedCell) {
	background: color-mix(in oklch, var(--primary-container) 55%, transparent);
}

@media (max-width: 768px) {
	.rich-editor__hint {
		display: none;
	}
	.rich-editor__canvas {
		padding: 0.95rem 1rem 1.5rem;
	}
	.rich-editor__toolbar {
		padding: 0.35rem 0.45rem;
		gap: 0.125rem;
	}
	.rich-tb-sep {
		display: none;
	}
	:global(.rich-editor__prose table) {
		display: block;
		overflow-x: auto;
		max-width: 100%;
	}
}
</style>
