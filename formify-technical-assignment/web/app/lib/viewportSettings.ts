export const viewportToggles = {
  room: "Room",
  lighting: "Studio lighting",
  shadows: "Shadows",
  ambientOcclusion: "Ambient occlusion",
} as const;

export const renderSettings = {
  exposure: { label: "Exposure", min: 0.25, max: 2, step: 0.05, initial: 1 },
  keyIntensity: { label: "Key light", min: 0, max: 5, step: 0.05, initial: 2.55, toggle: "lighting" },
  fillIntensity: { label: "Fill light", min: 0, max: 2, step: 0.01, initial: 0.78, toggle: "lighting" },
  environmentIntensity: { label: "Studio reflections", min: 0, max: 1.5, step: 0.01, initial: 0.35, toggle: "lighting" },
  shadowIntensity: { label: "Shadow strength", min: 0, max: 1, step: 0.01, initial: 0.75, toggle: "shadows" },
  aoIntensity: { label: "AO strength", min: 0, max: 1, step: 0.01, initial: 0.7, toggle: "ambientOcclusion" },
  aoRadius: { label: "AO radius", min: 0.02, max: 0.5, step: 0.01, initial: 0.2, toggle: "ambientOcclusion" },
  aoThickness: { label: "AO thickness", min: 0.01, max: 0.5, step: 0.01, initial: 0.15, toggle: "ambientOcclusion" },
  aoSamples: { label: "AO samples", min: 8, max: 64, step: 1, initial: 32, toggle: "ambientOcclusion" },
} as const;

export type ViewportToggle = keyof typeof viewportToggles;
export type RenderSetting = keyof typeof renderSettings;
export type ViewportSettings = Record<ViewportToggle, boolean> & Record<RenderSetting, number>;
export const viewportToggleKeys = Object.keys(viewportToggles) as ViewportToggle[];
export const renderSettingKeys = Object.keys(renderSettings) as RenderSetting[];

export const defaultViewportSettings = {
  ...Object.fromEntries(viewportToggleKeys.map((key) => [key, true])),
  ...Object.fromEntries(renderSettingKeys.map((key) => [key, renderSettings[key].initial])),
} as ViewportSettings;

export function readViewportSettings(value: unknown): ViewportSettings | null {
  if (value === undefined) return { ...defaultViewportSettings };
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const settings = { ...defaultViewportSettings };
  for (const key of viewportToggleKeys) {
    if (!Object.hasOwn(input, key)) continue;
    const enabled = input[key];
    if (typeof enabled !== "boolean") return null;
    settings[key] = enabled;
  }
  for (const key of renderSettingKeys) {
    if (!Object.hasOwn(input, key)) continue;
    const number = input[key];
    const { min, max } = renderSettings[key];
    if (typeof number !== "number" || !Number.isFinite(number) || number < min || number > max) return null;
    if (key === "aoSamples" && !Number.isInteger(number)) return null;
    settings[key] = number;
  }
  return settings;
}
