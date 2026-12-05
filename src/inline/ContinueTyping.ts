import { Transaction, type Text } from "@codemirror/state";
import { isolateHistory } from "@codemirror/commands";
import type { EditorView } from "@codemirror/view";
import type { InkStroke } from "../ink/Stroke";

let enabled = true;
export function setContinueTypingBelowContent(on: boolean): void { enabled = on; }
export function continueTypingBelowContentEnabled(): boolean { return enabled; }

interface TypingGeometry {
	doc: Text;
	head: number;
	bottom: number;
	lineHeight: number;
	minimumLine: number;
	blockAt(pos: number): { top: number; bottom: number };
	lineAtHeight(height: number): number;
}

export interface TypingPlan { anchor: number; insert: string; }

/** All geometry is relative to documentTop, in screen pixels, like CM's blocks. */
export function planTypingBelow(g: TypingGeometry): TypingPlan | null {
	if (!Number.isFinite(g.bottom) || !(g.lineHeight > 0) || !Number.isFinite(g.lineHeight)) return null;
	const current = g.doc.lineAt(g.head);
	if (current.number >= g.minimumLine && g.blockAt(current.from).top >= g.bottom) return null;
	const start = Math.max(g.minimumLine, g.lineAtHeight(g.bottom));
	for (let n = start; n <= g.doc.lines; n++) {
		const line = g.doc.line(n);
		if (line.text.length === 0 && g.blockAt(line.from).top >= g.bottom) return { anchor: line.from, insert: "" };
	}
	const last = g.doc.line(g.doc.lines);
	const block = g.blockAt(last.from);
	// The first new row starts at the bottom of the final block, including
	// wrapped text and image widgets. Extra rows reserve the remaining ink area.
	const count = Math.max(1, Math.ceil((g.bottom - block.bottom) / g.lineHeight) + 1,
		g.minimumLine - g.doc.lines);
	// Refuse corrupt or implausibly distant coordinates instead of growing a
	// note without bound. No content is ever replaced by the handoff.
	if (count > 5000) return null;
	return { anchor: g.doc.length + count, insert: "\n".repeat(count) };
}

export function prepareTypingBelow(view: EditorView, strokes: readonly InkStroke[], inkScale: number): boolean {
	if (view.state.readOnly || !(inkScale > 0) || !Number.isFinite(inkScale)) return false;
	let bottom = 0;
	let occupied = false;
	for (const stroke of strokes) {
		const y = (stroke.bbox.y + stroke.bbox.height) * inkScale;
		if (Number.isFinite(y) && y > 0) { bottom = Math.max(bottom, y); occupied = true; }
	}
	for (const img of view.contentDOM.querySelectorAll("img, .pdf-embed")) {
		const rect = img.getBoundingClientRect();
		if (rect.height > 0) { bottom = Math.max(bottom, rect.bottom - view.documentTop); occupied = true; }
	}
	// Even a lazy or offscreen embed has a position in the document. Keep the
	// new cursor after it, so a later image load cannot overlap the typed text.
	let minimumLine = 1;
	const doc = view.state.doc;
	for (let n = 1; n <= doc.lines; n++) {
		if (/!\[\[.+?\]\]|!\[[^\]]*\]\s*\(|<img\b/i.test(doc.line(n).text)) {
			minimumLine = n + 1;
			occupied = true;
		}
	}
	if (!occupied) return false;
	const plan = planTypingBelow({
		doc, head: view.state.selection.main.head, bottom,
		lineHeight: view.defaultLineHeight, minimumLine,
		blockAt: pos => view.lineBlockAt(pos),
		lineAtHeight: height => doc.lineAt(view.lineBlockAtHeight(height).from).number,
	});
	if (!plan) return false;
	view.dispatch({
		changes: plan.insert ? { from: doc.length, insert: plan.insert } : undefined,
		selection: { anchor: plan.anchor }, scrollIntoView: true,
		annotations: [Transaction.userEvent.of("input.handwriting-handoff"), isolateHistory.of("full")],
	});
	return true;
}
