import { expect, it, vi } from "vitest";
import { TFile } from "obsidian";
vi.mock("obsidian", async () => ({ ...await vi.importActual<typeof import("obsidian")>("obsidian"), loadPdfJs: vi.fn() }));
import { loadPdfJs } from "obsidian";
import { StudyBoardView } from "./StudyBoardView";

it("loads a PDF through Obsidian's public loader and shares it between page cards", async () => {
	const document = { numPages: 3, getPage: vi.fn(), destroy: vi.fn() };
	const getDocument = vi.fn((_options: { data: Uint8Array }) => ({ promise: Promise.resolve(document) }));
	vi.mocked(loadPdfJs).mockResolvedValue({ getDocument });
	const file = Object.assign(new TFile(), { path: "sheet.pdf" });
	const readBinary = vi.fn(async () => new Uint8Array([37, 80, 68, 70]).buffer);
	const view = Object.assign(Object.create(StudyBoardView.prototype), {
		app: { vault: { getAbstractFileByPath: () => file, readBinary } }, pdfs: new Map(),
	}) as StudyBoardView;
	const [a, b] = await Promise.all([view.pdfDocument(file.path), view.pdfDocument(file.path)]);
	expect(a).toBe(b); expect(readBinary).toHaveBeenCalledOnce(); expect(getDocument).toHaveBeenCalledOnce();
	expect(getDocument.mock.calls[0]?.[0]).toEqual({ data: new Uint8Array([37, 80, 68, 70]) });
});

it("keeps an unsupported board file intact instead of autosaving an empty replacement", () => {
	const view = Object.assign(Object.create(StudyBoardView.prototype), {
		contentEl: { replaceChildren: vi.fn(), textContent: "" }, surface: null, raw: "", requestSave: vi.fn(),
	}) as StudyBoardView;
	const original = '{"version":99,"future-data":"must survive"}';
	view.setViewData(original);
	expect(view.getViewData()).toBe(original); expect(view.requestSave).not.toHaveBeenCalled();
});
