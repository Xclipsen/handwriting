import { newBoard, readBoard } from "./study/BoardDocument";
import { Notice, SuggestModal, TFile, normalizePath, type App, type Plugin, type WorkspaceLeaf } from "obsidian";

const SOURCE = "handwriting-study-source";
const ROLE = "handwriting-study-role";
type StudyRole = "notes" | "worksheet";

export function isStudyMaterial(file: Pick<TFile, "extension">): boolean {
	return /^(pdf|png|jpe?g|gif|webp|svg|bmp|avif)$/i.test(file.extension);
}

/** A regular Markdown worksheet and companion note; never a second ink format. */
export class StudyNotes {
	private readonly pending = new Map<string, Promise<TFile>>();
	private readonly created = new Map<string, TFile>();

	constructor(private readonly app: App) {}

	register(plugin: Plugin): void {
		const open = (material: TFile): void => {
			void this.openBeside(material).catch(() => new Notice("Handwriting: Material oder Notizen konnten nicht geöffnet werden."));
		};
		const board = (material: TFile): void => {
			void this.openBoard(material).catch(() => new Notice("Handwriting: Die freie Arbeitsfläche konnte nicht geöffnet werden."));
		};
		const chooseMaterial = (action: (file: TFile) => void): void => {
			const active = this.app.workspace.getActiveFile();
			const source = active && this.app.metadataCache.getFileCache(active)?.frontmatter?.[SOURCE];
			const linked = typeof source === "string" ? this.app.vault.getAbstractFileByPath(source) : null;
			const material = active && isStudyMaterial(active) ? active : linked instanceof TFile && isStudyMaterial(linked) ? linked : null;
			if (material) action(material);
			else new MaterialPicker(this.app, action).open();
		};
		plugin.addCommand({
			id: "study-notes-beside-material",
			name: "Notizen neben Bild oder PDF öffnen",
			callback: () => chooseMaterial(open),
		});
		plugin.addCommand({
			id: "study-free-material-board",
			name: "Freie Arbeitsfläche für Bild oder PDF öffnen",
			callback: () => chooseMaterial(board),
		});
		plugin.registerEvent(this.app.workspace.on("file-menu", (menu, file) => {
			if (!(file instanceof TFile) || !isStudyMaterial(file)) return;
			menu.addItem(item => item.setTitle("Notizen daneben öffnen").setIcon("panel-right")
				.onClick(() => open(file)));
			menu.addItem(item => item.setTitle("Auf freier Arbeitsfläche öffnen").setIcon("layout-dashboard")
				.onClick(() => board(file)));
		}));
	}

	getOrCreate(material: TFile, role: StudyRole): Promise<TFile> {
		const key = `${role}:${material.path}`;
		const inFlight = this.pending.get(key);
		if (inFlight) return inFlight;
		const task = this.createOrReuse(material, role, key);
		this.pending.set(key, task);
		void task.finally(() => this.pending.delete(key)).catch(() => {});
		return task;
	}

	private async createOrReuse(material: TFile, role: StudyRole, key: string): Promise<TFile> {
		const remembered = this.created.get(key);
		if (remembered && this.app.vault.getAbstractFileByPath(remembered.path) === remembered) return remembered;
		const existing = this.app.vault.getMarkdownFiles().find(file => {
			const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
			return fm?.[SOURCE] === material.path && fm?.[ROLE] === role;
		});
		if (existing) return existing;
		const parent = this.app.fileManager.getNewFileParent(material.path);
		const prefix = role === "notes" ? "Notizen" : "Arbeitsblatt";
		const base = `${prefix} - ${material.basename}`;
		for (let n = 1; n <= 1000; n++) {
			const filename = `${base}${n === 1 ? "" : ` ${n}`}.md`;
			const path = normalizePath(parent.path === "/" ? filename : `${parent.path}/${filename}`);
			if (this.app.vault.getAbstractFileByPath(path)) continue;
			const link = this.app.fileManager.generateMarkdownLink(material, path);
			const body = role === "worksheet" ? `!${link}\n` : `Material: ${link}\n\n## Notizen\n\n\n## Aufgaben\n\n- [ ] \n`;
			const content = `---\n${SOURCE}: ${JSON.stringify(material.path)}\n${ROLE}: ${role}\n---\n\n${body}`;
			try {
				const file = await this.app.vault.create(path, content);
				this.created.set(key, file);
				return file;
			} catch (error) {
				// Another writer may have claimed this name. Preserve its file.
				if (!this.app.vault.getAbstractFileByPath(path)) throw error;
			}
		}
		throw new Error("No free study note filename");
	}

