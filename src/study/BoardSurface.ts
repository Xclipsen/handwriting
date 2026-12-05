import { setKeyboardFocus } from "../inline/InlineFocus";
import { prepareBoardTyping } from "./BoardTyping";
import { hitStroke, moveNode, nodeAt, resizeNode, strokeVisible, typingBelow,
	type BoardDocument, type BoardNode, type BoardPoint, type BoardStroke } from "./BoardDocument";

type Mode = "pen" | "highlighter" | "erase" | "move" | "keyboard";
export interface BoardHost {
	changed(): void;
	renderMaterial(node: BoardNode, target: HTMLElement): Promise<{ aspect?: number }>;
	renderText(text: string, target: HTMLElement): Promise<void>;
	chooseMaterial(): void;
	choosePdfPage(node: BoardNode): void;
	openMaterial(node: BoardNode): void;
}
const NS = "http://www.w3.org/2000/svg";

/** The same surface runs in Obsidian and the browser fixture. */
export class BoardSurface {
	private readonly doc: Document;
	private readonly root: HTMLElement;
	private readonly scroll: HTMLElement;
	private readonly size: HTMLElement;
	private readonly stage: HTMLElement;
	private readonly cards: HTMLElement;
	private readonly svg: SVGSVGElement;
	private readonly modeButtons = new Map<Mode, HTMLButtonElement>();
	private readonly fields = new Map<string, HTMLTextAreaElement>();
	private readonly history: string[] = [];
	private readonly future: string[] = [];
	private readonly touches = new Map<number, { x: number; y: number }>();
	private mode: Mode = "pen";
	private zoom = 1;
	private selected = "notes";
	private color = "#377dff";
	private width = 3;
	private draft: BoardStroke | null = null;
	private activePointer: number | null = null;
	private drag: { id: string; x: number; y: number; left: number; top: number; width: number; height: number; resize: boolean } | null = null;
	private editing: string | null = null;
	private stopped = false;
	private serial = 0;

	constructor(container: HTMLElement, public board: BoardDocument, private host: BoardHost) {
		this.doc = container.ownerDocument;
		this.root = this.el("div", "hw-board");
		const tools = this.el("div", "hw-board-tools");
		const modes: [Mode, string][] = [["pen", "Stift"], ["highlighter", "Marker"], ["erase", "Radierer"], ["move", "Verschieben"], ["keyboard", "Tastatur"]];
		for (const [mode, label] of modes) {
			const button = this.button(label, () => {
				this.setMode(mode);
				if (mode === "keyboard") this.focusText();
			});
			this.modeButtons.set(mode, button); tools.append(button);
		}
		const color = this.doc.createElement("input"); color.type = "color"; color.value = this.color; color.setAttribute("aria-label", "Stiftfarbe");
		color.oninput = () => { this.color = color.value; }; tools.append(color);
		const width = this.doc.createElement("input"); width.type = "range"; width.min = "1"; width.max = "12"; width.value = "3"; width.setAttribute("aria-label", "Stiftbreite");
		width.oninput = () => { this.width = Number(width.value); }; tools.append(width);
		tools.append(this.button("Material +", () => this.host.chooseMaterial()), this.button("Text +", () => {
			const node = this.addText(); this.setMode("keyboard"); this.focusText(node.id);
		}), this.button("PDF-Seite +", () => {
			const node = this.board.nodes.find(n => n.id === this.selected && n.page) ?? this.board.nodes.find(n => n.page);
			if (node) this.host.choosePdfPage(node);
		}), this.button("Karte entfernen", () => {
			if (!this.board.nodes.some(n => n.id === this.selected)) return;
			this.checkpoint();
			this.board.nodes = this.board.nodes.filter(n => n.id !== this.selected);
			this.board.strokes = this.board.strokes.filter(s => s.nodeId !== this.selected);
			this.render(); this.changed();
		}), this.button("Rückgängig", () => this.undo()), this.button("Wiederholen", () => this.redo()),
			this.button("−", () => this.changeZoom(this.zoom / 1.2)), this.button("+", () => this.changeZoom(this.zoom * 1.2)));
		this.scroll = this.el("div", "hw-board-scroll");
		this.size = this.el("div", "hw-board-size");
		this.stage = this.el("div", "hw-board-stage");
		this.cards = this.el("div", "hw-board-cards");
		this.svg = this.doc.createElementNS(NS, "svg"); this.svg.classList.add("hw-board-ink");
		this.stage.append(this.cards, this.svg); this.size.append(this.stage); this.scroll.append(this.size);
		const hint = this.el("div", "hw-board-hint"); hint.textContent = "Stift: direkt schreiben · Verschieben: Karten am Griff bewegen · Finger: schieben/zoomen · Tastatur: bewusst zum Tippen wechseln";
		this.root.append(tools, this.scroll, hint); container.append(this.root);
		this.scroll.addEventListener("pointerdown", this.down);
		this.scroll.addEventListener("pointermove", this.move);
		this.scroll.addEventListener("pointerup", this.up);
		this.scroll.addEventListener("pointercancel", this.up);
		this.render(); this.setMode("pen");
	}

