import { randomUUID } from "node:crypto";
import { mkdir, open, readFile, readdir, rename, stat, unlink } from "node:fs/promises";
import { join } from "node:path";
import { validateSavedBuild } from "../../lib/savedBuild";
import type { BuildSummary, SavedBuild } from "../../lib/savedBuild";

export const buildIdPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function buildsDirectory() {
  return join(process.cwd(), "data");
}

function buildPath(id: string) {
  return join(buildsDirectory(), `${id}.json`);
}

export function isMissingFile(error: unknown) {
  return (error as NodeJS.ErrnoException).code === "ENOENT";
}

export async function readBuild(id: string) {
  const contents = await readFile(buildPath(id), "utf8");
  try {
    return validateSavedBuild(JSON.parse(contents));
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    return { valid: false, error: "The saved build contains invalid JSON." } as const;
  }
}

export async function listBuilds(): Promise<BuildSummary[]> {
  const entries = await readdir(buildsDirectory(), { withFileTypes: true }).catch((error: unknown) => {
    if (isMissingFile(error)) return [];
    throw error;
  });
  const builds = await Promise.all(entries.filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map(async (entry): Promise<BuildSummary | null> => {
      const id = entry.name.slice(0, -5);
      if (!buildIdPattern.test(id)) return null;
      try {
        const saved = await readBuild(id);
        if (!saved.valid) return null;
        const { name, widthCm, heightCm, depthCm } = saved.build;
        const { mtime } = await stat(buildPath(id));
        return { id, name, savedAt: mtime.toISOString(), dimensions: [widthCm, heightCm, depthCm] };
      } catch (error) {
        if (isMissingFile(error)) return null;
        throw error;
      }
    }));
  return builds.filter((build) => build !== null)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt) || a.id.localeCompare(b.id));
}

export async function saveBuild(build: SavedBuild) {
  const id = randomUUID();
  const temporary = join(buildsDirectory(), `.${id}.tmp`);
  await mkdir(buildsDirectory(), { recursive: true });
  const file = await open(temporary, "wx");
  try {
    try {
      await file.writeFile(JSON.stringify(build, null, 2), "utf8");
    } finally {
      await file.close();
    }
    await rename(temporary, buildPath(id));
  } catch (error) {
    await unlink(temporary).catch(() => {});
    throw error;
  }
  return id;
}
