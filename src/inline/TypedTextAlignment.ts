import { alignedPhase, paperStyle, positivePixels, type AlignmentSettings } from "./TypedTextPlan";
import { Compartment, StateEffect } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

const CLASS = "handwriting-typed-aligned";

interface OwnedStyle { before: string; priority: string; written: string; }

/** Changes only CSS on an editor; never writes a note, ink file, or selection. */
export class EditorAlignment {
  private readonly win: Window & typeof globalThis;
  private readonly mutations: MutationObserver;
  private readonly sizes: ResizeObserver;
  private readonly styles = new Map<HTMLElement, Map<string, OwnedStyle>>();
  private frame = 0;
  private stopped = false;
  private baselineCache = { key: "", value: 0 };
  private readonly spacing = new Compartment();
  private appliedPitch: number | null = null;

  constructor(private editor: HTMLElement, private getSettings: () => AlignmentSettings) {
    this.win = editor.ownerDocument.defaultView!;
    this.mutations = new this.win.MutationObserver(records => {
      // Ink canvases animate too. Their styles do not change text metrics.
      if (records.some(r => r.target === this.editor ||
        (r.target as Element).matches?.(".cm-content, [data-handwriting-paper]") ||
        r.target === editor.ownerDocument.body || r.attributeName === "data-handwriting-paper" || r.type === "childList")) this.schedule();
    });
    this.mutations.observe(editor, { attributes: true, attributeFilter: ["class", "style"], childList: true, subtree: true });
    this.mutations.observe(editor.ownerDocument.body, { attributes: true, attributeFilter: ["class", "style"] });
    const container = editor.closest(".workspace-leaf-content");
    if (container) this.mutations.observe(container, { attributes: true, attributeFilter: ["data-handwriting-paper"] });
    this.sizes = new this.win.ResizeObserver(() => this.schedule());
    this.sizes.observe(editor);
    editor.ownerDocument.fonts.addEventListener("loadingdone", this.fontsChanged);
    this.schedule();
  }

  private fontsChanged = (): void => {
    this.baselineCache.key = "";
    this.schedule();
  };

  schedule(): void {
    if (this.stopped || this.frame) return;
    this.frame = this.win.requestAnimationFrame(() => {
      this.frame = 0;
      this.update();
    });
  }

  update(): void {
    if (this.stopped) return;
    const settings = this.getSettings();
    const content = this.editor.querySelector<HTMLElement>(".cm-content");
    const scroller = this.editor.querySelector<HTMLElement>(".cm-scroller");
    const override = this.editor.closest("[data-handwriting-paper]")?.getAttribute("data-handwriting-paper") ?? null;
    const style = paperStyle(override, this.editor.ownerDocument.body.classList);
    const metrics = this.win.getComputedStyle(this.editor);
    const pitch = positivePixels(metrics.getPropertyValue("--handwriting-paper-pitch"));
    const origin = Number.parseFloat(metrics.getPropertyValue("--handwriting-paper-phase"));
    if (!settings.enabled || !this.editor.isConnected || !content || !scroller ||
      (style !== "lines" && style !== "grid") || pitch === null || !Number.isFinite(origin)) {
      this.clear();
      return;
    }

    this.editor.classList.add(CLASS);
    this.own(this.editor, "--handwriting-typed-line-height", `${pitch}px`);
    this.applySpacing(pitch);
    const textStyle = this.win.getComputedStyle(content);
    const baseline = this.measureBaseline(textStyle, pitch);
    const phase = alignedPhase(pitch, origin, baseline, settings.baselineOffset);
    if (phase === null) { this.clear(); return; }

    // The host retains Handwriting's original phase. Override it only on the
    // scroller, so updates never feed our adjusted value back into its planner.
    this.own(scroller, "--handwriting-paper-phase", `${phase}px`);
  }

  private applySpacing(pitch: number | null): void {
    const view = EditorView.findFromDOM(this.editor);
    if (!view || !this.editor.isConnected) return;
    const installed = this.spacing.get(view.state) !== undefined;
    if (pitch === this.appliedPitch && (installed || pitch === null)) return;
    // CM must hear about the theme change too. A CSS-only change can leave
    // its height map stale when the content's minimum height stays constant.
    const theme = pitch === null ? [] : EditorView.theme({
      ".cm-content": { "--line-height-normal": `${pitch}px`, lineHeight: `${pitch}px !important` },
      ".cm-line:not(.HyperMD-header):not(.HyperMD-codeblock):not(.HyperMD-table-row)": { lineHeight: `${pitch}px !important` },
    });
    view.dispatch({ effects: installed ? this.spacing.reconfigure(theme) : StateEffect.appendConfig.of(this.spacing.of(theme)) });
    this.appliedPitch = pitch;
  }

  private measureBaseline(textStyle: CSSStyleDeclaration, pitch: number): number {
    const key = [textStyle.fontFamily, textStyle.fontSize, textStyle.fontWeight, textStyle.fontStyle, pitch].join("|");
    if (this.baselineCache.key === key) return this.baselineCache.value;
    const doc = this.editor.ownerDocument;
    const probe = doc.createElement("div");
    probe.style.cssText = "position:fixed;top:0;left:-10000px;visibility:hidden;pointer-events:none;white-space:nowrap;padding:0;margin:0;border:0;width:100px;";
    probe.style.fontFamily = textStyle.fontFamily;
    probe.style.fontSize = textStyle.fontSize;
    probe.style.fontWeight = textStyle.fontWeight;
    probe.style.fontStyle = textStyle.fontStyle;
    probe.style.lineHeight = `${pitch}px`;
    probe.append("Mg");
    const marker = doc.createElement("span");
    marker.style.cssText = "display:inline-block;width:0;height:0;padding:0;margin:0;border:0;vertical-align:baseline;";
    probe.append(marker);
    doc.body.append(probe);
    const value = marker.getBoundingClientRect().top - probe.getBoundingClientRect().top;
    probe.remove();
    this.baselineCache = { key, value };
    return value;
  }

  private own(element: HTMLElement, property: string, value: string): void {
    let properties = this.styles.get(element);
    if (!properties) { properties = new Map(); this.styles.set(element, properties); }
    let record = properties.get(property);
    if (!record) {
      record = { before: element.style.getPropertyValue(property), priority: element.style.getPropertyPriority(property), written: "" };
      properties.set(property, record);
    }
    if (element.style.getPropertyValue(property) !== value || element.style.getPropertyPriority(property) !== "important") {
      element.style.setProperty(property, value, "important");
    }
    record.written = value;
  }

  clear(): void {
    this.editor.classList.remove(CLASS);
    for (const [element, properties] of this.styles) {
      for (const [property, record] of properties) {
        if (element.style.getPropertyValue(property) !== record.written || element.style.getPropertyPriority(property) !== "important") continue;
        if (record.before) element.style.setProperty(property, record.before, record.priority);
        else element.style.removeProperty(property);
      }
    }
    this.styles.clear();
    this.applySpacing(null);
  }

  destroy(): void {
    this.stopped = true;
    if (this.frame) this.win.cancelAnimationFrame(this.frame);
    this.mutations.disconnect();
    this.sizes.disconnect();
    this.editor.ownerDocument.fonts.removeEventListener("loadingdone", this.fontsChanged);
    this.clear();
  }
}
