import { Text } from "@codemirror/state";
import { planTypingBelow } from "../inline/ContinueTyping";
import { strokeVisible, type BoardDocument, type BoardNode } from "./BoardDocument";

/** Keep text in the same world-space rows as the ink, including soft wraps. */
export function prepareBoardTyping(field: HTMLTextAreaElement, node: BoardNode, board: BoardDocument): boolean {
	let bottom = node.y;
	for (const other of board.nodes) if (other.id !== node.id && other.type === "file" && other.x < node.x + node.width && other.x + other.width > node.x) {
		bottom = Math.max(bottom, other.y + other.height);
	}
	for (const stroke of board.strokes) if (strokeVisible(board, stroke) && stroke.points.some(p => p.x >= node.x && p.x <= node.x + node.width)) {
		for (const p of stroke.points) bottom = Math.max(bottom, p.y + stroke.width / 2);
	}
	if (bottom <= node.y) return false;
	const doc = Text.of(field.value.split("\n"));
	const style = field.ownerDocument.defaultView!.getComputedStyle(field);
	const mirror = field.ownerDocument.createElement("div");
	mirror.style.cssText = "position:fixed;left:-10000px;top:0;visibility:hidden;pointer-events:none;padding:0;margin:0;white-space:pre-wrap;overflow-wrap:break-word;";
	mirror.style.font = style.font; mirror.style.lineHeight = style.lineHeight;
	mirror.style.width = `${field.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)}px`;
	const height = parseFloat(style.lineHeight) || 28;
	for (let n = 1; n <= doc.lines; n++) {
		const row = field.ownerDocument.createElement("div"); row.textContent = doc.line(n).text || "\u200b";
		row.style.minHeight = `${height}px`; mirror.append(row);
	}
	field.ownerDocument.body.append(mirror);
	const origin = mirror.getBoundingClientRect().top;
	const rows = [...mirror.children].map(row => {
		const rect = row.getBoundingClientRect(); return { top: node.y + rect.top - origin, bottom: node.y + rect.bottom - origin };
	});
	mirror.remove();
	const plan = planTypingBelow({ doc, head: field.selectionStart, bottom, lineHeight: height, minimumLine: 1,
		blockAt: pos => rows[doc.lineAt(pos).number - 1]!,
		lineAtHeight: y => Math.max(1, rows.findLastIndex(row => row.top <= y) + 1),
	});
	if (!plan) return false;
	field.value += plan.insert; node.text = field.value;
	field.setSelectionRange(plan.anchor, plan.anchor);
	// Grow the card rather than internally scrolling the caret onto old ink.
	node.height = Math.max(node.height, bottom - node.y + height * 3);
	field.scrollTop = 0;
	return true;
}

/** Render rows without collapsing Markdown blank lines or changing the source file. */
export function renderBoardText(text: string, target: HTMLElement): void {
	target.replaceChildren();
	for (const line of text.split("\n")) {
		const row = target.ownerDocument.createElement("div"); row.className = "hw-board-text-row";
		const task = /^\s*[-*+]\s+\[([ xX])\]\s?(.*)$/.exec(line);
		if (task) {
			const checkbox = target.ownerDocument.createElement("input"); checkbox.type = "checkbox"; checkbox.checked = task[1] !== " ";
			checkbox.setAttribute("aria-label", task[2] || "Aufgabe"); row.append(checkbox, task[2] ?? "");
		} else {
			row.textContent = line.replace(/^#{1,6}\s+/, "") || "\u200b";
			if (/^#{1,6}\s/.test(line)) row.classList.add("is-heading");
		}
		target.append(row);
	}
}
