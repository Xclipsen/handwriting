import { describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { planTypingBelow } from "./ContinueTyping";

function plan(text: string, bottom: number, head = 0, minimumLine = 1, heights?: number[]) {
	const doc = EditorState.create({ doc: text }).doc;
	const rows = Array.from({ length: doc.lines }, (_, i) => heights?.[i] ?? 28);
	const tops = rows.map((_, i) => rows.slice(0, i).reduce((a, b) => a + b, 0));
	return planTypingBelow({ doc, bottom, head, minimumLine, lineHeight: 28,
		blockAt: pos => {
			const n = doc.lineAt(pos).number - 1;
			return { top: tops[n]!, bottom: tops[n]! + rows[n]! };
		},
		lineAtHeight: h => Math.max(1, tops.findLastIndex(top => top <= h) + 1),
	});
}

describe("keyboard handoff below occupied content", () => {
	it("reserves rows below handwriting on an otherwise empty note", () => {
		expect(plan("", 90)).toEqual({ anchor: 4, insert: "\n\n\n\n" });
	});
	it("uses an existing empty row without rewriting text", () => {
		expect(plan("Title\n\n\n\nExisting text", 50)).toEqual({ anchor: 7, insert: "" });
	});
	it("appends after existing text and can be undone as an insertion", () => {
		const text = "Do not replace me";
		const result = plan(text, 90)!;
		expect(result.anchor).toBe(text.length + 4);
		expect(text + result.insert).toBe("Do not replace me\n\n\n\n");
	});
	it("keeps a cursor already below ink, so repeated switches do not add rows", () => {
		expect(plan("\n\n\n\nTyped here", 90, 7)).toBeNull();
	});
	it("accounts for a wrapped paragraph and a tall image block", () => {
		const text = "wrapped\n![[sheet.png]]\n\nText";
		expect(plan(text, 290, 0, 3, [84, 200, 28, 28])).toEqual({ anchor: text.length + 1, insert: "\n" });
	});
	it("places text after a lazy image even when its height is still unknown", () => {
		expect(plan("![[sheet.png]]", 0.5, 0, 2)).toEqual({ anchor: 15, insert: "\n" });
	});
	it("refuses invalid or unbounded ink geometry", () => {
		expect(plan("", NaN)).toBeNull();
		expect(plan("", 1e9)).toBeNull();
	});
});
