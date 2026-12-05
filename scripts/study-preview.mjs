import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { build } from "esbuild";

const bundle = await build({ entryPoints: ["test/render/studyPreviewPage.ts"], bundle: true, write: false,
	format: "iife", alias: { obsidian: "./test/obsidian-stub.ts" } });
const boardBundle = await build({ entryPoints: ["test/render/boardPreviewPage.ts"], bundle: true, write: false,
	format: "iife", alias: { obsidian: "./test/obsidian-stub.ts" } });
const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Handwriting Arbeitsprobe</title><link rel="stylesheet" href="/styles.css"><style>
body { margin:0; background:#17191c; color:#e6e8ed; font-family:Arial,sans-serif; --background-modifier-border:#41444c; --background-primary:#17191c; --background-secondary:#282c33; --interactive-accent:#7354ce; --text-on-accent:#fff; --text-normal:#e6e8ed; --text-muted:#aeb4c0; }
header { padding:20px 24px; display:flex; justify-content:space-between; } header span { color:#aeb4c0; font-size:13px; }
nav { display:flex; gap:8px; padding:0 24px 20px; } button { border:1px solid #555b66; border-radius:8px; background:#282c33; color:inherit; padding:12px 20px; font-size:15px; }
.workspace-leaf-content { margin:0 24px; border:1px solid #41444c; border-radius:12px; overflow:hidden; }
.cm-editor { height:550px; } .cm-scroller { overflow:auto; } output { display:block; padding:16px 24px; color:#aeb4c0; }
</style></head><body><script src="/page.js"></script></body></html>`;
const server = createServer((req, res) => {
	if (req.url === "/page.js") { res.setHeader("Content-Type", "text/javascript"); res.end(bundle.outputFiles[0].text); }
	else if (req.url === "/board.js") { res.setHeader("Content-Type", "text/javascript"); res.end(boardBundle.outputFiles[0].text); }
	else if (req.url === "/styles.css") { res.setHeader("Content-Type", "text/css"); res.end(readFileSync("styles.css")); }
	else { res.setHeader("Content-Type", "text/html"); res.end(req.url === "/board" ? html.replace('src="/page.js"', 'src="/board.js"') : html); }
});
server.listen(Number(process.env.HANDWRITING_PREVIEW_PORT ?? 4318), "0.0.0.0", () => console.log("Handwriting preview on port", server.address().port));
