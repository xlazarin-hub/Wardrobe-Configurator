import { validateSavedBuild } from "../../lib/savedBuild";
import { buildIdPattern, isMissingFile, listBuilds, readBuild, saveBuild } from "./buildStorage";
import { createUnityPreview } from "./unityPreview";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const id = query.get("id");
  const unity = query.get("format") === "unity";
  if (id === null) {
    const builds = await listBuilds();
    return Response.json(unity ? { builds } : builds, { headers: { "Cache-Control": "no-store" } });
  }
  if (!buildIdPattern.test(id)) {
    return Response.json({ error: "Invalid build ID." }, { status: 400 });
  }

  try {
    const result = await readBuild(id);
    if (!result.valid) return Response.json({ error: result.error }, { status: 422 });
    return Response.json(unity ? createUnityPreview(result.build) : result.build);
  } catch (error) {
    if (isMissingFile(error)) return Response.json({ error: "Configuration not found." }, { status: 404 });
    throw error;
  }
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const result = validateSavedBuild(body);
  if (!result.valid) return Response.json({ error: result.error }, { status: 400 });
  return Response.json({ id: await saveBuild(result.build) }, { status: 201 });
}
