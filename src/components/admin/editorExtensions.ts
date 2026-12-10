import { mergeAttributes, Node } from "@tiptap/core";
import Image from "@tiptap/extension-image";
import type { CalloutKind } from "./markdownCodec";

declare module "@tiptap/core" {
	interface Commands<ReturnType> {
		callout: {
			setCallout: (type?: CalloutKind) => ReturnType;
			toggleCallout: (type?: CalloutKind) => ReturnType;
			unsetCallout: () => ReturnType;
		};
	}
}

export const CALLOUT_META: Record<CalloutKind, { label: string; icon: string }> = {
	tip: { label: "提示 TIP", icon: "material-symbols:lightbulb-outline-rounded" },
	note: { label: "说明 NOTE", icon: "material-symbols:info-outline-rounded" },
	important: { label: "重要 IMPORTANT", icon: "material-symbols:priority-high-rounded" },
	warning: { label: "警告 WARNING", icon: "material-symbols:warning-outline-rounded" },
	caution: { label: "注意 CAUTION", icon: "material-symbols:report-outline-rounded" },
};

/**
 * Custom Image node that separates the displayed preview `src` from the persisted Markdown `mdSrc`
 * so relative paths like `./cover.webp` preview properly without being rewritten on save.
 */
export const BlogImage = Image.extend({
	addAttributes() {
		return {
			...this.parent?.(),
			mdSrc: {
				default: null,
				parseHTML: (element) => element.getAttribute("data-md-src") || element.getAttribute("src"),
				renderHTML: (attributes) => {
					if (!attributes.mdSrc) return {};
					return { "data-md-src": attributes.mdSrc };
				},
			},
		};
	},
});

/**
 * GitHub / Shirone alert Callout block (`> [!TIP]`, `> [!NOTE]`, `> [!WARNING]`, etc.)
 */
export const Callout = Node.create({
	name: "callout",
	group: "block",
	content: "block+",
	defining: true,

	addAttributes() {
		return {
			type: {
				default: "tip",
				parseHTML: (element) => (element.getAttribute("data-callout") || "note").toLowerCase(),
				renderHTML: (attributes) => ({
					"data-callout": attributes.type || "note",
					class: `rich-callout rich-callout--${attributes.type || "note"}`,
				}),
			},
		};
	},

	parseHTML() {
		return [{ tag: "div[data-callout]" }];
	},

	renderHTML({ HTMLAttributes }) {
		return ["div", mergeAttributes(HTMLAttributes), 0];
	},

	addCommands() {
		return {
			setCallout:
				(type: CalloutKind = "tip") =>
				({ commands }) =>
					commands.wrapIn(this.name, { type }),
			toggleCallout:
				(type: CalloutKind = "tip") =>
				({ commands, editor }) => {
					if (editor.isActive(this.name)) {
						const currentType = editor.getAttributes(this.name).type;
						if (currentType === type) {
							return commands.lift(this.name);
						}
						return commands.updateAttributes(this.name, { type });
					}
					return commands.wrapIn(this.name, { type });
				},
			unsetCallout:
				() =>
				({ commands }) =>
					commands.lift(this.name),
		};
	},

	addKeyboardShortcuts() {
		return {
			// Pressing Backspace at the start of an empty callout unwraps it naturally
			Backspace: () => {
				const { selection } = this.editor.state;
				const { $from, empty } = selection;
				if (!empty || $from.parentOffset !== 0) return false;
				if (!this.editor.isActive(this.name)) return false;
				if ($from.parent.textContent.length === 0) {
					return this.editor.commands.lift(this.name);
				}
				return false;
			},
		};
	},
});
