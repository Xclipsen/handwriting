import { Prec, type Extension } from "@codemirror/state";
import { EditorView, ViewPlugin } from "@codemirror/view";
import { Platform } from "obsidian";
import { penInkEnabled } from "./PenInk";
import { setKeyboardFocus } from "./InlineFocus";

let configured = true;
const editors = new Set<PenKeyboardLock>();

export function shouldLockPenKeyboard(mobile: boolean, setting: boolean, penOn: boolean): boolean {
	return mobile && setting && penOn;
}

export function setPenKeyboardLock(on: boolean): void {
	configured = on;
	refreshPenKeyboardLocks();
}

export function refreshPenKeyboardLocks(): void {
	for (const editor of editors) editor.refresh();
}

class PenKeyboardLock {
	locked = shouldLockPenKeyboard(Platform.isMobileApp, configured, penInkEnabled());
	constructor(readonly view: EditorView) {
		editors.add(this);
		queueMicrotask(() => {
			if (editors.has(this) && this.locked) setKeyboardFocus(view, false);
		});
	}
	update(): void { this.locked = shouldLockPenKeyboard(Platform.isMobileApp, configured, penInkEnabled()); }
	refresh(): void {
		const next = shouldLockPenKeyboard(Platform.isMobileApp, configured, penInkEnabled());
		if (next === this.locked) return;
		this.locked = next;
		// A no-change transaction recomputes CM's owned content attributes.
		// It does not make the document read-only: ink history still works.
		this.view.dispatch({});
		if (next) setKeyboardFocus(this.view, false);
	}
	destroy(): void { editors.delete(this); }
}

export function penKeyboardLockExtension(): Extension {
	const plugin = ViewPlugin.fromClass(PenKeyboardLock);
	return [
		plugin,
		Prec.highest(EditorView.contentAttributes.of(view => view.plugin(plugin)?.locked
			? { contenteditable: "false", inputmode: "none", "data-handwriting-pen-locked": "true" } : null)),
		EditorView.domEventHandlers({
			focus(_event, view) {
				if (!view.plugin(plugin)?.locked) return false;
				setKeyboardFocus(view, false);
				return true;
			},
			beforeinput(event, view) {
				if (!view.plugin(plugin)?.locked) return false;
				event.preventDefault();
				return true;
			},
		}),
	];
}
