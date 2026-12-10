import { marked, type Token, type Tokens } from "marked";

export type CalloutKind = "note" | "tip" | "important" | "warning" | "caution";

export interface TiptapJSON {
	type?: string;
	text?: string;
	attrs?: Record<string, any>;
	marks?: Array<{ type: string; attrs?: Record<string, any> }>;
	content?: TiptapJSON[];
}

const CALLOUT_TYPES = new Set<CalloutKind>(["note", "tip", "important", "warning", "caution"]);

function escapeHtml(value = ""): string {
	return String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch] || ch);
}

/**
 * Normalize Shirone container directives (`:::tip ... :::`) into GitHub-style alert blockquotes
 * so both syntaxes render natively as Callout blocks in the WYSIWYG editor.
 */
function preprocessCalloutDirectives(markdown: string): string {
	const lines = String(markdown || "").replace(/\r\n/g, "\n").split("\n");
	const out: string[] = [];
	let inFence = false;
	let fenceChar = "";
	let fenceLen = 0;

	for (let i = 0; i < lines.length; i += 1) {
		const line = lines[i];
		const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
		if (fenceMatch) {
			const marker = fenceMatch[1];
			if (!inFence) {
				inFence = true;
				fenceChar = marker[0];
				fenceLen = marker.length;
			} else if (marker[0] === fenceChar && marker.length >= fenceLen) {
				inFence = false;
			}
			out.push(line);
			continue;
		}
		if (inFence) {
			out.push(line);
			continue;
		}

		const openMatch = line.match(/^:::(note|tip|important|warning|caution)(?:\[([^\]]*)\])?\s*$/i);
		if (openMatch) {
			const kind = openMatch[1].toUpperCase();
			const bodyLines: string[] = [];
			let closed = false;
			for (let j = i + 1; j < lines.length; j += 1) {
				if (/^:::\s*$/.test(lines[j])) {
					i = j;
					closed = true;
					break;
				}
				bodyLines.push(lines[j]);
			}
			if (closed) {
				out.push(`> [!${kind}]`);
				for (const bLine of bodyLines) {
					out.push(bLine.trim() ? `> ${bLine}` : ">");
				}
				continue;
			}
		}

		out.push(line);
	}
	return out.join("\n");
}

function renderTokensToEditorHtml(tokens: Token[], resolveImage?: (src: string) => string): string {
	return tokens.map((token) => renderToken(token, resolveImage)).join("");
}

function renderInlineTokens(tokens: Token[] | undefined, resolveImage?: (src: string) => string): string {
	if (!tokens || !tokens.length) return "";
	return tokens.map((token) => renderToken(token, resolveImage)).join("");
}

