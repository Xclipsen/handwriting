import { describe, expect, it } from "vitest";
import { hitStroke, moveNode, newBoard, readBoard, resizeNode, strokeVisible, typingBelow, type BoardStroke } from "./BoardDocument";

function stroke(nodeId?: string): BoardStroke {
	return { id: "ink", color: "#377dff", width: 4, tool: "pen", nodeId, page: 1,
		points: [{ x: 100, y: 100, pressure: 0.5 }, { x: 200, y: 150, pressure: 0.7 }] };
}

describe("free worksheet document", () => {
	it("persists material, typed tasks and ink in one reloadable document", () => {
		const board = newBoard("Anhänge/Blatt.pdf"); board.strokes.push(stroke("material"));
		const reloaded = readBoard(JSON.stringify(board));
		expect(reloaded).toEqual(board); expect(reloaded.nodes[0]?.page).toBe(1);
		expect(reloaded.nodes[1]?.text).toContain("- [ ]");
	});
	it("moves annotations with their material while keeping free handwriting in place", () => {
		const board = newBoard("Blatt.pdf"), node = board.nodes[0]!;
		board.strokes.push(stroke(node.id), stroke());
		moveNode(board, node, node.x + 50, node.y + 100);
		expect(board.strokes[0]?.points[0]).toMatchObject({ x: 150, y: 200 });
		expect(board.strokes[1]?.points[0]).toMatchObject({ x: 100, y: 100 });
	});
	it("scales attached ink with a resized page", () => {
		const board = newBoard("Blatt.pdf"), node = board.nodes[0]!;
		board.strokes.push(stroke(node.id)); resizeNode(board, node, 1200, 1600);
		expect(board.strokes[0]?.points[0]).toMatchObject({ x: 172, y: 144 });
		expect(board.strokes[0]?.width).toBe(8);
	});
	it("keeps PDF-page annotations separate", () => {
		const board = newBoard("Blatt.pdf"), ink = stroke("material");
		expect(strokeVisible(board, ink)).toBe(true);
		board.nodes[0]!.page = 2; expect(strokeVisible(board, ink)).toBe(false);
	});
	it("creates a typing position below ink and material in the same column", () => {
		const board = newBoard("Blatt.png");
		board.strokes.push({ ...stroke(), page: undefined, points: [{ x: 80, y: 1000, pressure: 0.5 }] });
		expect(typingBelow(board, 28, 460)).toBe(1036);
	});
	it("erases by segment distance, including a dot", () => {
		const ink = stroke();
		expect(hitStroke(ink, { x: 150, y: 125, pressure: 0.5 })).toBe(true);
		expect(hitStroke(ink, { x: 150, y: 200, pressure: 0.5 })).toBe(false);
		ink.points.length = 1; expect(hitStroke(ink, { x: 100, y: 100, pressure: 0.5 })).toBe(true);
	});
	it("refuses unsupported or malformed documents instead of silently discarding ink", () => {
		expect(() => readBoard('{"version":2}')).toThrow();
		const board = newBoard("Blatt.png"); board.nodes[0]!.width = -10;
		expect(() => readBoard(JSON.stringify(board))).toThrow();
	});
});
