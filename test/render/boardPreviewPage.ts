import { BoardSurface } from "../../src/study/BoardSurface";
import { newBoard } from "../../src/study/BoardDocument";
import { renderBoardText } from "../../src/study/BoardTyping";

document.body.innerHTML = '<header><strong>Freie Arbeitsfläche · Browserprobe</strong><span>PDF-Bild im Beispiel simuliert · keine iPad-Prüfung</span></header><main id="board" style="height:calc(100vh - 60px)"></main>';
let saves = 0;
const surface = new BoardSurface(document.getElementById("board")!, newBoard("Blatt.pdf"), {
	changed: () => { saves++; },
	async renderMaterial(node, target) {
		const image = document.createElement("img");
		image.src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="800"><rect width="600" height="800" fill="#f4f1e7"/><g fill="#242a35" font-family="Arial"><text x="35" y="55" font-size="24">Arbeitsblatt · Seite ${node.page ?? 1}</text><text x="35" y="130" font-size="36">3x + 7 = 22</text><text x="35" y="190" font-size="18">Löse die Aufgabe auf dieser Seite.</text></g></svg>`);
		target.replaceChildren(image); return { aspect: 0.75 };
	},
	async renderText(text, target) { renderBoardText(text, target); },
	chooseMaterial: () => { surface.addMaterial("Bild.png"); },
	choosePdfPage: node => { surface.addMaterial(node.file!, (node.page ?? 1) + 1); },
	openMaterial: () => {},
});
Object.assign(window, { boardPreview: surface, boardSaves: () => saves });
