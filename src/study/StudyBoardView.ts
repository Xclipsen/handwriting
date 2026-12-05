import { Modal, Notice, SuggestModal, TFile, TextFileView, loadPdfJs, type WorkspaceLeaf } from "obsidian";
import { BoardSurface } from "./BoardSurface";
import { readBoard, type BoardNode } from "./BoardDocument";
import { isStudyMaterial } from "../StudyNotes";
import { renderBoardText } from "./BoardTyping";

export const STUDY_BOARD_VIEW = "handwriting-study-board";
export const STUDY_BOARD_EXTENSION = "hwb";

interface PdfPage {
	getViewport(options: { scale: number }): { width: number; height: number };
	render(options: { canvas: HTMLCanvasElement; canvasContext: CanvasRenderingContext2D; viewport: unknown }): { promise: Promise<void> };
	cleanup(): void;
}
interface PdfDocument { numPages: number; getPage(page: number): Promise<PdfPage>; destroy(): Promise<void>; }

export class StudyBoardView extends TextFileView {
	private surface: BoardSurface | null = null;
	private raw = "";
	private readonly pdfs = new Map<string, Promise<PdfDocument>>();

	constructor(leaf: WorkspaceLeaf) { super(leaf); }
	getViewType(): string { return STUDY_BOARD_VIEW; }
	getDisplayText(): string { return this.file?.basename ?? "Freie Arbeitsfläche"; }
	getIcon(): string { return "pencil-ruler"; }
	getViewData(): string { return this.surface ? JSON.stringify(this.surface.board, null, "\t") + "\n" : this.raw; }

	setViewData(data: string, clear = false): void {
		if (clear) this.releasePdfs();
		// Parse before discarding a live surface. Unsupported files remain
		// byte-for-byte available to getViewData, rather than being emptied.
		let board;
		try { board = readBoard(data); } catch {
			this.surface?.destroy(); this.surface = null; this.raw = data;
			this.contentEl.replaceChildren(); this.contentEl.textContent = "Diese Arbeitsfläche konnte nicht gelesen werden. Die Datei bleibt unverändert."; return;
		}
		this.surface?.destroy(); this.raw = data;
		this.contentEl.replaceChildren();
		this.surface = new BoardSurface(this.contentEl, board, {
			changed: () => this.requestSave(),
			renderMaterial: (node, target) => this.renderMaterial(node, target),
			renderText: async (text, target) => renderBoardText(text, target),
			chooseMaterial: () => new BoardMaterialPicker(this, file => this.surface?.addMaterial(file.path, file.extension.toLowerCase() === "pdf" ? 1 : undefined)).open(),
			choosePdfPage: node => new PagePicker(this, node, page => this.surface?.addMaterial(node.file!, page)).open(),
			openMaterial: node => { void this.app.workspace.openLinkText(`${node.file}${node.page ? `#page=${node.page}` : ""}`, this.file?.path ?? "", true); },
		});
	}

	clear(): void {
		this.surface?.destroy(); this.surface = null; this.raw = ""; this.contentEl.replaceChildren(); this.releasePdfs();
	}
	async onClose(): Promise<void> {
		this.surface?.destroy();
		this.raw = this.getViewData();
		if (this.file) await this.save();
		this.surface = null; this.releasePdfs();
	}
	private releasePdfs(): void {
		for (const promise of this.pdfs.values()) void promise.then(doc => doc.destroy()).catch(() => {});
		this.pdfs.clear();
	}
	async pdfDocument(path: string): Promise<PdfDocument> {
		let document = this.pdfs.get(path);
		if (!document) {
			document = (async () => {
				const file = this.app.vault.getAbstractFileByPath(path);
				if (!(file instanceof TFile)) throw new Error("PDF missing");
				const lib = await loadPdfJs();
				return await lib.getDocument({ data: new Uint8Array(await this.app.vault.readBinary(file)) }).promise as PdfDocument;
			})();
			this.pdfs.set(path, document);
			void document.catch(() => this.pdfs.delete(path));
		}
		return document;
	}
	private async renderMaterial(node: BoardNode, target: HTMLElement): Promise<{ aspect?: number }> {
		const file = this.app.vault.getAbstractFileByPath(node.file!);
		if (!(file instanceof TFile)) throw new Error("Material missing");
		if (node.page) {
			const pdf = await this.pdfDocument(file.path);
			if (node.page > pdf.numPages) throw new Error("Page out of range");
			const page = await pdf.getPage(node.page);
			const base = page.getViewport({ scale: 1 });
			const viewport = page.getViewport({ scale: Math.min(2, 1200 / Math.max(base.width, base.height)) });
			const canvas = target.ownerDocument.createElement("canvas");
			canvas.width = Math.ceil(viewport.width); canvas.height = Math.ceil(viewport.height);
			const context = canvas.getContext("2d", { alpha: false }); if (!context) throw new Error("Canvas unavailable");
			await page.render({ canvas, canvasContext: context, viewport }).promise;
			target.replaceChildren(canvas); page.cleanup();
			return { aspect: base.width / base.height };
		}
		const img = target.ownerDocument.createElement("img"); img.alt = file.basename;
		const loaded = new Promise<void>((resolve, reject) => { img.onload = () => resolve(); img.onerror = () => reject(new Error("Image unavailable")); });
		img.src = this.app.vault.getResourcePath(file); target.replaceChildren(img); await loaded;
		return { aspect: img.naturalWidth / img.naturalHeight };
	}
}

class BoardMaterialPicker extends SuggestModal<TFile> {
	constructor(private view: StudyBoardView, private choose: (file: TFile) => void) { super(view.app); this.setPlaceholder("Bild oder PDF hinzufügen …"); }
	getSuggestions(query: string): TFile[] { return this.app.vault.getFiles().filter(f => isStudyMaterial(f) && f.path.toLocaleLowerCase().includes(query.toLocaleLowerCase())); }
	renderSuggestion(file: TFile, el: HTMLElement): void { el.setText(file.path); }
	onChooseSuggestion(file: TFile): void { this.choose(file); }
}

class PagePicker extends Modal {
	constructor(private view: StudyBoardView, private node: BoardNode, private choose: (page: number) => void) { super(view.app); }
	onOpen(): void {
		this.titleEl.setText("PDF-Seite auf die Arbeitsfläche legen");
		const field = this.contentEl.createEl("input", { type: "number" }); field.min = "1"; field.step = "1"; field.value = String((this.node.page ?? 0) + 1);
		field.setAttribute("aria-label", "Seitennummer");
		const button = this.contentEl.createEl("button", { text: "Seite hinzufügen" });
		button.onclick = () => {
			const page = Number(field.value);
			void this.view.pdfDocument(this.node.file!).then(pdf => {
				if (!Number.isInteger(page) || page < 1 || page > pdf.numPages) { new Notice(`Wähle eine Seite von 1 bis ${pdf.numPages}.`); return; }
				this.choose(page); this.close();
			}).catch(() => new Notice("Das PDF konnte nicht gelesen werden."));
		};
	}
}