	private el(tag: string, className: string): HTMLElement { const el = this.doc.createElement(tag); el.className = className; return el; }
	private button(label: string, action: () => void): HTMLButtonElement {
		const button = this.doc.createElement("button"); button.type = "button"; button.textContent = label; button.onclick = action; return button;
	}
	private id(): string { return `board-${Date.now().toString(36)}-${++this.serial}`; }
	private checkpoint(): void {
		this.history.push(JSON.stringify(this.board));
		if (this.history.length > 25) this.history.shift();
		this.future.length = 0;
	}
	private changed(): void { this.layout(); this.host.changed(); }
	private layout(): void {
		let width = 1600, height = 1600;
		for (const node of this.board.nodes) { width = Math.max(width, node.x + node.width + 300); height = Math.max(height, node.y + node.height + 400); }
		for (const stroke of this.board.strokes) for (const p of stroke.points) { width = Math.max(width, p.x + 300); height = Math.max(height, p.y + 400); }
		this.stage.style.width = `${width}px`; this.stage.style.height = `${height}px`;
		this.stage.style.transform = `scale(${this.zoom})`;
		this.size.style.width = `${width * this.zoom}px`; this.size.style.height = `${height * this.zoom}px`;
		this.svg.setAttribute("width", String(width)); this.svg.setAttribute("height", String(height));
	}
	private strokePath(stroke: BoardStroke): SVGPolylineElement {
		const path = this.doc.createElementNS(NS, "polyline");
		path.setAttribute("points", stroke.points.map(p => `${p.x},${p.y}`).join(" "));
		path.setAttribute("fill", "none"); path.setAttribute("stroke", stroke.color); path.setAttribute("stroke-width", String(stroke.width));
		path.setAttribute("stroke-linecap", "round"); path.setAttribute("stroke-linejoin", "round");
		if (stroke.tool === "highlighter") path.setAttribute("opacity", "0.3");
		return path;
	}
	private paint(): void {
		this.svg.replaceChildren(...this.board.strokes.filter(s => strokeVisible(this.board, s)).map(s => this.strokePath(s)),
			...(this.draft ? [this.strokePath(this.draft)] : []));
	}
	private render(): void {
		this.fields.clear(); this.cards.replaceChildren();
		for (const node of this.board.nodes) this.renderCard(node);
		this.paint(); this.layout(); this.applyMode();
	}
	private cardPosition(card: HTMLElement, node: BoardNode): void {
		Object.assign(card.style, { left: `${node.x}px`, top: `${node.y}px`, width: `${node.width}px`, height: `${node.height}px` });
		card.classList.toggle("is-selected", node.id === this.selected);
	}
	private renderCard(node: BoardNode): void {
		const card = this.el("div", "hw-board-card"); card.dataset.nodeId = node.id; card.dataset.nodeType = node.type;
		this.cardPosition(card, node);
		const grip = this.el("div", "hw-board-grip");
		grip.textContent = node.type === "text" ? "Notiz" : `${node.file?.split("/").pop() ?? "Material"}${node.page ? ` · Seite ${node.page}` : ""}`;
		grip.dataset.drag = node.id;
		if (node.type === "file") grip.append(this.button("Öffnen", () => this.host.openMaterial(node)));
		const body = this.el("div", "hw-board-card-body");
		const resize = this.el("div", "hw-board-resize"); resize.dataset.resize = node.id; resize.setAttribute("aria-label", "Kartengröße ändern");
		if (node.type === "text") {
			const preview = this.el("div", "hw-board-text-preview");
			void this.host.renderText(node.text ?? "", preview);
			const field = this.doc.createElement("textarea"); field.className = "hw-board-text"; field.value = node.text ?? "";
			field.setAttribute("aria-label", "Notiztext"); this.fields.set(node.id, field);
			field.onfocus = () => {
				this.selected = node.id;
				if (this.editing !== node.id) { this.checkpoint(); this.editing = node.id; }
			};
			field.oninput = () => { node.text = field.value; this.changed(); };
			field.onblur = () => { this.editing = null; preview.replaceChildren(); void this.host.renderText(node.text ?? "", preview); };
			preview.addEventListener("click", event => {
				if ((event.target as HTMLInputElement).type === "checkbox") event.stopImmediatePropagation();
			}, true);
			preview.addEventListener("change", event => {
				const checkbox = event.target as HTMLInputElement;
				if (checkbox.type !== "checkbox") return;
				// Own these task changes. Obsidian's Markdown task handler must
				// not treat the JSON board file as a Markdown source document.
				event.stopImmediatePropagation();
				const index = [...preview.querySelectorAll('input[type="checkbox"]')].indexOf(checkbox);
				this.checkpoint(); let n = 0;
				node.text = (node.text ?? "").replace(/(^\s*[-*+]\s+)\[[ xX]\]/gm, (match, prefix: string) => n++ === index ? `${prefix}[${checkbox.checked ? "x" : " "}]` : match);
				field.value = node.text; this.changed();
			}, true);
			body.append(preview, field);
		} else {
			body.textContent = "Material wird geladen …";
			void this.host.renderMaterial(node, body).then(result => {
				if (this.stopped || !card.isConnected || this.board.nodes.find(n => n.id === node.id) !== node) return;
				if (result.aspect && !node.aspect && !this.board.strokes.some(s => s.nodeId === node.id)) {
					node.aspect = result.aspect; node.height = Math.max(40, node.width / result.aspect);
					this.cardPosition(card, node); this.changed();
				}
			}).catch(() => { if (card.isConnected) body.textContent = "Material konnte nicht geladen werden. Über Öffnen erneut versuchen."; });
		}
		card.append(grip, body, resize); this.cards.append(card);
	}

