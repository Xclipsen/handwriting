export interface AlignmentSettings {
  enabled: boolean;
  baselineOffset: number;
}

export const DEFAULT_SETTINGS: AlignmentSettings = {
  enabled: false,
  baselineOffset: 0,
};

export function readSettings(raw: unknown): AlignmentSettings {
  const data = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  return {
    enabled: typeof data.enabled === "boolean" ? data.enabled : false,
    baselineOffset: typeof data.baselineOffset === "number" && Number.isFinite(data.baselineOffset)
      ? Math.max(-12, Math.min(12, data.baselineOffset)) : 0,
  };
}

export function paperStyle(override: string | null, classes: { contains?(value: string): boolean; has?(value: string): boolean }): string {
  if (override === "none" || override === "lines" || override === "grid" || override === "dots") return override;
  if (classes.contains?.("handwriting-paper-lines") || classes.has?.("handwriting-paper-lines")) return "lines";
  if (classes.contains?.("handwriting-paper-grid") || classes.has?.("handwriting-paper-grid")) return "grid";
  if (classes.contains?.("handwriting-paper-dots") || classes.has?.("handwriting-paper-dots")) return "dots";
  return "none";
}

export function positivePixels(value: string): number | null {
  // Only a resolved pixel length is safe: percentages, calc(), and missing
  // values mean this Handwriting version has not provided its layout yet.
  if (!/^\s*(?:\d+(?:\.\d+)?|\.\d+)px\s*$/.test(value)) return null;
  const n = Number.parseFloat(value);
  return Number.isFinite(n) && n >= 4 && n <= 512 ? n : null;
}

export function alignedPhase(pitch: number, origin: number, baseline: number, offset: number): number | null {
  if (![pitch, origin, baseline, offset].every(Number.isFinite) || pitch <= 0) return null;
  const phase = ((origin + baseline + offset) % pitch + pitch) % pitch;
  return Math.round(phase * 64) / 64;
}
