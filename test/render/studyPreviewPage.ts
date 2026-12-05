// Browser fixture using real CodeMirror and the fork's controllers. The mobile
// flag is simulated; this is not a measurement of Obsidian or an iPad keyboard.
import { EditorState } from "@codemirror/state";
import { EditorView, Decoration, WidgetType } from "@codemirror/view";
import { history, undo } from "@codemirror/commands";
import { Platform } from "obsidian";
import { EditorAlignment } from "../../src/inline/TypedTextAlignment";
import { prepareTypingBelow } from "../../src/inline/ContinueTyping";
import { penKeyboardLockExtension, refreshPenKeyboardLocks, setPenKeyboardLock } from "../../src/inline/PenKeyboardLock";
import { penInkEnabled, setPenInk } from "../../src/inline/PenInk";
import { setKeyboardFocus } from "../../src/inline/InlineFocus";
import type { InkStroke } from "../../src/ink/Stroke";

Platform.isMobileApp = true;
document.body.className = "handwriting-paper-lines";
document.body.innerHTML = `<header><strong>Handwriting · Arbeitsprobe</strong><span>CodeMirror-Testfläche · kein echtes iPad</span></header>
<nav><button id="pen">Stift</button><button id="keyboard">Tastatur</button><button id="sheet">Bild-Arbeitsblatt</button><button id="reset">Neue Seite</button><button id="undo">Rückgängig</button></nav>
<div class="workspace-leaf-content"><div class="markdown-source-view" id="note"></div></div><output id="state"></output>`;

let strokes: InkStroke[] = [];
class Sheet extends WidgetType {
	toDOM(): HTMLElement {
		const img = document.createElement("img");
		img.width = 500; img.height = 180; img.alt = "Beispiel-Arbeitsblatt";
		img.src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="500" height="180"><rect width="500" height="180" fill="#f1ead9"/><text x="25" y="40" font-family="sans-serif" font-size="20">Arbeitsblatt: Löse die Aufgabe</text><text x="25" y="100" font-family="sans-serif" font-size="32">3x + 7 = 22</text></svg>`);
		return img;
	}
}

function state(text: string, image = false): EditorState {
	const line = EditorState.create({ doc: text }).doc.line(2);
	return EditorState.create({ doc: text, extensions: [
		history(), EditorView.lineWrapping, penKeyboardLockExtension(),
		EditorView.contentAttributes.of({ inputmode: "text" }),
		EditorView.theme({ ".cm-scroller": { fontFamily: "Arial, sans-serif", fontSize: "16px" },
			".cm-content": { padding: "8px 0" }, ".cm-line": { padding: "0 24px" } }),
		...(image ? [EditorView.decorations.of(Decoration.set([Decoration.replace({ widget: new Sheet(), block: true }).range(line.from, line.to)]))] : []),
	] });
}

const view = new EditorView({ state: state("Hier passen Handschrift und Text zusammen.\nEine zweite Zeile.\n"), parent: document.getElementById("note")! });
const alignment = new EditorAlignment(view.dom, () => ({ enabled: true, baselineOffset: 0 }));
function paper(): void {
	const origin = (view.documentTop - view.scrollDOM.getBoundingClientRect().top + view.scrollDOM.scrollTop) / view.scaleY;
	view.dom.style.setProperty("--handwriting-paper-pitch", "28px");
	view.dom.style.setProperty("--handwriting-paper-phase", `${origin % 28}px`);
	view.dom.style.setProperty("--handwriting-paper-rule", "1px");
	alignment.update();
}
function report(): void {
	document.getElementById("state")!.textContent = `${penInkEnabled() ? "Stiftmodus" : "Tastaturmodus"} · ${view.state.doc.lines} Textzeilen · Cursorzeile ${view.state.doc.lineAt(view.state.selection.main.head).number}`;
}
function stroke(bottom: number): void {
	strokes = [{ bbox: { x: 20, y: 50, width: 100, height: bottom - 50 } } as InkStroke];
}
function keyboard(): void {
	setPenInk(false); refreshPenKeyboardLocks();
	prepareTypingBelow(view, strokes, 1);
	setKeyboardFocus(view, true); report();
}
function pen(): void { setPenInk(true); refreshPenKeyboardLocks(); report(); }
function reset(text = "\n", image = false): void {
	strokes = []; view.setState(state(text, image)); pen();
	requestAnimationFrame(() => { paper(); report(); });
}
document.getElementById("keyboard")!.onclick = keyboard;
document.getElementById("pen")!.onclick = pen;
document.getElementById("reset")!.onclick = () => reset();
document.getElementById("sheet")!.onclick = () => reset("Arbeitsblatt\n![[sheet.png]]\n", true);
document.getElementById("undo")!.onclick = () => { undo(view); report(); };
Object.assign(window, { studyPreview: { view, alignment, paper, stroke, keyboard, pen, reset, setPenKeyboardLock } });
requestAnimationFrame(() => { paper(); report(); });