	setMode(mode: Mode): void {
		this.finishInk(); this.activePointer = null; this.drag = null; this.touches.clear(); this.mode = mode;
		if (mode !== "keyboard") for (const field of this.fields.values()) field.blur();
		this.applyMode();
	}
	private applyMode(): void {
		this.root.dataset.mode = this.mode;
		for (const [mode, button] of this.modeButtons) button.setAttribute("aria-pressed", String(this.mode === mode));
		for (const field of this.fields.values()) field.disabled = this.mode !== "keyboard";
		this.svg.style.pointerEvents = ["pen", "highlighter", "erase"].includes(this.mode) ? "auto" : "none";
	}
	private focusText(id = this.selected): void {
		let field = this.fields.get(id);
		if (!field) { id = this.addText().id; field = this.fields.get(id); }
		if (!field) return;
		field.disabled = false;
		this.checkpoint(); this.editing = id;
		const node = this.board.nodes.find(n => n.id === id);
		if (node && prepareBoardTyping(field, node, this.board)) {
			const card = [...this.cards.children].find(el => (el as HTMLElement).dataset.nodeId === node.id) as HTMLElement;
			this.cardPosition(card, node); this.changed();
		}
		field.scrollIntoView({ block: "nearest", inline: "nearest" });
		setKeyboardFocus({ focus: field.focus.bind(field), contentDOM: field }, true);
	}
	addText(): BoardNode {
		this.checkpoint();
		const selected = this.board.nodes.find(n => n.id === this.selected);
		const x = selected?.type === "text" ? selected.x : 28;
		const node: BoardNode = { id: this.id(), type: "text", text: "", x, y: typingBelow(this.board, x, 460), width: 460, height: 280 };
		this.board.nodes.push(node); this.selected = node.id; this.renderCard(node); this.applyMode(); this.changed(); return node;
	}
	addMaterial(file: string, page?: number): BoardNode {
		this.checkpoint();
		const node: BoardNode = { id: this.id(), type: "file", file, page, x: 28, y: typingBelow(this.board, 28, 600), width: 600, height: 800 };
		this.board.nodes.push(node); this.selected = node.id; this.renderCard(node); this.changed(); return node;
	}
	private point(e: PointerEvent): BoardPoint {
		const rect = this.stage.getBoundingClientRect(), scale = rect.width / this.stage.offsetWidth;
		return { x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale, pressure: e.pressure || 0.5 };
	}
	private down = (e: PointerEvent): void => {
		const target = e.target as Element;
		const handle = target.closest<HTMLElement>("[data-drag], [data-resize]");
		if (e.pointerType === "touch" && !(handle && ["move", "keyboard"].includes(this.mode))) {
			if (this.mode === "keyboard" && (e.target as Element).closest("textarea")) return;
			if (this.mode === "move" && target.closest('button, input[type="checkbox"]')) return;
			e.preventDefault(); this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
			this.scroll.setPointerCapture(e.pointerId); return;
		}
		if (this.activePointer !== null || e.button !== 0) return;
		if (target.closest("button")) return;
		if (handle && ["move", "keyboard"].includes(this.mode)) {
			const id = handle.dataset.drag ?? handle.dataset.resize!;
			const node = this.board.nodes.find(n => n.id === id); if (!node) return;
			const p = this.point(e); this.checkpoint(); this.selected = id; this.activePointer = e.pointerId;
			this.drag = { id, x: p.x, y: p.y, left: node.x, top: node.y, width: node.width, height: node.height, resize: !!handle.dataset.resize };
			e.preventDefault(); this.scroll.setPointerCapture(e.pointerId); return;
		}
		if (!["pen", "highlighter", "erase"].includes(this.mode)) { const card = target.closest<HTMLElement>("[data-node-id]"); if (card) this.selected = card.dataset.nodeId!; return; }
		e.preventDefault(); this.checkpoint(); this.activePointer = e.pointerId; this.scroll.setPointerCapture(e.pointerId);
		const p = this.point(e);
		if (this.mode === "erase") this.erase(p);
		else {
			const node = nodeAt(this.board, p);
			this.draft = { id: this.id(), color: this.color, width: this.mode === "highlighter" ? this.width * 4 : this.width,
				tool: this.mode === "highlighter" ? "highlighter" : "pen", points: [p], nodeId: node?.id, page: node?.page };
			this.paint();
		}
	};
	private move = (e: PointerEvent): void => {
		const touch = this.touches.get(e.pointerId);
		if (touch) {
			e.preventDefault();
			if (this.activePointer !== null) { this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); return; }
			const other = [...this.touches.entries()].find(([id]) => id !== e.pointerId)?.[1];
			if (other) {
				const old = Math.hypot(touch.x - other.x, touch.y - other.y), next = Math.hypot(e.clientX - other.x, e.clientY - other.y);
				if (old > 10) this.changeZoom(this.zoom * next / old, (e.clientX + other.x) / 2, (e.clientY + other.y) / 2);
			} else { this.scroll.scrollLeft -= e.clientX - touch.x; this.scroll.scrollTop -= e.clientY - touch.y; }
			this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY }); return;
		}
		if (e.pointerId !== this.activePointer) return;
		e.preventDefault();
		if (this.drag) {
			const node = this.board.nodes.find(n => n.id === this.drag!.id); if (!node) return;
			const p = this.point(e), dx = p.x - this.drag.x, dy = p.y - this.drag.y;
			if (this.drag.resize) {
				const width = Math.max(80, this.drag.width + dx);
				const height = node.type === "file" ? width * this.drag.height / this.drag.width : Math.max(40, this.drag.height + dy);
				resizeNode(this.board, node, width, height);
			} else moveNode(this.board, node, Math.max(0, this.drag.left + dx), Math.max(28, this.drag.top + dy));
			const card = [...this.cards.children].find(el => (el as HTMLElement).dataset.nodeId === node.id) as HTMLElement;
			this.cardPosition(card, node); this.paint(); this.layout(); return;
		}
		if (this.mode === "erase") this.erase(this.point(e));
		else if (this.draft) {
			const events = e.getCoalescedEvents?.() ?? [];
			for (const sample of events.length ? events : [e]) this.draft.points.push(this.point(sample));
			// Update only the wet path while drawing; committed paths stay put.
			const path = this.svg.lastElementChild; path?.setAttribute("points", this.draft.points.map(p => `${p.x},${p.y}`).join(" "));
		}
	};
	private up = (e: PointerEvent): void => {
		if (this.touches.delete(e.pointerId)) return;
		if (e.pointerId !== this.activePointer) return;
		this.finishInk(); this.drag = null; this.activePointer = null; this.changed();
	};
	private finishInk(): void {
		if (this.draft) {
			if (this.draft.points.length === 1) this.draft.points.push({ ...this.draft.points[0]!, x: this.draft.points[0]!.x + 0.01 });
			this.board.strokes.push(this.draft); this.draft = null; this.paint(); this.changed();
		}
	}
	private erase(p: BoardPoint): void {
		this.board.strokes = this.board.strokes.filter(s => !strokeVisible(this.board, s) || !hitStroke(s, p)); this.paint();
	}
	private changeZoom(next: number, clientX?: number, clientY?: number): void {
		const rect = this.scroll.getBoundingClientRect();
		const x = clientX === undefined ? rect.width / 2 : clientX - rect.left, y = clientY === undefined ? rect.height / 2 : clientY - rect.top;
		const worldX = (this.scroll.scrollLeft + x) / this.zoom, worldY = (this.scroll.scrollTop + y) / this.zoom;
		this.zoom = Math.max(0.25, Math.min(3, next)); this.layout();
		this.scroll.scrollLeft = worldX * this.zoom - x; this.scroll.scrollTop = worldY * this.zoom - y;
	}
	undo(): void {
		this.finishInk(); const before = this.history.pop(); if (!before) return;
		this.future.push(JSON.stringify(this.board)); this.board = JSON.parse(before); this.render(); this.changed();
	}
	redo(): void {
		const after = this.future.pop(); if (!after) return;
		this.history.push(JSON.stringify(this.board)); this.board = JSON.parse(after); this.render(); this.changed();
	}
	destroy(): void {
		this.finishInk(); this.stopped = true; this.root.remove();
		this.scroll.removeEventListener("pointerdown", this.down); this.scroll.removeEventListener("pointermove", this.move);
		this.scroll.removeEventListener("pointerup", this.up); this.scroll.removeEventListener("pointercancel", this.up);
	}
}
