import { expect, it } from "vitest";
import { shouldLockPenKeyboard } from "./PenKeyboardLock";

it("holds the mobile keyboard down only while the requested pen mode is active", () => {
	expect(shouldLockPenKeyboard(true, true, true)).toBe(true);
	expect(shouldLockPenKeyboard(true, true, false)).toBe(false);
	expect(shouldLockPenKeyboard(true, false, true)).toBe(false);
	expect(shouldLockPenKeyboard(false, true, true)).toBe(false);
});
