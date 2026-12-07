import { validateSavedBuild } from "./savedBuild";
import type { BuildSummary, SavedBuild } from "./savedBuild";

const endpoint = "/api/configurations";

async function requestBuilds<T>(url: string, errorMessage: string, options?: RequestInit): Promise<T> {
  const response = await fetch(url, options);
  if (!response.ok) {
    const body = await response.json().catch(() => undefined);
    throw new Error(typeof body?.error === "string" ? body.error : errorMessage);
  }
  return response.json();
}

export async function fetchSavedBuild(id: string, signal?: AbortSignal) {
  const data = await requestBuilds<unknown>(`${endpoint}?id=${encodeURIComponent(id)}`, "Could not load the build.", { signal });
  const result = validateSavedBuild(data);
  if (!result.valid) throw new Error(result.error);
  return result.build;
}

export function fetchSavedBuilds(signal: AbortSignal) {
  return requestBuilds<BuildSummary[]>(endpoint, "Could not load saved builds.", { signal, cache: "no-store" });
}

export function createSavedBuild(build: SavedBuild) {
  return requestBuilds<{ id: string }>(endpoint, "Could not save the build.", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(build),
  });
}
