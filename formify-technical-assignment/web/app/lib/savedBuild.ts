import { validateWardrobeConfiguration } from "./wardrobeConfiguration";
import type { WardrobeConfiguration } from "./wardrobeConfiguration";
import { readViewportSettings } from "./viewportSettings";
import type { ViewportSettings } from "./viewportSettings";

export const buildNameLimit = 80;

export type BuildSummary = {
  id: string;
  name: string;
  savedAt: string;
  dimensions: [width: number, height: number, depth: number];
};

// Keep dimensions and cabinet options at the root for existing API clients and saves.
export type SavedBuild = WardrobeConfiguration & {
  name: string;
  viewport: ViewportSettings;
};

export function validateSavedBuild(input: unknown) {
  const wardrobe = validateWardrobeConfiguration(input);
  if (!wardrobe.valid) return wardrobe;
  const { name, viewport } = input as Record<string, unknown>;
  if (name !== undefined && (typeof name !== "string" || !name.trim() || name.trim().length > buildNameLimit)) {
    return { valid: false, error: `Enter a build name between 1 and ${buildNameLimit} characters.` } as const;
  }
  const settings = readViewportSettings(viewport);
  if (!settings) return { valid: false, error: "Invalid viewport settings." } as const;
  const build: SavedBuild = {
    ...wardrobe.configuration,
    name: typeof name === "string" ? name.trim() : "Untitled wardrobe",
    viewport: settings,
  };
  return { valid: true, build } as const;
}