	private leafFor(file: TFile): WorkspaceLeaf | undefined {
		let found: WorkspaceLeaf | undefined;
		this.app.workspace.iterateAllLeaves(leaf => {
			if (!found && leaf.view.getState().file === file.path) found = leaf;
		});
		return found;
	}

	async openBeside(material: TFile): Promise<void> {
		const notes = await this.getOrCreate(material, "notes");
		// Images become an embedded Markdown worksheet, which the existing ink
		// overlay can annotate. PDFs use the plugin's native PDF surface.
		const leftFile = material.extension.toLowerCase() === "pdf" ? material : await this.getOrCreate(material, "worksheet");
		const left = this.leafFor(leftFile) ?? this.app.workspace.getLeaf(false);
		await left.openFile(leftFile);
		const right = this.leafFor(notes) ?? this.app.workspace.createLeafBySplit(left, "vertical");
		await right.openFile(notes, { active: true });
	}

	async openBoard(material: TFile): Promise<void> {
		const board = await this.getOrCreateBoard(material);
		const leaf = this.leafFor(board) ?? this.app.workspace.getLeaf(true);
		await leaf.openFile(board, { active: true });
	}

	getOrCreateBoard(material: TFile): Promise<TFile> {
		const key = `board:${material.path}`;
		const inFlight = this.pending.get(key);
		if (inFlight) return inFlight;
		const task = this.createBoard(material, key);
		this.pending.set(key, task);
		void task.finally(() => this.pending.delete(key)).catch(() => {});
		return task;
	}

	private async createBoard(material: TFile, key: string): Promise<TFile> {
		const remembered = this.created.get(key);
		if (remembered && this.app.vault.getAbstractFileByPath(remembered.path) === remembered) return remembered;
		const parent = this.app.fileManager.getNewFileParent(material.path);
		for (let n = 1; n <= 1000; n++) {
			const filename = `Arbeitsfläche - ${material.basename}${n === 1 ? "" : ` ${n}`}.hwb`;
			const path = normalizePath(parent.path === "/" ? filename : `${parent.path}/${filename}`);
			const existing = this.app.vault.getAbstractFileByPath(path);
			if (existing) {
				if (existing instanceof TFile) {
					try {
						const board = readBoard(await this.app.vault.cachedRead(existing));
						if (board.source === material.path) return existing;
					} catch { /* Preserve unrelated or malformed files and choose a new name. */ }
				}
				continue;
			}
			const board = newBoard(material.path);
			try {
				const file = await this.app.vault.create(path, JSON.stringify(board, null, "\t") + "\n");
				this.created.set(key, file);
				return file;
			} catch (error) {
				if (!this.app.vault.getAbstractFileByPath(path)) throw error;
			}
		}
		throw new Error("No free study board filename");
	}
}

class MaterialPicker extends SuggestModal<TFile> {
	constructor(app: App, private readonly choose: (file: TFile) => void) {
		super(app);
		this.setPlaceholder("Bild oder PDF auswählen …");
	}
	getSuggestions(query: string): TFile[] {
		const needle = query.toLocaleLowerCase();
		return this.app.vault.getFiles().filter(file => isStudyMaterial(file) && file.path.toLocaleLowerCase().includes(needle));
	}
	renderSuggestion(file: TFile, el: HTMLElement): void { el.setText(file.path); }
	onChooseSuggestion(file: TFile): void { this.choose(file); }
}