function renderToken(token: Token, resolveImage?: (src: string) => string): string {
	switch (token.type) {
		case "space":
			return "";
		case "heading": {
			const t = token as Tokens.Heading;
			const level = Math.min(Math.max(t.depth || 1, 1), 6);
			return `<h${level}>${renderInlineTokens(t.tokens, resolveImage)}</h${level}>`;
		}
		case "paragraph": {
			const t = token as Tokens.Paragraph;
			// Standalone image paragraph -> render as block-level image so Tiptap Image node matches directly
			if (t.tokens && t.tokens.length === 1 && t.tokens[0].type === "image") {
				return renderToken(t.tokens[0], resolveImage);
			}
			return `<p>${renderInlineTokens(t.tokens, resolveImage)}</p>`;
		}
		case "text": {
			const t = token as Tokens.Text;
			if (t.tokens && t.tokens.length) {
				return renderInlineTokens(t.tokens, resolveImage);
			}
			return escapeHtml(t.text);
		}
		case "strong": {
			const t = token as Tokens.Strong;
			return `<strong>${renderInlineTokens(t.tokens, resolveImage)}</strong>`;
		}
		case "em": {
			const t = token as Tokens.Em;
			return `<em>${renderInlineTokens(t.tokens, resolveImage)}</em>`;
		}
		case "del": {
			const t = token as Tokens.Del;
			return `<s>${renderInlineTokens(t.tokens, resolveImage)}</s>`;
		}
		case "codespan": {
			const t = token as Tokens.Codespan;
			return `<code>${escapeHtml(t.text)}</code>`;
		}
		case "br":
			return "<br>";
		case "hr":
			return "<hr>";
		case "link": {
			const t = token as Tokens.Link;
			const href = escapeHtml(t.href || "");
			const titleAttr = t.title ? ` title="${escapeHtml(t.title)}"` : "";
			return `<a href="${href}"${titleAttr}>${renderInlineTokens(t.tokens, resolveImage)}</a>`;
		}
		case "image": {
			const t = token as Tokens.Image;
			const rawSrc = t.href || "";
			const resolved = resolveImage ? resolveImage(rawSrc) : rawSrc;
			const altAttr = escapeHtml(t.text || "");
			const titleAttr = t.title ? ` title="${escapeHtml(t.title)}"` : "";
			return `<img src="${escapeHtml(resolved || rawSrc)}" data-md-src="${escapeHtml(rawSrc)}" alt="${altAttr}"${titleAttr} />`;
		}
		case "code": {
			const t = token as Tokens.Code;
			const lang = (t.lang || "").trim().split(/\s+/)[0] || "";
			const classAttr = lang ? ` class="language-${escapeHtml(lang)}"` : "";
			return `<pre><code${classAttr}>${escapeHtml(t.text)}</code></pre>`;
		}
		case "blockquote": {
			const t = token as Tokens.Blockquote;
			const innerTokens = t.tokens || [];
			// Detect GitHub-style alerts: > [!TIP]\n> ...
			const first = innerTokens[0];
			if (first && first.type === "paragraph") {
				const rawText = String((first as Tokens.Paragraph).text || "");
				const alertMatch = rawText.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\](?:\s*\n([\s\S]*))?$/i);
				if (alertMatch) {
					const kind = alertMatch[1].toLowerCase() as CalloutKind;
					const restOfFirst = (alertMatch[2] || "").trim();
					const bodyParts: string[] = [];
					if (restOfFirst) {
						const parsedRest = marked.lexer(restOfFirst, { gfm: true });
						bodyParts.push(renderTokensToEditorHtml(parsedRest, resolveImage));
					}
					if (innerTokens.length > 1) {
						bodyParts.push(renderTokensToEditorHtml(innerTokens.slice(1), resolveImage));
					}
					if (!bodyParts.length) bodyParts.push("<p></p>");
					return `<div data-callout="${kind}">${bodyParts.join("")}</div>`;
				}
			}
			return `<blockquote>${renderTokensToEditorHtml(innerTokens, resolveImage)}</blockquote>`;
		}
		case "list": {
			const t = token as Tokens.List;
			const isTaskList = t.items.some((item) => item.task);
			if (isTaskList) {
				const itemsHtml = t.items
					.map((item) => {
						const checked = item.checked ? "true" : "false";
						const inner = renderListItemContent(item, resolveImage);
						return `<li data-type="taskItem" data-checked="${checked}">${inner}</li>`;
					})
					.join("");
				return `<ul data-type="taskList">${itemsHtml}</ul>`;
			}
			const tag = t.ordered ? "ol" : "ul";
			const startAttr = t.ordered && t.start && t.start !== 1 ? ` start="${t.start}"` : "";
			const itemsHtml = t.items.map((item) => `<li>${renderListItemContent(item, resolveImage)}</li>`).join("");
			return `<${tag}${startAttr}>${itemsHtml}</${tag}>`;
		}
		case "table": {
			const t = token as Tokens.Table;
			const headCells = t.header
				.map((cell) => `<th><p>${renderInlineTokens(cell.tokens, resolveImage)}</p></th>`)
				.join("");
			const bodyRows = t.rows
				.map(
					(row) =>
						`<tr>${row.map((cell) => `<td><p>${renderInlineTokens(cell.tokens, resolveImage)}</p></td>`).join("")}</tr>`,
				)
				.join("");
			return `<table><thead><tr>${headCells}</tr></thead><tbody>${bodyRows}</tbody></table>`;
		}
		case "html": {
			const t = token as Tokens.HTML;
			const trimmed = t.text.trim();
			if (!trimmed) return "";
			// Preserve inline HTML tags like <u>, <br>, <kbd>, <sup>, <sub>
			if (/^<\/?(?:u|br|kbd|sup|sub|mark|s|del|strong|em)\b/i.test(trimmed)) {
				return t.text;
			}
			return `<p>${escapeHtml(trimmed)}</p>`;
		}
		default:
			return "raw" in token && typeof token.raw === "string" ? `<p>${escapeHtml(token.raw.trim())}</p>` : "";
	}
}

function renderListItemContent(item: Tokens.ListItem, resolveImage?: (src: string) => string): string {
	const tokens = item.tokens || [];
	if (!tokens.length) return "<p></p>";
	const parts: string[] = [];
	let inlineBuf: Token[] = [];

	const flushInline = () => {
		if (inlineBuf.length) {
			parts.push(`<p>${renderInlineTokens(inlineBuf, resolveImage)}</p>`);
			inlineBuf = [];
		}
	};

	for (const child of tokens) {
		if (child.type === "checkbox") continue;
		if (child.type === "text" || child.type === "strong" || child.type === "em" || child.type === "codespan" || child.type === "link" || child.type === "del" || child.type === "br" || child.type === "image") {
			inlineBuf.push(child);
		} else {
			flushInline();
			parts.push(renderToken(child, resolveImage));
		}
	}
	flushInline();
	return parts.join("") || "<p></p>";
}

