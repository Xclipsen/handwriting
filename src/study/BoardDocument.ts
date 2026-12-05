export interface BoardPoint { x: number; y: number; pressure: number; }
export interface BoardNode {
	id: string; type: "file" | "text"; x: number; y: number; width: number; height: number;
	file?: string; text?: string; page?: number; aspect?: number;
}
export interface BoardStroke {
	id: string; color: string; width: number; tool: "pen" | "highlighter";
	points: BoardPoint[]; nodeId?: string; page?: number;
}
export interface BoardDocument { version: 1; source: string | null; nodes: BoardNode[]; strokes: BoardStroke[]; }
const finite = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);

export function readBoard(raw: string): BoardDocument {
	const doc = JSON.parse(raw) as BoardDocument;
	if (doc?.version !== 1 || !Array.isArray(doc.nodes) || !Array.isArray(doc.strokes) ||
		!(doc.source === null || typeof doc.source === "string")) throw new Error("Unsupported board format");
	const ids = new Set<string>();
	for (const node of doc.nodes) {
		if (!node || typeof node.id !== "string" || ids.has(node.id) || ![node.x, node.y, node.width, node.height].every(finite) ||
			node.width < 80 || node.height < 40 || !["file", "text"].includes(node.type) ||
			(node.type === "file" ? typeof node.file !== "string" : typeof node.text !== "string") ||
			(node.page !== undefined && (!Number.isInteger(node.page) || node.page < 1))) throw new Error("Invalid board card");
		ids.add(node.id);
	}
	for (const stroke of doc.strokes) {
		if (!stroke || typeof stroke.id !== "string" || !/^#[0-9a-f]{6}$/i.test(stroke.color) || !finite(stroke.width) || stroke.width <= 0 ||
			!["pen", "highlighter"].includes(stroke.tool) || !Array.isArray(stroke.points) ||
			!stroke.points.every(p => p && [p.x, p.y, p.pressure].every(finite))) throw new Error("Invalid board ink");
	}
	return doc;
}

export function newBoard(source: string): BoardDocument {
	return { version: 1, source, nodes: [
		{ id: "material", type: "file", file: source, page: /\.pdf$/i.test(source) ? 1 : undefined, x: 28, y: 56, width: 600, height: 800 },
		{ id: "notes", type: "text", text: "## Notizen\n\n## Aufgaben\n- [ ] ", x: 700, y: 56, width: 460, height: 400 },
	], strokes: [] };
}

export function nodeAt(doc: BoardDocument, p: Pick<BoardPoint, "x" | "y">): BoardNode | undefined {
	return [...doc.nodes].reverse().find(n => p.x >= n.x && p.x <= n.x + n.width && p.y >= n.y && p.y <= n.y + n.height);
}

export function moveNode(doc: BoardDocument, node: BoardNode, x: number, y: number): void {
	const dx = x - node.x, dy = y - node.y;
	for (const stroke of doc.strokes) if (stroke.nodeId === node.id) {
		for (const p of stroke.points) { p.x += dx; p.y += dy; }
	}
	node.x = x; node.y = y;
}

export function resizeNode(doc: BoardDocument, node: BoardNode, width: number, height: number): void {
	const sx = width / node.width, sy = height / node.height;
	for (const stroke of doc.strokes) if (stroke.nodeId === node.id) {
		for (const p of stroke.points) { p.x = node.x + (p.x - node.x) * sx; p.y = node.y + (p.y - node.y) * sy; }
		stroke.width *= Math.sqrt(sx * sy);
	}
	node.width = width; node.height = height;
}

export function strokeVisible(doc: BoardDocument, stroke: BoardStroke): boolean {
	if (!stroke.nodeId || stroke.page === undefined) return true;
	return doc.nodes.find(n => n.id === stroke.nodeId)?.page === stroke.page;
}

export function typingBelow(doc: BoardDocument, x: number, width: number): number {
	let bottom = 28;
	for (const node of doc.nodes) if (node.x < x + width && node.x + node.width > x) bottom = Math.max(bottom, node.y + node.height);
	for (const stroke of doc.strokes) if (strokeVisible(doc, stroke) && stroke.points.some(p => p.x >= x && p.x <= x + width)) {
		for (const p of stroke.points) bottom = Math.max(bottom, p.y + stroke.width / 2);
	}
	return Math.ceil((bottom + 28) / 28) * 28;
}

export function hitStroke(stroke: BoardStroke, p: BoardPoint, radius = 12): boolean {
	const r2 = (radius + stroke.width / 2) ** 2;
	for (let n = 0; n < stroke.points.length; n++) {
		const a = stroke.points[n]!, b = stroke.points[n + 1] ?? a;
		const dx = b.x - a.x, dy = b.y - a.y, length = dx * dx + dy * dy;
		const t = length ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length)) : 0;
		if ((p.x - a.x - t * dx) ** 2 + (p.y - a.y - t * dy) ** 2 <= r2) return true;
	}
	return false;
}
