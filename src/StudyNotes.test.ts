import { describe, expect, it, vi } from "vitest";
import { TFile, type App } from "obsidian";
import { StudyNotes } from "./StudyNotes";

function fixture(parent = "new notes") {
	const files = new Map<string, TFile>();
	const bodies = new Map<string, string>();
	const material = Object.assign(new TFile(), { path: "Anhänge/Blatt.png", extension: "png", basename: "Blatt" });
	files.set(material.path, material);
	const leaf = { view: { getState: () => ({}) }, openFile: vi.fn(async () => {}) };
	const right = { ...leaf, openFile: vi.fn(async () => {}) };
	const app = {
		vault: {
			getAbstractFileByPath: (path: string) => files.get(path) ?? null,
			getMarkdownFiles: () => [...files.values()].filter(f => f.extension === "md"),
			cachedRead: async (file: TFile) => bodies.get(file.path) ?? "",
			create: vi.fn(async (path: string, body: string) => {
				const file = Object.assign(new TFile(), { path, extension: path.split(".").pop()! });
				files.set(path, file); bodies.set(path, body); return file;
			}),
		},
		metadataCache: { getFileCache: (file: TFile) => {
			const body = bodies.get(file.path);
			return body ? { frontmatter: {
				"handwriting-study-source": material.path,
				"handwriting-study-role": body.includes("handwriting-study-role: worksheet") ? "worksheet" : "notes",
			} } : null;
		} },
		fileManager: {
			getNewFileParent: () => ({ path: parent }),
			generateMarkdownLink: (file: TFile) => `[[${file.path}]]`,
		},
		workspace: {
			iterateAllLeaves: () => {}, getLeaf: () => leaf,
			createLeafBySplit: vi.fn(() => right),
		},
	} as unknown as App;
	return { app, material, bodies, files, leaf, right, study: new StudyNotes(app) };
}

describe("study material and companion notes", () => {
	it("creates regular Markdown with a source link and tasks in the configured notes folder", async () => {
		const f = fixture();
		const note = await f.study.getOrCreate(f.material, "notes");
		expect(note.path).toBe("new notes/Notizen - Blatt.md");
		expect(f.bodies.get(note.path)).toContain("Material: [[Anhänge/Blatt.png]]");
		expect(f.bodies.get(note.path)).toContain("- [ ]");
		expect(f.bodies.has(f.material.path)).toBe(false);
	});
	it("reuses companion notes across repeated requests and plugin reloads", async () => {
		const f = fixture();
		const [a, b] = await Promise.all([f.study.getOrCreate(f.material, "notes"), f.study.getOrCreate(f.material, "notes")]);
		expect(a).toBe(b);
		expect(await new StudyNotes(f.app).getOrCreate(f.material, "notes")).toBe(a);
		expect(f.app.vault.create).toHaveBeenCalledOnce();
	});
	it("preserves unrelated notes with the same name and handles the vault root", async () => {
		const f = fixture("/");
		f.files.set("Notizen - Blatt.md", Object.assign(new TFile(), { path: "Notizen - Blatt.md", extension: "md" }));
		expect((await f.study.getOrCreate(f.material, "notes")).path).toBe("Notizen - Blatt 2.md");
	});
	it("embeds images in an inkable worksheet and opens companion notes beside it", async () => {
		const f = fixture();
		await f.study.openBeside(f.material);
		expect(f.bodies.get("new notes/Arbeitsblatt - Blatt.md")).toContain("![[Anhänge/Blatt.png]]");
		expect(f.app.workspace.createLeafBySplit).toHaveBeenCalledWith(f.leaf, "vertical");
		expect(f.right.openFile).toHaveBeenCalledOnce();
	});
	it("uses the native PDF view rather than creating an image worksheet", async () => {
		const f = fixture();
		f.material.extension = "pdf";
		await f.study.openBeside(f.material);
		expect([...f.bodies.keys()]).toEqual(["new notes/Notizen - Blatt.md"]);
		expect(f.leaf.openFile).toHaveBeenCalledWith(f.material);
	});
	it("creates and reuses a free worksheet without resetting moved cards or ink", async () => {
		const f = fixture();
		const file = await f.study.getOrCreateBoard(f.material);
		const board = JSON.parse(f.bodies.get(file.path)!); board.nodes[0].x = 400;
		f.bodies.set(file.path, JSON.stringify(board));
		expect(file.path).toBe("new notes/Arbeitsfläche - Blatt.hwb");
		expect(await new StudyNotes(f.app).getOrCreateBoard(f.material)).toBe(file);
		expect(JSON.parse(f.bodies.get(file.path)!).nodes[0].x).toBe(400);
	});
});