/**
 * Convert standard GFM + Shirone Markdown into clean Tiptap-ready HTML.
 */
export function markdownToEditorHtml(markdown: string, resolveImage?: (src: string) => string): string {
	const clean = preprocessCalloutDirectives(markdown || "").trim();
	if (!clean) return "<p></p>";
	const tokens = marked.lexer(clean, { gfm: true, breaks: false });
	const html = renderTokensToEditorHtml(tokens, resolveImage);
	return html || "<p></p>";
}

// ============================================================================
// Tiptap JSON -> Clean GFM Markdown Serializer
// ============================================================================

function wrapWithDelimiters(text: string, open: string, close = open): string {
	if (!text) return "";
	const lead = text.match(/^\s*/)?.[0] || "";
	const trail = text.match(/\s*$/)?.[0] || "";
	const core = text.slice(lead.length, text.length - trail.length);
	if (!core) return text;
	return `${lead}${open}${core}${close}${trail}`;
}

function formatInlineCode(text: string): string {
	if (!text.includes("`")) return `\`${text}\``;
	let fence = "``";
	while (text.includes(fence)) fence += "`";
	const needsPad = text.startsWith("`") || text.endsWith("`");
	return needsPad ? `${fence} ${text} ${fence}` : `${fence}${text}${fence}`;
}

function serializeInline(nodes: TiptapJSON[] | undefined): string {
	if (!nodes || !nodes.length) return "";
	return nodes
		.map((node) => {
			if (node.type === "hardBreak") return "  \n";
			if (node.type === "image") return serializeImage(node);
			if (node.type !== "text") return serializeInline(node.content);

			let out = node.text || "";
			const marks = node.marks || [];
			const hasCode = marks.some((m) => m.type === "code");
			if (hasCode) {
				out = formatInlineCode(out);
			}
			for (const mark of marks) {
				if (mark.type === "code") continue;
				if (mark.type === "bold") out = wrapWithDelimiters(out, "**");
				else if (mark.type === "italic") out = wrapWithDelimiters(out, "*");
				else if (mark.type === "strike") out = wrapWithDelimiters(out, "~~");
				else if (mark.type === "underline") out = wrapWithDelimiters(out, "<u>", "</u>");
				else if (mark.type === "link") {
					const href = String(mark.attrs?.href || "").trim();
					if (href) {
						const title = mark.attrs?.title ? ` "${String(mark.attrs.title).replace(/"/g, '\\"')}"` : "";
						out = `[${out}](${href}${title})`;
					}
				}
			}
			return out;
		})
		.join("");
}

function serializeImage(node: TiptapJSON): string {
	const src = String(node.attrs?.mdSrc || node.attrs?.src || "").trim();
	if (!src) return "";
	const alt = String(node.attrs?.alt || "").replace(/\]/g, "\\]");
	const title = node.attrs?.title ? ` "${String(node.attrs.title).replace(/"/g, '\\"')}"` : "";
	return `![${alt}](${src}${title})`;
}

function indentLines(text: string, prefix: string, firstPrefix = prefix): string {
	const lines = text.split("\n");
	return lines.map((line, idx) => (idx === 0 ? `${firstPrefix}${line}` : line ? `${prefix}${line}` : "")).join("\n");
}

function serializeList(node: TiptapJSON, ordered: boolean, task: boolean): string {
	const items = node.content || [];
	const startNum = ordered ? Number(node.attrs?.start) || 1 : 1;
	const lines: string[] = [];

	items.forEach((item, idx) => {
		const marker = task
			? item.attrs?.checked
				? "- [x] "
				: "- [ ] "
			: ordered
				? `${startNum + idx}. `
				: "- ";
		const indent = " ".repeat(marker.length);
		const blocks = item.content || [];
		if (!blocks.length) {
			lines.push(marker.trimEnd());
			return;
		}
		const renderedBlocks: string[] = [];
		blocks.forEach((child) => {
			if (child.type === "bulletList") {
				renderedBlocks.push(serializeList(child, false, false));
			} else if (child.type === "orderedList") {
				renderedBlocks.push(serializeList(child, true, false));
			} else if (child.type === "taskList") {
				renderedBlocks.push(serializeList(child, false, true));
			} else {
				renderedBlocks.push(serializeBlock(child));
			}
		});
		const combined = renderedBlocks.join("\n");
		lines.push(indentLines(combined, indent, marker));
	});

	return lines.join("\n");
}

