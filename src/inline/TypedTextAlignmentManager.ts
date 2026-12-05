import type { Plugin } from "obsidian";
import type { AlignmentSettings } from "./TypedTextPlan";
import { EditorAlignment } from "./TypedTextAlignment";

export class TypedTextAlignmentManager {
	private ready = false;
	private stopped = false;
	private readonly editors = new Map<HTMLElement, EditorAlignment>();

	constructor(private owner: Plugin, private getSettings: () => AlignmentSettings) {}

	start(): void {
		this.owner.registerEvent(this.owner.app.workspace.on("layout-change", () => this.refresh()));
		this.owner.registerEvent(this.owner.app.workspace.on("file-open", () => this.refresh()));
		this.owner.registerEvent(this.owner.app.workspace.on("css-change", () => this.refresh()));
		this.owner.app.workspace.onLayoutReady(() => {
			this.ready = true;
			this.refresh();
		});
	}

	refresh(): void {
		if (!this.ready || this.stopped) return;
		if (!this.getSettings().enabled) {
			for (const alignment of this.editors.values()) alignment.destroy();
			this.editors.clear();
			return;
		}
		const live = new Set<HTMLElement>();
		this.owner.app.workspace.iterateAllLeaves(leaf => {
			for (const editor of leaf.view.containerEl.querySelectorAll<HTMLElement>(".markdown-source-view .cm-editor")) {
				live.add(editor);
				if (!this.editors.has(editor)) this.editors.set(editor, new EditorAlignment(editor, this.getSettings));
				else this.editors.get(editor)!.schedule();
			}
		});
		for (const [editor, alignment] of this.editors) {
			if (!live.has(editor)) { alignment.destroy(); this.editors.delete(editor); }
		}
	}

	destroy(): void {
		this.stopped = true;
		for (const alignment of this.editors.values()) alignment.destroy();
		this.editors.clear();
	}
}
