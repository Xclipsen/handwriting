import { describe, expect, it } from "vitest";
import { alignedPhase, paperStyle, positivePixels, readSettings } from "./TypedTextPlan";

describe("typed paper alignment", () => {
	it("wraps the baseline into the paper's repeating period", () => {
		expect(alignedPhase(28, 12, 20, 0)).toBe(4);
		expect(alignedPhase(28, 12, 20, -8)).toBe(24);
		expect(alignedPhase(28, 40, 20, 0)).toBe(4);
		expect(alignedPhase(0, 1, 1, 1)).toBeNull();
	});
	it("respects a note's paper override, including no paper", () => {
		const body = new Set(["handwriting-paper-lines"]);
		expect(paperStyle("none", body)).toBe("none");
		expect(paperStyle("grid", body)).toBe("grid");
		expect(paperStyle(null, body)).toBe("lines");
	});
	it("refuses unresolved pitch and clamps persisted offsets", () => {
		expect(positivePixels("28px")).toBe(28);
		for (const value of ["", "calc(28px)", "2em", "-28px", "1px", "Infinitypx"]) expect(positivePixels(value)).toBeNull();
		expect(readSettings({ baselineOffset: 50 }).baselineOffset).toBe(12);
		expect(readSettings({ baselineOffset: NaN }).baselineOffset).toBe(0);
		expect(readSettings(null).enabled).toBe(false);
	});
});