function serializeTableCell(cell: TiptapJSON): string {
	const blocks = cell.content || [];
	const text = blocks
		.map((b) => (b.type === "paragraph" ? serializeInline(b.content) : serializeBlock(b)))
		.join(" ")
		.replace(/\s*\n\s*/g, "<br>")
		.replace(/\|/g, "\\|")
		.trim();
	return text;
}

function serializeTable(node: TiptapJSON): string {
	const rows = (node.content || []).filter((r) => r.type === "tableRow");
	if (!rows.length) return "";
	const matrix = rows.map((row) => (row.content || []).map((cell) => serializeTableCell(cell)));
	const colCount = Math.max(...matrix.map((r) => r.length), 1);
	const normalize = (row: string[]) => {
		const padded = [...row];
		while (padded.length < colCount) padded.push("");
		return `| ${padded.join(" | ")} |`;
	};
	const header = normalize(matrix[0]);
	const separator = `| ${Array.from({ length: colCount }, () => "---").join(" | ")} |`;
	const body = matrix.slice(1).map(normalize);
	return [header, separator, ...body].join("\n");
}

function serializeBlock(node: TiptapJSON): string {
	switch (node.type) {
		case "paragraph":
			return serializeInline(node.content);
		case "heading": {
			const level = Math.min(Math.max(Number(node.attrs?.level) || 1, 1), 6);
			return `${"#".repeat(level)} ${serializeInline(node.content).trim()}`;
		}
		case "horizontalRule":
			return "---";
		case "image":
			return serializeImage(node);
		case "codeBlock": {
			const lang = String(node.attrs?.language || "").trim();
			const code = (node.content || []).map((c) => c.text || "").join("");
			let fence = "```";
			while (code.includes(fence)) fence += "`";
			return `${fence}${lang}\n${code}\n${fence}`;
		}
		case "blockquote": {
			const inner = serializeBlocks(node.content || []);
			return inner
				.split("\n")
				.map((line) => (line ? `> ${line}` : ">"))
				.join("\n");
		}
		case "callout": {
			const rawKind = String(node.attrs?.type || "note").toLowerCase() as CalloutKind;
			const kind = CALLOUT_TYPES.has(rawKind) ? rawKind.toUpperCase() : "NOTE";
			const inner = serializeBlocks(node.content || []);
			const bodyLines = inner
				.split("\n")
				.map((line) => (line ? `> ${line}` : ">"))
				.join("\n");
			return `> [!${kind}]\n${bodyLines}`;
		}
		case "bulletList":
			return serializeList(node, false, false);
		case "orderedList":
			return serializeList(node, true, false);
		case "taskList":
			return serializeList(node, false, true);
		case "table":
			return serializeTable(node);
		default:
			return node.content ? serializeBlocks(node.content) : serializeInline([node]);
	}
}

function serializeBlocks(nodes: TiptapJSON[]): string {
	const out: string[] = [];
	for (const node of nodes) {
		const rendered = serializeBlock(node);
		if (rendered !== "" || node.type === "paragraph") {
			out.push(rendered);
		}
	}
	// Remove trailing empty paragraphs
	while (out.length > 0 && out[out.length - 1] === "") {
		out.pop();
	}
	return out.join("\n\n");
}

/**
 * Convert a Tiptap document JSON tree into clean, idiomatic GFM Markdown.
 */
export function tiptapJsonToMarkdown(doc: TiptapJSON | null | undefined): string {
	if (!doc || !Array.isArray(doc.content)) return "";
	const body = serializeBlocks(doc.content);
	return body ? `${body}\n` : "";
}

/**
 * Count readable words / characters (CJK characters + Latin words) for the editor status bar.
 */
export function countMarkdownWords(markdown: string): { words: number; chars: number } {
	const plain = String(markdown || "")
		.replace(/```[\s\S]*?```/g, " ")
		.replace(/!\[[^\]]*\]\([^)]+\)/g, " ")
		.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
		.replace(/[#>*_`~|-]+/g, " ")
		.replace(/\s+/g, " ")
		.trim();
	if (!plain) return { words: 0, chars: 0 };
	const cjk = (plain.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g) || []).length;
	const latin = (plain.replace(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g, " ").match(/[A-Za-z0-9_]+/g) || []).length;
	return { words: cjk + latin, chars: plain.replace(/\s/g, "").length };
}
